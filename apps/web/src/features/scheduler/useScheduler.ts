import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { ScheduleEntry, SurgeryRequest } from '@/lib/types';

/* ─── Keys ───────────────────────────────────────────────────────────────── */
const keys = {
  daily: (date: string) => ['scheduler', 'daily', date] as const,
};

/* ─── Queries ────────────────────────────────────────────────────────────── */
export function useDailySchedule(date: string) {
  return useQuery({
    queryKey: keys.daily(date),
    queryFn: async () => {
      const { data } = await api.get<ScheduleEntry[]>(
        `/scheduler/daily/${date}`,
      );
      return data;
    },
    enabled: !!date,
  });
}

/* ─── Mutations ──────────────────────────────────────────────────────────── */
export function useScheduleSurgery() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (surgeryId: string) =>
      api.post(`/scheduler/schedule/${surgeryId}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['scheduler'] }),
  });
}

export function useAutoSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/scheduler/auto-schedule').then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['scheduler'] }),
  });
}
