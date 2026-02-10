'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Sun,
  Moon,
  Layers,
  Clock,
  Activity,
} from 'lucide-react';
import { format, addDays, subDays, isToday, startOfDay, addMinutes } from 'date-fns';
import { SurgeryCard } from './SurgeryCard';
import { SurgeryModal } from './SurgeryModal';
import type { GanttSurgery, SurgeryPriority, SurgeryStatusType } from './SurgeryCard';

// ─── Constants ──────────────────────────────────────────────────────

/** Operating hours span (06:00 – 20:00 = 14 hours) */
const START_HOUR = 6;
const END_HOUR = 20;
const TOTAL_HOURS = END_HOUR - START_HOUR;

/** Pixel widths (must match CSS vars) */
const HOUR_WIDTH = 180;
const SIDEBAR_WIDTH = 220;
const TIMELINE_WIDTH = TOTAL_HOURS * HOUR_WIDTH;
const SNAP_MINUTES = 15;

// ─── Types ──────────────────────────────────────────────────────────

/** One row in the Gantt = one operating room */
export interface OperatingRoomRow {
  id: string;
  name: string;
  roomNumber: string;
  capabilities: string[];
}

/** Props for the timeline */
export interface ORGanttTimelineProps {
  /** Operating rooms to display as rows */
  rooms?: OperatingRoomRow[];
  /** Surgeries to render */
  surgeries?: GanttSurgery[];
  /** Initial date to show */
  initialDate?: Date;
  /** Callback when a surgery card is clicked */
  onSurgeryClick?: (surgery: GanttSurgery) => void;
}

// ─── Demo Data ──────────────────────────────────────────────────────

const DEMO_ROOMS: OperatingRoomRow[] = [
  { id: 'or-1', name: 'OR-1', roomNumber: '101', capabilities: ['Cardiac', 'Vascular'] },
  { id: 'or-2', name: 'OR-2', roomNumber: '102', capabilities: ['Orthopedic'] },
  { id: 'or-3', name: 'OR-3', roomNumber: '103', capabilities: ['Neuro', 'Spine'] },
  { id: 'or-4', name: 'OR-4', roomNumber: '104', capabilities: ['General', 'Laparoscopic'] },
  { id: 'or-5', name: 'OR-5', roomNumber: '105', capabilities: ['Ophthalmology', 'ENT'] },
];

