import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { SurgeryRequest } from '@/lib/types';

const keys = {
  all: ['surgeries'] as const,
  detail: (id: string) => ['surgeries', id] as const,
};

export function useSurgeries(query?: Record<string, string>) {
  return useQuery({
    queryKey: [...keys.all, query],
    queryFn: async () => {
      const { data } = await api.get<SurgeryRequest[]>('/surgeries', {
        params: query,
      });
      return data;
    },
  });
}

export function useSurgery(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: async () => {
      const { data } = await api.get<SurgeryRequest>(`/surgeries/${id}`);
      return data;
    },
    enabled: !!id,
  });
}

export function useCreateSurgery() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post('/surgeries', body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useUpdateSurgeryStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/surgeries/${id}/status`, { status }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.all });
      qc.invalidateQueries({ queryKey: ['scheduler'] });
    },
  });
}

export function useCancelSurgery() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.patch(`/surgeries/${id}/cancel`, { reason }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}
