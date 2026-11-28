import { httpClient, USE_MOCKS } from '../../../shared/api/httpClient';
import { mockCatalogAndTripStore } from '../../../shared/mocks/mockStore';
import type {
  GeofenceDto,
  GeofenceKind,
  PagedResult,
  PreviewRouteRequest,
  PreviewRouteResponse,
  RouteDto,
  UpsertGeofenceRequest,
  UpsertRouteRequest,
  Uuid,
} from '../../../shared/types/api';

export interface GeofenceListParams {
  kind?: GeofenceKind;
  includeInactive?: boolean;
}

export const geofencesService = {
  async list(params: GeofenceListParams = {}): Promise<GeofenceDto[]> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.listGeofences(params);
    }
    const qs = new URLSearchParams();
    if (params.kind) qs.set('kind', params.kind);
    if (params.includeInactive) qs.set('includeInactive', 'true');
    const query = qs.toString();
    return httpClient.get<GeofenceDto[]>(`/geofences${query ? `?${query}` : ''}`);
  },

  async create(payload: UpsertGeofenceRequest): Promise<GeofenceDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.createGeofence(payload);
    }
    return httpClient.post<GeofenceDto>('/geofences', payload);
  },

  async update(id: Uuid, payload: UpsertGeofenceRequest): Promise<GeofenceDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.updateGeofence(id, payload);
    }
    return httpClient.put<GeofenceDto>(`/geofences/${id}`, payload);
  },

  async deactivate(id: Uuid): Promise<void> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.deactivateGeofence(id);
    }
    return httpClient.delete<void>(`/geofences/${id}`);
  },
};

export const routesService = {
  async list(params: { includeInactive?: boolean; page?: number; pageSize?: number } = {}): Promise<
    PagedResult<RouteDto>
  > {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.listRoutes(params);
    }
    const qs = new URLSearchParams();
    if (params.includeInactive) qs.set('includeInactive', 'true');
    qs.set('page', String(params.page ?? 1));
    qs.set('pageSize', String(params.pageSize ?? 50));
    return httpClient.get<PagedResult<RouteDto>>(`/routes?${qs.toString()}`);
  },

  async preview(payload: PreviewRouteRequest): Promise<PreviewRouteResponse> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.previewRoute(payload);
    }
    return httpClient.post<PreviewRouteResponse>('/routes/preview', payload);
  },

  async create(payload: UpsertRouteRequest): Promise<RouteDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.createRoute(payload);
    }
    return httpClient.post<RouteDto>('/routes', payload);
  },

  async update(id: Uuid, payload: UpsertRouteRequest): Promise<RouteDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.updateRoute(id, payload);
    }
    return httpClient.put<RouteDto>(`/routes/${id}`, payload);
  },

  async deactivate(id: Uuid): Promise<void> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.deactivateRoute(id);
    }
    return httpClient.delete<void>(`/routes/${id}`);
  },
};
