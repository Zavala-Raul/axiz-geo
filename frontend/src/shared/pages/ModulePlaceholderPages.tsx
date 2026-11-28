import { ModuleOverviewCard } from '../components/ModuleOverviewCard';

export function HistoryPlaceholderPage() {
  return (
    <ModuleOverviewCard
      title="Historial y Auditoría de Recorridos"
      subtitle="Consulta de trayectoria histórica por unidad con selectores rápidos de 1h, 6h, 12h y 24h superpuesta al corredor autorizado."
      badgeIcon="🕒"
      badgeText="Auditoría de Rutas"
      featureBranch="feature/frontend-history-and-simulator"
      highlights={[
        'Comparación visual entre el corredor autorizado de la ruta y la traza real reportada por la unidad.',
        'Inspección punto por punto con indicador insideCorridor, velocidad y precisión GPS.',
        'Línea de tiempo de eventos del viaje (TripStarted, Alert, Stop, TripFinished) formateada en America/Matamoros.',
      ]}
      endpoints={[
        {
          method: 'GET',
          path: '/api/units/{unitId}/track?from=&to=',
          description: 'Devuelve traza LineString, puntos detallados, viajes asociados y eventos del periodo.',
        },
        {
          method: 'GET',
          path: '/api/routes/{id}',
          description: 'Obtiene la geometría y margen del corredor autorizado para pintarlo debajo del recorrido.',
        },
      ]}
    />
  );
}

export function SimulatorPlaceholderPage() {
  return (
    <ModuleOverviewCard
      title="Simulador de Telemetría GPS y Escenarios Operativos"
      subtitle="Generación interactiva de lotes de posiciones con @turf/turf para demostrar recorrido normal, desvío fuera de corredor y pérdida/recuperación de señal."
      badgeIcon="🎛️"
      badgeText="Simulador de Demostración"
      featureBranch="feature/frontend-history-and-simulator"
      highlights={[
        'Idempotencia garantizada mediante UUID generado en el cliente (crypto.randomUUID()) por cada punto GPS.',
        'Cola local offline para simular pérdida de señal y reenvío posterior en lote conservando capturedAt original.',
        'Detección automática de posiciones históricas cuando receivedAt - capturedAt supera 2 minutos.',
      ]}
      endpoints={[
        {
          method: 'POST',
          path: '/api/telemetry/batch',
          description: 'Envío de lote de hasta 500 posiciones GPS con respuesta de aceptados, duplicados y alertas generadas.',
        },
        {
          method: 'GET',
          path: '/api/trips/mine',
          description: 'Selección del viaje activo sobre el cual emitir la telemetría simulada.',
        },
      ]}
    />
  );
}
