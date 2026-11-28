import { httpClient, USE_MOCKS } from '../../../shared/api/httpClient';
import { mockCatalogAndTripStore } from '../../../shared/mocks/mockStore';
import type {
  CreateTripRequest,
  PagedResult,
  RouteDto,
  TripDetailDto,
  TripDto,
  TripStatus,
  Uuid,
} from '../../../shared/types/api';

export interface TripsQueryParams {
  status?: TripStatus;
  unitId?: Uuid;
  operatorId?: Uuid;
  page?: number;
  pageSize?: number;
}

function buildTripsQueryString(params: TripsQueryParams): string {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.unitId) qs.set('unitId', params.unitId);
  if (params.operatorId) qs.set('operatorId', params.operatorId);
  qs.set('page', String(params.page ?? 1));
  qs.set('pageSize', String(params.pageSize ?? 20));
  return qs.toString();
}

export const tripsService = {
  async list(params: TripsQueryParams = {}): Promise<PagedResult<TripDto>> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.listTrips(params);
    }
    return httpClient.get<PagedResult<TripDto>>(`/trips?${buildTripsQueryString(params)}`);
  },

  async listMine(operatorId: Uuid | null): Promise<TripDto[]> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.listMyTrips(operatorId);
    }
    return httpClient.get<TripDto[]>('/trips/mine');
  },

  async getById(id: Uuid): Promise<TripDetailDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.getTripById(id);
    }
    return httpClient.get<TripDetailDto>(`/trips/${id}`);
  },

  async listActiveRoutes(): Promise<PagedResult<RouteDto>> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.listRoutes({ includeInactive: false, page: 1, pageSize: 100 });
    }
    return httpClient.get<PagedResult<RouteDto>>('/routes?page=1&pageSize=100');
  },

  async create(payload: CreateTripRequest): Promise<TripDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.createTrip(payload);
    }
    return httpClient.post<TripDto>('/trips', payload);
  },

  async start(id: Uuid): Promise<TripDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.startTrip(id);
    }
    return httpClient.post<TripDto>(`/trips/${id}/start`);
  },

  async finish(id: Uuid): Promise<TripDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.finishTrip(id);
    }
    return httpClient.post<TripDto>(`/trips/${id}/finish`);
  },

  async cancel(id: Uuid): Promise<TripDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.cancelTrip(id);
    }
    return httpClient.post<TripDto>(`/trips/${id}/cancel`);
  },
};
