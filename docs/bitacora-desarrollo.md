# Bitácora de Construcción — Axiz Geo

Este documento explica **paso a paso qué se va construyendo en el proyecto, por qué se tomó cada decisión técnica y cómo encaja con los requisitos de evaluación** (React 19 + TypeScript, ASP.NET Core Web API con .NET 10, PostgreSQL, GitHub Actions, ramas `main`/`develop`/`feature/*`, diagramas C4 y patrones de diseño).

---

## Fase 1 — Inicialización del Repositorio, Entorno y CI/CD (27 de noviembre de 2026)

### 1.1 Control de versiones de SDK (`global.json` y `.nvmrc`)
- **`global.json`**: En la máquina de desarrollo coexisten el SDK estable de `.NET 10` (`10.0.403`) y una versión preliminar de `.NET 11 RC`. Sin `global.json`, el comando `dotnet` elegiría por defecto `.NET 11`, rompiendo la compatibilidad con el requisito académico de **.NET 10** y con el contenedor de producción. Se fijó `"version": "10.0.100"` con `"rollForward": "latestFeature"` y `"allowPrerelease": false`.
- **`.nvmrc`**: Define Node.js LTS (`22`) como referencia para alinear el entorno con el runner de GitHub Actions.

### 1.2 Seguridad de credenciales (`.gitignore` y `user-secrets`)
El documento de requisitos exige mantener **credenciales y cadenas de conexión fuera del repositorio**:
- `.gitignore` excluye `.env`, `.env.*` (permitiendo únicamente `.env.example`), `appsettings.Local.json`, `bin/`, `obj/`, `node_modules/` y `dist/`.
- Se inicializó `dotnet user-secrets` en `AxizGeo.Api.csproj` para que la cadena de conexión a PostgreSQL/Neon, la llave JWT y la API key de OpenRouteService vivan fuera del árbol de Git durante el desarrollo local.

### 1.3 Base de datos local con soporte geoespacial (`docker-compose.yml`)
Se configuró un contenedor basado en `postgis/postgis:17-3.5` en el puerto `5432` con healthcheck integrado. Permite desarrollar localmente sobre **PostgreSQL 17 + PostGIS**, idéntico al entorno productivo en **Neon**.

### 1.4 Integración Continua (`.github/workflows/ci.yml` y plantilla de PR)
Para cumplir con la validación automática al integrar cambios hacia `develop` y `main`:
- **Job `Backend (.NET 10)`**: Instala el SDK `10.0.x`, restaura paquetes NuGet, compila `AxizGeo.sln` en modo `Release` y ejecuta las pruebas unitarias con `dotnet test`.
- **Job `Frontend (React 19 + TS)`**: Configura Node, instala dependencias limpias con `npm ci` (con caché de `package-lock.json`), verifica tipos con `tsc -b`, ejecuta ESLint y valida la compilación SPA con `npm run build`.
- **`.github/pull_request_template.md`**: Checklist de calidad y seguridad para las revisiones cruzadas de Pull Requests entre los integrantes del equipo.

---

## Fase 2 — Estructura Base del Backend en .NET 10 (`backend/`)

Se creó la solución `backend/AxizGeo.sln` dividida en **5 proyectos** siguiendo **Clean Architecture**:

| Proyecto | Responsabilidad | Archivos iniciales |
|---|---|---|
| `AxizGeo.Domain` | Núcleo de negocio sin dependencias externas | `Enums/DomainEnums.cs` (roles, estados de viaje/alerta, tipos de geocerca) y `States/AlertState.cs` (**Patrón State** para controlar transiciones válidas de una alerta: `New` → `InReview` → `Resolved` / `Dismissed`). |
| `AxizGeo.Application` | Casos de uso y contratos desacoplados | `Abstractions/IRepository.cs` (**Patrones Repository y Unit of Work**). |
| `AxizGeo.Infrastructure` | Acceso a datos (EF Core + PostGIS) e integraciones externas | Referencia hacia `Domain` y `Application` lista para implementar `AppDbContext`, repositorios y el `OpenRouteServiceAdapter`. |
| `AxizGeo.Api` | Capa de presentación HTTP REST | `Program.cs` con serialización de enums como strings (`camelCase`), manejo estandarizado de errores (`AddProblemDetails`), política CORS configurable (`Cors:AllowedOrigins`), OpenAPI y endpoint `/health`. |
| `AxizGeo.Tests` | Pruebas automatizadas (`xUnit`) | `AlertStateTests.cs` verificando transiciones válidas e inválidas del patrón **State**. |

Además se incluyó `backend/Dockerfile` (multi-stage con `dotnet/sdk:10.0` y `dotnet/aspnet:10.0` exponiendo el puerto `8080`) listo para desplegar en **Render**.

---

## Fase 3 — Estructura Base del Frontend en React 19 + TypeScript (`frontend/`)

Se construyó la SPA en `frontend/` cumpliendo estrictamente con **React 19** (`^19.0.0`) y **TypeScript** (`~5.7.3`) sobre **Vite 6**:
- `src/App.tsx`: Shell inicial con la paleta institucional de Axiz Geo (`#213D71`, `#AEAEB0`, `#CBC4B1`) y verificación en vivo contra el endpoint `/health` del backend usando `VITE_API_URL`.
- `vercel.json`: Regla `rewrites` hacia `/index.html` para que React Router funcione sin errores `404` al recargar rutas en **Vercel**.
- `.env.example`: Plantilla documentada de variables de entorno del cliente.

