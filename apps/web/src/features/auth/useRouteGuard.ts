'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/AuthProvider';
import type { UserRole } from '@/lib/types';

/**
 * Protects an entire route. Redirects to /login if unauthenticated,
 * or to /dashboard if the user's role is not in the allowed list.
 */
export function useRouteGuard(allowed?: UserRole[]) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }
    if (allowed && user && !allowed.includes(user.role)) {
      router.replace('/dashboard');
    }
  }, [isLoading, isAuthenticated, user, allowed, router]);

  return { isLoading, isAuthorized: isAuthenticated && (!allowed || (user ? allowed.includes(user.role) : false)) };
}
