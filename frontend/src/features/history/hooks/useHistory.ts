import { useQueries, useQuery } from '@tanstack/react-query';
import type { RouteDto, Uuid } from '../../../shared/types/api';
import { historyService } from '../services/historyService';

export function useUnitTrackQuery(unitId: Uuid | null, fromIso: string, toIso: string) {
  return useQuery({
    queryKey: ['unit-track', unitId, fromIso, toIso] as const,
    queryFn: () => historyService.getUnitTrack(unitId as Uuid, fromIso, toIso),
    enabled: Boolean(unitId),
  });
}

export function useTrackCorridorsQuery(routeIds: Uuid[]) {
  const uniqueIds = Array.from(new Set(routeIds));
  const results = useQueries({
    queries: uniqueIds.map((id) => ({
      queryKey: ['route-detail', id] as const,
      queryFn: () => historyService.getRouteById(id),
      staleTime: 60_000,
    })),
  });

  const routes: RouteDto[] = [];
  for (const r of results) {
    if (r.data) routes.push(r.data);
  }
  return routes;
}
