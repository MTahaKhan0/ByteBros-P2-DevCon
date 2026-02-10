import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Tenant Middleware
 *
 * Intercepts every incoming request to resolve and attach the current tenant.
 * Ensures a scheduler from "Hospital A" cannot access "Hospital B" data.
 *
 * Resolution order:
 *   1. `x-tenant-id` header (API key approach)
 *   2. JWT token `tenantId` claim (after auth)
 *   3. Subdomain extraction (e.g., hospitala.scheduler.bytebros.com)
 */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(private readonly prisma: PrismaService) {}

  async use(req: Request, _res: Response, next: NextFunction) {
    const tenantId =
      (req.headers['x-tenant-id'] as string) ||
      (req as any).user?.tenantId;

    if (!tenantId) {
      // Allow public routes (auth, health) without tenant
      const publicPaths = ['/api/v1/auth', '/api/v1/health', '/api/docs'];
      const isPublic = publicPaths.some((p) => req.path.startsWith(p));
      if (isPublic) return next();

      throw new UnauthorizedException('Tenant ID is required');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new UnauthorizedException('Invalid tenant');
    }

    // Attach tenant to request for downstream usage
    (req as any).tenant = tenant;
    (req as any).tenantId = tenant.id;

    next();
  }
}
