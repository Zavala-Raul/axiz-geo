import { httpClient, USE_MOCKS } from '../../../shared/api/httpClient';
import { mockCatalogAndTripStore } from '../../../shared/mocks/mockStore';
import type {
  AlertDto,
  AlertType,
  DashboardSummaryDto,
  LiveUnitDto,
  PagedResult,
  Uuid,
} from '../../../shared/types/api';

export interface AlertsListParams {
  status?: string; // e.g. "New,InReview" or "Resolved,Dismissed"
  type?: AlertType;
  unitId?: Uuid;
  page?: number;
  pageSize?: number;
}

export const fleetService = {
  async getLive(): Promise<LiveUnitDto[]> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.getLiveFleet();
    }
    return httpClient.get<LiveUnitDto[]>('/fleet/live');
  },

  async getDashboardSummary(): Promise<DashboardSummaryDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.getDashboardSummary();
    }
    return httpClient.get<DashboardSummaryDto>('/dashboard/summary');
  },
};

export const alertsService = {
  async list(params: AlertsListParams = {}): Promise<PagedResult<AlertDto>> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.listAlerts(params);
    }
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.type) qs.set('type', params.type);
    if (params.unitId) qs.set('unitId', params.unitId);
    qs.set('page', String(params.page ?? 1));
    qs.set('pageSize', String(params.pageSize ?? 30));
    return httpClient.get<PagedResult<AlertDto>>(`/alerts?${qs.toString()}`);
  },

  async review(id: Uuid, attendedByName?: string): Promise<AlertDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.reviewAlert(id, attendedByName ?? 'Monitor C4');
    }
    return httpClient.post<AlertDto>(`/alerts/${id}/review`);
  },

  async resolve(id: Uuid, resolution: string, attendedByName?: string): Promise<AlertDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.resolveAlert(id, resolution, attendedByName ?? 'Monitor C4');
    }
    return httpClient.post<AlertDto>(`/alerts/${id}/resolve`, { resolution });
  },

  async dismiss(id: Uuid, resolution: string, attendedByName?: string): Promise<AlertDto> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.dismissAlert(id, resolution, attendedByName ?? 'Monitor C4');
    }
    return httpClient.post<AlertDto>(`/alerts/${id}/dismiss`, { resolution });
  },
};
