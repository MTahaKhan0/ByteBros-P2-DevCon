'use client';

import { useAuth } from '@/features/auth/AuthProvider';
import { User, Building2, Shield, Bell, Palette } from 'lucide-react';
import Link from 'next/link';

const settingsLinks = [
  {
    href: '/settings/devices',
    label: 'Device Security',
    description: 'Manage FIDO2 keys and biometric devices',
    icon: Shield,
  },
];

export default function SettingsPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your account and preferences
        </p>
      </div>

      {/* Profile card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-100">
            <User className="h-7 w-7 text-blue-600" />
          </div>
          <div>
            <p className="text-lg font-semibold text-slate-900">
              {user?.name}
            </p>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <span className="mt-1 inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
              {(user?.role || '').replace('_', ' ')}
            </span>
          </div>
        </div>
      </div>

      {/* Settings links */}
      <div className="grid gap-4 sm:grid-cols-2">
        {settingsLinks.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
              <item.icon className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="font-semibold text-slate-800">{item.label}</p>
              <p className="mt-0.5 text-sm text-slate-400">
                {item.description}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
