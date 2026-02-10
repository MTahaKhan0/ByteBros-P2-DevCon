'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/lib/types';
import {
  LayoutDashboard,
  CalendarClock,
  Stethoscope,
  PackageCheck,
  DoorOpen,
  ShieldCheck,
  Settings,
  LogOut,
  Fingerprint,
  Users,
  Activity,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/* ─── Navigation definition ──────────────────────────────────────────────── */
interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  roles?: UserRole[]; // undefined = all roles
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    label: 'Scheduler',
    href: '/scheduler',
    icon: CalendarClock,
  },
  {
    label: 'Surgeries',
    href: '/surgeries',
    icon: Stethoscope,
  },
  {
    label: 'Equipment',
    href: '/equipment',
    icon: PackageCheck,
  },
  {
    label: 'Operating Rooms',
    href: '/admin/operating-rooms',
    icon: DoorOpen,
    roles: ['HOSPITAL_ADMIN', 'OR_MANAGER'],
  },
  {
    label: 'Staff Workload',
    href: '/admin/staff',
    icon: Users,
    roles: ['HOSPITAL_ADMIN', 'OR_MANAGER'],
  },
];

const BOTTOM_ITEMS: NavItem[] = [
  {
    label: 'Device Security',
    href: '/settings/devices',
    icon: Fingerprint,
  },
  {
    label: 'Settings',
    href: '/settings',
    icon: Settings,
  },
];

/* ─── Role badge color ───────────────────────────────────────────────────── */
const roleColor: Record<UserRole, string> = {
  HOSPITAL_ADMIN: 'bg-purple-100 text-purple-700',
  OR_MANAGER: 'bg-blue-100 text-blue-700',
  SURGEON: 'bg-emerald-100 text-emerald-700',
  NURSE: 'bg-amber-100 text-amber-700',
};

const roleLabel: Record<UserRole, string> = {
  HOSPITAL_ADMIN: 'Admin',
  OR_MANAGER: 'OR Manager',
  SURGEON: 'Surgeon',
  NURSE: 'Nurse',
};

/* ─── Component ──────────────────────────────────────────────────────────── */
export function Sidebar() {
  const pathname = usePathname();
  const { user, logout, hasRole } = useAuth();

  if (!user) return null;

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.some((r) => hasRole(r)),
  );

  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-slate-200 bg-white">
      {/* ── Brand ─────────────────────────────────────────────────────── */}
      <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600">
          <Activity className="h-5 w-5 text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-900 leading-tight">
            OR Scheduler
          </p>
          <p className="text-[10px] uppercase tracking-widest text-slate-400">
            ByteBros
          </p>
        </div>
      </div>

      {/* ── Main nav ──────────────────────────────────────────────────── */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          Main
        </p>
        <ul className="space-y-0.5">
          {visibleNav.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                  )}
                >
                  <item.icon
                    className={cn(
                      'h-[18px] w-[18px]',
                      isActive ? 'text-blue-600' : 'text-slate-400',
                    )}
                  />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Divider */}
        <div className="my-4 border-t border-slate-100" />

        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          Account
        </p>
        <ul className="space-y-0.5">
          {BOTTOM_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                  )}
                >
                  <item.icon
                    className={cn(
                      'h-[18px] w-[18px]',
                      isActive ? 'text-blue-600' : 'text-slate-400',
                    )}
                  />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* ── User card ────────────────────────────────────────────────── */}
      <div className="border-t border-slate-100 p-3">
        <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
            {user.name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">
              {user.name || user.email.split('@')[0]}
            </p>
            <span
              className={cn(
                'inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold',
                roleColor[user.role],
              )}
            >
              {roleLabel[user.role]}
            </span>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-red-500"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
