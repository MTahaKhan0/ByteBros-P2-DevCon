'use client';

import type { ReactNode } from 'react';
import { useAuth } from '@/features/auth/AuthProvider';
import type { UserRole } from '@/lib/types';

interface RoleGuardProps {
  /** Roles that are ALLOWED to see the children. */
  allowed: UserRole[];
  /** Fallback shown when the user's role is not allowed (default: nothing). */
  fallback?: ReactNode;
  children: ReactNode;
}

/**
 * Conditionally renders children based on the authenticated user's role.
 *
 * Usage:
 *   <RoleGuard allowed={['HOSPITAL_ADMIN']}>
 *     <DeleteButton />
 *   </RoleGuard>
 */
export function RoleGuard({ allowed, fallback = null, children }: RoleGuardProps) {
  const { user } = useAuth();

  if (!user || !allowed.includes(user.role)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
