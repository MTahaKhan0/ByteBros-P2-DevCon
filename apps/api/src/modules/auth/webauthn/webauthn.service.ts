import { Injectable, BadRequestException, UnauthorizedException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import type {
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
  AuthenticatorTransportFuture,
} from '@simplewebauthn/types';

/**
 * WebAuthn (FIDO2) Service
 *
 * Handles passwordless authentication using hardware security keys
 * and platform authenticators (e.g., TouchID, Windows Hello).
 *
 * Flow:
 *   1. Registration: Generate challenge → User signs → Verify & store credential
 *   2. Authentication: Generate challenge → User signs → Verify → Issue JWT
 */
@Injectable()
export class WebAuthnService {
  private readonly logger = new Logger(WebAuthnService.name);
  private readonly rpName: string;
  private readonly rpId: string;
  private readonly origin: string;

  /** In-memory challenge store — swap for Redis in production */
  private readonly challengeStore = new Map<string, string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly jwtService: JwtService,
  ) {
    this.rpName = this.config.get<string>('WEBAUTHN_RP_NAME', 'ByteBros OR Scheduler');
    this.rpId = this.config.get<string>('WEBAUTHN_RP_ID', 'localhost');
    this.origin = this.config.get<string>('WEBAUTHN_ORIGIN', 'http://localhost:3000');
  }

  // ──────────────────────────────────────────────
  // 1. REGISTRATION CEREMONY
  // ──────────────────────────────────────────────

  /**
   * Step 1a — Generate registration options.
   * The frontend passes these to `navigator.credentials.create()`.
   */
  async generateRegistrationOpts(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { webauthnDevices: true },
    });

    const options = await generateRegistrationOptions({
      rpName: this.rpName,
      rpID: this.rpId,
      userName: user.email,
      userDisplayName: user.name,
      // Prevent re-registering existing devices
      excludeCredentials: user.webauthnDevices.map((d) => ({
        id: d.credentialId,
        transports: d.transports as AuthenticatorTransportFuture[],
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
      attestationType: 'none', // Privacy-friendly
    });

    // Store the challenge for verification in Step 1b
    this.challengeStore.set(`reg:${userId}`, options.challenge);

    return options;
  }

  /**
   * Step 1b — Verify registration response and store credential.
   */
  async verifyRegistrationResponse(userId: string, response: RegistrationResponseJSON) {
    const expectedChallenge = this.challengeStore.get(`reg:${userId}`);
    if (!expectedChallenge) {
      throw new BadRequestException('Registration challenge expired or not found. Start over.');
    }

    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: this.origin,
      expectedRPID: this.rpId,
    });

    if (!verification.verified || !verification.registrationInfo) {
      throw new BadRequestException('Registration verification failed');
    }

    const { credential, credentialDeviceType, credentialBackedUp } =
      verification.registrationInfo;

    // Persist the new authenticator
    await this.prisma.webAuthnDevice.create({
      data: {
        userId,
        credentialId: credential.id,
        credentialPublicKey: Buffer.from(credential.publicKey),
        counter: credential.counter,
        transports: response.response.transports ?? [],
        deviceName: credentialBackedUp
          ? `${credentialDeviceType} (backed up)`
          : credentialDeviceType || 'Unknown Device',
      },
    });

    // Clean up the used challenge
    this.challengeStore.delete(`reg:${userId}`);

    this.logger.log(`WebAuthn device registered for user ${userId}`);
    return { verified: true, credentialDeviceType, credentialBackedUp };
  }

  // ──────────────────────────────────────────────
  // 2. AUTHENTICATION (LOGIN) CEREMONY
  // ──────────────────────────────────────────────

  /**
   * Step 2a — Generate authentication options.
   * The frontend passes these to `navigator.credentials.get()`.
   */
  async generateAuthenticationOpts(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { webauthnDevices: true },
    });

    if (!user || user.webauthnDevices.length === 0) {
      throw new UnauthorizedException('No WebAuthn devices registered for this email');
    }

    const options = await generateAuthenticationOptions({
      rpID: this.rpId,
      allowCredentials: user.webauthnDevices.map((d) => ({
        id: d.credentialId,
        transports: d.transports as AuthenticatorTransportFuture[],
      })),
      userVerification: 'preferred',
    });

    // Store the challenge keyed by email for Step 2b
    this.challengeStore.set(`auth:${email}`, options.challenge);

    return options;
  }

  /**
   * Step 2b — Verify authentication response and issue JWT.
   */
  async verifyAuthenticationResp(email: string, response: AuthenticationResponseJSON) {
    const expectedChallenge = this.challengeStore.get(`auth:${email}`);
    if (!expectedChallenge) {
      throw new BadRequestException('Authentication challenge expired or not found');
    }

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { email },
      include: { webauthnDevices: true },
    });

    // Find the device that was used for this assertion
    const device = user.webauthnDevices.find(
      (d) => d.credentialId === response.id,
    );

    if (!device) {
      throw new UnauthorizedException('Authenticator not recognized');
    }

    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: this.origin,
      expectedRPID: this.rpId,
      credential: {
        id: device.credentialId,
        publicKey: device.credentialPublicKey,
        counter: device.counter,
        transports: device.transports as AuthenticatorTransportFuture[],
      },
    });

    if (!verification.verified) {
      throw new UnauthorizedException('Authentication verification failed');
    }

    // Update counter to prevent replay attacks
    await this.prisma.webAuthnDevice.update({
      where: { id: device.id },
      data: {
        counter: verification.authenticationInfo.newCounter,
        lastUsedAt: new Date(),
      },
    });

    // Update user last login
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Clean up the used challenge
    this.challengeStore.delete(`auth:${email}`);

    this.logger.log(`WebAuthn login successful for ${email}`);

    // Issue JWT with tenant-bound payload
    const payload = {
      sub: user.id,
      email: user.email,
      hospitalId: user.hospitalId,
      role: user.role,
    };

    return {
      accessToken: this.jwtService.sign(payload),
      refreshToken: this.jwtService.sign(payload, { expiresIn: '7d' }),
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        hospitalId: user.hospitalId,
      },
    };
  }
}