---

## Fase 4 — Diagramas C4 Iniciales (`docs/c4-diagrams.md`)

Se documentaron los diagramas **C4 Nivel 1 (Contexto)** y **C4 Nivel 2 (Contenedores)** en Mermaid para mostrar los actores del sistema (Personal de Monitoreo y Operadores), la relación entre la SPA en React 19, la Web API en .NET 10, PostgreSQL/PostGIS y los servicios externos (OpenRouteService y OpenFreeMap).

---

## Fase 5 — Goal 1: Modelo de Dominio, Persistencia PostGIS, Repositorios y Seed (`feature/backend-domain-and-db`)

### 5.1 Entidades de Dominio (`AxizGeo.Domain/Entities`)
Se implementaron todas las entidades del modelo operativo cuidando las reglas de negocio e invariantes:
- **`Unit`**: Tractocamiones con número económico único (`T-101`, etc.), placas, marca, modelo y dimensiones (`HeightMeters`, `WeightTons`) empleadas en el ruteo de carga pesada.
- **`Operator`**: Operadores vinculados 1 a 1 con una cuenta `ApplicationUser` de rol `Operator` y licencia federal única.
- **`GeoRoute`**: Corredores autorizados con `Waypoints` (`MultiPoint`, SRID 4326), `Path` (`LineString`, SRID 4326) y margen de tolerancia en metros (`CorridorMeters`).
- **`Geofence`**: Zonas permitidas (`Allowed`) o restringidas (`Restricted`) almacenadas como `Geometry` (`Point` + `RadiusMeters` para círculos, `Polygon` para polígonos).
- **`Trip`**: Ciclo de vida del viaje (`Scheduled` → `InProgress` → `Completed` / `Cancelled`) con métodos de dominio (`Start`, `Finish`, `Cancel`) que lanzan `InvalidTripTransitionException` ante cambios de estado inválidos.
- **`Position`**: Reportes de telemetría con UUID generado por el cliente (`ValueGeneratedNever`) para garantizar **idempotencia** cuando el simulador/móvil sincroniza lotes pendientes tras perder señal, conservando tanto `CapturedAt` como `ReceivedAt`.
- **`Alert`**: Integrada directamente con el **Patrón State** (`AlertState`), exigiendo motivo de al menos 5 caracteres al resolver (`Resolve`) o descartar (`Dismiss`).

### 5.2 Persistencia con Entity Framework Core 10 + PostGIS (`AxizGeo.Infrastructure/Persistence`)
- **`AppDbContext`**: Extiende `IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>` para unificar autenticación basada en roles con las tablas operativas en PostgreSQL.
- **Extensión e índices espaciales**: Se declaró `builder.HasPostgresExtension("postgis")`, columnas `geography (..., 4326)` (que calculan distancias reales en metros sobre el esferoide WGS84) e índices espaciales **`GIST`** sobre `geofences.Geometry` y `positions.Location`, además de índices compuestos en `(TripId, CapturedAt)` para acelerar consultas de historial de 12 horas.
- **Enumeraciones legibles**: Todos los enums se persisten como `string` (`HasConversion<string>()`) cumpliendo el contrato de API y facilitando la auditoría en base de datos.

### 5.3 Patrones Repository y Unit of Work (`AxizGeo.Application` + `AxizGeo.Infrastructure`)
- **Problema que resuelven**: Evitan acoplar los servicios de aplicación y el motor de reglas directamente a `AppDbContext`/SQL, permiten escribir pruebas unitarias rápidas con dobles de prueba y agrupan múltiples cambios (ej. guardar posición + levantar alerta + actualizar `LastPositionAt` del viaje) en una única transacción atómica (`IUnitOfWork.SaveChangesAsync`).
- Se implementó `Repository<T>` genérico junto con repositorios especializados de dominio (`UnitRepository`, `OperatorRepository`, `RouteRepository`, `GeofenceRepository`, `TripRepository`, `PositionRepository`, `AlertRepository`) y `UnitOfWork`.

### 5.4 Migración Inicial y Datos Semilla (`Migrations/` y `DbSeeder.cs`)
- Se generó la migración `InitialCreate` con todas las tablas de ASP.NET Core Identity y del dominio espacial de Axiz Geo.
- Se creó `DbSeeder` idempotente que inicializa los 3 roles (`Admin`, `Monitor`, `Operator`), las 5 cuentas demo (leyendo la contraseña desde `Seed:DemoPassword` fuera del código fuente), 3 tractocamiones, 3 operadores, 2 rutas reales en **Nuevo Laredo** (*Puente III Comercio Mundial → Parque Industrial Oradel* y *Oradel → MX-85*) y 2 geocercas operativas.

---

## Fase 6 — Goal 2: Autenticación JWT por Roles, Manejo Centralizado de Errores y Catálogos (`feature/backend-auth-and-catalogs`)

