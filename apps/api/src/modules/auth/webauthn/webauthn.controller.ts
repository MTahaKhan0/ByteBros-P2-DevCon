import { Controller, Post, Body, UseInterceptors, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiBody } from '@nestjs/swagger';
import { WebAuthnService } from './webauthn.service';
import { AuditLogInterceptor } from '../interceptors/audit-log.interceptor';
import { Public } from '../rbac';

// ─── Request DTOs ────────────────────────────────────────
class RegisterOptionsDto {
  userId!: string;
}

class RegisterVerifyDto {
  userId!: string;
  response!: any; // RegistrationResponseJSON from browser
}

class LoginOptionsDto {
  email!: string;
}

class LoginVerifyDto {
  email!: string;
  response!: any; // AuthenticationResponseJSON from browser
}

@ApiTags('WebAuthn')
@Controller('auth/webauthn')
@UseInterceptors(AuditLogInterceptor)
export class WebAuthnController {
  constructor(private readonly webauthnService: WebAuthnService) {}

  // ─── Registration (requires existing JWT — user already logged in) ───

  @Post('register/options')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate WebAuthn registration options for current user' })
  @ApiBody({ type: RegisterOptionsDto })
  async getRegistrationOptions(@Request() req: any) {
    // Use authenticated user's ID, not from body (prevents privilege escalation)
    return this.webauthnService.generateRegistrationOpts(req.user.id);
  }

  @Post('register/verify')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify WebAuthn registration and store credential' })
  @ApiBody({ type: RegisterVerifyDto })
  async verifyRegistration(@Request() req: any, @Body() body: RegisterVerifyDto) {
    return this.webauthnService.verifyRegistrationResponse(req.user.id, body.response);
  }

  // ─── Authentication (public — this IS the login flow) ─────────────

  @Post('login/options')
  @Public()
  @ApiOperation({ summary: 'Generate WebAuthn login challenge for an email' })
  @ApiBody({ type: LoginOptionsDto })
  async getAuthenticationOptions(@Body() body: LoginOptionsDto) {
    return this.webauthnService.generateAuthenticationOpts(body.email);
  }

  @Post('login/verify')
  @Public()
  @ApiOperation({ summary: 'Verify WebAuthn assertion and issue JWT' })
  @ApiBody({ type: LoginVerifyDto })
  async verifyAuthentication(@Body() body: LoginVerifyDto) {
    return this.webauthnService.verifyAuthenticationResp(body.email, body.response);
  }
}

