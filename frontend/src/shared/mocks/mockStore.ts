import { lineString, point, pointToLineDistance } from '@turf/turf';
import { ApiError } from '../api/httpClient';
import type {
  AlertDto,
  AlertStatus,
  AlertType,
  CreateOperatorRequest,
  CreateTripRequest,
  CreateUnitRequest,
  DashboardSummaryDto,
  GeofenceDto,
  GeofenceKind,
  LiveUnitDto,
  OperatorDto,
  PagedResult,
  PositionInput,
  PreviewRouteRequest,
  PreviewRouteResponse,
  RouteDto,
  TelemetryBatchRequest,
  TelemetryBatchResponse,
  TrackDto,
  TrackEventDto,
  TrackPointDto,
  TripDetailDto,
  TripDto,
  TripStatus,
  UnitDto,
  UpdateOperatorRequest,
  UpdateUnitRequest,
  UpsertGeofenceRequest,
  UpsertRouteRequest,
  Uuid,
} from '../types/api';
import { toUtcIsoString } from '../utils/date';
import { computeLineDistanceMeters } from '../utils/geoJsonBuilders';

const MOCK_DB_STORAGE_KEY = 'axiz_geo_mock_db_v4';

interface StoredMockPosition extends PositionInput {
  unitId: Uuid;
  insideCorridor: boolean;
  isLate: boolean;
}

interface MockDbState {
  units: UnitDto[];
  operators: OperatorDto[];
  routes: RouteDto[];
  geofences: GeofenceDto[];
  trips: TripDto[];
  liveFleet: LiveUnitDto[];
  alerts: AlertDto[];
  positions: StoredMockPosition[];
}

