import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Equipment } from '@/lib/types';

const keys = {
  all: ['equipment'] as const,
  available: ['equipment', 'available'] as const,
};

export function useEquipment() {
  return useQuery({
    queryKey: keys.all,
    queryFn: async () => {
      const { data } = await api.get<Equipment[]>('/equipment');
      return data;
    },
  });
}

export function useAvailableEquipment() {
  return useQuery({
    queryKey: keys.available,
    queryFn: async () => {
      const { data } = await api.get<Equipment[]>('/equipment/available');
      return data;
    },
  });
}

export function useCreateEquipment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post('/equipment', body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useUpdateSterilization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api
        .patch(`/equipment/${id}/sterilization-status`, { status })
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.all });
      qc.invalidateQueries({ queryKey: keys.available });
    },
  });
}