function buildDemoSurgeries(date: Date): GanttSurgery[] {
  const d = (h: number, m: number) => {
    const dt = new Date(date);
    dt.setHours(h, m, 0, 0);
    return dt;
  };

  return [
    {
      id: 's1',
      procedureName: 'Coronary Artery Bypass (CABG)',
      surgeon: 'Dr. Sarah Chen',
      patientName: 'James Wilson',
      startTime: d(7, 0),
      endTime: d(11, 30),
      priority: 'EMERGENCY',
      status: 'IN_PROGRESS',
      operatingRoomId: 'or-1',
      equipment: ['Heart-Lung Machine', 'Surgical Microscope', 'ECG Monitor'],
      notes: 'Triple vessel disease. High-risk patient.',
    },
    {
      id: 's2',
      procedureName: 'Total Hip Replacement',
      surgeon: 'Dr. Michael Jones',
      patientName: 'Maria Garcia',
      startTime: d(8, 0),
      endTime: d(11, 0),
      priority: 'ELECTIVE',
      status: 'IN_PROGRESS',
      operatingRoomId: 'or-2',
      equipment: ['C-Arm Fluoroscopy', 'Power Tools'],
      notes: 'Left hip. Previous hardware removal.',
    },
    {
      id: 's3',
      procedureName: 'Craniotomy — Tumor Resection',
      surgeon: 'Dr. Emily Park',
      patientName: 'Robert Brown',
      startTime: d(7, 30),
      endTime: d(13, 0),
      priority: 'URGENT',
      status: 'SCHEDULED',
      operatingRoomId: 'or-3',
      equipment: ['Neuro Navigation', 'Surgical Microscope', 'Ultrasonic Aspirator'],
      notes: 'Right frontal lobe glioblastoma.',
    },
    {
      id: 's4',
      procedureName: 'Laparoscopic Cholecystectomy',
      surgeon: 'Dr. David Kim',
      patientName: 'Susan Lee',
      startTime: d(9, 0),
      endTime: d(10, 30),
      priority: 'ELECTIVE',
      status: 'SCHEDULED',
      operatingRoomId: 'or-4',
      equipment: ['Laparoscopic Tower', 'Insufflator'],
    },
    {
      id: 's5',
      procedureName: 'Cataract Surgery (Phaco)',
      surgeon: 'Dr. Lisa Wang',
      patientName: 'Thomas Anderson',
      startTime: d(8, 0),
      endTime: d(9, 0),
      priority: 'ELECTIVE',
      status: 'COMPLETED',
      operatingRoomId: 'or-5',
      equipment: ['Phacoemulsifier', 'Operating Microscope'],
    },
    {
      id: 's6',
      procedureName: 'Aortic Valve Replacement',
      surgeon: 'Dr. Sarah Chen',
      patientName: 'Patricia Davis',
      startTime: d(13, 0),
      endTime: d(17, 0),
      priority: 'URGENT',
      status: 'SCHEDULED',
      operatingRoomId: 'or-1',
      equipment: ['Heart-Lung Machine', 'TEE Probe'],
      notes: 'Severe aortic stenosis.',
    },
    {
      id: 's7',
      procedureName: 'ACL Reconstruction',
      surgeon: 'Dr. Michael Jones',
      patientName: 'Kevin Martinez',
      startTime: d(12, 30),
      endTime: d(15, 0),
      priority: 'ELECTIVE',
      status: 'SCHEDULED',
      operatingRoomId: 'or-2',
      equipment: ['Arthroscopy Tower', 'Graft Prep Kit'],
    },
    {
      id: 's8',
      procedureName: 'Appendectomy (Emergency)',
      surgeon: 'Dr. David Kim',
      patientName: 'Emma Thompson',
      startTime: d(11, 30),
      endTime: d(13, 0),
      priority: 'EMERGENCY',
      status: 'SCHEDULED',
      operatingRoomId: 'or-4',
      equipment: ['Laparoscopic Tower'],
      notes: 'Acute appendicitis. CT confirmed.',
    },
    {
      id: 's9',
      procedureName: 'Tympanoplasty',
      surgeon: 'Dr. Lisa Wang',
      patientName: 'Daniel White',
      startTime: d(10, 0),
      endTime: d(12, 30),
      priority: 'ELECTIVE',
      status: 'SCHEDULED',
      operatingRoomId: 'or-5',
      equipment: ['Operating Microscope', 'Drill System'],
    },
    {
      id: 's10',
      procedureName: 'Hernia Repair (Inguinal)',
      surgeon: 'Dr. David Kim',
      patientName: 'Nancy Clark',
      startTime: d(14, 0),
      endTime: d(15, 30),
      priority: 'ELECTIVE',
      status: 'SCHEDULED',
      operatingRoomId: 'or-4',
      equipment: ['Mesh Kit', 'Electrocautery'],
    },
  ];
}

// ─── Helper ─────────────────────────────────────────────────────────

/** Convert a time to a pixel offset from the start of the timeline */
function timeToPx(time: Date): number {
  const hours = time.getHours() + time.getMinutes() / 60;
  return (hours - START_HOUR) * HOUR_WIDTH;
}

/** Convert a pixel offset (x) to a Date */
function pxToTime(px: number, baseDate: Date): Date {
  const totalMinutes = (px / HOUR_WIDTH) * 60;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.floor(totalMinutes % 60);
  const d = new Date(baseDate);
  d.setHours(START_HOUR + hours, minutes, 0, 0);
  return d;
}

/** Snap a Date to the nearest SNAP_MINUTES */
function snapDate(d: Date): Date {
  const ms = 1000 * 60 * SNAP_MINUTES;
  return new Date(Math.round(d.getTime() / ms) * ms);
}

// ─── Component ──────────────────────────────────────────────────────