function buildInitialMockDb(): MockDbState {
  const now = Date.now();

  const units: UnitDto[] = [
    {
      id: '30000000-0000-0000-0000-000000000101',
      economicNumber: 'T-101',
      plates: '84-AK-2L',
      brand: 'Kenworth',
      model: 'T680',
      year: 2024,
      heightMeters: 4.1,
      weightTons: 36,
      isActive: true,
    },
    {
      id: '30000000-0000-0000-0000-000000000102',
      economicNumber: 'T-102',
      plates: '91-BM-7P',
      brand: 'Freightliner',
      model: 'Cascadia',
      year: 2023,
      heightMeters: 4.0,
      weightTons: 34,
      isActive: true,
    },
    {
      id: '30000000-0000-0000-0000-000000000103',
      economicNumber: 'T-103',
      plates: '52-CN-9R',
      brand: 'International',
      model: 'LT625',
      year: 2025,
      heightMeters: 4.15,
      weightTons: 38,
      isActive: true,
    },
  ];

  const operators: OperatorDto[] = [
    {
      id: '20000000-0000-0000-0000-000000000101',
      fullName: 'Carlos Méndez',
      licenseNumber: 'FED-TAM-884120',
      phone: '+52 867 100 2001',
      email: 'operador1@axiz.demo',
      userId: '10000000-0000-0000-0000-000000000003',
      isActive: true,
    },
    {
      id: '20000000-0000-0000-0000-000000000102',
      fullName: 'Jorge Villarreal',
      licenseNumber: 'FED-TAM-884121',
      phone: '+52 867 100 2002',
      email: 'operador2@axiz.demo',
      userId: '10000000-0000-0000-0000-000000000004',
      isActive: true,
    },
    {
      id: '20000000-0000-0000-0000-000000000103',
      fullName: 'Roberto Garza',
      licenseNumber: 'FED-TAM-884122',
      phone: '+52 867 100 2003',
      email: 'operador3@axiz.demo',
      userId: '10000000-0000-0000-0000-000000000005',
      isActive: true,
    },
  ];

  const routes: RouteDto[] = [
    {
      id: '40000000-0000-0000-0000-000000000001',
      name: 'Puente III Comercio Mundial → Parque Industrial Oradel',
      waypoints: [
        { type: 'Point', coordinates: [-99.5371, 27.5973] },
        { type: 'Point', coordinates: [-99.548, 27.4755] },
      ],
      path: {
        type: 'LineString',
        coordinates: [
          [-99.5371, 27.5973],
          [-99.5455, 27.582],
          [-99.559, 27.555],
          [-99.5665, 27.523],
          [-99.562, 27.492],
          [-99.548, 27.4755],
        ],
      },
      corridorMeters: 150,
      distanceMeters: 14800,
      durationSeconds: 1140,
      isActive: true,
      createdAt: toUtcIsoString(now - 86400000),
      createdBy: 'Coordinación General Axiz',
    },
    {
      id: '40000000-0000-0000-0000-000000000002',
      name: 'Parque Industrial Oradel → Salida MX-85 Monterrey',
      waypoints: [
        { type: 'Point', coordinates: [-99.548, 27.4755] },
        { type: 'Point', coordinates: [-99.5152, 27.4426] },
      ],
      path: {
        type: 'LineString',
        coordinates: [
          [-99.548, 27.4755],
          [-99.536, 27.462],
          [-99.524, 27.451],
          [-99.5152, 27.4426],
        ],
      },
      corridorMeters: 150,
      distanceMeters: 5200,
      durationSeconds: 480,
      isActive: true,
      createdAt: toUtcIsoString(now - 72000000),
      createdBy: 'Coordinación General Axiz',
    },
  ];

  const trips: TripDto[] = [
    {
      id: '50000000-0000-0000-0000-000000000001',
      unit: { id: units[0].id, economicNumber: units[0].economicNumber },
      operator: { id: operators[0].id, fullName: operators[0].fullName },
      route: { id: routes[0].id, name: routes[0].name },
      status: 'InProgress',
      scheduledStart: toUtcIsoString(now - 25 * 60 * 1000),
      startedAt: toUtcIsoString(now - 20 * 60 * 1000),
      lastPositionAt: toUtcIsoString(now - 22 * 1000),
      notes: 'Cruce de importación caja seca 53 pies',
    },
    {
      id: '50000000-0000-0000-0000-000000000002',
      unit: { id: units[1].id, economicNumber: units[1].economicNumber },
      operator: { id: operators[1].id, fullName: operators[1].fullName },
      route: { id: routes[1].id, name: routes[1].name },
      status: 'InProgress',
      scheduledStart: toUtcIsoString(now - 35 * 60 * 1000),
      startedAt: toUtcIsoString(now - 30 * 60 * 1000),
      lastPositionAt: toUtcIsoString(now - 38 * 1000),
      notes: 'Salida rumbo a Monterrey por MX-85',
    },
    {
      id: '50000000-0000-0000-0000-000000000003',
      unit: { id: units[2].id, economicNumber: units[2].economicNumber },
      operator: { id: operators[2].id, fullName: operators[2].fullName },
      route: { id: routes[0].id, name: routes[0].name },
      status: 'Scheduled',
      scheduledStart: toUtcIsoString(now + 60 * 60 * 1000),
      notes: 'Turno vespertino programado en Puente III',
    },
  ];

  const geofences: GeofenceDto[] = [
    {
      id: '60000000-0000-0000-0000-000000000001',
      name: 'Recinto Aduanal Puente III',
      type: 'Circle',
      kind: 'Allowed',
      geometry: { type: 'Point', coordinates: [-99.5371, 27.5973] },
      radiusMeters: 500,
      color: '#1B8A5A',
      isActive: true,
      createdAt: toUtcIsoString(now - 90000000),
    },
    {
      id: '60000000-0000-0000-0000-000000000002',
      name: 'Zona Restringida Centro Histórico',
      type: 'Polygon',
      kind: 'Restricted',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-99.515, 27.501],
            [-99.501, 27.501],
            [-99.501, 27.489],
            [-99.515, 27.489],
            [-99.515, 27.501],
          ],
        ],
      },
      color: '#DC2626',
      isActive: true,
      createdAt: toUtcIsoString(now - 85000000),
    },
  ];

  const alerts: AlertDto[] = [
    {
      id: '70000000-0000-0000-0000-000000000001',
      type: 'Deviation',
      severity: 'High',
      status: 'New',
      message:
        'Unidad T-102 fuera del corredor autorizado (~350 m, 2 posiciones consecutivas confirmadas).',
      unit: { id: units[1].id, economicNumber: units[1].economicNumber },
      trip: { id: trips[1].id, routeName: routes[1].name },
      operatorName: operators[1].fullName,
      location: { type: 'Point', coordinates: [-99.5195, 27.4685] },
      isHistorical: false,
      createdAt: toUtcIsoString(now - 45 * 1000),
    },
    {
      id: '70000000-0000-0000-0000-000000000002',
      type: 'RestrictedZone',
      severity: 'Medium',
      status: 'Resolved',
      message: 'Aproximación perimetral a Zona Restringida Centro Histórico.',
      unit: { id: units[0].id, economicNumber: units[0].economicNumber },
      trip: { id: trips[0].id, routeName: routes[0].name },
      operatorName: operators[0].fullName,
      location: { type: 'Point', coordinates: [-99.515, 27.501] },
      geofenceId: geofences[1].id,
      isHistorical: false,
      createdAt: toUtcIsoString(now - 3600 * 1000),
      attendedBy: 'Mónica Treviño',
      attendedAt: toUtcIsoString(now - 3300 * 1000),
      resolution: 'Verificado con operador; maniobra autorizada en vialidad lateral.',
    },
  ];

  const liveFleet: LiveUnitDto[] = [
    {
      unitId: units[1].id,
      economicNumber: units[1].economicNumber,
      operatorName: operators[1].fullName,
      tripId: trips[1].id,
      routeName: routes[1].name,
      liveStatus: 'Deviated',
      location: { type: 'Point', coordinates: [-99.5195, 27.4685] },
      speedKmh: 18,
      heading: 125,
      accuracyMeters: 9,
      capturedAt: toUtcIsoString(now - 38 * 1000),
      openAlerts: 1,
    },
    {
      unitId: units[0].id,
      economicNumber: units[0].economicNumber,
      operatorName: operators[0].fullName,
      tripId: trips[0].id,
      routeName: routes[0].name,
      liveStatus: 'OnRoute',
      location: { type: 'Point', coordinates: [-99.559, 27.555] },
      speedKmh: 74,
      heading: 195,
      accuracyMeters: 8.5,
      capturedAt: toUtcIsoString(now - 22 * 1000),
      openAlerts: 0,
    },
    {
      unitId: units[2].id,
      economicNumber: units[2].economicNumber,
      operatorName: operators[2].fullName,
      liveStatus: 'Idle',
      location: { type: 'Point', coordinates: [-99.5371, 27.5973] },
      speedKmh: 0,
      heading: 0,
      accuracyMeters: 6,
      capturedAt: toUtcIsoString(now - 110 * 1000),
      openAlerts: 0,
    },
  ];

  const positions: StoredMockPosition[] = [
    // T-101 normal progression along Puente III -> Oradel
    {
      id: '80000000-0000-0000-0000-000000000001',
      tripId: trips[0].id,
      unitId: units[0].id,
      location: { type: 'Point', coordinates: [-99.5371, 27.5973] },
      accuracyMeters: 8,
      speedKmh: 45,
      heading: 195,
      capturedAt: toUtcIsoString(now - 18 * 60 * 1000),
      source: 'Simulator',
      insideCorridor: true,
      isLate: false,
    },
    {
      id: '80000000-0000-0000-0000-000000000002',
      tripId: trips[0].id,
      unitId: units[0].id,
      location: { type: 'Point', coordinates: [-99.5455, 27.582] },
      accuracyMeters: 9,
      speedKmh: 68,
      heading: 198,
      capturedAt: toUtcIsoString(now - 12 * 60 * 1000),
      source: 'Simulator',
      insideCorridor: true,
      isLate: false,
    },
    {
      id: '80000000-0000-0000-0000-000000000003',
      tripId: trips[0].id,
      unitId: units[0].id,
      location: { type: 'Point', coordinates: [-99.559, 27.555] },
      accuracyMeters: 8.5,
      speedKmh: 74,
      heading: 195,
      capturedAt: toUtcIsoString(now - 22 * 1000),
      source: 'Simulator',
      insideCorridor: true,
      isLate: false,
    },
    // T-102 progression on Oradel -> MX-85 followed by 2 deviated points
    {
      id: '80000000-0000-0000-0000-000000000004',
      tripId: trips[1].id,
      unitId: units[1].id,
      location: { type: 'Point', coordinates: [-99.548, 27.4755] },
      accuracyMeters: 7,
      speedKmh: 52,
      heading: 135,
      capturedAt: toUtcIsoString(now - 26 * 60 * 1000),
      source: 'Simulator',
      insideCorridor: true,
      isLate: false,
    },
    {
      id: '80000000-0000-0000-0000-000000000005',
      tripId: trips[1].id,
      unitId: units[1].id,
      location: { type: 'Point', coordinates: [-99.536, 27.462] },
      accuracyMeters: 8,
      speedKmh: 60,
      heading: 130,
      capturedAt: toUtcIsoString(now - 14 * 60 * 1000),
      source: 'Simulator',
      insideCorridor: true,
      isLate: false,
    },
    {
      id: '80000000-0000-0000-0000-000000000006',
      tripId: trips[1].id,
      unitId: units[1].id,
      location: { type: 'Point', coordinates: [-99.5225, 27.4665] },
      accuracyMeters: 9,
      speedKmh: 24,
      heading: 95,
      capturedAt: toUtcIsoString(now - 90 * 1000),
      source: 'Simulator',
      insideCorridor: false,
      isLate: false,
    },
    {
      id: '80000000-0000-0000-0000-000000000007',
      tripId: trips[1].id,
      unitId: units[1].id,
      location: { type: 'Point', coordinates: [-99.5195, 27.4685] },
      accuracyMeters: 9,
      speedKmh: 18,
      heading: 125,
      capturedAt: toUtcIsoString(now - 38 * 1000),
      source: 'Simulator',
      insideCorridor: false,
      isLate: false,
    },
  ];

  return { units, operators, routes, geofences, trips, liveFleet, alerts, positions };
}