### 6.1 Seguridad con ASP.NET Core Identity + JWT Bearer (`AxizGeo.Infrastructure/Identity` y `AuthController`)
- **Flujo de inicio de sesión (`POST /api/auth/login`)**: Valida formato de credenciales con FluentValidation, verifica existencia, estado activo (`IsActive`) y bloqueo temporal por intentos fallidos (`IsLockedOutAsync` / `AccessFailedAsync`), y emite un token JWT firmado con `HMAC-SHA256` (`JwtTokenGenerator`).
- **Claims de autorización**: El JWT incorpora `sub` (`userId`), `email`, `name`, `role` (`Admin`, `Monitor`, `Operator`) y `operatorId` (cuando el usuario corresponde a un operador de unidad), permitiendo validar en siguientes fases que un operador solo interactúe con su propio viaje activo.
- **Protección contra fuerza bruta**: Se configuró `AddRateLimiter` con una ventana fija de máximo 10 intentos por minuto por IP en `/api/auth/login` devolviendo `429 Too Many Requests`.
- **Compatibilidad anticipada con WebSockets**: En `JwtBearerEvents.OnMessageReceived` se habilitó la lectura de `?access_token=` exclusivamente en `/hubs/fleet` para autenticar conexiones de **SignalR**.
- **Validación estricta de secretos en producción**: En entornos no locales (`!IsDevelopment()`), la API exige que `Jwt:Key` provenga de variables de entorno, impidiendo arrancar con claves por defecto.

### 6.2 Manejo estandarizado de errores RFC 9457 (`GlobalExceptionHandler`)
Se implementó `IExceptionHandler` para traducir de forma uniforme las excepciones de dominio y aplicación a respuestas **ProblemDetails** en JSON (`camelCase`):
- `ValidationException` (FluentValidation) → `400 Bad Request` con diccionario `errors` por campo.
- `UnauthorizedAppException` → `401 Unauthorized`.
- `ForbiddenException` → `403 Forbidden`.
- `NotFoundException` → `404 Not Found`.
- `ConflictException`, `InvalidAlertTransitionException`, `InvalidTripTransitionException` → `409 Conflict`.

### 6.3 CRUD de Catálogos con Patrón DTO y Validadores (`UnitsController` y `OperatorsController`)
- **Unidades (`/api/units`)**: Consulta paginada con búsqueda por número económico, placas, marca o modelo (`Admin,Monitor`), alta, edición y baja lógica (`Admin`). Valida dimensiones físicas (`HeightMeters`, `WeightTons`), unicidad de `EconomicNumber` e impide desactivar una unidad que tenga un viaje `InProgress` (`409 Conflict`).
- **Operadores (`/api/operators`)**: Consulta paginada (`Admin,Monitor`), alta (`Admin`) aprovisionando automáticamente su cuenta `ApplicationUser` con rol `Operator` mediante el puerto desacoplado `IIdentityOperatorProvisioner`, edición sincronizada y baja lógica protegida si existe viaje activo.

---

## Fase 7 — Goal 3: Geocercas (Strategy), Rutas de Tractocamión (Adapter) y Viajes (`feature/backend-geofences-routes-trips`)

### 7.1 Patrón Strategy para Evaluación Geoespacial (`AxizGeo.Application/Geofencing`)
- **Problema que resuelve**: El sistema maneja geocercas circulares (`Point` + `RadiusMeters`), geocercas poligonales (`Polygon`) y corredores de ruta (`LineString` + `CorridorMeters`). Para evitar condicionales acoplados al evaluar telemetría, se definieron estrategias intercambiables registradas por Inyección de Dependencias:
  - `CircleGeofenceEvaluator` (`IGeofenceEvaluator`): calcula distancia geodésica esférica exacta (fórmula de Haversine en metros) respecto al centro.
  - `PolygonGeofenceEvaluator` (`IGeofenceEvaluator`): evalúa inclusión topológica OGC (`Covers`) sobre el polígono.
  - `GeofenceEvaluatorResolver`: selecciona en `O(1)` la estrategia correspondiente al `GeofenceType`.
  - `CorridorEvaluator` (`ICorridorEvaluator`): proyecta coordenadas sobre cada segmento del `LineString` usando proyección equirectangular local centrada en la latitud evaluada para medir en metros la desviación perpendicular al eje autorizado.

### 7.2 Patrón Adapter para Ruteo de Vehículo Pesado (`OpenRouteServiceAdapter` y `/api/routes`)
- **Problema que resuelve**: Aísla el dominio respecto del contrato JSON externo de HeiGIT OpenRouteService (`api.heigit.org/openrouteservice/v2/directions/driving-hgv/geojson`) y oculta la `ApiKey` en el servidor.
- Configura `HttpClient` con resiliencia estándar (`Microsoft.Extensions.Http.Resilience`), envía radios de tolerancia (`1000 m`) por waypoint y restricciones físicas (`height`, `weight`) cuando se indica una unidad (`unitId`), traduciendo errores externos (ej. código `2010`) a mensajes legibles (`400` / `502`).
- Expone `POST /api/routes/preview` y el CRUD completo de `/api/routes` registrando al usuario autor de cada ruta o cambio autorizado.

