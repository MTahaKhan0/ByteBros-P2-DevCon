import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable, tap, catchError, throwError } from 'rxjs';
import { PrismaService } from '../../../prisma/prisma.service';

/**
 * AuditLogInterceptor — logs every auth-related request to the audit_logs table.
 *
 * Captures:
 *  • Action (derived from route path + method)
 *  • Success / failure
 *  • IP address, User-Agent, device metadata
 *  • Timestamp (auto via Prisma default)
 *
 * Apply globally to auth routes or selectively via @UseInterceptors().
 */
@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditLogInterceptor.name);

  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, ip, headers, body } = request;
    const userAgent = headers['user-agent'] || '';
    const userId = request.user?.id || null;
    const hospitalId = request.user?.hospitalId || request.hospitalId || null;
    const action = this.deriveAction(method, url);

    return next.handle().pipe(
      tap(async (response) => {
        await this.log({
          action,
          userId,
          hospitalId,
          ipAddress: ip,
          userAgent,
          success: true,
          metadata: this.sanitizeMetadata(body, response),
        });
      }),
      catchError((error) => {
        // Fire-and-forget — don't block the error response
        this.log({
          action,
          userId,
          hospitalId,
          ipAddress: ip,
          userAgent,
          success: false,
          metadata: {
            error: error.message,
            email: body?.email,
          },
        }).catch((e) => this.logger.error('Audit log write failed', e));

        return throwError(() => error);
      }),
    );
  }

  private deriveAction(method: string, url: string): string {
    if (url.includes('/webauthn/register/options')) return 'WEBAUTHN_REGISTER_OPTIONS';
    if (url.includes('/webauthn/register/verify')) return 'WEBAUTHN_REGISTER_VERIFY';
    if (url.includes('/webauthn/login/options')) return 'WEBAUTHN_LOGIN_OPTIONS';
    if (url.includes('/webauthn/login/verify')) return 'WEBAUTHN_LOGIN_VERIFY';
    if (url.includes('/auth/login')) return 'LOGIN_PASSWORD';
    if (url.includes('/auth/refresh')) return 'TOKEN_REFRESH';
    return `${method.toUpperCase()} ${url}`;
  }

  private sanitizeMetadata(body: any, response: any): Record<string, any> {
    // Never log passwords, tokens, or credential data
    const sanitized: Record<string, any> = {};
    if (body?.email) sanitized.email = body.email;
    if (body?.userId) sanitized.targetUserId = body.userId;
    if (response?.user?.id) sanitized.authenticatedUserId = response.user.id;
    return sanitized;
  }

  private async log(entry: {
    action: string;
    userId: string | null;
    hospitalId: string | null;
    ipAddress: string;
    userAgent: string;
    success: boolean;
    metadata: Record<string, any>;
  }) {
    try {
      await this.prisma.auditLog.create({
        data: {
          action: entry.action,
          resource: 'auth',
          userId: entry.userId,
          hospitalId: entry.hospitalId,
          ipAddress: entry.ipAddress,
          userAgent: entry.userAgent,
          success: entry.success,
          metadata: entry.metadata,
        },
      });
    } catch (error) {
      this.logger.error('Failed to write audit log', error);
    }
  }
}
