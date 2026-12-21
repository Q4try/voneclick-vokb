import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { StatementWizardPage } from './pages/StatementWizardPage';
import { CabinetPage } from './pages/CabinetPage';
import { AdminTemplatesPage } from './pages/AdminTemplatesPage';
import { TemplateBuilderPage } from './pages/TemplateBuilderPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { AdminStatementsPage } from './pages/AdminStatementsPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';

const RequireAuth: React.FC<{ children: React.ReactNode; adminOnly?: boolean }> = ({
  children,
  adminOnly = false,
}) => {
  const { user, authLoading } = useApp();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-3 text-slate-600 bg-[#F3F6FA]">
        <Loader2 className="w-6 h-6 animate-spin text-brand" />
        <span className="font-semibold">Загрузка системы «В один клик»...</span>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'Admin') return <Navigate to="/" replace />;
  return <>{children}</>;
};

const AppRoutes: React.FC = () => {
  const { user } = useApp();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage />} />

      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/new" element={<StatementWizardPage />} />
        <Route path="/new/:templateId" element={<StatementWizardPage />} />
        <Route path="/cabinet" element={<CabinetPage />} />

        {/* Admin routes */}
        <Route
          path="/admin/templates"
          element={
            <RequireAuth adminOnly>
              <AdminTemplatesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/templates/new"
          element={
            <RequireAuth adminOnly>
              <TemplateBuilderPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/templates/:id"
          element={
            <RequireAuth adminOnly>
              <TemplateBuilderPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/statements"
          element={
            <RequireAuth adminOnly>
              <AdminStatementsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/users"
          element={
            <RequireAuth adminOnly>
              <AdminUsersPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <RequireAuth adminOnly>
              <AdminSettingsPage />
            </RequireAuth>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export const App: React.FC = () => (
  <BrowserRouter>
    <AppProvider>
      <AppRoutes />
    </AppProvider>
  </BrowserRouter>
);

export default App;