### 7.3 Geocercas GeoJSON (`/api/geofences`) y Ciclo de Vida de Viajes (`/api/trips`)
- **`GeoJsonMapper` y `GeofencesController`**: Mapea y valida coordenadas `[longitud, latitud]`, anillos cerrados sin auto-intersección (`IsValid`) y serialización limpia de `Point` y `Polygon` para consumo directo desde Terra Draw y MapLibre GL.
- **`TripService` y `TripsController`**: Gestiona programación (`POST /api/trips`), consulta propia del operador (`GET /api/trips/mine`), detalle con trazo de ruta incluido (`GET /api/trips/{id}`), inicio (`POST /api/trips/{id}/start`), finalización (`/finish`) y cancelación (`/cancel`), garantizando que un operador nunca pueda consultar ni accionar viajes ajenos (`403 Forbidden`) ni iniciar viajes simultáneos (`409 Conflict`).

---

## Fase 8 — Autenticación por Roles, Interceptor de Refresh Token, Layout Institucional y Ruteo Protegido en Frontend (`feature/frontend-auth-and-layout`)

### 8.1 Arquitectura Modular por Features, Fechas UTC y Cliente HTTP con Refresh Token (`src/shared/`)
- **`src/shared/types/api.ts`**: Definición estricta en TypeScript de todos los DTOs, enumeraciones como strings (`Role`, `TripStatus`, `GeofenceType`, `GeofenceKind`, `AlertType`, `AlertStatus`, `AlertSeverity`, `LiveStatus`), geometrías GeoJSON (`[longitud, latitud]` SRID 4326) y errores `ProblemDetails` (RFC 9457) alineados con `docs/api-contract.md`.
- **`src/shared/utils/date.ts`**: Conversión estandarizada de fechas salientes en ISO 8601 UTC (`toUtcIsoString()`) y formateo de marcas de tiempo entrantes (`Z`) hacia la zona horaria fronteriza `America/Matamoros`, además del cálculo de antigüedad relativa (`"hace 45 s"`).
- **`src/shared/api/httpClient.ts`**: Cliente HTTP centralizado que adjunta `Authorization: Bearer <accessToken>`, procesa errores `ProblemDetails` e implementa un **interceptor automático de `401 Unauthorized`**: si existe `refreshToken` en sesión, intenta una sola vez `POST /api/auth/refresh` (deduplicando peticiones concurrentes en vuelo), actualiza `{ accessToken, expiresAt, refreshToken }` en el store y reintenta la petición original automáticamente; si no hay `refreshToken` o la rotación responde `401`, limpia la sesión y redirige a `/login`.

### 8.2 Módulo de Autenticación y Patrones en Frontend (`src/features/auth/`)
- **Separación Container / Presentational**: `LoginPage.tsx` (contenedor con lógica de estado, redirección por rol y manejo de errores) desacoplado de `LoginForm.tsx` (componente presentacional puro con selector rápido de las 5 cuentas semilla de demostración y logotipo oficial `axiz_logo.png`).
- **Custom Hook y Context (`AuthContext` + `useAuth`)**: Gestión centralizada de sesión (`{ accessToken, expiresAt, refreshToken, user }`) persistida en `localStorage`, registro del manejador de rotación de token ante el `httpClient`, revalidación con `GET /api/auth/me`, envío de `{ refreshToken }` en `POST /api/auth/logout` y verificación de permisos por rol (`hasRole`).
- **Conmutación limpia Mock / API Real (`VITE_USE_MOCKS`)**: `authService.ts` alterna de forma transparente entre `/api/auth/login`, `/api/auth/refresh`, `/api/auth/me` y `/api/auth/logout` del backend .NET 10 y `authMock.ts` sin acoplar los componentes de UI.

### 8.3 Layout Institucional Axiz Geo y Guard de Rutas (`ProtectedRoute` y `AppLayout`)
- **`ProtectedRoute.tsx`**: Guard de navegación en React Router que protege rutas autenticadas y valida la matriz de permisos (`Admin`, `Monitor`, `Operator`), mostrando una vista explícita `HTTP 403 · Acceso Restringido por Rol` cuando un perfil intenta ingresar a un módulo no autorizado.
- **`AppLayout.tsx`**: Shell principal con la identidad visual de Axiz Geo (`#213D71` azul profundo, `#AEAEB0` gris claro, `#CBC4B1` crema arena), menú lateral filtrado dinámicamente según el rol activo, reloj en vivo en `America/Matamoros`, indicador de salud del backend (`/health` o modo simulación) y etiquetas de estado accesibles que combinan siempre ícono y texto.

---

## Fase 9 — Goal 4: Ingesta de Telemetría, Motor de Reglas, Gestión de Alertas y Endurecimiento PostgreSQL (`feature/backend-telemetry-and-alerts`)

