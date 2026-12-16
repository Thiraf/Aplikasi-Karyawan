import { Navigate, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import { AttendanceMonitorPage } from './pages/admin/AttendanceMonitorPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { EmployeesPage } from './pages/admin/EmployeesPage';
import { AttendancePage } from './pages/employee/AttendancePage';
import { HistoryPage } from './pages/employee/HistoryPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';

function HomeRedirect() {
  const { isAdmin } = useAuth();
  return <Navigate to={isAdmin ? '/admin' : '/absen'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<HomeRedirect />} />
        <Route path="absen" element={<AttendancePage />} />
        <Route path="riwayat" element={<HistoryPage />} />
        <Route path="profil" element={<ProfilePage />} />
        <Route path="admin" element={<ProtectedRoute adminOnly><DashboardPage /></ProtectedRoute>} />
        <Route path="admin/karyawan" element={<ProtectedRoute adminOnly><EmployeesPage /></ProtectedRoute>} />
        <Route path="admin/absensi" element={<ProtectedRoute adminOnly><AttendanceMonitorPage /></ProtectedRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
