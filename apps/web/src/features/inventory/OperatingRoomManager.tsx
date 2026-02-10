'use client';

import { useState } from 'react';
import { RoleGuard, useAuth } from '@/features/auth';
import {
  useOperatingRooms,
  useCreateOperatingRoom,
  useUpdateOperatingRoom,
  useDeleteOperatingRoom,
} from '@/features/inventory/useOperatingRooms';
import { cn } from '@/lib/utils';
import type { OperatingRoom, RoomStatus } from '@/lib/types';
import {
  Plus,
  Trash2,
  Edit3,
  Loader2,
  DoorOpen,
  CheckCircle2,
  AlertTriangle,
  Wrench,
  Sparkles,
  X,
} from 'lucide-react';

/* ─── Status config ──────────────────────────────────────────────────────── */
const statusConfig: Record<
  RoomStatus,
  { label: string; icon: typeof CheckCircle2; color: string; bg: string }
> = {
  AVAILABLE: {
    label: 'Available',
    icon: CheckCircle2,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50 border-emerald-200',
  },
  OCCUPIED: {
    label: 'Occupied',
    icon: AlertTriangle,
    color: 'text-amber-600',
    bg: 'bg-amber-50 border-amber-200',
  },
  MAINTENANCE: {
    label: 'Maintenance',
    icon: Wrench,
    color: 'text-red-600',
    bg: 'bg-red-50 border-red-200',
  },
  CLEANING: {
    label: 'Cleaning',
    icon: Sparkles,
    color: 'text-blue-600',
    bg: 'bg-blue-50 border-blue-200',
  },
};

/* ─── Create / Edit Modal ────────────────────────────────────────────────── */
function RoomModal({
  room,
  onClose,
}: {
  room?: OperatingRoom;
  onClose: () => void;
}) {
  const createRoom = useCreateOperatingRoom();
  const updateRoom = useUpdateOperatingRoom();
  const isEdit = !!room;

  const [form, setForm] = useState({
    name: room?.name || '',
    roomNumber: room?.roomNumber || '',
    type: room?.type || 'GENERAL',
    location: room?.location || '',
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (isEdit) {
        await updateRoom.mutateAsync({ id: room!.id, ...form });
      } else {
        await createRoom.mutateAsync(form);
      }
      onClose();
    } catch {
      /* handled */
    }
  };

  const isPending = createRoom.isPending || updateRoom.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">
            {isEdit ? 'Edit Operating Room' : 'Add Operating Room'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Room Number *
            </label>
            <input
              required
              value={form.roomNumber}
              onChange={(e) =>
                setForm((f) => ({ ...f, roomNumber: e.target.value }))
              }
              placeholder="OR-5"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Name *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) =>
                setForm((f) => ({ ...f, name: e.target.value }))
              }
              placeholder="Cardiac Suite A"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Type
            </label>
            <select
              value={form.type}
              onChange={(e) =>
                setForm((f) => ({ ...f, type: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              {[
                'GENERAL',
                'CARDIAC',
                'ORTHOPEDIC',
                'NEURO',
                'OPHTHALMIC',
                'ENT',
              ].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Location
            </label>
            <input
              value={form.location}
              onChange={(e) =>
                setForm((f) => ({ ...f, location: e.target.value }))
              }
              placeholder="Building A, Floor 2"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? 'Save Changes' : 'Create Room'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ─── OperatingRoomManager ───────────────────────────────────────────────── */
export function OperatingRoomManager() {
  const { hasRole } = useAuth();
  const { data: rooms = [], isLoading } = useOperatingRooms();
  const deleteRoom = useDeleteOperatingRoom();
  const [showCreate, setShowCreate] = useState(false);
  const [editRoom, setEditRoom] = useState<OperatingRoom | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const isAdmin = hasRole('HOSPITAL_ADMIN');
  const isAdminOrManager = hasRole('HOSPITAL_ADMIN', 'OR_MANAGER');

  const handleDelete = async (id: string) => {
    try {
      await deleteRoom.mutateAsync(id);
      setConfirmDelete(null);
    } catch {
      /* handled */
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Operating Room Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure and manage hospital operating rooms
          </p>
        </div>

        <RoleGuard allowed={['HOSPITAL_ADMIN']}>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add Room
          </button>
        </RoleGuard>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
        </div>
      ) : rooms.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-16 text-center">
          <DoorOpen className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm text-slate-400">
            No operating rooms configured
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => {
            const config = statusConfig[room.status] || statusConfig.AVAILABLE;
            const StatusIcon = config.icon;

            return (
              <div
                key={room.id}
                className="group rounded-xl border border-slate-200 bg-white p-5 transition hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800">
                      {room.roomNumber}
                    </h3>
                    <p className="text-sm text-slate-500">{room.name}</p>
                  </div>
                  <div
                    className={cn(
                      'flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold',
                      config.bg,
                      config.color,
                    )}
                  >
                    <StatusIcon className="h-3.5 w-3.5" />
                    {config.label}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  <span className="text-slate-400">Type</span>
                  <span className="font-medium text-slate-600">
                    {room.type}
                  </span>
                  <span className="text-slate-400">Location</span>
                  <span className="font-medium text-slate-600">
                    {room.location || '—'}
                  </span>
                  <span className="text-slate-400">Capabilities</span>
                  <span className="font-medium text-slate-600">
                    {room.capabilities?.length || 0} features
                  </span>
                </div>

                {/* Admin actions */}
                {isAdminOrManager && (
                  <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3 opacity-0 transition group-hover:opacity-100">
                    <button
                      onClick={() => setEditRoom(room)}
                      className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    {/* DELETE: HOSPITAL_ADMIN only */}
                    <RoleGuard allowed={['HOSPITAL_ADMIN']}>
                      {confirmDelete === room.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleDelete(room.id)}
                            disabled={deleteRoom.isPending}
                            className="flex items-center gap-1 rounded-lg bg-red-100 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-200 disabled:opacity-50"
                          >
                            {deleteRoom.isPending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              'Confirm'
                            )}
                          </button>
                          <button
                            onClick={() => setConfirmDelete(null)}
                            className="rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDelete(room.id)}
                          className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-red-500 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      )}
                    </RoleGuard>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      {showCreate && <RoomModal onClose={() => setShowCreate(false)} />}
      {editRoom && (
        <RoomModal room={editRoom} onClose={() => setEditRoom(null)} />
      )}
    </div>
  );
}