### 9.1 Patrón Chain of Responsibility y Patrón Factory (`AxizGeo.Application/Rules` y `Alerts`)
- **`TelemetryPipeline` (`ITelemetryRule`)**: Evalúa cada coordenada entrante mediante una cadena desacoplada y ordenada:
  1. `AccuracyRule` (`Order = 10`): Si `AccuracyMeters > 50 m`, marca `StopProcessing = true` (la posición se almacena con fines de trazabilidad, pero corta la cadena evitando falsas alarmas por rebote de señal GPS).
  2. `DeviationRule` (`Order = 20`): Calcula la distancia perpendicular al corredor con `ICorridorEvaluator`; confirma una desviación únicamente cuando detecta **2 posiciones válidas consecutivas** fuera del margen autorizado y verifica que no exista ya una alerta `Deviation` abierta para ese viaje (control anti-spam).
  3. `RestrictedZoneRule` (`Order = 30`): Evalúa inclusión en geocercas activas de tipo `Restricted` usando `GeofenceEvaluatorResolver` y levanta alerta de severidad `High`.
- **`AlertFactory`**: Centraliza la construcción de alertas (`Deviation`, `RestrictedZone`, `NoSignal`) con mensajes descriptivos en español y detección automática de alertas históricas (`IsHistorical = true` cuando el lote llega con más de 2 minutos de desfase tras una pérdida de conexión).

### 9.2 Ingesta Idempotente (`POST /api/telemetry/batch`), Alertas (`/api/alerts`) y Monitor de Señal
- **`TelemetryService` y `TelemetryController`**: Procesa lotes de hasta 500 posiciones ordenados cronológicamente por `CapturedAt`, ignora sin error `id` duplicados (idempotencia en reconexiones), valida que un `Operator` solo reporte en su propio viaje `InProgress` y persiste posiciones, alertas y `LastPositionAt` en **una única transacción** (`IUnitOfWork.SaveChangesAsync`).
- **`AlertService` y `AlertsController`**: Consulta paginada con filtro múltiple (`?status=New,InReview`), transición a revisión (`/review`), resolución (`/resolve`) y descarte por falsa alarma (`/dismiss`) delegando las invariantes al **Patrón State** (`AlertState`).
- **`NoSignalMonitorBackgroundService`**: Proceso en segundo plano (`BackgroundService`) que inspecciona cada 30 segundos los viajes `InProgress` cuya última posición supere el umbral configurable (`NoSignalMinutes = 3`) y emite alerta `NoSignal`.

### 9.3 Endurecimiento de Base de Datos en PostgreSQL (`AddDatabaseConstraintsAndTriggers`)
- **Índices únicos parciales (`WHERE`)**: `IX_trips_UnitId_Active`, `IX_trips_OperatorId_Active` (`WHERE "Status" = 'InProgress'`) e `IX_alerts_TripId_Type_Open` (`WHERE "Status" IN ('New', 'InReview')`) para impedir condiciones de carrera directamente en el motor PostgreSQL.
- **Restricciones `CHECK`**: Validaciones físicas en tablas (`CK_units_Year`, `CK_routes_CorridorMeters`, `CK_geofences_RadiusMeters`, `CK_positions_AccuracyMeters`).
- **Función y Triggers PL/pgSQL (`fn_set_updated_at`)**: Trigger `BEFORE UPDATE` sobre `units`, `operators`, `routes`, `geofences`, `trips` y `alerts` que actualiza automáticamente la columna de auditoría `UpdatedAt` en UTC.

---

## Fase 10 — Goal 5: Flota en Vivo, Historial por Periodos (12 h), SignalR y Salud de BD (`feature/backend-live-fleet-and-realtime`)

### 10.1 Monitoreo de Flota en Vivo y Dashboard (`FleetQueryService`, `/api/fleet/live`, `/api/dashboard/summary`)
- **`FleetReadRepository`**: Consulta optimizada sin `N+1` que consolida unidades activas, viajes `InProgress`, última posición reportada y conteo de alertas abiertas (`New`, `InReview`).
- **`CalculateLiveStatus`**: Clasifica determinísticamente el estado operativo de cada unidad (`Idle`, `NoSignal`, `Deviated`, `Stopped`, `OnRoute`) considerando antigüedad del reporte (`> 3 min`), permanencia en el corredor autorizado y velocidad actual.

### 10.2 Historial de Recorrido por Periodos de 12 Horas (`GET /api/units/{id}/track`)
- Consulta acotada (por defecto últimas **12 horas**, máximo 7 días) devolviendo `TrackDto` con:
  - `LineString` del recorrido (aplicando simplificación topológica **Douglas-Peucker** cuando supera 1,500 puntos para mantener fluidez en MapLibre GL).
  - Puntos detallados con hora UTC, velocidad, precisión e indicador `insideCorridor`.
  - Viajes asociados en la ventana temporal para superponer el corredor autorizado debajo del trazo real.
  - Línea de tiempo cronológica de eventos (`TripStarted`, `TripFinished`, `Alert` y detección automática de paradas prolongadas `Stop` ≥ 5 min).

### 10.3 Patrón Observer en Tiempo Real con SignalR (`FleetHub` y `SignalRFleetNotifier`)
- **`/hubs/fleet`**: Hub autenticado para roles `Admin` y `Monitor` que agrupa las conexiones activas en `"monitors"`.
- **`SignalRFleetNotifier` (`IFleetNotifier`)**: Publica en tiempo real `UnitUpdated`, `AlertRaised` y `AlertUpdated`, e invoca de forma aislada cualquier `IAlertNotificationChannel` externo registrado (dejando listo el punto de extensión para notificaciones por correo SMTP).

