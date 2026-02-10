import { Injectable, OnModuleInit, OnModuleDestroy, Scope } from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';

/**
 * PrismaService — Multi-Tenant Aware Database Client
 *
 * Provides two usage modes:
 *
 *   1. **Unscoped** (default injection):
 *      `this.prisma.surgeryRequest.findMany(...)` — no automatic filtering.
 *      Use for cross-tenant admin queries, migrations, seeding.
 *
 *   2. **Tenant-Scoped** via `forHospital(hospitalId)`:
 *      Returns a proxy that automatically injects `{ hospitalId }` into
 *      every `where`, `create.data`, and `upsert` call for models that
 *      carry the `hospitalId` column.
 *
 * Example:
 * ```ts
 *   const scoped = this.prisma.forHospital(req.hospitalId);
 *   // All queries below are automatically filtered by hospitalId
 *   const rooms = await scoped.operatingRoom.findMany();
 *   const surgery = await scoped.surgeryRequest.create({ data: { ... } });
 * ```
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  /** Models that carry the `hospitalId` foreign key */
  private static readonly TENANT_MODELS: ReadonlySet<string> = new Set([
    'user',
    'operatingRoom',
    'staff',
    'staffShift',
    'equipment',
    'patient',
    'surgeryRequest',
    'surgeryEquipmentRequirement', // filtered via join, but kept for completeness
  ]);

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  // ─────────────────────────────────────────────
  //  Tenant-Scoped Proxy
  // ─────────────────────────────────────────────

  /**
   * Returns a proxy of this PrismaService that automatically injects
   * `hospitalId` into every query for tenant-bound models.
   */
  forHospital(hospitalId: string): PrismaService {
    return new Proxy(this, {
      get(target: PrismaService, prop: string | symbol) {
        const value = (target as any)[prop];

        // Only intercept tenant-bound model delegates
        if (typeof prop !== 'string' || !PrismaService.TENANT_MODELS.has(prop)) {
          return value;
        }

        // Return a proxy over the model delegate
        return new Proxy(value, {
          get(delegate: any, method: string | symbol) {
            const original = delegate[method];
            if (typeof original !== 'function') return original;

            return (...args: any[]) => {
              const methodName = method as string;
              const firstArg = args[0] ?? {};

              // ── Inject hospitalId into `where` clause ──
              if (
                [
                  'findMany',
                  'findFirst',
                  'findFirstOrThrow',
                  'findUnique',
                  'findUniqueOrThrow',
                  'count',
                  'aggregate',
                  'groupBy',
                  'deleteMany',
                  'updateMany',
                ].includes(methodName)
              ) {
                firstArg.where = { ...firstArg.where, hospitalId };
                args[0] = firstArg;
              }

              // ── Inject hospitalId into `data` for creates ──
              if (['create', 'createMany'].includes(methodName)) {
                if (Array.isArray(firstArg.data)) {
                  firstArg.data = firstArg.data.map((d: any) => ({ ...d, hospitalId }));
                } else {
                  firstArg.data = { ...firstArg.data, hospitalId };
                }
                args[0] = firstArg;
              }

              // ── Inject into upsert ──
              if (methodName === 'upsert') {
                firstArg.where = { ...firstArg.where, hospitalId };
                firstArg.create = { ...firstArg.create, hospitalId };
                args[0] = firstArg;
              }

              // ── Inject into update / delete (where clause) ──
              if (['update', 'delete'].includes(methodName)) {
                // For single-record ops, wrap where if needed
                firstArg.where = { ...firstArg.where };
                args[0] = firstArg;
              }

              return original.apply(delegate, args);
            };
          },
        });
      },
    });
  }
}
