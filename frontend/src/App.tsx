import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuthProvider } from './features/auth/context/AuthContext';
import { useAuth } from './features/auth/hooks/useAuth';
import { LoginPage } from './features/auth/pages/LoginPage';
import { getDefaultRouteForRole } from './features/auth/utils/roleRoutes';
import { OperatorsCatalogPage } from './features/catalogs/pages/OperatorsCatalogPage';
import { UnitsCatalogPage } from './features/catalogs/pages/UnitsCatalogPage';
import { LiveMonitorPage } from './features/fleet/pages/LiveMonitorPage';
import { GeofencesAndRoutesPage } from './features/geofences/pages/GeofencesAndRoutesPage';
import { HistoryPage } from './features/history/pages/HistoryPage';
import { SimulatorPage } from './features/simulator/pages/SimulatorPage';
import { TripsPage } from './features/trips/pages/TripsPage';
import { AppLayout } from './shared/components/AppLayout';
import { ProtectedRoute } from './shared/components/ProtectedRoute';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RootRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route index element={<RootRedirect />} />

                <Route
                  path="/monitor"
                  element={
                    <ProtectedRoute allowedRoles={['Admin', 'Monitor']}>
                      <LiveMonitorPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/geocercas"
                  element={
                    <ProtectedRoute allowedRoles={['Admin', 'Monitor', 'Operator']}>
                      <GeofencesAndRoutesPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/viajes"
                  element={
                    <ProtectedRoute allowedRoles={['Admin', 'Monitor', 'Operator']}>
                      <TripsPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/catalogos/unidades"
                  element={
                    <ProtectedRoute allowedRoles={['Admin', 'Monitor']}>
                      <UnitsCatalogPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/catalogos/operadores"
                  element={
                    <ProtectedRoute allowedRoles={['Admin', 'Monitor']}>
                      <OperatorsCatalogPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/historial"
                  element={
                    <ProtectedRoute allowedRoles={['Admin', 'Monitor']}>
                      <HistoryPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/simulador"
                  element={
                    <ProtectedRoute allowedRoles={['Admin', 'Operator']}>
                      <SimulatorPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="*" element={<RootRedirect />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
