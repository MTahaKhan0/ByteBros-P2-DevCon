import { Controller, Post, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { WebAuthnService } from './webauthn.service';

@ApiTags('WebAuthn')
@Controller('auth/webauthn')
export class WebAuthnController {
  constructor(private readonly webauthnService: WebAuthnService) {}

  @Post('register/options')
  async getRegistrationOptions(@Body() body: { userId: string }) {
    return this.webauthnService.generateRegistrationOptions(body.userId);
  }

  @Post('register/verify')
  async verifyRegistration(@Body() body: { userId: string; response: unknown }) {
    return this.webauthnService.verifyRegistration(body.userId, body.response);
  }

  @Post('login/options')
  async getAuthenticationOptions(@Body() body: { email: string }) {
    return this.webauthnService.generateAuthenticationOptions(body.email);
  }

  @Post('login/verify')
  async verifyAuthentication(@Body() body: { email: string; response: unknown }) {
    return this.webauthnService.verifyAuthentication(body.email, body.response);
  }
}
