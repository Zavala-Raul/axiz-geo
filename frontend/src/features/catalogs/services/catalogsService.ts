import { httpClient, USE_MOCKS } from '../../../shared/api/httpClient';
import { mockCatalogAndTripStore } from '../../../shared/mocks/mockStore';
import type {
  CreateOperatorRequest,
  CreateUnitRequest,
  OperatorDto,
  PagedResult,
  UnitDto,
  UpdateOperatorRequest,
  UpdateUnitRequest,
  Uuid,
} from '../../../shared/types/api';

export interface CatalogQueryParams {
  search?: string;
  includeInactive?: boolean;
  page?: number;
  pageSize?: number;
}

function buildCatalogQueryString(params: CatalogQueryParams): string {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.includeInactive) qs.set('includeInactive', 'true');
  qs.set('page', String(params.page ?? 1));
  qs.set('pageSize', String(params.pageSize ?? 20));
  return qs.toString();
}

export const unitsService = {
  async list(params: CatalogQueryParams = {}): Promise<PagedResult<UnitDto>> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.listUnits(params);
    }
    return httpClient.get<PagedResult<UnitDto>>(`/units?${buildCatalogQueryString(params)}`);
  },

  async create(payload: CreateUnitRequest): Promise<UnitDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.createUnit(payload);
    }
    return httpClient.post<UnitDto>('/units', payload);
  },

  async update(id: Uuid, payload: UpdateUnitRequest): Promise<UnitDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.updateUnit(id, payload);
    }
    return httpClient.put<UnitDto>(`/units/${id}`, payload);
  },

  async deactivate(id: Uuid): Promise<void> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.deactivateUnit(id);
    }
    return httpClient.delete<void>(`/units/${id}`);
  },
};

export const operatorsService = {
  async list(params: CatalogQueryParams = {}): Promise<PagedResult<OperatorDto>> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.listOperators(params);
    }
    return httpClient.get<PagedResult<OperatorDto>>(`/operators?${buildCatalogQueryString(params)}`);
  },

  async create(payload: CreateOperatorRequest): Promise<OperatorDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.createOperator(payload);
    }
    return httpClient.post<OperatorDto>('/operators', payload);
  },

  async update(id: Uuid, payload: UpdateOperatorRequest): Promise<OperatorDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.updateOperator(id, payload);
    }
    return httpClient.put<OperatorDto>(`/operators/${id}`, payload);
  },

  async deactivate(id: Uuid): Promise<void> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.deactivateOperator(id);
    }
    return httpClient.delete<void>(`/operators/${id}`);
  },
};
