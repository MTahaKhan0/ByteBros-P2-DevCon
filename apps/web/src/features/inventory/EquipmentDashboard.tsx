'use client';

import { useState, useEffect } from 'react';
import { useAuth, RoleGuard } from '@/features/auth';
import {
  useEquipment,
  useCreateEquipment,
  useUpdateSterilization,
} from '@/features/inventory/useEquipment';
import { cn } from '@/lib/utils';
import type { Equipment, SterilizationStatus } from '@/lib/types';
import {
  Plus,
  Search,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  Clock,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Package,
} from 'lucide-react';

/* ─── Sterilization config ──────────────────────────────────────────────── */
const sterilizationConfig: Record<
  SterilizationStatus,
  { label: string; color: string; bg: string; icon: typeof Clock }
> = {
  STERILE: {
    label: 'Sterile',
    color: 'text-emerald-600',
    bg: 'bg-emerald-50 border-emerald-200',
    icon: CheckCircle2,
  },
  STERILIZING: {
    label: 'Sterilizing…',
    color: 'text-blue-600',
    bg: 'bg-blue-50 border-blue-200',
    icon: RefreshCw,
  },
  CONTAMINATED: {
    label: 'Contaminated',
    color: 'text-red-600',
    bg: 'bg-red-50 border-red-200',
    icon: AlertTriangle,
  },
  UNKNOWN: {
    label: 'Unknown',
    color: 'text-slate-500',
    bg: 'bg-slate-50 border-slate-200',
    icon: Package,
  },
};

