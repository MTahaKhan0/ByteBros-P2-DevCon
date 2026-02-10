'use client';

import { useState } from 'react';
import { useCreateSurgery } from '@/features/surgeries/useSurgeries';
import { useAvailableEquipment } from '@/features/inventory/useEquipment';
import { useOperatingRooms } from '@/features/inventory/useOperatingRooms';
import type { Priority } from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  AlertTriangle,
  Loader2,
  Stethoscope,
  Calendar,
  PackageCheck,
  CheckCircle2,
} from 'lucide-react';

/* ─── Form state ──────────────────────────────────────────────────────────── */
interface SurgeryFormData {
  title: string;
  description: string;
  priority: Priority;
  patientId: string;
  operatingRoomId: string;
  estimatedDuration: number;
  scheduledStart: string;
  equipmentIds: string[];
  notes: string;
}

const INITIAL: SurgeryFormData = {
  title: '',
  description: '',
  priority: 'ELECTIVE',
  patientId: '',
  operatingRoomId: '',
  estimatedDuration: 60,
  scheduledStart: '',
  equipmentIds: [],
  notes: '',
};

const STEPS = [
  { label: 'Details', icon: Stethoscope },
  { label: 'Schedule', icon: Calendar },
  { label: 'Equipment', icon: PackageCheck },
  { label: 'Review', icon: CheckCircle2 },
];

