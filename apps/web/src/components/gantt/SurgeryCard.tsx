'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Clock,
  User,
  AlertTriangle,
  CheckCircle2,
  Activity,
  Stethoscope,
  Wrench,
  Trash2,
} from 'lucide-react';

// ─── Types ──────────────────────────────────────────────────────────

/** Priority level for a surgery */
export type SurgeryPriority = 'EMERGENCY' | 'URGENT' | 'ELECTIVE';

/** Lifecycle status of a surgery */
export type SurgeryStatusType =
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'POSTPONED';

/** Full surgery data used by the Gantt timeline */
export interface GanttSurgery {
  id: string;
  procedureName: string;
  surgeon: string;
  patientName: string;
  startTime: Date;
  endTime: Date;
  priority: SurgeryPriority;
  status: SurgeryStatusType;
  operatingRoomId: string;
  /** Optional equipment list */
  equipment?: string[];
  /** Optional notes */
  notes?: string;
}

/** Props accepted by <SurgeryCard /> */
export interface SurgeryCardProps {
  surgery: GanttSurgery;
  /** Pixel width calculated from duration */
  widthPx: number;
  /** Pixel offset from the left of the timeline */
  leftPx: number;
  /** Called when card is clicked */
  onClick?: (surgery: GanttSurgery) => void;
  /** Called when drag starts (mouse down) */
  onMouseDown?: (e: React.MouseEvent, surgery: GanttSurgery) => void;
  /** Called when delete button is clicked */
  onDelete?: (surgery: GanttSurgery) => void;
  /** Whether the card is currently being dragged (visual feedback) */
  isDragging?: boolean;
}

// ─── Priority Styling ───────────────────────────────────────────────

const PRIORITY_CONFIG: Record<
  SurgeryPriority,
  {
    gradient: string;
    bg: string;
    bgDark: string;
    badge: string;
    badgeDark: string;
    border: string;
    text: string;
    icon: typeof AlertTriangle;
  }
> = {
  EMERGENCY: {
    gradient: 'from-red-500 to-rose-600',
    bg: 'bg-red-50',
    bgDark: 'dark:bg-red-950/40',
    badge: 'bg-red-100 text-red-700',
    badgeDark: 'dark:bg-red-900/50 dark:text-red-300',
    border: 'border-red-200 dark:border-red-800/60',
    text: 'text-red-700 dark:text-red-300',
    icon: AlertTriangle,
  },
  URGENT: {
    gradient: 'from-amber-400 to-orange-500',
    bg: 'bg-amber-50',
    bgDark: 'dark:bg-amber-950/40',
    badge: 'bg-amber-100 text-amber-700',
    badgeDark: 'dark:bg-amber-900/50 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800/60',
    text: 'text-amber-700 dark:text-amber-300',
    icon: Clock,
  },
  ELECTIVE: {
    gradient: 'from-emerald-400 to-teal-500',
    bg: 'bg-emerald-50',
    bgDark: 'dark:bg-emerald-950/40',
    badge: 'bg-emerald-100 text-emerald-700',
    badgeDark: 'dark:bg-emerald-900/50 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800/60',
    text: 'text-emerald-700 dark:text-emerald-300',
    icon: CheckCircle2,
  },
};

// ─── Status Config ──────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  SurgeryStatusType,
  { label: string; dotClass: string; chipClass: string }