export function ORGanttTimeline({
  rooms: propRooms,
  surgeries: propSurgeries,
  initialDate,
  onSurgeryClick,
}: ORGanttTimelineProps) {
  const [currentDate, setCurrentDate] = useState(() => startOfDay(initialDate ?? new Date()));
  const [isDark, setIsDark] = useState(false);
  const [now, setNow] = useState(new Date());
  
  // State for Surgeries
  const [surgeries, setSurgeries] = useState<GanttSurgery[]>(() => 
    propSurgeries ?? buildDemoSurgeries(currentDate)
  );

  const rooms = propRooms ?? DEMO_ROOMS;

  const scrollRef = useRef<HTMLDivElement>(null);

  // ── Drag & Create State ──
  const [draggingId, setDraggingId] = useState<string | null>(null);
  // Current ephemeral drag/create state
  const [interactionState, setInteractionState] = useState<{
    type: 'DRAG' | 'CREATE';
    startX: number;
    currentX: number;
    startY: number;
    currentY: number;
    // For Drag:
    initialStartTime?: Date;
    initialRoomId?: string;
    originalSurgery?: GanttSurgery;
    // For Create:
    newRoomId?: string;
  } | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingSurgery, setEditingSurgery] = useState<GanttSurgery | undefined>(undefined);
  const [modalData, setModalData] = useState<{
    startTime: Date;
    endTime: Date;
    roomId: string;
  } | null>(null);

  // ── Now indicator update ──
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(interval);
  }, []);

  // ── Dark mode toggle ──
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // ── Auto-scroll to current hour on mount ──
  useEffect(() => {
    if (scrollRef.current && isToday(currentDate)) {
      const currentHour = new Date().getHours();
      const offset = Math.max(0, (currentHour - START_HOUR - 1) * HOUR_WIDTH);
      scrollRef.current.scrollLeft = offset;
    }
  }, [currentDate]);

  // ── Stats ──
  const stats = useMemo(() => {
    const total = surgeries.length;
    const inProgress = surgeries.filter((s) => s.status === 'IN_PROGRESS').length;
    const emergency = surgeries.filter((s) => s.priority === 'EMERGENCY').length;
    const totalMins = surgeries.reduce(
      (acc, s) => acc + (s.endTime.getTime() - s.startTime.getTime()) / 60_000,
      0,
    );
    const availableMins = rooms.length * TOTAL_HOURS * 60;
    const utilisation = availableMins > 0 ? Math.round((totalMins / availableMins) * 100) : 0;
    return { total, inProgress, emergency, utilisation };
  }, [surgeries, rooms]);

  // ── Hour labels ──
  const hours = useMemo(() => {
    const arr: number[] = [];
    for (let h = START_HOUR; h < END_HOUR; h++) arr.push(h);
    return arr;
  }, []);

  // ── Now line position ──
  const nowPx = useMemo(() => {
    if (!isToday(currentDate)) return null;
    const h = now.getHours() + now.getMinutes() / 60;
    if (h < START_HOUR || h > END_HOUR) return null;
    return (h - START_HOUR) * HOUR_WIDTH;
  }, [now, currentDate]);

  // ── Date navigation ──
  const goNext = useCallback(() => setCurrentDate((d) => startOfDay(addDays(d, 1))), []);
  const goPrev = useCallback(() => setCurrentDate((d) => startOfDay(subDays(d, 1))), []);
  const goToday = useCallback(() => setCurrentDate(startOfDay(new Date())), []);

  // ── INTERACTION HANDLERS ──────────────────────────────────────────

  // 0. Handle Surgery Click (Edit)
  const handleSurgeryClick = (surgery: GanttSurgery) => {
    setModalMode('edit');
    setEditingSurgery(surgery);
    setModalOpen(true);
    onSurgeryClick?.(surgery);
  };

  // 1. Start Dragging existing surgery
  const handleSurgeryMouseDown = (e: React.MouseEvent, surgery: GanttSurgery) => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingId(surgery.id);
    setInteractionState({
      type: 'DRAG',
      startX: e.clientX,
      currentX: e.clientX,
      startY: e.clientY,
      currentY: e.clientY,
      initialStartTime: surgery.startTime,
      initialRoomId: surgery.operatingRoomId,
      originalSurgery: surgery,
    });
  };

  // 2. Start Creating new surgery (Draw)
  const handleGridMouseDown = (e: React.MouseEvent, roomId: string) => {
    // Only left click
    if (e.button !== 0) return;
    
    // Calculate click time
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const clickTime = pxToTime(x, currentDate);
    const snappedStart = snapDate(clickTime);

    setInteractionState({
      type: 'CREATE',
      startX: e.clientX,
      currentX: e.clientX,
      startY: e.clientY,
      currentY: e.clientY,
      initialStartTime: snappedStart,
      newRoomId: roomId,
    });
  };

  // 3. Global Mouse Move
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!interactionState) return;
    setInteractionState((prev) => 
      prev ? { ...prev, currentX: e.clientX, currentY: e.clientY } : null
    );
  }, [interactionState]);

  // 4. Global Mouse Up
  const handleMouseUp = useCallback(() => {
    if (!interactionState) return;

    if (interactionState.type === 'DRAG' && draggingId && interactionState.originalSurgery) {
      // Finalize Drag
      const deltaX = interactionState.currentX - interactionState.startX;
      const deltaMins = Math.round((deltaX / HOUR_WIDTH) * 60);
      
      const newStart = addMinutes(interactionState.originalSurgery.startTime, deltaMins);
      const snappedStart = snapDate(newStart);
      
      const duration = (interactionState.originalSurgery.endTime.getTime() - interactionState.originalSurgery.startTime.getTime()) / 60000;
      const snappedEnd = addMinutes(snappedStart, duration);

      // Update surgery list
      setSurgeries(prev => prev.map(s => {
        if (s.id === draggingId) {
          return {
            ...s,
            startTime: snappedStart,
            endTime: snappedEnd
          };
        }
        return s;
      }));
    } else if (interactionState.type === 'CREATE' && interactionState.initialStartTime) {
      // Finalize Creation -> Open Modal
      const deltaX = interactionState.currentX - interactionState.startX;
      // Minimum duration 30 mins
      const rawDuration = Math.max(30, Math.round((deltaX / HOUR_WIDTH) * 60)); 
      const snappedDuration = Math.ceil(rawDuration / 15) * 15;
      
      const endTime = addMinutes(interactionState.initialStartTime, snappedDuration);
      
      setModalMode('create');
      setEditingSurgery(undefined);
      setModalData({
        startTime: interactionState.initialStartTime,
        endTime,
        roomId: interactionState.newRoomId!,
      });
      setModalOpen(true);
    }

    setInteractionState(null);
    setDraggingId(null);
  }, [interactionState, draggingId]);

  // Attach global listeners
  useEffect(() => {
    if (interactionState) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [interactionState, handleMouseMove, handleMouseUp]);

  // ── Calculate Phantom Position (Ghost) ──
  const ghostStyles = useMemo(() => {
    if (!interactionState) return null;

    if (interactionState.type === 'DRAG' && interactionState.originalSurgery) {
      const deltaX = interactionState.currentX - interactionState.startX;
      const deltaMins = Math.round((deltaX / HOUR_WIDTH) * 60);
      const newStart = addMinutes(interactionState.originalSurgery.startTime, deltaMins);
      const snappedStart = snapDate(newStart);
      const duration = (interactionState.originalSurgery.endTime.getTime() - interactionState.originalSurgery.startTime.getTime()) / 60000;
      const snappedEnd = addMinutes(snappedStart, duration);

      const left = timeToPx(snappedStart);
      const width = timeToPx(snappedEnd) - left;
      
      return { left, width, roomId: interactionState.originalSurgery.operatingRoomId };
    }

    if (interactionState.type === 'CREATE') {
      const left = timeToPx(interactionState.initialStartTime!);
      // Calculate width based on drag
      const currentDelta = Math.max(0, interactionState.currentX - interactionState.startX);
      // Min width 30px visual
      const width = Math.max(30, currentDelta);
      
      return { left, width, roomId: interactionState.newRoomId };
    }
    return null;
  }, [interactionState]);


  // ── Group surgeries by room ──
  const surgeriesByRoom = useMemo(() => {
    const map = new Map<string, GanttSurgery[]>();
    rooms.forEach((r) => map.set(r.id, []));
    surgeries.forEach((s) => {
      const list = map.get(s.operatingRoomId);
      if (list) list.push(s);
    });
    return map;
  }, [rooms, surgeries]);

  return (
    <div className="select-none h-full flex flex-col">
      {/* ═══ Toolbar ═══ */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        {/* Date nav */}
        <div className="flex items-center gap-2">
          <button onClick={goPrev} className="gantt-btn" aria-label="Previous day">
            <ChevronLeft className="w-4 h-4 text-[var(--gantt-text)]" />
          </button>
          <button onClick={goToday} className="gantt-btn-text">
            <CalendarDays className="w-4 h-4" />
            Today
          </button>
          <button onClick={goNext} className="gantt-btn" aria-label="Next day">
            <ChevronRight className="w-4 h-4 text-[var(--gantt-text)]" />
          </button>
          <h2 className="text-lg font-bold text-[var(--gantt-text)] ml-2">
            {format(currentDate, 'EEEE, MMMM d, yyyy')}
          </h2>
        </div>

        {/* Stats + dark toggle */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2">
            <StatChip icon={<Layers className="w-3.5 h-3.5" />} label="Total" value={stats.total} color="slate" />
            <StatChip icon={<Activity className="w-3.5 h-3.5" />} label="Active" value={stats.inProgress} color="green" />
            <StatChip icon={<Clock className="w-3.5 h-3.5" />} label="Utilisation" value={`${stats.utilisation}%`} color="blue" />
          </div>
          <button onClick={() => setIsDark((v) => !v)} className="gantt-btn" aria-label="Toggle dark mode">
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-500" />}
          </button>
        </div>
      </div>

      {/* ═══ Gantt Container ═══ */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg dark:shadow-black/30 overflow-hidden flex flex-col flex-1">
        {/* ── Header Row ── */}
        <div className="flex border-b border-[var(--gantt-border)]">
          <div className="flex-shrink-0 flex items-center px-4 border-r border-[var(--gantt-border)] bg-[var(--gantt-surface)]" style={{ width: SIDEBAR_WIDTH, height: 'var(--gantt-header-h)' }}>
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--gantt-text-muted)]">Operating Rooms</span>
          </div>
          <div className="overflow-hidden flex-1">
            <div className="flex" style={{ width: TIMELINE_WIDTH }}>
              {hours.map((h) => (
                <div key={h} className="flex-shrink-0 flex items-end pb-2 pl-3 border-l border-[var(--gantt-grid-line)]" style={{ width: HOUR_WIDTH, height: 'var(--gantt-header-h)' }}>
                  <span className="text-[11px] font-semibold text-[var(--gantt-text-muted)] tabular-nums">{String(h).padStart(2, '0')}:00</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Body ── */}
        <div className="flex flex-1 min-h-0 relative">
          {/* Sticky Sidebar */}
          <div className="flex-shrink-0 border-r border-[var(--gantt-border)] bg-[var(--gantt-surface)] z-20" style={{ width: SIDEBAR_WIDTH }}>
            {rooms.map((room, idx) => (
              <div key={room.id} className={`flex items-center gap-3 px-4 border-b border-[var(--gantt-border)] ${idx % 2 === 0 ? 'gantt-row-even' : 'gantt-row-odd'}`} style={{ height: 'var(--gantt-row-h)' }}>
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 dark:from-primary-500 dark:to-primary-700 flex items-center justify-center flex-shrink-0 shadow-sm">
                  <span className="text-xs font-bold text-white">{room.roomNumber}</span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--gantt-text)] truncate">{room.name}</p>
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {room.capabilities.slice(0, 2).map((cap) => (
                      <span key={cap} className="text-[9px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700/80 text-[var(--gantt-text-muted)] font-medium">{cap}</span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Timeline Area */}
          <div ref={scrollRef} className="overflow-x-auto flex-1 gantt-scroll relative">
            <div className="relative" style={{ width: TIMELINE_WIDTH }}>
              {/* Rows */}
              {rooms.map((room, idx) => {
                const roomSurgeries = surgeriesByRoom.get(room.id) ?? [];
                return (
                  <div
                    key={room.id}
                    className={`relative border-b border-[var(--gantt-border)] gantt-grid-bg ${idx % 2 === 0 ? 'gantt-row-even' : 'gantt-row-odd'}`}
                    style={{ height: 'var(--gantt-row-h)' }}
                    onMouseDown={(e) => handleGridMouseDown(e, room.id)}
                  >
                    {/* Render Surgeries */}
                    {roomSurgeries.map((surgery) => {
                      const leftPx = timeToPx(surgery.startTime);
                      const widthPx = timeToPx(surgery.endTime) - leftPx;
                      const isBeingDragged = draggingId === surgery.id;
                      
                      return (
                        <SurgeryCard
                          key={surgery.id}
                          surgery={surgery}
                          leftPx={leftPx}
                          widthPx={widthPx}
                          onClick={handleSurgeryClick}
                          onMouseDown={handleSurgeryMouseDown}
                          onDelete={(s) => {
                             if (window.confirm(`Are you sure you want to delete "${s.procedureName}"?`)) {
                               setSurgeries(prev => prev.filter(item => item.id !== s.id));
                             }
                          }}
                          isDragging={isBeingDragged}
                        />
                      );
                    })}

                    {/* Phantom Drag Preview */}
                    {ghostStyles && ghostStyles.roomId === room.id && (
                      <div
                        className="absolute top-[6px] bottom-[6px] rounded-xl border-2 border-dashed border-primary-500 bg-primary-100/50 dark:bg-primary-900/30 z-40 pointer-events-none flex items-center justify-center"
                        style={{
                          left: ghostStyles.left,
                          width: ghostStyles.width,
                        }}
                      >
                         {interactionState?.type === 'CREATE' && (
                            <span className="text-xs font-bold text-primary-700 dark:text-primary-300">
                              New...
                            </span>
                         )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Now Line */}
              {nowPx !== null && (
                <div className="absolute top-0 bottom-0 z-30 pointer-events-none" style={{ left: `${nowPx}px` }}>
                  <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-[var(--gantt-now)] rounded-sm shadow-md" />
                  <div className="w-[2px] h-full bg-[var(--gantt-now)] opacity-70 mx-auto" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ═══ Legend ═══ */}
      <div className="flex flex-wrap items-center gap-4 mt-4 px-1 text-[11px] text-[var(--gantt-text-muted)]">
        <span className="font-semibold uppercase tracking-wider">Priority:</span>
        <LegendDot color="bg-red-500" label="Emergency" />
        <LegendDot color="bg-amber-400" label="Urgent" />
        <LegendDot color="bg-emerald-400" label="Elective" />
        <span className="mx-2 text-[var(--gantt-border)]">|</span>
        <span className="font-semibold uppercase tracking-wider">Status:</span>
        <LegendDot color="bg-blue-400" label="Scheduled" />
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse-dot" />
          In Progress
        </span>
        <LegendDot color="bg-slate-400" label="Completed" />
      </div>

      {/* ═══ Surgery Modal (Create/Edit) ═══ */}
      <SurgeryModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        mode={modalMode}
        initialData={editingSurgery}
        initialStartTime={modalData?.startTime}
        initialEndTime={modalData?.endTime}
        initialRoomId={modalData?.roomId}
        onDelete={() => {
          if (editingSurgery) {
            setSurgeries((prev) => prev.filter((s) => s.id !== editingSurgery.id));
            setModalOpen(false);
          }
        }}
        onSave={(data) => {
          if (modalMode === 'create' && modalData) {
            // Create New
            const newSurgery: GanttSurgery = {
              id: `new-${Date.now()}`,
              procedureName: data.procedureName || 'New Procedure',
              surgeon: data.surgeon || 'Dr. Unknown',
              patientName: data.patientName || 'Unknown',
              startTime: modalData.startTime,
              endTime: modalData.endTime,
              priority: data.priority || 'ELECTIVE',
              status: 'SCHEDULED',
              operatingRoomId: modalData.roomId,
              equipment: [],
              notes: '',
            };
            setSurgeries((prev) => [...prev, newSurgery]);
          } else if (modalMode === 'edit' && editingSurgery) {
            // Update Existing
            setSurgeries((prev) =>
              prev.map((s) =>
                s.id === editingSurgery.id
                  ? { ...s, ...data }
                  : s
              )
            );
          }
          setModalOpen(false);
        }}
      />
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────────────

function StatChip({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string | number; color: 'slate'|'green'|'blue' }) {
  const colors = {
    slate: 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800',
    green: 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30',
    blue: 'text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/30'
  }
  return (
    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium ${colors[color]} border border-transparent`}>
      {icon}
      <span className="opacity-70">{label}</span>
      <span className="font-bold">{value}</span>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`w-2 h-2 rounded-full ${color}`} />
      {label}
    </span>
  );
}