### 10.4 Verificación de Salud PostgreSQL (`/health`) y CORS para Previews de Vercel
- El endpoint `/health` comprueba conectividad real contra PostgreSQL (`CanConnectAsync` con timeout de 2 s), devolviendo `503 Service Unavailable` en producción si la base de datos no responde.
- La política CORS admite tanto orígenes explícitos (`Cors:AllowedOrigins`) como URLs efímeras de *Preview Deployments* en Vercel bajo prefijo controlado (`Cors:VercelPreviewPrefix`).

---

## Fase 11 — Goal 6: Renovación Dinámica de JWT (`RefreshToken`) y Canal de Alertas por Correo SMTP (`feature/backend-refresh-and-email`)

### 11.1 Sesiones Dinámicas con Rotación y Revocación de `RefreshToken` (`refresh_tokens`, `POST /api/auth/refresh`)
- **Almacenamiento seguro con SHA-256**: El servidor genera un token criptográfico aleatorio de 256 bits (`RandomNumberGenerator`), entrega el valor opaco en `LoginResponse.refreshToken` y almacena en PostgreSQL únicamente su resumen `SHA-256` (`TokenHash` con índice `UNIQUE`).
- **JWT corto + Rotación atómica**: El `accessToken` reduce su vigencia a **30 minutos** (`Jwt:ExpirationMinutes = 30`). Cuando el interceptor del cliente detecta expiración (`401`), invoca `POST /api/auth/refresh`: el backend verifica vigencia, revoca el `RefreshToken` anterior registrando `ReplacedByTokenHash`, valida que la cuenta siga activa (`IsActive == true`) y emite un nuevo par `{ accessToken, refreshToken }`.
- **Revocación inmediata**: Tanto `POST /api/auth/logout` como la desactivación administrativa de un operador en `OperatorsController` revocan sus `RefreshTokens` activos en base de datos, impidiendo renovar sesión.

### 11.2 Notificaciones de Alertas por Correo Electrónico SMTP (`EmailAlertNotificationChannel`)
- Implementa la interfaz `IAlertNotificationChannel` conectándose de forma limpia al despachador **Observer** (`SignalRFleetNotifier`) sin modificar el motor de reglas (**Principio Abierto/Cerrado — OCP**).
- Construye plantillas HTML corporativas de **Axiz Geo** con severidad, unidad, operador, hora convertida a `America/Matamoros` y enlace directo al punto exacto en **OpenStreetMap**, operando de manera tolerante a fallos cuando `Notifications:Email:Enabled` está desactivado.


---

## Fase 12 — Catálogos Operativos y Gestión de Viajes en Frontend (`feature/frontend-catalogs-and-trips`)

### 12.1 Gestión de Estado Asíncrono con TanStack Query y Formularios Tipados con React Hook Form + Zod
- **Caché e invalidación declarativa (`@tanstack/react-query`)**: Se configuró `QueryClientProvider` en `App.tsx` y se crearon los Custom Hooks `useCatalogs.ts` y `useTrips.ts` para administrar consultas paginadas, filtros reactivos e invalidación automática de caché tras cada mutación (`POST`, `PUT`, `DELETE`).
- **Validaciones simétricas con el Backend (`zod` + `react-hook-form`)**: En `catalogSchemas.ts` y `tripSchemas.ts` se replicaron exactamente las restricciones de FluentValidation del servidor (rangos de año `1990–2035`, dimensiones HGV `2.0–6.0 m` y `1.0–80.0 t`, política de contraseña de Identity para nuevos operadores y límites de caracteres), previniendo viajes innecesarios de red y mostrando errores `409 Conflict` provenientes de `ProblemDetails`.
- **Almacén simulado consistente (`mockStore.ts`)**: Respaldado en `localStorage` con los mismos datos semilla de Nuevo Laredo que `DbSeeder.cs` (`T-101`, `T-102`, `T-103`, operadores y rutas reales), permitiendo probar altas, bajas lógicas y transiciones de viajes tanto con `VITE_USE_MOCKS=true` como contra la API `.NET 10`.

### 12.2 Catálogos de Unidades y Operadores (`/catalogos/unidades`, `/catalogos/operadores`)
- **`UnitsCatalogPage` y `UnitFormModal`**: Tabla paginada con buscador en vivo, filtro de inactivas, visualización de dimensiones `driving-hgv` y controles de alta, edición y baja lógica habilitados exclusivamente para `Admin` (mostrando insignia de solo lectura a `Monitor`).
- **`OperatorsCatalogPage` y `OperatorFormModals`**: Alta de operadores aprovisionando simultáneamente su cuenta con rol `Operator`, edición de datos de contacto/licencia federal y protección contra baja lógica cuando existe un viaje `InProgress`.

### 12.3 Despacho y Ciclo de Vida de Viajes por Rol (`/viajes`)
- **Vista de Despacho (`Admin` / `Monitor`)**: Filtro rápido por `TripStatus` (`Scheduled`, `InProgress`, `Completed`, `Cancelled`), modal `CreateTripModal` que convierte la fecha local programada a ISO 8601 UTC (`toUtcIsoString()`), modal de auditoría `TripDetailModal` con métricas del corredor GeoJSON y acciones de inicio, cierre y cancelación.
- **Vista dedicada de Operador (`Operator`)**: Consume `GET /api/trips/mine` presentando tarjetas operativas de sus viajes asignados con botones directos para **Iniciar Viaje** (`/start`), **Finalizar Viaje** (`/finish`), **Ver Corredor** y acceso directo al **Simulador GPS** (`/simulador`).