> = {
  SCHEDULED: {
    label: 'Scheduled',
    dotClass: 'bg-blue-400',
    chipClass:
      'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    dotClass: 'bg-green-400 animate-pulse-dot',
    chipClass:
      'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300',
  },
  COMPLETED: {
    label: 'Completed',
    dotClass: 'bg-slate-400',
    chipClass:
      'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  },
  CANCELLED: {
    label: 'Cancelled',
    dotClass: 'bg-red-400',
    chipClass:
      'bg-red-100 text-red-600 dark:bg-red-900/50 dark:text-red-400',
  },
  POSTPONED: {
    label: 'Postponed',
    dotClass: 'bg-orange-400',
    chipClass:
      'bg-orange-100 text-orange-600 dark:bg-orange-900/50 dark:text-orange-400',
  },
};

// ─── Helpers ────────────────────────────────────────────────────────

/** Format a Date into HH:MM */
function fmtTime(d: Date): string {
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** Duration in minutes between two dates */
function durationMin(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 60_000);
}

/** Get patient initials from full name */
function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

// ─── Component ──────────────────────────────────────────────────────

/**
 * SurgeryCard — A premium card representing a single surgery on the Gantt timeline.
 *
 * Features:
 *   - Gradient left border color-coded by priority
 *   - Pulsing status dot for "In Progress"
 *   - Hover tooltip with detailed metadata
 *   - Glassmorphism hover effect
 *   - Dark mode support
 *   - Keyboard accessible
 */
export function SurgeryCard({
  surgery,
  widthPx,
  leftPx,
  onClick,
  onMouseDown,
  onDelete,
  isDragging,
}: SurgeryCardProps) {
  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipSide, setTooltipSide] = useState<'bottom' | 'top'>('bottom');
  const cardRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const priority = PRIORITY_CONFIG[surgery.priority];
  const status = STATUS_CONFIG[surgery.status];
  const mins = durationMin(surgery.startTime, surgery.endTime);
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  const durationLabel = hours > 0 ? `${hours}h ${remMins}m` : `${mins}m`;

  // Decide tooltip placement based on card position in viewport
  const openTooltip = useCallback(() => {
    // Don't show tooltip while dragging
    if (isDragging) return;
    
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setTooltipSide(spaceBelow < 220 ? 'top' : 'bottom');
    }
    setShowTooltip(true);
  }, [isDragging]);

  const handleMouseEnter = useCallback(() => {
    if (isDragging) return;
    hoverTimer.current = setTimeout(openTooltip, 300);
  }, [openTooltip, isDragging]);

  const handleMouseLeave = useCallback(() => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    setShowTooltip(false);
  }, []);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
    };
  }, []);

  // If width is too narrow, use a compact layout
  const isCompact = widthPx < 120;

  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      aria-label={`${surgery.procedureName} — ${surgery.surgeon}, ${fmtTime(surgery.startTime)}–${fmtTime(surgery.endTime)}`}
      className={`absolute top-[6px] bottom-[6px] group cursor-grab active:cursor-grabbing focus:outline-none focus:ring-2 focus:ring-primary-400 focus:ring-offset-1 dark:focus:ring-offset-surface-900 rounded-xl z-10 hover:z-[60] ${
        isDragging ? 'opacity-50 scale-[1.02] z-[70] pointer-events-none' : ''
      }`}
      style={{
        left: `${leftPx}px`,
        width: `${Math.max(widthPx, 48)}px`,
        transition: isDragging ? 'none' : 'left 0.1s ease-out, width 0.1s ease-out',
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onMouseDown={(e) => {
        // Prevent tooltip from showing when starting drag
        if (hoverTimer.current) clearTimeout(hoverTimer.current);
        setShowTooltip(false);
        onMouseDown?.(e, surgery);
      }}
      onClick={(e) => {
        // Only trigger click if not dragged (simple heuristic handled by parent usually, but good to have)
        onClick?.(surgery);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.(surgery);
        }
      }}
    >
      {/* ── Card Body ── */}
      <div
        className={`
          relative h-full overflow-hidden rounded-xl border
          ${priority.bg} ${priority.bgDark} ${priority.border}
          shadow-sm hover:shadow-lg
          transition-all duration-200 ease-out
          ${isDragging ? 'shadow-2xl ring-2 ring-primary-500/50' : 'group-hover:scale-[1.02] group-hover:z-20'}
          dark:shadow-black/20
        `}
      >
        {/* Gradient left accent bar */}
        <div
          className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl bg-gradient-to-b ${priority.gradient}`}
        />

        {/* Content */}
        <div className="pl-3 pr-2 py-1.5 h-full flex flex-col justify-center min-w-0">
          {isCompact ? (
            /* ── Compact layout for short surgeries ── */
            <div className="flex items-center gap-1">
              <priority.icon className={`w-3 h-3 flex-shrink-0 ${priority.text}`} />
              <span className="text-[10px] font-semibold truncate text-[var(--gantt-text)]">
                {surgery.procedureName}
              </span>
            </div>
          ) : (
            /* ── Full layout ── */
            <>
              {/* Top row: priority + status + duration */}
              <div className="flex items-center gap-1.5 mb-0.5">
                <span
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${priority.badge} ${priority.badgeDark}`}
                >
                  <priority.icon className="w-2.5 h-2.5" />
                  {surgery.priority}
                </span>
                <span className="flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${status.dotClass}`} />
                  <span className="text-[10px] text-[var(--gantt-text-muted)]">
                    {status.label}
                  </span>
                </span>
                <span className="ml-auto text-[10px] font-medium text-[var(--gantt-text-muted)] flex items-center gap-0.5">
                  <Clock className="w-2.5 h-2.5" />
                  {durationLabel}
                </span>
              </div>

              {/* Procedure name */}
              <p className="text-xs font-semibold truncate text-[var(--gantt-text)] leading-tight">
                {surgery.procedureName}
              </p>

              {/* Surgeon + patient */}
              <div className="flex items-center gap-1.5 mt-0.5">
                <div className="flex items-center gap-1 min-w-0">
                  <Stethoscope className="w-3 h-3 flex-shrink-0 text-[var(--gantt-text-muted)]" />
                  <span className="text-[10px] text-[var(--gantt-text-muted)] truncate">
                    {surgery.surgeon}
                  </span>
                </div>
                {widthPx > 200 && (
                  <div className="flex items-center gap-1 min-w-0">
                    <div className="w-4 h-4 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center flex-shrink-0">
                      <span className="text-[7px] font-bold text-white leading-none">
                        {initials(surgery.patientName)}
                      </span>
                    </div>
                    <span className="text-[10px] text-[var(--gantt-text-muted)] truncate">
                      {surgery.patientName}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Hover Tooltip ── */}
      {showTooltip && (
        <div
          className={`
            absolute left-1/2 -translate-x-1/2 z-50 w-72
            ${tooltipSide === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2'}
            animate-tooltip-in 
          `}
        >
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl dark:shadow-black/40 border border-slate-200 dark:border-slate-700 p-4 text-left pointer-events-none">
            {/* Header */}
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {surgery.procedureName}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {fmtTime(surgery.startTime)} – {fmtTime(surgery.endTime)} · {durationLabel}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase flex-shrink-0 ${status.chipClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${status.dotClass}`} />
                {status.label}
              </span>
            </div>

            {/* Details grid */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div className="flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-slate-400" />
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide">Surgeon</p>
                  <p className="font-medium text-slate-700 dark:text-slate-200">{surgery.surgeon}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide">Patient</p>
                  <p className="font-medium text-slate-700 dark:text-slate-200">{surgery.patientName}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-slate-400" />
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide">Priority</p>
                  <p className={`font-semibold ${priority.text}`}>{surgery.priority}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide">Duration</p>
                  <p className="font-medium text-slate-700 dark:text-slate-200">{durationLabel}</p>
                </div>
              </div>
            </div>

            {/* Equipment list */}
            {surgery.equipment && surgery.equipment.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-1 mb-1">
                  <Wrench className="w-3 h-3 text-slate-400" />
                  <span className="text-[10px] text-slate-400 uppercase tracking-wide">Equipment</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {surgery.equipment.map((eq) => (
                    <span
                      key={eq}
                      className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                    >
                      {eq}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Notes */}
            {surgery.notes && (
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 italic leading-snug">
                "{surgery.notes}"
              </p>
            )}

            {/* Tooltip arrow */}
            <div
              className={`absolute left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 ${
                tooltipSide === 'bottom'
                  ? '-top-1.5 border-l border-t'
                  : '-bottom-1.5 border-r border-b'
              }`}
            />
          </div>
          
          {/* Quick Delete Action */}
          <div className="absolute top-2 right-2 pointer-events-auto">
             <button
                className="p-1.5 rounded-full bg-white dark:bg-slate-700 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 shadow-sm border border-slate-200 dark:border-slate-600 transition-colors"
                title="Delete Surgery"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete?.(surgery);
                }}
             >
                <Trash2 className="w-3.5 h-3.5" />
             </button>
          </div>
        </div>
      )}
    </div>
  );
}