/* ─── SurgeryRequestForm ──────────────────────────────────────────────────── */
export function SurgeryRequestForm({
  onClose,
}: {
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<SurgeryFormData>(INITIAL);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const createSurgery = useCreateSurgery();
  const { data: equipment = [] } = useAvailableEquipment();
  const { data: rooms = [] } = useOperatingRooms();

  const set = <K extends keyof SurgeryFormData>(
    key: K,
    value: SurgeryFormData[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  /* ── Validation ─────────────────────────────────────────────────────── */
  const validateStep = (s: number) => {
    const e: Record<string, string> = {};
    switch (s) {
      case 0:
        if (!form.title) e.title = 'Surgery title is required';
        if (!form.estimatedDuration || form.estimatedDuration < 15)
          e.estimatedDuration = 'Min 15 minutes';
        break;
      case 1:
        if (!form.operatingRoomId) e.operatingRoomId = 'Select an operating room';
        break;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (validateStep(step)) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };
  const prev = () => setStep((s) => Math.max(s - 1, 0));

  const submit = async () => {
    try {
      await createSurgery.mutateAsync({
        title: form.title,
        description: form.description,
        priority: form.priority,
        patientId: form.patientId || undefined,
        operatingRoomId: form.operatingRoomId || undefined,
        estimatedDuration: form.estimatedDuration,
        scheduledStart: form.scheduledStart || undefined,
        notes: form.notes,
      });
      onClose();
    } catch {
      /* error handled by mutation */
    }
  };

  /* ── Check for conflicts ─────────────────────────────────────────── */
  const selectedRoom = rooms.find((r) => r.id === form.operatingRoomId);
  const hasConflict = !!(selectedRoom && !selectedRoom.isAvailable);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
        {/* ── Header ───────────────────────────────────────────────────── */}
        <div className="border-b border-slate-100 px-6 py-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              New Surgery Request
            </h2>
            <button
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            >
              ✕
            </button>
          </div>

          {/* Step indicators */}
          <div className="mt-4 flex items-center gap-2">
            {STEPS.map((s, i) => (
              <div key={s.label} className="flex items-center gap-2">
                <div
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition',
                    i < step
                      ? 'bg-emerald-500 text-white'
                      : i === step
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-400',
                  )}
                >
                  {i < step ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <s.icon className="h-4 w-4" />
                  )}
                </div>
                <span
                  className={cn(
                    'text-xs font-medium',
                    i === step ? 'text-blue-600' : 'text-slate-400',
                  )}
                >
                  {s.label}
                </span>
                {i < STEPS.length - 1 && (
                  <div className="h-px w-8 bg-slate-200" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* ── Step content ─────────────────────────────────────────────── */}
        <div className="min-h-[320px] px-6 py-6">
          {/* Step 0: Details */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Surgery Title *
                </label>
                <input
                  value={form.title}
                  onChange={(e) => set('title', e.target.value)}
                  placeholder="e.g. Laparoscopic Cholecystectomy"
                  className={cn(
                    'w-full rounded-lg border px-4 py-2.5 text-sm transition focus:outline-none focus:ring-2',
                    errors.title
                      ? 'border-red-300 focus:ring-red-200'
                      : 'border-slate-300 focus:border-blue-300 focus:ring-blue-100',
                  )}
                />
                {errors.title && (
                  <p className="mt-1 text-xs text-red-500">{errors.title}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  rows={3}
                  placeholder="Brief surgical plan…"
                  className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Priority *
                  </label>
                  <div className="flex gap-2">
                    {(['EMERGENCY', 'URGENT', 'ELECTIVE'] as Priority[]).map(
                      (p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => set('priority', p)}
                          className={cn(
                            'flex-1 rounded-lg border px-3 py-2 text-xs font-semibold transition',
                            form.priority === p
                              ? p === 'EMERGENCY'
                                ? 'border-red-300 bg-red-50 text-red-700'
                                : p === 'URGENT'
                                  ? 'border-amber-300 bg-amber-50 text-amber-700'
                                  : 'border-emerald-300 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 text-slate-500 hover:bg-slate-50',
                          )}
                        >
                          {p}
                        </button>
                      ),
                    )}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Estimated Duration (min) *
                  </label>
                  <input
                    type="number"
                    min={15}
                    step={15}
                    value={form.estimatedDuration}
                    onChange={(e) =>
                      set('estimatedDuration', parseInt(e.target.value) || 60)
                    }
                    className={cn(
                      'w-full rounded-lg border px-4 py-2.5 text-sm focus:outline-none focus:ring-2',
                      errors.estimatedDuration
                        ? 'border-red-300 focus:ring-red-200'
                        : 'border-slate-300 focus:border-blue-300 focus:ring-blue-100',
                    )}
                  />
                  {errors.estimatedDuration && (
                    <p className="mt-1 text-xs text-red-500">
                      {errors.estimatedDuration}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Step 1: Schedule / Room */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Operating Room *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {rooms.map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => set('operatingRoomId', room.id)}
                      className={cn(
                        'rounded-lg border p-3 text-left transition',
                        form.operatingRoomId === room.id
                          ? 'border-blue-400 bg-blue-50 ring-2 ring-blue-200'
                          : 'border-slate-200 hover:border-slate-300',
                      )}
                    >
                      <p className="text-sm font-semibold text-slate-800">
                        {room.roomNumber}
                      </p>
                      <p className="text-xs text-slate-500">{room.type}</p>
                      <span
                        className={cn(
                          'mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold',
                          room.isAvailable
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-red-100 text-red-700',
                        )}
                      >
                        {room.isAvailable ? 'Available' : room.status}
                      </span>
                    </button>
                  ))}
                </div>
                {errors.operatingRoomId && (
                  <p className="mt-1 text-xs text-red-500">
                    {errors.operatingRoomId}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Preferred Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={form.scheduledStart}
                  onChange={(e) => set('scheduledStart', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* Conflict Preview */}
              {hasConflict && (
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                  <div>
                    <p className="text-sm font-medium text-amber-800">
                      Schedule Conflict
                    </p>
                    <p className="mt-0.5 text-xs text-amber-600">
                      {selectedRoom?.roomNumber} is currently{' '}
                      {selectedRoom?.status}. Proceeding may create a scheduling
                      overlap.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Equipment */}
          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm text-slate-500">
                Select required equipment from available inventory.
              </p>
              {equipment.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-400">
                  No available equipment found
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {equipment.map((eq) => {
                    const selected = form.equipmentIds.includes(eq.id);
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() =>
                          set(
                            'equipmentIds',
                            selected
                              ? form.equipmentIds.filter((x) => x !== eq.id)
                              : [...form.equipmentIds, eq.id],
                          )
                        }
                        className={cn(
                          'rounded-lg border p-3 text-left transition',
                          selected
                            ? 'border-blue-400 bg-blue-50 ring-2 ring-blue-200'
                            : 'border-slate-200 hover:border-slate-300',
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold text-slate-800">
                            {eq.name}
                          </p>
                          {selected && (
                            <CheckCircle2 className="h-4 w-4 text-blue-500" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500">{eq.type}</p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          S/N: {eq.serialNumber}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Additional Notes
                </label>
                <textarea
                  value={form.notes}
                  onChange={(e) => set('notes', e.target.value)}
                  rows={2}
                  placeholder="Special instructions, allergies, prep notes…"
                  className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>
          )}

          {/* Step 3: Review */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <h3 className="mb-3 font-semibold text-slate-800">
                  Surgery Summary
                </h3>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                  <dt className="text-slate-500">Title</dt>
                  <dd className="font-medium text-slate-800">{form.title}</dd>
                  <dt className="text-slate-500">Priority</dt>
                  <dd>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        form.priority === 'EMERGENCY'
                          ? 'bg-red-100 text-red-700'
                          : form.priority === 'URGENT'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-emerald-100 text-emerald-700',
                      )}
                    >
                      {form.priority}
                    </span>
                  </dd>
                  <dt className="text-slate-500">Duration</dt>
                  <dd className="font-medium text-slate-800">
                    {form.estimatedDuration} min
                  </dd>
                  <dt className="text-slate-500">Operating Room</dt>
                  <dd className="font-medium text-slate-800">
                    {selectedRoom?.roomNumber || '—'}
                  </dd>
                  <dt className="text-slate-500">Equipment</dt>
                  <dd className="font-medium text-slate-800">
                    {form.equipmentIds.length} items selected
                  </dd>
                  {form.scheduledStart && (
                    <>
                      <dt className="text-slate-500">Scheduled</dt>
                      <dd className="font-medium text-slate-800">
                        {form.scheduledStart}
                      </dd>
                    </>
                  )}
                </dl>
                {form.description && (
                  <p className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-500">
                    {form.description}
                  </p>
                )}
              </div>

              {createSurgery.isError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  Failed to create surgery. Please try again.
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Footer ──────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4">
          <button
            onClick={step === 0 ? onClose : prev}
            className="flex items-center gap-1 rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
            {step === 0 ? 'Cancel' : 'Back'}
          </button>

          {step < STEPS.length - 1 ? (
            <button
              onClick={next}
              className="flex items-center gap-1 rounded-lg bg-blue-600 px-6 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={submit}
              disabled={createSurgery.isPending}
              className="flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {createSurgery.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Submit Request
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
