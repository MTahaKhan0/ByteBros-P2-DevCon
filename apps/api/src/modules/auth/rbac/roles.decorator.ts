import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const ROLES_KEY = 'roles';

/**
 * @Roles() decorator — restricts an endpoint to the given roles.
 *
 * Usage:
 *   @Roles(UserRole.HOSPITAL_ADMIN, UserRole.OR_MANAGER)
 *   @Post('operating-rooms')
 *   create() { ... }
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
