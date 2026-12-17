import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './routes/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ProfilePage from './pages/common/ProfilePage';

import StaffDashboard from './dashboards/StaffDashboard';
import CustomerDashboard from './dashboards/CustomerDashboard';

import CustomersPage from './pages/staff/CustomersPage';
import CustomerDetailPage from './pages/staff/CustomerDetailPage';
import VehiclesPage from './pages/staff/VehiclesPage';
import AppointmentsPage from './pages/staff/AppointmentsPage';
import JobCardsPage from './pages/staff/JobCardsPage';
import JobCardDetailPage from './pages/staff/JobCardDetailPage';
import InventoryPage from './pages/staff/InventoryPage';
import InvoicesPage from './pages/staff/InvoicesPage';
import PaymentsPage from './pages/staff/PaymentsPage';
import MaintenancePage from './pages/staff/MaintenancePage';
import ReportsPage from './pages/staff/ReportsPage';
import NoSqlDemoPage from './pages/staff/NoSqlDemoPage';
import AuditLogsPage from './pages/staff/AuditLogsPage';

import BookServicePage from './pages/customer/BookServicePage';
import CustomerAppointmentsPage from './pages/customer/CustomerAppointmentsPage';
import CustomerServicesPage from './pages/customer/CustomerServicesPage';
import CustomerHistoryPage from './pages/customer/CustomerHistoryPage';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'staff' ? '/staff/dashboard' : '/customer/dashboard'} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3500,
              style: { fontSize: '13px', borderRadius: '10px' },
            }}
          />
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Staff Portal */}
            <Route element={<ProtectedRoute allowedRoles={['staff']} />}>
              <Route path="/staff" element={<DashboardLayout />}>
                <Route index element={<Navigate to="/staff/dashboard" replace />} />
                <Route path="dashboard" element={<StaffDashboard />} />
                <Route path="customers" element={<CustomersPage />} />
                <Route path="customers/:id" element={<CustomerDetailPage />} />
                <Route path="vehicles" element={<VehiclesPage />} />
                <Route path="appointments" element={<AppointmentsPage />} />
                <Route path="job-cards" element={<JobCardsPage />} />
                <Route path="job-cards/:id" element={<JobCardDetailPage />} />
                <Route path="inventory" element={<InventoryPage />} />
                <Route path="invoices" element={<InvoicesPage />} />
                <Route path="payments" element={<PaymentsPage />} />
                <Route path="maintenance" element={<MaintenancePage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="nosql-demo" element={<NoSqlDemoPage />} />
                <Route path="audit-logs" element={<AuditLogsPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
            </Route>

            {/* Customer Portal */}
            <Route element={<ProtectedRoute allowedRoles={['customer']} />}>
              <Route path="/customer" element={<DashboardLayout />}>
                <Route index element={<Navigate to="/customer/dashboard" replace />} />
                <Route path="dashboard" element={<CustomerDashboard />} />
                <Route path="vehicles" element={<VehiclesPage />} />
                <Route path="book-service" element={<BookServicePage />} />
                <Route path="appointments" element={<CustomerAppointmentsPage />} />
                <Route path="services" element={<CustomerServicesPage />} />
                <Route path="history" element={<CustomerHistoryPage />} />
                <Route path="invoices" element={<InvoicesPage />} />
                <Route path="maintenance" element={<MaintenancePage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
            </Route>

            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
