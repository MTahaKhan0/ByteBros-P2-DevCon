import { ORGanttTimeline } from '@/components/gantt/ORGanttTimeline';

export default function SchedulerPage() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-4">OR Scheduler</h1>
      <p className="text-slate-600 mb-6">
        Drag-and-drop timeline — assign surgeries to operating rooms.
      </p>
      <ORGanttTimeline />
    </div>
  );
}
