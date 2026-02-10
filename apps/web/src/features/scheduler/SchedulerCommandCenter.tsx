'use client';

import { useState, useMemo } from 'react';
import { format, addDays, subDays } from 'date-fns';
import { useAuth, RoleGuard } from '@/features/auth';
import { useDailySchedule, useAutoSchedule } from '@/features/scheduler/useScheduler';
import { useUpdateSurgeryStatus } from '@/features/surgeries/useSurgeries';
import { useOperatingRooms } from '@/features/inventory/useOperatingRooms';
import { cn } from '@/lib/utils';
import type { ScheduleEntry, Priority, SurgeryStatus } from '@/lib/types';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Zap,
  Loader2,
  Clock,
  Play,
  CheckCircle2,
  XCircle,
  MoreVertical,
  AlertCircle,
} from 'lucide-react';

/* ─── Helpers ────────────────────────────────────────────────────────────── */
const priorityStyle: Record<Priority, { bg: string; border: string; badge: string }> = {
  EMERGENCY: { bg: 'bg-red-50', border: 'border-l-red-500', badge: 'bg-red-100 text-red-700' },
  URGENT: { bg: 'bg-amber-50', border: 'border-l-amber-500', badge: 'bg-amber-100 text-amber-700' },
  ELECTIVE: { bg: 'bg-emerald-50', border: 'border-l-emerald-500', badge: 'bg-emerald-100 text-emerald-700' },
};

const statusIcon: Record<SurgeryStatus, typeof Clock> = {
  REQUESTED: AlertCircle,
  SCHEDULED: Clock,
  IN_PROGRESS: Play,
  COMPLETED: CheckCircle2,
  CANCELLED: XCircle,
};

const statusColor: Record<SurgeryStatus, string> = {
  REQUESTED: 'text-slate-500',
  SCHEDULED: 'text-blue-500',
  IN_PROGRESS: 'text-amber-500',
  COMPLETED: 'text-emerald-500',
  CANCELLED: 'text-red-400',
};

/* ─── Time lane helpers ──────────────────────────────────────────────────── */
const HOURS = Array.from({ length: 14 }, (_, i) => i + 6); // 06:00 – 19:00

function getTimePosition(iso: string) {
  const d = new Date(iso);
  const hours = d.getHours() + d.getMinutes() / 60;
  return ((hours - 6) / 14) * 100; // percentage of 6-20 range
}

function getTimeWidth(start: string, end: string) {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  const durationHours = (e - s) / 3_600_000;
  return (durationHours / 14) * 100;
}

