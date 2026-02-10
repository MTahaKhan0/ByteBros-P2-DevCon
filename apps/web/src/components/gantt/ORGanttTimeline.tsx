'use client';

import { useCallback, useRef } from 'react';
import FullCalendar from '@fullcalendar/react';
import resourceTimeGridPlugin from '@fullcalendar/resource-timegrid';
import interactionPlugin, {
  type EventDragStopArg,
  type EventReceiveArg,
} from '@fullcalendar/interaction';
import type { EventInput, EventClickArg } from '@fullcalendar/core';

/**
 * ORGanttTimeline — Main Gantt-style calendar for the OR schedule.
 *
 * Features:
 *   - Resource columns = Operating Rooms
 *   - Events = Scheduled surgeries (color-coded by priority)
 *   - Drag-and-drop to reschedule
 *   - Click to view/edit surgery details
 */
export function ORGanttTimeline() {
  const calendarRef = useRef<FullCalendar>(null);

  // Placeholder resources (operating rooms)
  const resources = [
    { id: 'or-1', title: 'OR-1 (Cardiac)' },
    { id: 'or-2', title: 'OR-2 (Ortho)' },
    { id: 'or-3', title: 'OR-3 (Neuro)' },
    { id: 'or-4', title: 'OR-4 (General)' },
  ];

  // Placeholder events
  const events: EventInput[] = [
    {
      id: '1',
      resourceId: 'or-1',
      title: 'CABG — Dr. Chen',
      start: new Date().toISOString().split('T')[0] + 'T08:00:00',
      end: new Date().toISOString().split('T')[0] + 'T11:30:00',
      backgroundColor: '#dc2626', // emergency
      borderColor: '#dc2626',
    },
    {
      id: '2',
      resourceId: 'or-2',
      title: 'Hip Replacement — Dr. Jones',
      start: new Date().toISOString().split('T')[0] + 'T09:00:00',
      end: new Date().toISOString().split('T')[0] + 'T11:00:00',
      backgroundColor: '#10b981', // elective
      borderColor: '#10b981',
    },
    {
      id: '3',
      resourceId: 'or-3',
      title: 'Craniotomy — Dr. Park',
      start: new Date().toISOString().split('T')[0] + 'T07:30:00',
      end: new Date().toISOString().split('T')[0] + 'T12:00:00',
      backgroundColor: '#f59e0b', // urgent
      borderColor: '#f59e0b',
    },
  ];

  const handleEventClick = useCallback((info: EventClickArg) => {
    // TODO: Open surgery detail modal
    console.log('Surgery clicked:', info.event.id);
  }, []);

  const handleEventDrop = useCallback((info: any) => {
    // TODO: Call API to reschedule surgery
    console.log('Surgery moved:', {
      surgeryId: info.event.id,
      newRoom: info.event.getResources()[0]?.id,
      newStart: info.event.start,
      newEnd: info.event.end,
    });
  }, []);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
      <FullCalendar
        ref={calendarRef}
        plugins={[resourceTimeGridPlugin, interactionPlugin]}
        initialView="resourceTimeGridDay"
        resources={resources}
        events={events}
        editable={true}
        droppable={true}
        slotMinTime="06:00:00"
        slotMaxTime="20:00:00"
        slotDuration="00:15:00"
        slotLabelInterval="01:00:00"
        allDaySlot={false}
        nowIndicator={true}
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: 'resourceTimeGridDay,resourceTimeGridWeek',
        }}
        eventClick={handleEventClick}
        eventDrop={handleEventDrop}
        height="auto"
      />
    </div>
  );
}
