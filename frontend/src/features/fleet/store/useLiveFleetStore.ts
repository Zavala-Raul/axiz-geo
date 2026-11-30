import { create } from 'zustand';
import type {
  AlertDto,
  DashboardSummaryDto,
  LiveUnitDto,
  Uuid,
} from '../../../shared/types/api';

export type RealtimeChannelStatus =
  | 'connecting'
  | 'signalr-live'
  | 'polling-fallback'
  | 'mock-polling';

interface LiveFleetState {
  liveUnits: LiveUnitDto[];
  summary: DashboardSummaryDto;
  openAlerts: AlertDto[];
  closedAlerts: AlertDto[];
  selectedUnitId: Uuid | null;
  channelStatus: RealtimeChannelStatus;
  lastSyncedAt: string | null;
  toastAlert: AlertDto | null;

  setFullSnapshot: (payload: {
    liveUnits: LiveUnitDto[];
    summary: DashboardSummaryDto;
    openAlerts: AlertDto[];
    closedAlerts: AlertDto[];
  }) => void;
  upsertLiveUnit: (unit: LiveUnitDto) => void;
  handleAlertRaised: (alert: AlertDto) => void;
  handleAlertUpdated: (alert: AlertDto) => void;
  selectUnit: (unitId: Uuid | null) => void;
  setChannelStatus: (status: RealtimeChannelStatus) => void;
  clearToastAlert: () => void;
}

function recomputeSummary(units: LiveUnitDto[], openAlertsCount: number): DashboardSummaryDto {
  return {
    activeTrips: units.filter((u) => Boolean(u.tripId)).length,
    unitsOnRoute: units.filter((u) => u.liveStatus === 'OnRoute').length,
    unitsDeviated: units.filter((u) => u.liveStatus === 'Deviated').length,
    unitsNoSignal: units.filter((u) => u.liveStatus === 'NoSignal').length,
    openAlerts: openAlertsCount,
  };
}

export const useLiveFleetStore = create<LiveFleetState>((set) => ({
  liveUnits: [],
  summary: {
    activeTrips: 0,
    unitsOnRoute: 0,
    unitsDeviated: 0,
    unitsNoSignal: 0,
    openAlerts: 0,
  },
  openAlerts: [],
  closedAlerts: [],
  selectedUnitId: null,
  channelStatus: 'connecting',
  lastSyncedAt: null,
  toastAlert: null,

  setFullSnapshot: ({ liveUnits, summary, openAlerts, closedAlerts }) =>
    set({
      liveUnits,
      summary,
      openAlerts,
      closedAlerts,
      lastSyncedAt: new Date().toISOString(),
    }),

  upsertLiveUnit: (unit) =>
    set((state) => {
      const exists = state.liveUnits.some((u) => u.unitId === unit.unitId);
      const nextUnits = exists
        ? state.liveUnits.map((u) => (u.unitId === unit.unitId ? unit : u))
        : [unit, ...state.liveUnits];
      return {
        liveUnits: nextUnits,
        summary: recomputeSummary(nextUnits, state.openAlerts.length),
        lastSyncedAt: new Date().toISOString(),
      };
    }),

  handleAlertRaised: (alert) =>
    set((state) => {
      const withoutDup = state.openAlerts.filter((a) => a.id !== alert.id);
      const nextOpen = [alert, ...withoutDup];
      return {
        openAlerts: nextOpen,
        summary: recomputeSummary(state.liveUnits, nextOpen.length),
        toastAlert: alert,
        lastSyncedAt: new Date().toISOString(),
      };
    }),

  handleAlertUpdated: (alert) =>
    set((state) => {
      const isOpen = alert.status === 'New' || alert.status === 'InReview';
      const nextOpen = isOpen
        ? state.openAlerts.map((a) => (a.id === alert.id ? alert : a))
        : state.openAlerts.filter((a) => a.id !== alert.id);
      const nextClosed = isOpen
        ? state.closedAlerts
        : [alert, ...state.closedAlerts.filter((a) => a.id !== alert.id)];
      return {
        openAlerts: nextOpen,
        closedAlerts: nextClosed,
        summary: recomputeSummary(state.liveUnits, nextOpen.length),
        lastSyncedAt: new Date().toISOString(),
      };
    }),

  selectUnit: (unitId) => set({ selectedUnitId: unitId }),

  setChannelStatus: (status) => set({ channelStatus: status }),

  clearToastAlert: () => set({ toastAlert: null }),
}));
