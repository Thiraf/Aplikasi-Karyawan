import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { Icon, type IconName } from './Icon';

interface NavItem { to: string; label: string; icon: IconName }

const EMPLOYEE_NAV: NavItem[] = [
  { to: '/absen', label: 'Absen Hari Ini', icon: 'clock' },
  { to: '/riwayat', label: 'Riwayat Absensi', icon: 'history' },
];

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: 'grid' },
  { to: '/admin/karyawan', label: 'Data Karyawan', icon: 'users' },
  { to: '/admin/absensi', label: 'Monitoring Absensi', icon: 'clipboard' },
];

export function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderNav = (items: NavItem[]) =>
    items.map((item) => (
      <NavLink key={item.to} to={item.to} end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
        <Icon name={item.icon} />
        <span>{item.label}</span>
      </NavLink>
    ));

  return (
    <div className="shell">
      <header className="topbar">
        <button className="icon-btn" onClick={() => setOpen((v) => !v)} aria-label="Menu"><Icon name="menu" /></button>
        <span className="brand-name">Absensi WFH</span>
      </header>

      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-mark"><Icon name="check" size={18} /></span>
          <div>
            <span className="brand-name">Absensi WFH</span>
            <span className="brand-sub">Portal Karyawan</span>
          </div>
        </div>

        <nav className="nav">
          {isAdmin && (
            <>
              <p className="nav-section">Admin HRD</p>
              {renderNav(ADMIN_NAV)}
            </>
          )}
          <p className="nav-section">Karyawan</p>
          {renderNav(EMPLOYEE_NAV)}
        </nav>

        <div className="sidebar-footer">
          <NavLink to="/profil" className={({ isActive }) => `user-chip ${isActive ? 'active' : ''}`}>
            <Avatar name={user!.fullName} size={36} />
            <div className="user-chip-text">
              <strong>{user!.fullName}</strong>
              <span>{user!.position ?? (isAdmin ? 'Admin HRD' : 'Karyawan')}</span>
            </div>
          </NavLink>
          <button className="nav-link logout" onClick={handleLogout}>
            <Icon name="logout" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>
      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} />}

      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
