import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Validate a user by email/password (fallback for non-WebAuthn flow).
   */
  async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    // TODO: Implement bcrypt password comparison
    // For now, password auth is a fallback — WebAuthn is primary
    return user;
  }

  /**
   * Issue JWT tokens for a validated user.
   * Payload includes hospitalId + role for tenant isolation + RBAC.
   */
  async login(user: { id: string; email: string; hospitalId: string; role: UserRole }) {
    const payload = {
      sub: user.id,
      email: user.email,
      hospitalId: user.hospitalId,
      role: user.role,
    };

    // Update last login timestamp
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    this.logger.log(`User ${user.email} logged in (role: ${user.role})`);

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

  /**
   * Refresh an expired access token using a valid refresh token.
   */
  async refreshToken(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken);
      const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user) throw new UnauthorizedException();
      return this.login(user);
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  /**
   * List all WebAuthn devices for a user.
   */
  async listDevices(userId: string) {
    return this.prisma.webAuthnDevice.findMany({
      where: { userId },
      select: {
        id: true,
        credentialId: true,
        deviceName: true,
        lastUsedAt: true,
        createdAt: true,
        transports: true,
      },
    });
  }

  /**
   * Remove a WebAuthn device.
   */
  async removeDevice(userId: string, deviceId: string) {
    return this.prisma.webAuthnDevice.deleteMany({
      where: { id: deviceId, userId },
    });
  }
}
