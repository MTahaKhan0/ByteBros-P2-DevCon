'use client';

import type { Priority } from '@bytebros/common';

interface SurgeryCardProps {
  id: string;
  title: string;
  surgeon: string;
  priority: Priority;
  duration: string;
  room?: string;
  onDragStart?: () => void;
}

const priorityColors: Record<string, string> = {
  EMERGENCY: 'bg-red-100 border-red-300 text-red-900',
  URGENT: 'bg-amber-100 border-amber-300 text-amber-900',
  ELECTIVE: 'bg-emerald-100 border-emerald-300 text-emerald-900',
};

/**
 * Draggable surgery card for the unscheduled surgeries sidebar.
 * Can be dragged onto the Gantt timeline to schedule.
 */
export function SurgeryCard({
  id,
  title,
  surgeon,
  priority,
  duration,
  room,
  onDragStart,
}: SurgeryCardProps) {
  return (
    <div
      className={`p-3 rounded-lg border cursor-grab active:cursor-grabbing ${priorityColors[priority] || priorityColors.ELECTIVE}`}
      draggable
      data-surgery-id={id}
      onDragStart={onDragStart}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-semibold uppercase">{priority}</span>
        <span className="text-xs opacity-75">{duration}</span>
      </div>
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs opacity-75">{surgeon}</p>
      {room && <p className="text-xs mt-1">📍 {room}</p>}
    </div>
  );
}
