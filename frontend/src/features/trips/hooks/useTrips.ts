import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateTripRequest, Uuid } from '../../../shared/types/api';
import { tripsService, type TripsQueryParams } from '../services/tripsService';

export const tripKeys = {
  list: (params: TripsQueryParams) => ['trips', 'list', params] as const,
  mine: (operatorId: Uuid | null) => ['trips', 'mine', operatorId] as const,
  detail: (id: Uuid | null) => ['trips', 'detail', id] as const,
  routes: ['routes', 'active-options'] as const,
};

export function useTripsQuery(params: TripsQueryParams, enabled = true) {
  return useQuery({
    queryKey: tripKeys.list(params),
    queryFn: () => tripsService.list(params),
    enabled,
  });
}

export function useMyTripsQuery(operatorId: Uuid | null, enabled = true) {
  return useQuery({
    queryKey: tripKeys.mine(operatorId),
    queryFn: () => tripsService.listMine(operatorId),
    enabled,
  });
}

export function useTripDetailQuery(id: Uuid | null) {
  return useQuery({
    queryKey: tripKeys.detail(id),
    queryFn: () => tripsService.getById(id as Uuid),
    enabled: Boolean(id),
  });
}

export function useAvailableRoutesQuery(enabled = true) {
  return useQuery({
    queryKey: tripKeys.routes,
    queryFn: () => tripsService.listActiveRoutes(),
    enabled,
  });
}

export function useCreateTripMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateTripRequest) => tripsService.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
    },
  });
}

export function useStartTripMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: Uuid) => tripsService.start(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
    },
  });
}

export function useFinishTripMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: Uuid) => tripsService.finish(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
    },
  });
}

export function useCancelTripMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: Uuid) => tripsService.cancel(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
    },
  });
}
