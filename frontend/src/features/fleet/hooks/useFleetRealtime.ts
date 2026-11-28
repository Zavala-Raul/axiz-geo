import { HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { useCallback, useEffect, useState } from 'react';
import { API_ORIGIN, USE_MOCKS } from '../../../shared/api/httpClient';
import type { AlertDto, LiveUnitDto } from '../../../shared/types/api';
import { useAuth } from '../../auth/hooks/useAuth';
import { alertsService, fleetService } from '../services/fleetAndAlertsService';
import { useLiveFleetStore } from '../store/useLiveFleetStore';

const POLLING_INTERVAL_MS = 10_000;

export function useFleetRealtime() {
  const { accessToken, hasRole } = useAuth();
  const canMonitor = hasRole(['Admin', 'Monitor']);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const setFullSnapshot = useLiveFleetStore((s) => s.setFullSnapshot);
  const upsertLiveUnit = useLiveFleetStore((s) => s.upsertLiveUnit);
  const handleAlertRaised = useLiveFleetStore((s) => s.handleAlertRaised);
  const handleAlertUpdated = useLiveFleetStore((s) => s.handleAlertUpdated);
  const setChannelStatus = useLiveFleetStore((s) => s.setChannelStatus);

  const fetchSnapshot = useCallback(async () => {
    if (!canMonitor) return;
    try {
      const [liveUnits, summary, openPaged, closedPaged] = await Promise.all([
        fleetService.getLive(),
        fleetService.getDashboardSummary(),
        alertsService.list({ status: 'New,InReview', page: 1, pageSize: 30 }),
        alertsService.list({ status: 'Resolved,Dismissed', page: 1, pageSize: 20 }),
      ]);
      setFullSnapshot({
        liveUnits,
        summary,
        openAlerts: openPaged.items,
        closedAlerts: closedPaged.items,
      });
      setSyncError(null);
    } catch {
      setSyncError('No fue posible sincronizar la flota en vivo con el servidor.');
    } finally {
      setIsInitialLoading(false);
    }
  }, [canMonitor, setFullSnapshot]);

  useEffect(() => {
    if (!canMonitor) return;

    void fetchSnapshot();

    // In mock mode, run clean 10-second polling against the shared mock store
    if (USE_MOCKS) {
      setChannelStatus('mock-polling');
      const pollId = window.setInterval(() => {
        void fetchSnapshot();
      }, POLLING_INTERVAL_MS);
      return () => window.clearInterval(pollId);
    }

    // Real API mode: connect SignalR /hubs/fleet + fallback polling every 10 s when disconnected
    if (!accessToken) return;

    setChannelStatus('connecting');
    const connection = new HubConnectionBuilder()
      .withUrl(`${API_ORIGIN}/hubs/fleet`, {
        accessTokenFactory: () => accessToken,
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on('UnitUpdated', (unit: LiveUnitDto) => {
      upsertLiveUnit(unit);
    });

    connection.on('AlertRaised', (alert: AlertDto) => {
      handleAlertRaised(alert);
    });

    connection.on('AlertUpdated', (alert: AlertDto) => {
      handleAlertUpdated(alert);
    });

    connection.onreconnecting(() => {
      setChannelStatus('polling-fallback');
    });

    connection.onreconnected(() => {
      setChannelStatus('signalr-live');
      void fetchSnapshot();
    });

    connection.onclose(() => {
      setChannelStatus('polling-fallback');
    });

    connection
      .start()
      .then(() => {
        setChannelStatus('signalr-live');
      })
      .catch(() => {
        setChannelStatus('polling-fallback');
      });

    // Plan B fallback polling: only triggers network requests when SignalR is not Connected
    const fallbackTimer = window.setInterval(() => {
      if (connection.state !== HubConnectionState.Connected) {
        setChannelStatus('polling-fallback');
        void fetchSnapshot();
      }
    }, POLLING_INTERVAL_MS);

    return () => {
      window.clearInterval(fallbackTimer);
      void connection.stop();
    };
  }, [
    accessToken,
    canMonitor,
    fetchSnapshot,
    handleAlertRaised,
    handleAlertUpdated,
    setChannelStatus,
    upsertLiveUnit,
  ]);

  return {
    isInitialLoading,
    syncError,
    refreshNow: fetchSnapshot,
  };
}
