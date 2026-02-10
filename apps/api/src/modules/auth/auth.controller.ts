import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  UseInterceptors,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { AuditLogInterceptor } from './interceptors/audit-log.interceptor';
import { Public } from './rbac';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Public()
  @UseInterceptors(AuditLogInterceptor)
  @ApiOperation({ summary: 'Login with email/password (fallback — prefer WebAuthn)' })
  async login(@Body() body: { email: string; password: string }) {
    const user = await this.authService.validateUser(body.email, body.password);
    return this.authService.login(user);
  }

  @Post('refresh')
  @Public()
  @ApiOperation({ summary: 'Refresh access token using a valid refresh token' })
  async refresh(@Body() body: { refreshToken: string }) {
    return this.authService.refreshToken(body.refreshToken);
  }

  @Get('devices')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all WebAuthn devices for the authenticated user' })
  async listDevices(@Request() req: any) {
    return this.authService.listDevices(req.user.id);
  }

  @Delete('devices/:deviceId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove a WebAuthn device' })
  async removeDevice(@Request() req: any, @Param('deviceId') deviceId: string) {
    return this.authService.removeDevice(req.user.id, deviceId);
  }
}
