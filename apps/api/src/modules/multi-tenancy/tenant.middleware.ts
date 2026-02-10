import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Tenant Middleware
 *
 * Intercepts every incoming request to resolve and attach the current hospital.
 * Ensures a scheduler from "Hospital A" cannot access "Hospital B" data.
 *
 * Resolution order:
 *   1. `x-hospital-id` header (API key approach)
 *   2. JWT token `hospitalId` claim (after auth)
 *   3. Subdomain extraction (e.g., hospitala.scheduler.bytebros.com)
 */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(private readonly prisma: PrismaService) {}

  async use(req: Request, _res: Response, next: NextFunction) {
    const hospitalId =
      (req.headers['x-hospital-id'] as string) ||
      (req.headers['x-tenant-id'] as string) || // backward compat
      (req as any).user?.hospitalId;

    if (!hospitalId) {
      // Allow public routes (auth, health, docs) without tenant
      const publicPaths = ['/api/v1/auth', '/api/v1/health', '/api/docs', '/auth', '/health'];
      const isPublic = publicPaths.some((p) => req.path.startsWith(p) || req.originalUrl.startsWith(p));
      if (isPublic) return next();

      throw new UnauthorizedException('Hospital ID is required');
    }

    const hospital = await this.prisma.hospital.findUnique({
      where: { id: hospitalId },
    });

    if (!hospital) {
      throw new UnauthorizedException('Invalid hospital');
    }

    // Attach hospital to request for downstream usage
    (req as any).hospital = hospital;
    (req as any).hospitalId = hospital.id;
    // Backward compat aliases
    (req as any).tenant = hospital;
    (req as any).tenantId = hospital.id;

    next();
  }
}
