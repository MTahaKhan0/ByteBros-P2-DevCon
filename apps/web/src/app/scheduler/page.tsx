import { ORGanttTimeline } from '@/components/gantt';

export default function SchedulerPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-surface-950 transition-colors duration-300">
      <div className="max-w-[1800px] mx-auto px-6 py-8">
        {/* Page Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            🏥 OR Scheduler
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Drag-and-drop timeline — assign surgeries to operating rooms.
          </p>
        </div>

        {/* Gantt Timeline */}
        <ORGanttTimeline />
      </div>
    </div>
  );
}
