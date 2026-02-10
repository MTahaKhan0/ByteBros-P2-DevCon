'use client';

import { useState, useEffect } from 'react';
import { X, Check, User, Stethoscope, Trash2, AlertTriangle } from 'lucide-react';
import type { SurgeryPriority, GanttSurgery } from './SurgeryCard';

interface SurgeryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (details: Partial<GanttSurgery>) => void;
  onDelete?: () => void;
  mode: 'create' | 'edit';
  initialData?: Partial<GanttSurgery>;
  initialStartTime?: Date;
  initialEndTime?: Date;
  initialRoomId?: string;
}

export function SurgeryModal({
  isOpen,
  onClose,
  onSave,
  onDelete,
  mode,
  initialData,
  initialStartTime,
  initialEndTime,
  initialRoomId,
}: SurgeryModalProps) {
  const [procedureName, setProcedureName] = useState('');
  const [surgeon, setSurgeon] = useState('Dr. Sarah Chen');
  const [patientName, setPatientName] = useState('');
  const [priority, setPriority] = useState<SurgeryPriority>('ELECTIVE');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Reset or Fill form when opening
  useEffect(() => {
    if (isOpen) {
      setShowDeleteConfirm(false);
      if (mode === 'edit' && initialData) {
        setProcedureName(initialData.procedureName || '');
        setSurgeon(initialData.surgeon || 'Dr. Sarah Chen');
        setPatientName(initialData.patientName || '');
        setPriority(initialData.priority || 'ELECTIVE');
      } else {
        setProcedureName('');
        setPatientName('');
        setPriority('ELECTIVE');
        setSurgeon('Dr. Sarah Chen');
      }
    }
  }, [isOpen, mode, initialData]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      procedureName: procedureName || 'New Procedure',
      surgeon,
      patientName: patientName || 'Unknown Patient',
      priority,
      status: mode === 'edit' ? initialData?.status : 'SCHEDULED',
    });
    onClose();
  };

  const startTime = mode === 'edit' ? initialData?.startTime : initialStartTime;
  const endTime = mode === 'edit' ? initialData?.endTime : initialEndTime;
  const roomId = mode === 'edit' ? initialData?.operatingRoomId : initialRoomId;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-200 dark:border-slate-700">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {mode === 'create' ? 'Schedule Surgery' : 'Edit Surgery'}
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-slate-500 dark:text-slate-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          
          {/* Time & Room Info (Read-only) */}
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-xs text-blue-800 dark:text-blue-200 flex justify-between">
            <span>
              <strong>Room:</strong> {roomId?.replace('or-', 'OR-')}
            </span>
            <span>
              {startTime?.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - {endTime?.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
            </span>
          </div>

          {/* Procedure Name */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Procedure Name
            </label>
            <input
              type="text"
              required
              autoFocus={mode === 'create'}
              placeholder="e.g. Appendectomy"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all"
              value={procedureName}
              onChange={(e) => setProcedureName(e.target.value)}
            />
          </div>

          {/* Surgeon */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Surgeon
            </label>
            <div className="relative">
              <Stethoscope className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <select
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all appearance-none"
                value={surgeon}
                onChange={(e) => setSurgeon(e.target.value)}
              >
                <option>Dr. Sarah Chen</option>
                <option>Dr. Michael Jones</option>
                <option>Dr. Emily Park</option>
                <option>Dr. David Kim</option>
                <option>Dr. Lisa Wang</option>
              </select>
            </div>
          </div>

          {/* Patient */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Patient Name
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                required
                placeholder="e.g. John Doe"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
              />
            </div>
          </div>

          {/* Priority */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Priority
            </label>
            <div className="flex gap-2">
              {(['ELECTIVE', 'URGENT', 'EMERGENCY'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`
                    flex-1 py-2 px-2 rounded-lg text-xs font-bold uppercase tracking-wide border transition-all
                    ${priority === p 
                      ? p === 'EMERGENCY' ? 'bg-red-100 text-red-700 border-red-300 dark:bg-red-900/50 dark:text-red-200 dark:border-red-700'
                      : p === 'URGENT' ? 'bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/50 dark:text-amber-200 dark:border-amber-700'
                      : 'bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-900/50 dark:text-emerald-200 dark:border-emerald-700'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }
                  `}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="pt-4 flex items-center justify-between border-t border-slate-100 dark:border-slate-700 mt-6">
            
            {/* Delete / Cancel Left */}
            <div className="flex gap-2">
               {mode === 'edit' && onDelete && (
                !showDeleteConfirm ? (
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    className="px-3 py-2 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 transition-colors flex items-center gap-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ) : (
                   <div className="flex items-center gap-2 animate-in slide-in-from-left-2 fade-in">
                      <span className="text-xs text-red-600 font-medium">Unknown?</span>
                      <button
                        type="button"
                        onClick={() => { onDelete(); onClose(); }}
                        className="px-3 py-2 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 shadow-sm"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(false)}
                        className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <X className="w-4 h-4" />
                      </button>
                   </div>
                )
              )}
            </div>

            {/* Save / Cancel Right */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-sm font-medium bg-primary-600 hover:bg-primary-700 text-white shadow-lg shadow-primary-500/30 transition-all flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                {mode === 'create' ? 'Schedule' : 'Save Changes'}
              </button>
            </div>
          </div>

        </form>
      </div>
    </div>
  );
}