/* ─── Countdown timer for sterilizing items ──────────────────────────────── */
function SterilizationTimer({ startedAt }: { startedAt: string | null }) {
  const [elapsed, setElapsed] = useState(0);
  const CYCLE_DURATION = 45 * 60; // 45 min typical cycle

  useEffect(() => {
    if (!startedAt) return;
    const start = new Date(startedAt).getTime();
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  const remaining = Math.max(CYCLE_DURATION - elapsed, 0);
  const progress = Math.min((elapsed / CYCLE_DURATION) * 100, 100);
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;

  return (
    <div className="mt-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-blue-600 font-medium">
          {mins}:{secs.toString().padStart(2, '0')} remaining
        </span>
        <span className="text-slate-400">{Math.round(progress)}%</span>
      </div>
      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-blue-100">
        <div
          className="h-full rounded-full bg-blue-500 transition-all duration-1000"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

/* ─── Equipment Card ─────────────────────────────────────────────────────── */
function EquipmentCard({ item }: { item: Equipment }) {
  const { hasRole } = useAuth();
  const updateSterilization = useUpdateSterilization();
  const config = sterilizationConfig[item.sterilizationStatus] || sterilizationConfig.UNKNOWN;
  const Icon = config.icon;

  const canUpdateSterilization = hasRole('HOSPITAL_ADMIN', 'OR_MANAGER', 'NURSE');

  const nextStatuses: { label: string; value: SterilizationStatus }[] = (() => {
    switch (item.sterilizationStatus) {
      case 'CONTAMINATED':
        return [{ label: 'Start Sterilizing', value: 'STERILIZING' }];
      case 'STERILIZING':
        return [
          { label: 'Mark Sterile', value: 'STERILE' },
          { label: 'Mark Contaminated', value: 'CONTAMINATED' },
        ];
      case 'STERILE':
        return [{ label: 'Mark Contaminated', value: 'CONTAMINATED' }];
      default:
        return [
          { label: 'Mark Sterile', value: 'STERILE' },
          { label: 'Start Sterilizing', value: 'STERILIZING' },
          { label: 'Mark Contaminated', value: 'CONTAMINATED' },
        ];
    }
  })();

  return (
    <div
      className={cn(
        'rounded-xl border p-4 transition hover:shadow-md',
        config.bg,
      )}
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-800">{item.name}</p>
          <p className="mt-0.5 text-xs text-slate-500">{item.type}</p>
        </div>
        <div className={cn('flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', config.color)}>
          <Icon className={cn('h-3.5 w-3.5', item.sterilizationStatus === 'STERILIZING' && 'animate-spin')} />
          {config.label}
        </div>
      </div>

      {/* Sterilization timer */}
      {item.sterilizationStatus === 'STERILIZING' && (
        <SterilizationTimer startedAt={item.lastSterilizedAt} />
      )}

      {/* Equipment details */}
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <span className="text-slate-400">Serial #</span>
        <span className="font-mono text-slate-600">{item.serialNumber}</span>
        <span className="text-slate-400">Location</span>
        <span className="text-slate-600">{item.location || '—'}</span>
        <span className="text-slate-400">Available</span>
        <span className={item.isAvailable ? 'text-emerald-600' : 'text-red-500'}>
          {item.isAvailable ? 'Yes' : 'No'}
        </span>
      </div>

      {/* State machine actions */}
      {canUpdateSterilization && nextStatuses.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {nextStatuses.map((s) => (
            <button
              key={s.value}
              onClick={() =>
                updateSterilization.mutate({ id: item.id, status: s.value })
              }
              disabled={updateSterilization.isPending}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-50',
                s.value === 'STERILE'
                  ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                  : s.value === 'STERILIZING'
                    ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                    : 'bg-red-100 text-red-700 hover:bg-red-200',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Create Equipment Modal ─────────────────────────────────────────────── */
function CreateEquipmentModal({ onClose }: { onClose: () => void }) {
  const createEquipment = useCreateEquipment();
  const [form, setForm] = useState({
    name: '',
    type: '',
    serialNumber: '',
    location: '',
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createEquipment.mutateAsync(form);
      onClose();
    } catch {
      /* handled */
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
      >
        <h3 className="mb-4 text-lg font-bold text-slate-900">
          Add New Equipment
        </h3>
        {['name', 'type', 'serialNumber', 'location'].map((field) => (
          <div key={field} className="mb-3">
            <label className="mb-1 block text-sm font-medium capitalize text-slate-700">
              {field === 'serialNumber' ? 'Serial Number' : field}
            </label>
            <input
              required={field !== 'location'}
              value={(form as any)[field]}
              onChange={(e) =>
                setForm((f) => ({ ...f, [field]: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        ))}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createEquipment.isPending}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {createEquipment.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            Add Equipment
          </button>
        </div>
      </form>
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────────────────────────── */
export function EquipmentDashboard() {
  const { data: equipment = [], isLoading } = useEquipment();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showCreate, setShowCreate] = useState(false);

  const filtered = equipment.filter((eq) => {
    if (
      statusFilter !== 'ALL' &&
      eq.sterilizationStatus !== statusFilter
    )
      return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        eq.name.toLowerCase().includes(q) ||
        eq.serialNumber.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Stats
  const sterile = equipment.filter((e) => e.sterilizationStatus === 'STERILE').length;
  const sterilizing = equipment.filter((e) => e.sterilizationStatus === 'STERILIZING').length;
  const contaminated = equipment.filter((e) => e.sterilizationStatus === 'CONTAMINATED').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Equipment Inventory
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track equipment availability and sterilization status
          </p>
        </div>

        <RoleGuard allowed={['HOSPITAL_ADMIN', 'OR_MANAGER']}>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add Equipment
          </button>
        </RoleGuard>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Total', value: equipment.length, color: 'text-slate-700', bg: 'bg-white' },
          { label: 'Sterile', value: sterile, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Sterilizing', value: sterilizing, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Contaminated', value: contaminated, color: 'text-red-600', bg: 'bg-red-50' },
        ].map((s) => (
          <div
            key={s.label}
            className={cn('rounded-xl border border-slate-200 p-4', s.bg)}
          >
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {s.label}
            </p>
            <p className={cn('mt-1 text-2xl font-bold', s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search equipment…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-10 pr-4 text-sm placeholder-slate-400 focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {['ALL', 'STERILE', 'STERILIZING', 'CONTAMINATED', 'UNKNOWN'].map(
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
                {s === 'ALL' ? 'All' : s}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-16 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm text-slate-400">No equipment found</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((eq) => (
            <EquipmentCard key={eq.id} item={eq} />
          ))}
        </div>
      )}

      {showCreate && (
        <CreateEquipmentModal onClose={() => setShowCreate(false)} />
      )}
    </div>
  );
}
