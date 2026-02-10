'use client';

import { useAuth } from '@/features/auth/AuthProvider';
import { NotificationCenter } from './NotificationCenter';
import { Search } from 'lucide-react';

export function Topbar() {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/80 px-6 backdrop-blur-md">
      {/* Search */}
      <div className="relative w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Search patients, surgeries, equipment…"
          className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm text-slate-700 placeholder-slate-400 transition focus:border-blue-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
        />
      </div>

      {/* Right side */}
      <div className="flex items-center gap-2">
        <NotificationCenter />
      </div>
    </header>
  );
}
