import { ApiError } from '../api/httpClient';
import type {
  CreateOperatorRequest,
  CreateTripRequest,
  CreateUnitRequest,
  OperatorDto,
  PagedResult,
  RouteDto,
  TripDetailDto,
  TripDto,
  TripStatus,
  UnitDto,
  UpdateOperatorRequest,
  UpdateUnitRequest,
  Uuid,
} from '../types/api';
import { toUtcIsoString } from '../utils/date';

const MOCK_DB_STORAGE_KEY = 'axiz_geo_mock_db_v1';

interface MockDbState {
  units: UnitDto[];
  operators: OperatorDto[];
  routes: RouteDto[];
  trips: TripDto[];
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
      scheduledStart: toUtcIsoString(now - 20 * 60 * 1000),
      startedAt: toUtcIsoString(now - 15 * 60 * 1000),
      lastPositionAt: toUtcIsoString(now - 45 * 1000),
      notes: 'Cruce de importación caja seca 53 pies',
    },
    {
      id: '50000000-0000-0000-0000-000000000002',
      unit: { id: units[1].id, economicNumber: units[1].economicNumber },
      operator: { id: operators[1].id, fullName: operators[1].fullName },
      route: { id: routes[1].id, name: routes[1].name },
      status: 'Scheduled',
      scheduledStart: toUtcIsoString(now + 60 * 60 * 1000),
      notes: 'Salida programada rumbo a Monterrey',
    },
  ];

  return { units, operators, routes, trips };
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

  // ==================== ROUTES (FOR TRIP SELECTOR) ====================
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
};
