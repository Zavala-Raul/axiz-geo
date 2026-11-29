import { httpClient, USE_MOCKS } from '../../../shared/api/httpClient';
import { mockCatalogAndTripStore } from '../../../shared/mocks/mockStore';
import type { TelemetryBatchRequest, TelemetryBatchResponse } from '../../../shared/types/api';

export const telemetryService = {
  async sendBatch(payload: TelemetryBatchRequest): Promise<TelemetryBatchResponse> {
    if (USE_MOCKS) {
      return mockCatalogAndTripStore.ingestTelemetryBatch(payload);
    }
    return httpClient.post<TelemetryBatchResponse>('/telemetry/batch', payload);
  },
};
