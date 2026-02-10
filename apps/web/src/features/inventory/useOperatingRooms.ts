import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { OperatingRoom } from '@/lib/types';

const keys = {
  all: ['operating-rooms'] as const,
  detail: (id: string) => ['operating-rooms', id] as const,
};

export function useOperatingRooms() {
  return useQuery({
    queryKey: keys.all,
    queryFn: async () => {
      const { data } = await api.get<OperatingRoom[]>('/operating-rooms');
      return data;
    },
  });
}

export function useCreateOperatingRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post('/operating-rooms', body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useUpdateOperatingRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
      api.patch(`/operating-rooms/${id}`, body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useDeleteOperatingRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/operating-rooms/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}
