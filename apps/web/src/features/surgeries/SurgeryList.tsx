'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { useAuth, RoleGuard } from '@/features/auth';
import {
  useSurgeries,
  useUpdateSurgeryStatus,
  useCancelSurgery,
} from '@/features/surgeries/useSurgeries';
import { cn } from '@/lib/utils';
import type { SurgeryRequest, Priority, SurgeryStatus } from '@/lib/types';
import {
  Plus,
  Search,
  Loader2,
  Clock,
  Play,
  CheckCircle2,
  XCircle,
  AlertCircle,
  MoreVertical,
  Eye,
  ChevronDown,
} from 'lucide-react';

/* ─── Styles ──────────────────────────────────────────────────────────────── */
const priorityBadge: Record<Priority, string> = {
  EMERGENCY: 'bg-red-100 text-red-700 border-red-200',
  URGENT: 'bg-amber-100 text-amber-700 border-amber-200',
  ELECTIVE: 'bg-emerald-100 text-emerald-700 border-emerald-200',
};

const statusBadge: Record<SurgeryStatus, string> = {
  REQUESTED: 'bg-slate-100 text-slate-600',
  SCHEDULED: 'bg-blue-100 text-blue-600',
  IN_PROGRESS: 'bg-amber-100 text-amber-600',
  COMPLETED: 'bg-emerald-100 text-emerald-600',
  CANCELLED: 'bg-red-100 text-red-600',
};

const statusIcon: Record<SurgeryStatus, typeof Clock> = {
  REQUESTED: AlertCircle,
  SCHEDULED: Clock,
  IN_PROGRESS: Play,
  COMPLETED: CheckCircle2,
  CANCELLED: XCircle,
};

/* ─── Actions dropdown ────────────────────────────────────────────────────── */
function SurgeryActions({
  surgery,
  onStatusChange,
  onCancel,
  isPending,
}: {
  surgery: SurgeryRequest;
  onStatusChange: (id: string, status: string) => void;
  onCancel: (id: string) => void;
  isPending: boolean;
}) {
  const [open, setOpen] = useState(false);

  const actions = [
    { label: 'Start Surgery', status: 'IN_PROGRESS', show: surgery.status === 'SCHEDULED' },
    { label: 'Mark Completed', status: 'COMPLETED', show: surgery.status === 'IN_PROGRESS' },
    { label: 'Cancel Surgery', status: 'CANCEL', show: !['COMPLETED', 'CANCELLED'].includes(surgery.status) },
  ].filter((a) => a.show);

  if (actions.length === 0) return null;

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
        <MoreVertical className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute right-0 top-8 z-20 min-w-[160px] rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {actions.map((a) => (
            <button
              key={a.status}
              disabled={isPending}
              onClick={() => {
                if (a.status === 'CANCEL') onCancel(surgery.id);
                else onStatusChange(surgery.id, a.status);
                setOpen(false);
              }}
              className={cn(
                'flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50 disabled:opacity-50',
                a.status === 'CANCEL' ? 'text-red-600' : 'text-slate-700',
              )}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── SurgeryList ─────────────────────────────────────────────────────────── */
export function SurgeryList({
  onCreateNew,
}: {
  onCreateNew: () => void;
}) {
  const { hasRole } = useAuth();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const { data: surgeries = [], isLoading } = useSurgeries();
  const updateStatus = useUpdateSurgeryStatus();
  const cancelSurgery = useCancelSurgery();

  const isManager = hasRole('HOSPITAL_ADMIN', 'OR_MANAGER');
  const canCreate = hasRole('HOSPITAL_ADMIN', 'OR_MANAGER', 'SURGEON');

  const filtered = surgeries.filter((s) => {
    if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        s.title.toLowerCase().includes(q) ||
        s.description?.toLowerCase().includes(q) ||
        s.patient?.lastName?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Surgery Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage surgery requests, track status, and coordinate scheduling
          </p>
        </div>

        {canCreate && (
          <button
            onClick={onCreateNew}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            New Surgery Request
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search surgeries…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-10 pr-4 text-sm placeholder-slate-400 focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {['ALL', 'REQUESTED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map(
            (s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition',
                  statusFilter === s
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-500 hover:text-slate-700',
                )}
              >
                {s === 'ALL' ? 'All' : s.replace('_', ' ')}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-400">No surgeries found</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Surgery
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Priority
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  OR / Time
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Duration
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.map((s) => {
                const SIcon = statusIcon[s.status];
                return (
                  <tr key={s.id} className="transition hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{s.title}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {s.patient
                          ? `${s.patient.firstName} ${s.patient.lastName}`
                          : s.id.slice(0, 8)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase',
                          priorityBadge[s.priority],
                        )}
                      >
                        {s.priority}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <SIcon className={cn('h-4 w-4', statusBadge[s.status].split(' ')[1])} />
                        <span
                          className={cn(
                            'inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold',
                            statusBadge[s.status],
                          )}
                        >
                          {s.status.replace('_', ' ')}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {s.operatingRoom?.roomNumber || '—'}
                      {s.scheduledStart && (
                        <>
                          <br />
                          {format(new Date(s.scheduledStart), 'MMM d, HH:mm')}
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-medium text-slate-600">
                        {s.estimatedDuration} min
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isManager && (
                        <SurgeryActions
                          surgery={s}
                          onStatusChange={(id, status) =>
                            updateStatus.mutate({ id, status })
                          }
                          onCancel={(id) =>
                            cancelSurgery.mutate({
                              id,
                              reason: 'Cancelled by manager',
                            })
                          }
                          isPending={
                            updateStatus.isPending || cancelSurgery.isPending
                          }
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
