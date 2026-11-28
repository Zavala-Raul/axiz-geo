import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateOperatorRequest,
  CreateUnitRequest,
  UpdateOperatorRequest,
  UpdateUnitRequest,
  Uuid,
} from '../../../shared/types/api';
import {
  operatorsService,
  unitsService,
  type CatalogQueryParams,
} from '../services/catalogsService';

export const catalogKeys = {
  units: (params: CatalogQueryParams) => ['units', params] as const,
  operators: (params: CatalogQueryParams) => ['operators', params] as const,
};

export function useUnitsQuery(params: CatalogQueryParams, enabled = true) {
  return useQuery({
    queryKey: catalogKeys.units(params),
    queryFn: () => unitsService.list(params),
    enabled,
  });
}

export function useCreateUnitMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateUnitRequest) => unitsService.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['units'] });
    },
  });
}

export function useUpdateUnitMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: Uuid; payload: UpdateUnitRequest }) =>
      unitsService.update(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['units'] });
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
    },
  });
}

export function useDeactivateUnitMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: Uuid) => unitsService.deactivate(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['units'] });
    },
  });
}

export function useOperatorsQuery(params: CatalogQueryParams, enabled = true) {
  return useQuery({
    queryKey: catalogKeys.operators(params),
    queryFn: () => operatorsService.list(params),
    enabled,
  });
}

export function useCreateOperatorMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateOperatorRequest) => operatorsService.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['operators'] });
    },
  });
}

export function useUpdateOperatorMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: Uuid; payload: UpdateOperatorRequest }) =>
      operatorsService.update(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['operators'] });
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
    },
  });
}

export function useDeactivateOperatorMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: Uuid) => operatorsService.deactivate(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['operators'] });
    },
  });
}