function loadDb(): MockDbState {
  try {
    const raw = localStorage.getItem(MOCK_DB_STORAGE_KEY);
    if (!raw) {
      const initial = buildInitialMockDb();
      localStorage.setItem(MOCK_DB_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as MockDbState;
  } catch {
    const initial = buildInitialMockDb();
    localStorage.setItem(MOCK_DB_STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
}

function saveDb(state: MockDbState): void {
  localStorage.setItem(MOCK_DB_STORAGE_KEY, JSON.stringify(state));
}

function paginate<T>(items: T[], page: number, pageSize: number): PagedResult<T> {
  const safePage = Math.max(1, page);
  const safeSize = Math.min(100, Math.max(1, pageSize));
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    pageSize: safeSize,
    totalCount: items.length,
  };
}

const delay = (ms = 140) => new Promise((resolve) => setTimeout(resolve, ms));

export const mockCatalogAndTripStore = {
  // ==================== UNITS ====================
  async listUnits(params: {
    search?: string;
    includeInactive?: boolean;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<UnitDto>> {
    await delay();
    const db = loadDb();
    const term = params.search?.trim().toLowerCase() ?? '';
    const filtered = db.units.filter((u) => {
      if (!params.includeInactive && !u.isActive) return false;
      if (!term) return true;
      return (
        u.economicNumber.toLowerCase().includes(term) ||
        u.plates.toLowerCase().includes(term) ||
        u.brand.toLowerCase().includes(term) ||
        u.model.toLowerCase().includes(term)
      );
    });
    return paginate(filtered, params.page ?? 1, params.pageSize ?? 20);
  },

  async createUnit(req: CreateUnitRequest): Promise<UnitDto> {
    await delay();
    const db = loadDb();
    const exists = db.units.some(
      (u) => u.economicNumber.toLowerCase() === req.economicNumber.trim().toLowerCase(),
    );
    if (exists) {
      throw new ApiError(
        `Ya existe una unidad con el número económico '${req.economicNumber}'.`,
        409,
      );
    }

    const created: UnitDto = {
      id: crypto.randomUUID(),
      economicNumber: req.economicNumber.trim().toUpperCase(),
      plates: req.plates.trim().toUpperCase(),
      brand: req.brand.trim(),
      model: req.model.trim(),
      year: req.year,
      heightMeters: req.heightMeters,
      weightTons: req.weightTons,
      isActive: true,
    };
    db.units.unshift(created);
    saveDb(db);
    return created;
  },

  async updateUnit(id: Uuid, req: UpdateUnitRequest): Promise<UnitDto> {
    await delay();
    const db = loadDb();
    const idx = db.units.findIndex((u) => u.id === id);
    if (idx === -1) {
      throw new ApiError('La unidad solicitada no existe.', 404);
    }
    const duplicate = db.units.some(
      (u) =>
        u.id !== id && u.economicNumber.toLowerCase() === req.economicNumber.trim().toLowerCase(),
    );
    if (duplicate) {
      throw new ApiError(
        `Ya existe otra unidad con el número económico '${req.economicNumber}'.`,
        409,
      );
    }

    if (!req.isActive) {
      const hasActiveTrip = db.trips.some(
        (t) => t.unit.id === id && t.status === 'InProgress',
      );
      if (hasActiveTrip) {
        throw new ApiError(
          'No se puede desactivar una unidad que tiene un viaje en curso (InProgress).',
          409,
        );
      }
    }

    const updated: UnitDto = {
      id,
      economicNumber: req.economicNumber.trim().toUpperCase(),
      plates: req.plates.trim().toUpperCase(),
      brand: req.brand.trim(),
      model: req.model.trim(),
      year: req.year,
      heightMeters: req.heightMeters,
      weightTons: req.weightTons,
      isActive: req.isActive,
    };
    db.units[idx] = updated;
    db.trips = db.trips.map((t) =>
      t.unit.id === id ? { ...t, unit: { id, economicNumber: updated.economicNumber } } : t,
    );
    saveDb(db);
    return updated;
  },

  async deactivateUnit(id: Uuid): Promise<void> {
    await delay();
    const db = loadDb();
    const unit = db.units.find((u) => u.id === id);
    if (!unit) throw new ApiError('La unidad solicitada no existe.', 404);

    const hasActiveTrip = db.trips.some((t) => t.unit.id === id && t.status === 'InProgress');
    if (hasActiveTrip) {
      throw new ApiError(
        'No se puede desactivar una unidad que tiene un viaje en curso (InProgress).',
        409,
      );
    }
    unit.isActive = false;
    saveDb(db);
  },

  // ==================== OPERATORS ====================
  async listOperators(params: {
    search?: string;
    includeInactive?: boolean;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<OperatorDto>> {
    await delay();
    const db = loadDb();
    const term = params.search?.trim().toLowerCase() ?? '';
    const filtered = db.operators.filter((op) => {
      if (!params.includeInactive && !op.isActive) return false;
      if (!term) return true;
      return (
        op.fullName.toLowerCase().includes(term) ||
        op.licenseNumber.toLowerCase().includes(term) ||
        op.email.toLowerCase().includes(term) ||
        op.phone.toLowerCase().includes(term)
      );
    });
    return paginate(filtered, params.page ?? 1, params.pageSize ?? 20);
  },

  async createOperator(req: CreateOperatorRequest): Promise<OperatorDto> {
    await delay();
    const db = loadDb();
    const emailDup = db.operators.some(
      (op) => op.email.toLowerCase() === req.email.trim().toLowerCase(),
    );
    if (emailDup) {
      throw new ApiError(`Ya existe un operador registrado con el correo '${req.email}'.`, 409);
    }
    const licenseDup = db.operators.some(
      (op) => op.licenseNumber.toLowerCase() === req.licenseNumber.trim().toLowerCase(),
    );
    if (licenseDup) {
      throw new ApiError(
        `Ya existe un operador con la licencia federal '${req.licenseNumber}'.`,
        409,
      );
    }

    const created: OperatorDto = {
      id: crypto.randomUUID(),
      fullName: req.fullName.trim(),
      licenseNumber: req.licenseNumber.trim().toUpperCase(),
      phone: req.phone.trim(),
      email: req.email.trim().toLowerCase(),
      userId: crypto.randomUUID(),
      isActive: true,
    };
    db.operators.unshift(created);
    saveDb(db);
    return created;
  },

  async updateOperator(id: Uuid, req: UpdateOperatorRequest): Promise<OperatorDto> {
    await delay();
    const db = loadDb();
    const idx = db.operators.findIndex((op) => op.id === id);
    if (idx === -1) throw new ApiError('El operador solicitado no existe.', 404);

    const licenseDup = db.operators.some(
      (op) =>
        op.id !== id && op.licenseNumber.toLowerCase() === req.licenseNumber.trim().toLowerCase(),
    );
    if (licenseDup) {
      throw new ApiError(
        `Ya existe otro operador con la licencia federal '${req.licenseNumber}'.`,
        409,
      );
    }

    if (!req.isActive) {
      const hasActiveTrip = db.trips.some(
        (t) => t.operator.id === id && t.status === 'InProgress',
      );
      if (hasActiveTrip) {
        throw new ApiError(
          'No se puede desactivar un operador con un viaje en curso (InProgress).',
          409,
        );
      }
    }

    const current = db.operators[idx];
    const updated: OperatorDto = {
      ...current,
      fullName: req.fullName.trim(),
      licenseNumber: req.licenseNumber.trim().toUpperCase(),
      phone: req.phone.trim(),
      isActive: req.isActive,
    };
    db.operators[idx] = updated;
    db.trips = db.trips.map((t) =>
      t.operator.id === id ? { ...t, operator: { id, fullName: updated.fullName } } : t,
    );
    saveDb(db);
    return updated;
  },

  async deactivateOperator(id: Uuid): Promise<void> {
    await delay();
    const db = loadDb();
    const op = db.operators.find((o) => o.id === id);
    if (!op) throw new ApiError('El operador solicitado no existe.', 404);

    const hasActiveTrip = db.trips.some((t) => t.operator.id === id && t.status === 'InProgress');
    if (hasActiveTrip) {
      throw new ApiError(
        'No se puede desactivar un operador con un viaje en curso (InProgress).',
        409,
      );
    }
    op.isActive = false;
    saveDb(db);
  },

  // ==================== GEOFENCES ====================
  async listGeofences(params?: {
    kind?: GeofenceKind;
    includeInactive?: boolean;
  }): Promise<GeofenceDto[]> {
    await delay(100);
    const db = loadDb();
    return (db.geofences ?? []).filter((g) => {
      if (!params?.includeInactive && !g.isActive) return false;
      if (params?.kind && g.kind !== params.kind) return false;
      return true;
    });
  },

  async createGeofence(req: UpsertGeofenceRequest): Promise<GeofenceDto> {
    await delay();
    const db = loadDb();
    const created: GeofenceDto = {
      id: crypto.randomUUID(),
      name: req.name.trim(),
      type: req.type,
      kind: req.kind,
      geometry: req.geometry,
      radiusMeters: req.type === 'Circle' ? req.radiusMeters : undefined,
      color: req.color || (req.kind === 'Restricted' ? '#DC2626' : '#1B8A5A'),
      isActive: req.isActive ?? true,
      createdAt: toUtcIsoString(),
    };
    db.geofences.unshift(created);
    saveDb(db);
    return created;
  },

  async updateGeofence(id: Uuid, req: UpsertGeofenceRequest): Promise<GeofenceDto> {
    await delay();
    const db = loadDb();
    const idx = db.geofences.findIndex((g) => g.id === id);
    if (idx === -1) throw new ApiError('La geocerca solicitada no existe.', 404);
    const updated: GeofenceDto = {
      ...db.geofences[idx],
      name: req.name.trim(),
      type: req.type,
      kind: req.kind,
      geometry: req.geometry,
      radiusMeters: req.type === 'Circle' ? req.radiusMeters : undefined,
      color: req.color || (req.kind === 'Restricted' ? '#DC2626' : '#1B8A5A'),
      isActive: req.isActive ?? true,
    };
    db.geofences[idx] = updated;
    saveDb(db);
    return updated;
  },

  async deactivateGeofence(id: Uuid): Promise<void> {
    await delay();
    const db = loadDb();
    const g = db.geofences.find((item) => item.id === id);
    if (!g) throw new ApiError('La geocerca solicitada no existe.', 404);
    g.isActive = false;
    saveDb(db);
  },

  // ==================== ROUTES ====================
  async listRoutes(params?: {
    includeInactive?: boolean;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<RouteDto>> {
    await delay(100);
    const db = loadDb();
    const filtered = db.routes.filter((r) => (params?.includeInactive ? true : r.isActive));
    return paginate(filtered, params?.page ?? 1, params?.pageSize ?? 50);
  },

  async previewRoute(req: PreviewRouteRequest): Promise<PreviewRouteResponse> {
    await delay(220);
    if (!req.waypoints || req.waypoints.length < 2) {
      throw new ApiError('Se requieren al menos 2 waypoints (Origen y Destino).', 400);
    }

    // Build an interpolated HGV corridor path connecting all waypoints smoothly
    const coords: [number, number][] = [];
    for (let i = 0; i < req.waypoints.length - 1; i++) {
      const a = req.waypoints[i].coordinates;
      const b = req.waypoints[i + 1].coordinates;
      const midLng = Number(((a[0] + b[0]) / 2 - (b[1] - a[1]) * 0.08).toFixed(6));
      const midLat = Number(((a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.08).toFixed(6));
      if (i === 0) coords.push(a);
      coords.push([midLng, midLat]);
      coords.push(b);
    }

    const path = { type: 'LineString' as const, coordinates: coords };
    const distanceMeters = Math.max(250, computeLineDistanceMeters(path));
    // Average urban/highway heavy-truck speed ~52 km/h (14.4 m/s)
    const durationSeconds = Math.round(distanceMeters / 14.4);
    return {
      path,
      distanceMeters,
      durationSeconds,
    };
  },

  async createRoute(req: UpsertRouteRequest): Promise<RouteDto> {
    await delay();
    const db = loadDb();
    const distanceMeters = req.distanceMeters ?? computeLineDistanceMeters(req.path);
    const durationSeconds = req.durationSeconds ?? Math.round(distanceMeters / 14.4);

    const created: RouteDto = {
      id: crypto.randomUUID(),
      name: req.name.trim(),
      waypoints: req.waypoints,
      path: req.path,
      corridorMeters: req.corridorMeters,
      distanceMeters,
      durationSeconds,
      isActive: true,
      createdAt: toUtcIsoString(),
      createdBy: 'Coordinación C4 Axiz',
    };
    db.routes.unshift(created);
    saveDb(db);
    return created;
  },

  async updateRoute(id: Uuid, req: UpsertRouteRequest): Promise<RouteDto> {
    await delay();
    const db = loadDb();
    const idx = db.routes.findIndex((r) => r.id === id);
    if (idx === -1) throw new ApiError('La ruta solicitada no existe.', 404);

    if (req.isActive === false) {
      const inUse = db.trips.some((t) => t.route.id === id && t.status === 'InProgress');
      if (inUse) {
        throw new ApiError(
          'No se puede desactivar una ruta utilizada por un viaje en curso.',
          409,
        );
      }
    }

    const updated: RouteDto = {
      ...db.routes[idx],
      name: req.name.trim(),
      waypoints: req.waypoints,
      path: req.path,
      corridorMeters: req.corridorMeters,
      distanceMeters: req.distanceMeters ?? db.routes[idx].distanceMeters,
      durationSeconds: req.durationSeconds ?? db.routes[idx].durationSeconds,
      isActive: req.isActive ?? true,
    };
    db.routes[idx] = updated;
    saveDb(db);
    return updated;
  },

  async deactivateRoute(id: Uuid): Promise<void> {
    await delay();
    const db = loadDb();
    const route = db.routes.find((r) => r.id === id);
    if (!route) throw new ApiError('La ruta solicitada no existe.', 404);

    const inUse = db.trips.some((t) => t.route.id === id && t.status === 'InProgress');
    if (inUse) {
      throw new ApiError(
        'No se puede eliminar una ruta utilizada por un viaje en curso (InProgress).',
        409,
      );
    }
    route.isActive = false;
    saveDb(db);
  },

  // ==================== TRIPS ====================
  async listTrips(params: {
    status?: TripStatus;
    unitId?: Uuid;
    operatorId?: Uuid;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<TripDto>> {
    await delay();
    const db = loadDb();
    const filtered = db.trips.filter((t) => {
      if (params.status && t.status !== params.status) return false;
      if (params.unitId && t.unit.id !== params.unitId) return false;
      if (params.operatorId && t.operator.id !== params.operatorId) return false;
      return true;
    });
    const sorted = [...filtered].sort(
      (a, b) => new Date(b.scheduledStart).getTime() - new Date(a.scheduledStart).getTime(),
    );
    return paginate(sorted, params.page ?? 1, params.pageSize ?? 20);
  },

  async listMyTrips(operatorId: Uuid | null): Promise<TripDto[]> {
    await delay();
    if (!operatorId) return [];
    const db = loadDb();
    return db.trips.filter(
      (t) =>
        t.operator.id === operatorId &&
        (t.status === 'Scheduled' || t.status === 'InProgress'),
    );
  },

  async getTripById(id: Uuid): Promise<TripDetailDto> {
    await delay();
    const db = loadDb();
    const trip = db.trips.find((t) => t.id === id);
    if (!trip) throw new ApiError('El viaje solicitado no existe.', 404);
    const routeDetail = db.routes.find((r) => r.id === trip.route.id) ?? db.routes[0];
    return { ...trip, routeDetail };
  },

  async createTrip(req: CreateTripRequest): Promise<TripDto> {
    await delay();
    const db = loadDb();
    const unit = db.units.find((u) => u.id === req.unitId && u.isActive);
    if (!unit) throw new ApiError('La unidad seleccionada no está disponible.', 400);

    const operator = db.operators.find((o) => o.id === req.operatorId && o.isActive);
    if (!operator) throw new ApiError('El operador seleccionado no está disponible.', 400);

    const route = db.routes.find((r) => r.id === req.routeId && r.isActive);
    if (!route) throw new ApiError('La ruta autorizada seleccionada no está disponible.', 400);

    const created: TripDto = {
      id: crypto.randomUUID(),
      unit: { id: unit.id, economicNumber: unit.economicNumber },
      operator: { id: operator.id, fullName: operator.fullName },
      route: { id: route.id, name: route.name },
      status: 'Scheduled',
      scheduledStart: req.scheduledStart,
      notes: req.notes?.trim() || undefined,
    };
    db.trips.unshift(created);
    saveDb(db);
    return created;
  },

  async startTrip(id: Uuid): Promise<TripDto> {
    await delay();
    const db = loadDb();
    const trip = db.trips.find((t) => t.id === id);
    if (!trip) throw new ApiError('Viaje no encontrado.', 404);
    if (trip.status !== 'Scheduled') {
      throw new ApiError('Solo los viajes en estado Programado (Scheduled) pueden iniciarse.', 409);
    }

    const unitBusy = db.trips.some(
      (t) => t.id !== id && t.unit.id === trip.unit.id && t.status === 'InProgress',
    );
    if (unitBusy) {
      throw new ApiError(
        `La unidad ${trip.unit.economicNumber} ya tiene otro viaje en curso.`,
        409,
      );
    }

    const operatorBusy = db.trips.some(
      (t) => t.id !== id && t.operator.id === trip.operator.id && t.status === 'InProgress',
    );
    if (operatorBusy) {
      throw new ApiError(
        `El operador ${trip.operator.fullName} ya tiene otro viaje en curso.`,
        409,
      );
    }

    trip.status = 'InProgress';
    trip.startedAt = toUtcIsoString();
    saveDb(db);
    return { ...trip };
  },

  async finishTrip(id: Uuid): Promise<TripDto> {
    await delay();
    const db = loadDb();
    const trip = db.trips.find((t) => t.id === id);
    if (!trip) throw new ApiError('Viaje no encontrado.', 404);
    if (trip.status !== 'InProgress') {
      throw new ApiError('Solo los viajes En Curso (InProgress) pueden finalizarse.', 409);
    }

    trip.status = 'Completed';
    trip.endedAt = toUtcIsoString();
    saveDb(db);
    return { ...trip };
  },

  async cancelTrip(id: Uuid): Promise<TripDto> {
    await delay();
    const db = loadDb();
    const trip = db.trips.find((t) => t.id === id);
    if (!trip) throw new ApiError('Viaje no encontrado.', 404);
    if (trip.status === 'Completed' || trip.status === 'Cancelled') {
      throw new ApiError('Este viaje ya fue cerrado y no puede cancelarse.', 409);
    }

    trip.status = 'Cancelled';
    trip.endedAt = toUtcIsoString();
    saveDb(db);
    return { ...trip };
  },

  // ==================== LIVE FLEET & DASHBOARD ====================
  async getLiveFleet(): Promise<LiveUnitDto[]> {
    await delay(90);
    const db = loadDb();
    return (db.liveFleet ?? []).map((u) => {
      const openAlerts = (db.alerts ?? []).filter(
        (a) => a.unit.id === u.unitId && (a.status === 'New' || a.status === 'InReview'),
      ).length;
      return { ...u, openAlerts };
    });
  },

  async getDashboardSummary(): Promise<DashboardSummaryDto> {
    await delay(80);
    const db = loadDb();
    const openAlerts = (db.alerts ?? []).filter(
      (a) => a.status === 'New' || a.status === 'InReview',
    ).length;
    const fleet = db.liveFleet ?? [];
    return {
      activeTrips: db.trips.filter((t) => t.status === 'InProgress').length,
      unitsOnRoute: fleet.filter((u) => u.liveStatus === 'OnRoute').length,
      unitsDeviated: fleet.filter((u) => u.liveStatus === 'Deviated').length,
      unitsNoSignal: fleet.filter((u) => u.liveStatus === 'NoSignal').length,
      openAlerts,
    };
  },

  // ==================== ALERTS (STATE PATTERN TRANSITIONS) ====================
  async listAlerts(params: {
    status?: string;
    type?: AlertType;
    unitId?: Uuid;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<AlertDto>> {
    await delay(100);
    const db = loadDb();
    const statuses = params.status
      ? (params.status
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean) as AlertStatus[])
      : null;

    const filtered = (db.alerts ?? []).filter((a) => {
      if (statuses && statuses.length > 0 && !statuses.includes(a.status)) return false;
      if (params.type && a.type !== params.type) return false;
      if (params.unitId && a.unit.id !== params.unitId) return false;
      return true;
    });
    const sorted = [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    return paginate(sorted, params.page ?? 1, params.pageSize ?? 30);
  },

  async reviewAlert(id: Uuid, attendedBy: string): Promise<AlertDto> {
    await delay(110);
    const db = loadDb();
    const alert = (db.alerts ?? []).find((a) => a.id === id);
    if (!alert) throw new ApiError('Alerta no encontrada.', 404);
    if (alert.status !== 'New') {
      throw new ApiError(
        `Transición de estado inválida: no se puede pasar de '${alert.status}' a 'InReview'.`,
        409,
      );
    }
    alert.status = 'InReview';
    alert.attendedBy = attendedBy;
    alert.attendedAt = toUtcIsoString();
    saveDb(db);
    return { ...alert };
  },

  async resolveAlert(id: Uuid, resolution: string, attendedBy: string): Promise<AlertDto> {
    await delay(130);
    if (resolution.trim().length < 5) {
      throw new ApiError('El motivo de resolución debe tener al menos 5 caracteres.', 400);
    }
    const db = loadDb();
    const alert = (db.alerts ?? []).find((a) => a.id === id);
    if (!alert) throw new ApiError('Alerta no encontrada.', 404);
    if (alert.status === 'Resolved' || alert.status === 'Dismissed') {
      throw new ApiError('Esta alerta ya fue cerrada previamente.', 409);
    }
    alert.status = 'Resolved';
    alert.resolution = resolution.trim();
    alert.attendedBy = attendedBy;
    alert.attendedAt = toUtcIsoString();

    // Update live unit status back to OnRoute if no other open deviation alerts exist
    const unitLive = (db.liveFleet ?? []).find((u) => u.unitId === alert.unit.id);
    const remainingOpen = (db.alerts ?? []).some(
      (a) => a.unit.id === alert.unit.id && (a.status === 'New' || a.status === 'InReview'),
    );
    if (unitLive && !remainingOpen && unitLive.liveStatus === 'Deviated') {
      unitLive.liveStatus = 'OnRoute';
    }

    saveDb(db);
    return { ...alert };
  },

  async dismissAlert(id: Uuid, resolution: string, attendedBy: string): Promise<AlertDto> {
    await delay(130);
    if (resolution.trim().length < 5) {
      throw new ApiError('El motivo de descarte debe tener al menos 5 caracteres.', 400);
    }
    const db = loadDb();
    const alert = (db.alerts ?? []).find((a) => a.id === id);
    if (!alert) throw new ApiError('Alerta no encontrada.', 404);
    if (alert.status === 'Resolved' || alert.status === 'Dismissed') {
      throw new ApiError('Esta alerta ya fue cerrada previamente.', 409);
    }
    alert.status = 'Dismissed';
    alert.resolution = resolution.trim();
    alert.attendedBy = attendedBy;
    alert.attendedAt = toUtcIsoString();

    const unitLive = (db.liveFleet ?? []).find((u) => u.unitId === alert.unit.id);
    const remainingOpen = (db.alerts ?? []).some(
      (a) => a.unit.id === alert.unit.id && (a.status === 'New' || a.status === 'InReview'),
    );
    if (unitLive && !remainingOpen && unitLive.liveStatus === 'Deviated') {
      unitLive.liveStatus = 'OnRoute';
    }

    saveDb(db);
    return { ...alert };
  },

  // ==================== ROUTE BY ID & HISTORICAL TRACK ====================
  async getRouteById(id: Uuid): Promise<RouteDto> {
    await delay(70);
    const db = loadDb();
    const found = db.routes.find((r) => r.id === id);
    if (!found) throw new ApiError('Ruta no encontrada.', 404);
    return found;
  },

  async getUnitTrack(unitId: Uuid, fromIso: string, toIso: string): Promise<TrackDto> {
    await delay(140);
    const db = loadDb();
    const fromMs = new Date(fromIso).getTime();
    const toMs = new Date(toIso).getTime();

    const unitPositions = (db.positions ?? [])
      .filter((p) => {
        if (p.unitId !== unitId) return false;
        const ts = new Date(p.capturedAt).getTime();
        return ts >= fromMs && ts <= toMs;
      })
      .sort((a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime());

    const points: TrackPointDto[] = unitPositions.map((p) => ({
      location: p.location,
      capturedAt: p.capturedAt,
      speedKmh: p.speedKmh,
      accuracyMeters: p.accuracyMeters,
      insideCorridor: p.insideCorridor,
    }));

    const unitTrips = db.trips.filter((t) => t.unit.id === unitId);
    const tripSummaries = unitTrips.map((t) => ({
      id: t.id,
      routeId: t.route.id,
      routeName: t.route.name,
      startedAt: t.startedAt,
      endedAt: t.endedAt,
    }));

    const events: TrackEventDto[] = [];
    for (const t of unitTrips) {
      if (t.startedAt) {
        const sMs = new Date(t.startedAt).getTime();
        if (sMs >= fromMs && sMs <= toMs) {
          events.push({
            type: 'TripStarted',
            at: t.startedAt,
            description: `Inicio de viaje en corredor '${t.route.name}'`,
          });
        }
      }
      if (t.endedAt) {
        const eMs = new Date(t.endedAt).getTime();
        if (eMs >= fromMs && eMs <= toMs) {
          events.push({
            type: 'TripFinished',
            at: t.endedAt,
            description: `Fin de viaje en corredor '${t.route.name}'`,
          });
        }
      }
    }

    for (const a of db.alerts ?? []) {
      if (a.unit.id !== unitId) continue;
      const aMs = new Date(a.createdAt).getTime();
      if (aMs >= fromMs && aMs <= toMs) {
        events.push({
          type: 'Alert',
          at: a.createdAt,
          location: a.location,
          alertId: a.id,
          description: a.message,
        });
      }
    }

    events.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

    return {
      unitId,
      from: fromIso,
      to: toIso,
      path: {
        type: 'LineString',
        coordinates: points.map((p) => p.location.coordinates),
      },
      points,
      trips: tripSummaries,
      events,
    };
  },

  // ==================== TELEMETRY BATCH INGESTION (SIMULATOR) ====================
  async ingestTelemetryBatch(req: TelemetryBatchRequest): Promise<TelemetryBatchResponse> {
    await delay(160);
    if (!req.positions || req.positions.length === 0) {
      throw new ApiError('El lote debe incluir al menos una posición.', 400);
    }

    const db = loadDb();
    db.positions ??= [];
    db.alerts ??= [];
    db.liveFleet ??= [];

    const existingIds = new Set(db.positions.map((p) => p.id));
    let accepted = 0;
    let duplicates = 0;
    let alertsRaised = 0;
    const rejected: { id: Uuid; reason: string }[] = [];
    const nowMs = Date.now();

    const ordered = [...req.positions].sort(
      (a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime(),
    );

    for (const item of ordered) {
      if (existingIds.has(item.id)) {
        duplicates++;
        continue;
      }

      const trip = db.trips.find((t) => t.id === item.tripId);
      if (!trip) {
        rejected.push({ id: item.id, reason: 'El viaje indicado no existe.' });
        continue;
      }
      if (trip.status !== 'InProgress') {
        throw new ApiError(
          `El viaje de la unidad ${trip.unit.economicNumber} no está En Curso (estado: ${trip.status}).`,
          409,
        );
      }

      const route = db.routes.find((r) => r.id === trip.route.id);
      let insideCorridor = true;
      let distMeters = 0;

      if (route && route.path.coordinates.length >= 2) {
        distMeters = Math.round(
          pointToLineDistance(
            point(item.location.coordinates),
            lineString(route.path.coordinates),
            { units: 'meters' },
          ),
        );
        insideCorridor = distMeters <= route.corridorMeters;
      }

      const capturedMs = new Date(item.capturedAt).getTime();
      const isLate = nowMs - capturedMs > 120_000;

      const previousForTrip = db.positions
        .filter((p) => p.tripId === trip.id && p.accuracyMeters <= 50)
        .sort((a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime())[0];

      const stored: StoredMockPosition = {
        ...item,
        unitId: trip.unit.id,
        insideCorridor,
        isLate,
      };
      db.positions.push(stored);
      existingIds.add(item.id);
      accepted++;

      trip.lastPositionAt = item.capturedAt;

      // AccuracyRule (<= 50m) + DeviationRule (2 consecutive positions outside corridor)
      const hasOpenDeviation = db.alerts.some(
        (a) =>
          a.trip.id === trip.id &&
          a.type === 'Deviation' &&
          (a.status === 'New' || a.status === 'InReview'),
      );

      if (
        item.accuracyMeters <= 50 &&
        !insideCorridor &&
        previousForTrip &&
        !previousForTrip.insideCorridor &&
        !hasOpenDeviation
      ) {
        const newAlert: AlertDto = {
          id: crypto.randomUUID(),
          type: 'Deviation',
          severity: 'High',
          status: 'New',
          message: `Unidad ${trip.unit.economicNumber} fuera del corredor autorizado (~${distMeters} m, 2 posiciones consecutivas confirmadas).`,
          unit: { id: trip.unit.id, economicNumber: trip.unit.economicNumber },
          trip: { id: trip.id, routeName: trip.route.name },
          operatorName: trip.operator.fullName,
          location: item.location,
          isHistorical: isLate,
          createdAt: toUtcIsoString(),
        };
        db.alerts.unshift(newAlert);
        alertsRaised++;
      }

      // Update live fleet snapshot for this unit
      const openCount = db.alerts.filter(
        (a) => a.unit.id === trip.unit.id && (a.status === 'New' || a.status === 'InReview'),
      ).length;

      const liveStatus =
        !insideCorridor || openCount > 0
          ? 'Deviated'
          : (item.speedKmh ?? 0) <= 2
            ? 'Stopped'
            : 'OnRoute';

      const liveEntry: LiveUnitDto = {
        unitId: trip.unit.id,
        economicNumber: trip.unit.economicNumber,
        operatorName: trip.operator.fullName,
        tripId: trip.id,
        routeName: trip.route.name,
        liveStatus,
        location: item.location,
        speedKmh: item.speedKmh,
        heading: item.heading,
        accuracyMeters: item.accuracyMeters,
        capturedAt: item.capturedAt,
        openAlerts: openCount,
      };

      const liveIdx = db.liveFleet.findIndex((u) => u.unitId === trip.unit.id);
      if (liveIdx >= 0) {
        db.liveFleet[liveIdx] = liveEntry;
      } else {
        db.liveFleet.unshift(liveEntry);
      }
    }

    saveDb(db);
    return {
      accepted,
      duplicates,
      rejected,
      alertsRaised,
    };
  },
};