---

## Fase 13 — Cartografía Vectorial MapLibre + OpenFreeMap, Terra Draw y Corredores HGV (`feature/frontend-map-and-geofences`)

### 13.1 Motor Cartográfico Reutilizable (`AxizMap.tsx` y `geoJsonBuilders.ts`)
- **MapLibre GL JS + OpenFreeMap**: Se construyó el componente `AxizMap` utilizando el estilo vectorial abierto `https://tiles.openfreemap.org/styles/liberty` (sin API keys propietarias) centrado en Nuevo Laredo `[-99.5075, 27.4763]` (SRID 4326), con barra superior de lectura dinámica de coordenadas en orden GeoJSON `[longitud, latitud]`, escala métrica y controles de navegación.
- **Geometrías métricas con `@turf/turf`**: `geoJsonBuilders.ts` proyecta geocercas circulares (`Point` + `radiusMeters`) a polígonos geodésicos de 64 segmentos y calcula en tiempo real la envolvente espacial (`buffer`) en metros alrededor del `LineString` de cada ruta autorizada.

### 13.2 Dibujo Interactivo de Geocercas con Terra Draw y Creación de Corredores HGV (`/geocercas`)
- **Integración con `terra-draw` y `terra-draw-maplibre-gl-adapter`**: Permite trazar directamente en el lienzo geocercas circulares (`TerraDrawCircleMode`, extrayendo centroide y radio en metros) y poligonales cerradas (`TerraDrawPolygonMode`), clasificándolas como `Allowed` o `Restricted` con vista previa reactiva al deslizador de radio.
- **Trazado de Corredores para Tractocamión (`POST /api/routes/preview` + `POST /api/routes`)**: Captura waypoints (`Origen`, intermedios, `Destino`) dando clic sobre el mapa, permite seleccionar una unidad para enviar sus dimensiones (`heightMeters`, `weightTons`) al cálculo `driving-hgv`, ajusta dinámicamente el ancho del corredor (`corridorMeters`) y registra la ruta autorizada.
- **Adaptación por Rol (`Operator`)**: Cuando un usuario con rol `Operator` ingresa a `/geocercas`, el módulo renderiza en modo de solo lectura el corredor autorizado de su viaje activo sin invocar endpoints exclusivos de `Admin`/`Monitor`.


---

## Fase 14 — Centro de Monitoreo en Vivo C4, SignalR (`/hubs/fleet`) y Bandeja de Alertas (`feature/frontend-live-fleet-and-alerts`)

### 14.1 Estado Reactivo en Tiempo Real con Zustand y SignalR (`useLiveFleetStore.ts` + `useFleetRealtime.ts`)
- **Store desacoplado (`zustand`)**: Centraliza la posición actual de las unidades (`liveUnits`), los indicadores ejecutivos (`summary`), las alertas abiertas/cerradas y las notificaciones emergentes (`toastAlert`), fusionando en `O(1)` los eventos incrementales del servidor sin recargar la página completa.
- **Cliente WebSockets (`@microsoft/signalr`) con Plan B automático**: `useFleetRealtime` conecta a `${API_ORIGIN}/hubs/fleet` enviando el token mediante `accessTokenFactory`, suscribe `UnitUpdated`, `AlertRaised` y `AlertUpdated` con reconexión automática, y activa un respaldo de *polling* cada 10 segundos (`GET /api/fleet/live`, `GET /api/dashboard/summary` y `GET /api/alerts`) cuando el socket se desconecta o en modo `VITE_USE_MOCKS=true`.

### 14.2 Panel C4 de Supervisión de Flota y Máquina de Estados de Alertas (`/monitor`)
- **Marcadores accesibles sobre MapLibre (`AxizMap.tsx`)**: Renderiza cada tractocamión sobre sus corredores y geocercas en Nuevo Laredo combinando color semántico, ícono y número económico (`🟢 T-101`, `🚨 T-102`, `🅿️ T-103`), además de ventana emergente con velocidad, operador y antigüedad relativa (`"hace 38 s"`).
- **Flujo de Atención de Alertas (`LiveMonitorPage.tsx` + `AlertResolutionModal.tsx`)**: Implementa en interfaz las transiciones del **Patrón State** (`New → InReview → Resolved | Dismissed`), exigiendo motivo obligatorio de al menos 5 caracteres al validar o descartar como falsa alarma y distinguiendo alertas históricas sincronizadas tras pérdida de señal (`isHistorical`).


---

## Fase 15 — Historial de Recorridos (`1h – 24h`) y Simulador Interactivo de Telemetría GPS (`feature/frontend-history-and-simulator`)

