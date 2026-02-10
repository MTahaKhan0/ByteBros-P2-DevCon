'use client';

import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  X,
  AlertTriangle,
  Info,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import type { Notification } from '@/lib/types';
import { cn } from '@/lib/utils';

/* ─── Demo notifications (hard-coded for demo) ──────────────────────────── */
const DEMO_NOTIFICATIONS: Notification[] = [
  {
    id: '1',
    userId: '',
    title: 'Emergency Surgery Requested',
    message: 'CABG procedure for patient P-1001 requires immediate scheduling in OR-1.',
    type: 'EMERGENCY',
    isRead: false,
    createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
  },
  {
    id: '2',
    userId: '',
    title: 'Equipment Sterilization Complete',
    message: 'Laparoscopic Tower in OR-2 has completed sterilization cycle.',
    type: 'SUCCESS',
    isRead: false,
    createdAt: new Date(Date.now() - 15 * 60_000).toISOString(),
  },
  {
    id: '3',
    userId: '',
    title: 'Schedule Conflict Detected',
    message: 'OR-3 has overlapping bookings between 14:00-16:00 today.',
    type: 'WARNING',
    isRead: false,
    createdAt: new Date(Date.now() - 30 * 60_000).toISOString(),
  },
  {
    id: '4',
    userId: '',
    title: 'Staff Shift Change',
    message: 'Dr. Chen is now off-duty. Pending surgeries need reassignment.',
    type: 'INFO',
    isRead: true,
    createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
  },
];

const typeIcon: Record<Notification['type'], typeof AlertCircle> = {
  EMERGENCY: AlertCircle,
  WARNING: AlertTriangle,
  INFO: Info,
  SUCCESS: CheckCircle,
};

const typeColor: Record<Notification['type'], string> = {
  EMERGENCY: 'text-red-500',
  WARNING: 'text-amber-500',
  INFO: 'text-blue-500',
  SUCCESS: 'text-emerald-500',
};

const typeBg: Record<Notification['type'], string> = {
  EMERGENCY: 'bg-red-50 border-red-100',
  WARNING: 'bg-amber-50 border-amber-100',
  INFO: 'bg-blue-50 border-blue-100',
  SUCCESS: 'bg-emerald-50 border-emerald-100',
};

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function NotificationCenter() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState(DEMO_NOTIFICATIONS);
  const panelRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const hasEmergency = notifications.some((n) => !n.isRead && n.type === 'EMERGENCY');

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen]);

  const markAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    );
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  if (!user) return null;

  return (
    <div className="relative" ref={panelRef}>
      {/* ── Bell button ─────────────────────────────────────────────────── */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'relative rounded-lg p-2 transition',
          hasEmergency
            ? 'animate-pulse text-red-500 hover:bg-red-50'
            : 'text-slate-500 hover:bg-slate-100',
        )}
      >
        {hasEmergency ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {/* ── Slide-over panel ────────────────────────────────────────────── */}
      {isOpen && (
        <div className="absolute right-0 top-12 z-50 w-96 rounded-xl border border-slate-200 bg-white shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h3 className="text-sm font-semibold text-slate-900">Notifications</h3>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-600 transition hover:bg-blue-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Read All
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 && (
              <p className="p-8 text-center text-sm text-slate-400">
                No notifications
              </p>
            )}
            {notifications.map((n) => {
              const Icon = typeIcon[n.type];
              return (
                <div
                  key={n.id}
                  className={cn(
                    'flex gap-3 border-b border-slate-50 px-4 py-3 transition',
                    n.isRead ? 'bg-white' : typeBg[n.type],
                  )}
                >
                  <Icon
                    className={cn('mt-0.5 h-5 w-5 shrink-0', typeColor[n.type])}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'text-sm leading-snug',
                        n.isRead
                          ? 'text-slate-500'
                          : 'font-medium text-slate-900',
                      )}
                    >
                      {n.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400 line-clamp-2">
                      {n.message}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {timeAgo(n.createdAt)}
                    </p>
                  </div>
                  {!n.isRead && (
                    <button
                      onClick={() => markAsRead(n.id)}
                      title="Mark as read"
                      className="mt-0.5 shrink-0 rounded-md p-1 text-slate-300 transition hover:bg-white hover:text-blue-500"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
