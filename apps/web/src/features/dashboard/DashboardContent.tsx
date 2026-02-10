'use client';

import { useAuth } from '@/features/auth/AuthProvider';
import { useDailySchedule } from '@/features/scheduler/useScheduler';
import { useSurgeries } from '@/features/surgeries/useSurgeries';
import { useEquipment } from '@/features/inventory/useEquipment';
import { useOperatingRooms } from '@/features/inventory/useOperatingRooms';
import {
  Calendar,
  Activity,
  PackageCheck,
  DoorOpen,
  Clock,
  AlertTriangle,
  TrendingUp,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { format } from 'date-fns';
import type { SurgeryStatus, Priority } from '@/lib/types';

const priorityColor: Record<Priority, string> = {
  EMERGENCY: 'bg-red-100 text-red-700',
  URGENT: 'bg-amber-100 text-amber-700',
  ELECTIVE: 'bg-emerald-100 text-emerald-700',
};

const statusColor: Record<string, string> = {
  REQUESTED: 'bg-slate-100 text-slate-600',
  SCHEDULED: 'bg-blue-100 text-blue-700',
  IN_PROGRESS: 'bg-violet-100 text-violet-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-red-100 text-red-700',
};

export function DashboardContent() {
  const { user } = useAuth();
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: schedule, isLoading: scheduleLoading } = useDailySchedule(today);
  const { data: surgeries, isLoading: surgeriesLoading } = useSurgeries();
  const { data: equipment, isLoading: equipmentLoading } = useEquipment();
  const { data: rooms, isLoading: roomsLoading } = useOperatingRooms();

  const isLoading = scheduleLoading || surgeriesLoading || equipmentLoading || roomsLoading;

  const scheduleList = Array.isArray(schedule) ? schedule : [];
  const surgeryList = Array.isArray(surgeries) ? surgeries : [];
  const equipmentList = Array.isArray(equipment) ? equipment : [];
  const roomList = Array.isArray(rooms) ? rooms : [];

  const inProgress = scheduleList.filter(
    (s: any) => s.status === 'IN_PROGRESS'
  ).length;
  const completedToday = scheduleList.filter(
    (s: any) => s.status === 'COMPLETED'
  ).length;
  const emergencyCount = surgeryList.filter(
    (s: any) => s.priority === 'EMERGENCY' && s.status !== 'COMPLETED' && s.status !== 'CANCELLED'
  ).length;
  const sterileReady = equipmentList.filter(
    (e: any) => e.sterilizationStatus === 'STERILE'
  ).length;
  const availableRooms = roomList.filter(
    (r: any) => r.status === 'AVAILABLE'
  ).length;

  const stats = [
    {
      label: "Today's Surgeries",
      value: scheduleList.length,
      icon: Calendar,
      color: 'bg-blue-500',
    },
    {
      label: 'In Progress',
      value: inProgress,
      icon: Activity,
      color: 'bg-violet-500',
    },
    {
      label: 'Completed',
      value: completedToday,
      icon: CheckCircle2,
      color: 'bg-emerald-500',
    },
    {
      label: 'Emergencies',
      value: emergencyCount,
      icon: AlertTriangle,
      color: emergencyCount > 0 ? 'bg-red-500' : 'bg-slate-400',
    },
    {
      label: 'Sterile Equipment',
      value: sterileReady,
      icon: PackageCheck,
      color: 'bg-teal-500',
    },
    {
      label: 'Available ORs',
      value: `${availableRooms}/${roomList.length}`,
      icon: DoorOpen,
      color: 'bg-indigo-500',
    },
  ];

  // Recent/upcoming surgeries (up to 8)
  const recentSurgeries = surgeryList.slice(0, 8);

  // OR utilization percentage
  const occupiedRooms = roomList.filter(
    (r: any) => r.status === 'OCCUPIED'
  ).length;
  const utilization =
    roomList.length > 0
      ? Math.round((occupiedRooms / roomList.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 18 ? 'Afternoon' : 'Evening'}
          {user?.name ? `, ${user.name}` : ''}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {format(new Date(), 'EEEE, MMMM d, yyyy')} — Overview of operations
        </p>
      </div>

      {/* Stats Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
          <span className="ml-2 text-sm text-slate-400">Loading dashboard…</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${stat.color}`}
                  >
                    <stat.icon className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-slate-900">
                      {stat.value}
                    </p>
                    <p className="text-[11px] text-slate-400">{stat.label}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* OR Utilization */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-800">OR Utilization</h2>
              <div className="mt-4 flex items-center gap-4">
                <div className="relative h-24 w-24">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                    <path
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="3"
                    />
                    <path
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke={utilization > 80 ? '#ef4444' : utilization > 50 ? '#f59e0b' : '#10b981'}
                      strokeWidth="3"
                      strokeDasharray={`${utilization}, 100`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-xl font-bold text-slate-900">
                      {utilization}%
                    </span>
                  </div>
                </div>
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-violet-400" />
                    <span className="text-slate-500">Occupied: {occupiedRooms}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    <span className="text-slate-500">Available: {availableRooms}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    <span className="text-slate-500">
                      Maintenance:{' '}
                      {roomList.filter((r: any) => r.status === 'MAINTENANCE').length}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Today's Timeline */}
            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-800">Today&apos;s Schedule</h2>
                <a
                  href="/scheduler"
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  View Full Schedule →
                </a>
              </div>

              {scheduleList.length === 0 ? (
                <div className="mt-6 flex flex-col items-center py-6 text-center">
                  <Calendar className="h-8 w-8 text-slate-300" />
                  <p className="mt-2 text-sm text-slate-400">
                    No surgeries scheduled for today
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-2 max-h-48 overflow-y-auto pr-1">
                  {scheduleList.slice(0, 6).map((entry: any) => (
                    <div
                      key={entry.id}
                      className="flex items-center gap-3 rounded-lg border border-slate-100 p-3"
                    >
                      <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-700">
                          {entry.surgery?.title || entry.title || 'Surgery'}
                        </p>
                        <p className="text-xs text-slate-400">
                          {entry.scheduledStart
                            ? format(new Date(entry.scheduledStart), 'HH:mm')
                            : '--:--'}{' '}
                          –{' '}
                          {entry.scheduledEnd
                            ? format(new Date(entry.scheduledEnd), 'HH:mm')
                            : '--:--'}
                          {entry.operatingRoom && (
                            <> · {entry.operatingRoom.name || `OR ${entry.operatingRoom.roomNumber}`}</>
                          )}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          statusColor[entry.status] || 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {(entry.status || '').replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Surgeries Table */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-800">Recent Surgery Requests</h2>
              <a
                href="/surgeries"
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                View All →
              </a>
            </div>

            {recentSurgeries.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                No surgery requests found
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-50 text-left text-xs text-slate-400">
                      <th className="px-5 py-3 font-medium">Surgery</th>
                      <th className="px-5 py-3 font-medium">Priority</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {recentSurgeries.map((surgery: any) => (
                      <tr key={surgery.id} className="hover:bg-slate-25">
                        <td className="px-5 py-3">
                          <p className="font-medium text-slate-700">
                            {surgery.title}
                          </p>
                          {surgery.patient && (
                            <p className="text-xs text-slate-400">
                              {surgery.patient.firstName} {surgery.patient.lastName}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              priorityColor[surgery.priority as Priority] || ''
                            }`}
                          >
                            {surgery.priority}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              statusColor[surgery.status] || ''
                            }`}
                          >
                            {(surgery.status || '').replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-slate-500">
                          {surgery.estimatedDuration
                            ? `${surgery.estimatedDuration} min`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
