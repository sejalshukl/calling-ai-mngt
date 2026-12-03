import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/routes/ProtectedRoute';
import { RoleGuard } from './components/routes/RoleGuard';
import { AdminLayout } from './components/layout/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { OrganizationsPage } from './pages/OrganizationsPage';
import { AgentsPage } from './pages/AgentsPage';
import { PackagesPage } from './pages/PackagesPage';
import { PaymentsWalletsPage } from './pages/PaymentsWalletsPage';
import { FinanceLedgerPage } from './pages/FinanceLedgerPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { UserManagementPage } from './pages/UserManagementPage';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<AdminLayout />}>
                  <Route path="/" element={<DashboardPage />} />
                  <Route
                    path="/organizations"
                    element={
                      <RoleGuard permission="organizations.view">
                        <OrganizationsPage />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/agents"
                    element={
                      <RoleGuard permission="agents.view">
                        <AgentsPage />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/packages"
                    element={
                      <RoleGuard permission="packages.view">
                        <PackagesPage />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/payments"
                    element={
                      <RoleGuard permission="wallets.view">
                        <PaymentsWalletsPage />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/finance"
                    element={
                      <RoleGuard permission="finance.view">
                        <FinanceLedgerPage />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/campaigns"
                    element={
                      <RoleGuard permission="campaigns.view">
                        <CampaignsPage />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/audit-logs"
                    element={
                      <RoleGuard permission="audit_logs.view">
                        <AuditLogsPage />
                      </RoleGuard>
                    }
                  />
                  <Route path="/user-management" element={<Navigate to="/user-management/users" replace />} />
                  <Route
                    path="/user-management/users"
                    element={
                      <RoleGuard permission="roles.manage">
                        <UserManagementPage initialTab="users" />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/user-management/roles"
                    element={
                      <RoleGuard permission="roles.manage">
                        <UserManagementPage initialTab="roles" />
                      </RoleGuard>
                    }
                  />
                  <Route path="/roles-permissions" element={<Navigate to="/user-management/roles" replace />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
};

export default App;