/* ─── Quick Action Menu ─────────────────────────────────────────────────── */
function QuickActions({
  entry,
  onStatusChange,
  isUpdating,
}: {
  entry: ScheduleEntry;
  onStatusChange: (id: string, status: string) => void;
  isUpdating: boolean;
}) {
  const [open, setOpen] = useState(false);

  const actions = [
    { label: 'Mark In Progress', status: 'IN_PROGRESS', icon: Play, show: entry.status === 'SCHEDULED' },
    { label: 'Mark Completed', status: 'COMPLETED', icon: CheckCircle2, show: entry.status === 'IN_PROGRESS' },
    { label: 'Cancel', status: 'CANCELLED', icon: XCircle, show: entry.status !== 'COMPLETED' && entry.status !== 'CANCELLED' },
  ].filter((a) => a.show);

  if (actions.length === 0) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="rounded p-1 text-slate-400 hover:bg-white/80 hover:text-slate-700"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute right-0 top-7 z-20 min-w-[160px] rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {actions.map((a) => (
            <button
              key={a.status}
              disabled={isUpdating}
              onClick={() => {
                onStatusChange(entry.id, a.status);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <a.icon className="h-4 w-4" />
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────────────────────────── */
export function SchedulerCommandCenter() {
  const { hasRole } = useAuth();
  const [selectedDate, setSelectedDate] = useState(
    format(new Date(), 'yyyy-MM-dd'),
  );

  const { data: schedule = [], isLoading, error } = useDailySchedule(selectedDate);
  const { data: rooms = [] } = useOperatingRooms();
  const autoSchedule = useAutoSchedule();
  const updateStatus = useUpdateSurgeryStatus();

  const isManager = hasRole('HOSPITAL_ADMIN', 'OR_MANAGER');

  // Group entries by operating room
  const grouped = useMemo(() => {
    const map = new Map<string, ScheduleEntry[]>();
    // Init all rooms
    rooms.forEach((r) => map.set(r.id, []));
    schedule.forEach((e) => {
      if (e.operatingRoom) {
        const list = map.get(e.operatingRoom.id) || [];
        list.push(e);
        map.set(e.operatingRoom.id, list);
      }
    });
    return map;
  }, [schedule, rooms]);

  // Stats
  const totalSurgeries = schedule.length;
  const inProgress = schedule.filter((s) => s.status === 'IN_PROGRESS').length;
  const completed = schedule.filter((s) => s.status === 'COMPLETED').length;

  const handleStatusChange = (id: string, status: string) => {
    updateStatus.mutate({ id, status });
  };

  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Scheduler Command Center
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time operating room schedule and management
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Date nav */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            <button
              onClick={() =>
                setSelectedDate(format(subDays(new Date(selectedDate), 1), 'yyyy-MM-dd'))
              }
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 px-3 text-sm font-medium text-slate-700">
              <Calendar className="h-4 w-4 text-slate-400" />
              {format(new Date(selectedDate), 'EEE, MMM d yyyy')}
            </div>
            <button
              onClick={() =>
                setSelectedDate(format(addDays(new Date(selectedDate), 1), 'yyyy-MM-dd'))
              }
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            onClick={() =>
              setSelectedDate(format(new Date(), 'yyyy-MM-dd'))
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Today
          </button>

          {/* Auto-Schedule button (ADMIN/OR_MANAGER only) */}
          <RoleGuard allowed={['HOSPITAL_ADMIN', 'OR_MANAGER']}>
            <button
              onClick={() => autoSchedule.mutate()}
              disabled={autoSchedule.isPending}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              {autoSchedule.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Zap className="h-4 w-4" />
              )}
              Auto-Schedule All
            </button>
          </RoleGuard>
        </div>
      </div>

      {/* ── Stats cards ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Total Surgeries', value: totalSurgeries, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'In Progress', value: inProgress, color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: 'Completed', value: completed, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Operating Rooms', value: rooms.length, color: 'text-purple-600', bg: 'bg-purple-50' },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {s.label}
            </p>
            <p className={cn('mt-1 text-2xl font-bold', s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* ── Gantt-style timeline ─────────────────────────────────────────── */}
      <div className="rounded-xl border border-slate-200 bg-white">
        {/* Time header */}
        <div className="flex border-b border-slate-100">
          <div className="w-40 shrink-0 border-r border-slate-100 px-4 py-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Room
            </span>
          </div>
          <div className="relative flex-1">
            <div className="flex">
              {HOURS.map((h) => (
                <div
                  key={h}
                  className="flex-1 border-r border-slate-50 px-1 py-3 text-center text-[10px] font-medium text-slate-400"
                >
                  {h.toString().padStart(2, '0')}:00
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Room rows */}
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
            <span className="ml-2 text-sm text-slate-500">
              Loading schedule…
            </span>
          </div>
        ) : rooms.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            No operating rooms found
          </div>
        ) : (
          rooms.map((room) => {
            const entries = grouped.get(room.id) || [];
            return (
              <div
                key={room.id}
                className="flex border-b border-slate-50 last:border-b-0"
              >
                {/* Room label */}
                <div className="flex w-40 shrink-0 items-center border-r border-slate-100 px-4 py-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {room.roomNumber}
                    </p>
                    <p className="text-[10px] text-slate-400">{room.type}</p>
                    <span
                      className={cn(
                        'mt-1 inline-block rounded-full px-1.5 py-0.5 text-[9px] font-semibold',
                        room.isAvailable
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700',
                      )}
                    >
                      {room.isAvailable ? 'Available' : room.status}
                    </span>
                  </div>
                </div>

                {/* Timeline area */}
                <div className="relative min-h-[72px] flex-1">
                  {/* Grid lines */}
                  <div className="absolute inset-0 flex">
                    {HOURS.map((h) => (
                      <div
                        key={h}
                        className="flex-1 border-r border-slate-50"
                      />
                    ))}
                  </div>

                  {/* Surgery blocks */}
                  {entries.map((entry) => {
                    if (!entry.scheduledStart || !entry.scheduledEnd) return null;
                    const left = getTimePosition(entry.scheduledStart);
                    const width = getTimeWidth(
                      entry.scheduledStart,
                      entry.scheduledEnd,
                    );
                    const p = priorityStyle[entry.priority];
                    const StatusIcon = statusIcon[entry.status];

                    return (
                      <div
                        key={entry.id}
                        className={cn(
                          'absolute top-2 bottom-2 rounded-lg border-l-4 px-2 py-1 shadow-sm',
                          p.bg,
                          p.border,
                        )}
                        style={{
                          left: `${Math.max(left, 0)}%`,
                          width: `${Math.max(width, 3)}%`,
                        }}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <div className="min-w-0 flex-1 overflow-hidden">
                            <p className="truncate text-xs font-semibold text-slate-800">
                              {entry.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1">
                              <StatusIcon
                                className={cn(
                                  'h-3 w-3',
                                  statusColor[entry.status],
                                )}
                              />
                              <span className="text-[10px] text-slate-500">
                                {format(
                                  new Date(entry.scheduledStart),
                                  'HH:mm',
                                )}
                                –
                                {format(
                                  new Date(entry.scheduledEnd),
                                  'HH:mm',
                                )}
                              </span>
                            </div>
                          </div>
                          {/* Quick actions for managers */}
                          {isManager && (
                            <QuickActions
                              entry={entry}
                              onStatusChange={handleStatusChange}
                              isUpdating={updateStatus.isPending}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Empty state */}
                  {entries.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-[10px] text-slate-300">
                        No scheduled surgeries
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ── List view below timeline ─────────────────────────────────────── */}
      {schedule.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-700">
              Surgery Details
            </h2>
          </div>
          <div className="divide-y divide-slate-50">
            {schedule.map((entry) => {
              const p = priorityStyle[entry.priority];
              const StatusIcon = statusIcon[entry.status];
              return (
                <div
                  key={entry.id}
                  className="flex items-center gap-4 px-4 py-3"
                >
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase',
                      p.badge,
                    )}
                  >
                    {entry.priority}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800">
                      {entry.title}
                    </p>
                    <p className="text-xs text-slate-400">
                      {entry.operatingRoom?.roomNumber || 'Unassigned'} ·{' '}
                      {entry.estimatedDuration}min
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusIcon
                      className={cn('h-4 w-4', statusColor[entry.status])}
                    />
                    <span className="text-xs font-medium text-slate-600">
                      {entry.status.replace('_', ' ')}
                    </span>
                  </div>
                  {entry.scheduledStart && (
                    <span className="text-xs text-slate-400">
                      {format(new Date(entry.scheduledStart), 'HH:mm')}
                    </span>
                  )}
                  {isManager && (
                    <QuickActions
                      entry={entry}
                      onStatusChange={handleStatusChange}
                      isUpdating={updateStatus.isPending}
                    />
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
