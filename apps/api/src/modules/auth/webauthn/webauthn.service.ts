import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../prisma/prisma.service';

/**
 * WebAuthn (FIDO2) Service
 *
 * Handles passwordless authentication using hardware security keys
 * and platform authenticators (e.g., TouchID, Windows Hello).
 *
 * Flow:
 *   1. Registration: Generate challenge → User signs → Verify & store credential
 *   2. Authentication: Generate challenge → User signs → Verify signature
 */
@Injectable()
export class WebAuthnService {
  private readonly rpName: string;
  private readonly rpId: string;
  private readonly origin: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.rpName = this.config.get<string>('WEBAUTHN_RP_NAME', 'ByteBros-OR-Scheduler');
    this.rpId = this.config.get<string>('WEBAUTHN_RP_ID', 'localhost');
    this.origin = this.config.get<string>('WEBAUTHN_ORIGIN', 'http://localhost:3000');
  }

  /**
   * Generate registration options for a user to register a new device.
   */
  async generateRegistrationOptions(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { webauthnDevices: true },
    });

    // TODO: Use @simplewebauthn/server to generate options
    return {
      challenge: 'placeholder-challenge',
      rp: { name: this.rpName, id: this.rpId },
      user: { id: user.id, name: user.name, displayName: user.name },
      excludeCredentials: user.webauthnDevices.map((d: any) => ({
        id: d.credentialId,
        type: 'public-key' as const,
      })),
    };
  }

  /**
   * Verify registration response and store the new credential.
   */
  async verifyRegistration(userId: string, response: unknown) {
    // TODO: Implement @simplewebauthn/server verification
    return { verified: false, message: 'Not yet implemented' };
  }

  /**
   * Generate authentication options for a user to sign in.
   */
  async generateAuthenticationOptions(email: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { email },
      include: { webauthnDevices: true },
    });

    // TODO: Use @simplewebauthn/server to generate options
    return {
      challenge: 'placeholder-challenge',
      allowCredentials: user.webauthnDevices.map((d: any) => ({
        id: d.credentialId,
        type: 'public-key' as const,
      })),
    };
  }

  /**
   * Verify authentication response and return user.
   */
  async verifyAuthentication(email: string, response: unknown) {
    // TODO: Implement @simplewebauthn/server verification
    return { verified: false, message: 'Not yet implemented' };
  }
}
