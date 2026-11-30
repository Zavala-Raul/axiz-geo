import { httpClient, USE_MOCKS } from '../../../shared/api/httpClient';
import { mockCatalogAndTripStore } from '../../../shared/mocks/mockStore';
import type { RouteDto, TrackDto, Uuid } from '../../../shared/types/api';

export const historyService = {
  async getUnitTrack(unitId: Uuid, fromIso: string, toIso: string): Promise<TrackDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.getUnitTrack(unitId, fromIso, toIso);
    }
    const qs = new URLSearchParams({ from: fromIso, to: toIso });
    return httpClient.get<TrackDto>(`/units/${unitId}/track?${qs.toString()}`);
  },

  async getRouteById(routeId: Uuid): Promise<RouteDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.getRouteById(routeId);
    }
    return httpClient.get<RouteDto>(`/routes/${routeId}`);
  },
};