### 15.1 Auditoría Histórica de Trayectorias y Eventos (`/historial`)
- **Superposición de Corredor Autorizado y Traza Real (`HistoryPage.tsx` + `AxizMap.tsx`)**: Consume `GET /api/units/{unitId}/track?from=&to=` con selectores rápidos de **`1 h`**, **`6 h`**, **`12 h`** (por defecto) y **`24 h`**, descargando en paralelo los corredores asociados (`GET /api/routes/{id}`) para pintarlos como envolvente inferior y superponer encima la línea real y cada muestra GPS coloreada según `insideCorridor` (verde en ruta / rojo fuera de corredor).
- **Línea de Tiempo Cronológica**: Presenta todos los eventos del periodo (`TripStarted`, `Stop`, `Alert`, `TripFinished`) y la tabla de lecturas GPS formateadas en la zona horaria `America/Matamoros` con enfoque rápido sobre el mapa.

### 15.2 Simulador de Telemetría GPS con `@turf/turf`, Cola Offline e Idempotencia (`/simulador`)
- **Interpolación Geoespacial (`SimulatorPage.tsx`)**: Emplea `@turf/turf` (`along`, `bearing`, `destination`, `length`) sobre la geometría `LineString` del viaje activo para proyectar coordenadas realistas dentro del corredor o desplazadas perpendicularmente fuera de `corridorMeters`.
- **Tres Escenarios Clave de Demostración (`POST /api/telemetry/batch`)**:
  1. **Recorrido normal**: Avance puntual o automático cada 3 segundos dentro del margen autorizado con UUID v4 generado en cliente (`crypto.randomUUID()`).
  2. **Desvío fuera de corredor**: Emisión de 2 posiciones consecutivas fuera del margen autorizado para activar en vivo la regla `DeviationRule` y disparar notificaciones SignalR + SMTP en `/monitor`.
  3. **Pérdida / recuperación de señal e idempotencia**: Modo sin señal que almacena las lecturas en una cola local (`localStorage`) conservando su `capturedAt` UTC original para sincronizarlas posteriormente en lote, además de un botón de reenvío idempotente que demuestra cómo el backend descarta UUIDs duplicados (`duplicates`) sin error.


---

## Fase 16 — Refinamiento de Lenguaje Operativo en la Interfaz de Usuario (`feature/frontend-clean-operational-ux`)

- **Enfoque de producto comercial**: Se depuraron todas las vistas, modales y etiquetas del frontend para presentar un vocabulario natural de operación logística y monitoreo de transporte, reservando los detalles de arquitectura e implementación interna (`C4`, `SignalR`, `/hubs/fleet`, `POST /api/telemetry/batch`, `SRID 4326`, `GeoJSON`, `Terra Draw`, `@turf/turf`, `.NET 10`, `driving-hgv`, `America/Matamoros` y nombres crudos de enumeraciones en inglés) exclusivamente para la documentación técnica y la exposición.
- **Consistencia en estados y navegación**: Se estandarizaron los indicadores de estado de unidades (`En ruta`, `Detenida`, `Fuera de ruta`, `Sin señal`, `En patio`), alertas (`Nueva`, `En revisión`, `Resuelta`, `Falsa alarma`) y viajes (`Programado`, `En curso`, `Completado`, `Cancelado`), manteniendo intacta toda la funcionalidad e integración en tiempo real con el backend.


---

## Fase 17 — Estandarización Visual Corporativa Libre de Emojis (`feature/frontend-remove-emojis`)

- **Sustitución integral de emojis por iconografía vectorial (`src/shared/components/Icons.tsx`)**: Se eliminaron la totalidad de emojis y pictogramas Unicode en los módulos, modales, selectores, tablas, notificaciones y marcadores cartográficos del frontend, reemplazándolos en la navegación lateral, encabezados, buscadores y alertas por iconos vectoriales SVG monocromáticos (`stroke="currentColor"`) alineados con la identidad corporativa de Axiz Geo.
- **Indicadores geométricos accesibles en estados y mapa (`src/index.css`, `AxizMap.tsx`, `LiveStatusBadge.tsx`, `TripStatusBadge.tsx`)**: Para conservar la accesibilidad visual sin depender exclusivamente del color ni recurrir a emojis, las insignias de estado y los marcadores de flota sobre MapLibre combinan etiqueta textual explícita con indicadores geométricos diferenciados (`.status-dot`, `.status-dot--square`, `.status-dot--ring`).


---

## Fase 18 — Soporte de Despacho HTTPS Webhook para Alertas por Correo en Producción (`fix/backend-https-email-webhook`)

- **Compatibilidad con restricciones de puertos SMTP en la nube (`EmailAlertNotificationChannel.cs`)**: Dado que las instancias gratuitas de Render filtran tráfico saliente en los puertos SMTP tradicionales (`25`, `465` y `587`), se extendió `EmailNotificationOptions` con `WebhookUrl` y `WebhookSecret` para despachar las plantillas HTML corporativas de alertas mediante `POST` HTTPS (`puerto 443`) utilizando `IHttpClientFactory`, manteniendo `SmtpClient` como respaldo para entornos locales o instancias dedicadas.
- **Resolución flexible de destinatarios y pruebas unitarias (`RefreshTokenAndEmailTests.cs`)**: Se incorporó lectura tolerante tanto para arreglos indexados (`Notifications__Email__Recipients__0`) como para listas separadas por comas en variables de entorno, validado con pruebas automatizadas en `xUnit`.
