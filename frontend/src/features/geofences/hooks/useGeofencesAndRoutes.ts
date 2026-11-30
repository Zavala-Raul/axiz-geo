import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  PreviewRouteRequest,
  UpsertGeofenceRequest,
  UpsertRouteRequest,
  Uuid,
} from '../../../shared/types/api';
import {
  geofencesService,
  routesService,
  type GeofenceListParams,
} from '../services/geofencesAndRoutesService';

export function useGeofencesQuery(params: GeofenceListParams = {}, enabled = true) {
  return useQuery({
    queryKey: ['geofences', params] as const,
    queryFn: () => geofencesService.list(params),
    enabled,
  });
}

export function useCreateGeofenceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpsertGeofenceRequest) => geofencesService.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['geofences'] });
    },
  });
}

export function useUpdateGeofenceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: Uuid; payload: UpsertGeofenceRequest }) =>
      geofencesService.update(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['geofences'] });
    },
  });
}

export function useDeactivateGeofenceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: Uuid) => geofencesService.deactivate(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['geofences'] });
    },
  });
}

export function useRoutesListQuery(includeInactive = false, enabled = true) {
  return useQuery({
    queryKey: ['routes', 'list', { includeInactive }] as const,
    queryFn: () => routesService.list({ includeInactive, page: 1, pageSize: 50 }),
    enabled,
  });
}

export function usePreviewRouteMutation() {
  return useMutation({
    mutationFn: (payload: PreviewRouteRequest) => routesService.preview(payload),
  });
}

export function useCreateRouteMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpsertRouteRequest) => routesService.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['routes'] });
    },
  });
}

export function useDeactivateRouteMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: Uuid) => routesService.deactivate(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['routes'] });
    },
  });
}
