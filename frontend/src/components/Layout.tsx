import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { BrandLogo } from './BrandLogo';
import { ROLE_LABELS } from '../lib/access';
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
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  // pindah halaman: tutup menu mobile & pindahkan fokus ke konten utama
  // agar pengguna keyboard/screen reader langsung berada di halaman baru (WCAG 2.4.3)
  useEffect(() => {
    setOpen(false);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    mainRef.current?.focus();
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderNav = (items: NavItem[]) =>
    items.map((item) => (
      <li key={item.to}>
        <NavLink to={item.to} end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Icon name={item.icon} />
          <span>{item.label}</span>
        </NavLink>
      </li>
    ));

  return (
    <div className="shell">
      <a href="#main-content" className="skip-link">Lewati ke konten utama</a>

      <header className="topbar">
        <button
          className="icon-btn"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          aria-expanded={open}
          aria-controls="sidebar"
        >
          <Icon name={open ? 'x' : 'menu'} />
        </button>
        <BrandLogo height={20} />
      </header>

      <aside id="sidebar" className={`sidebar ${open ? 'open' : ''}`} aria-label="Menu utama">
        <div className="brand">
          <BrandLogo height={26} subtitle="Portal Absensi WFH" />
        </div>

        <nav className="nav" aria-label="Navigasi utama">
          {isAdmin && (
            <>
              <p className="nav-section" id="nav-admin">Admin HRD</p>
              <ul aria-labelledby="nav-admin">{renderNav(ADMIN_NAV)}</ul>
            </>
          )}
          <p className="nav-section" id="nav-employee">Karyawan</p>
          <ul aria-labelledby="nav-employee">{renderNav(EMPLOYEE_NAV)}</ul>
        </nav>

        <div className="sidebar-footer">
          <NavLink to="/profil" className={({ isActive }) => `user-chip ${isActive ? 'active' : ''}`} aria-label={`Profil saya: ${user!.fullName}`}>
            <Avatar name={user!.fullName} size={36} />
            <span className="user-chip-text">
              <strong>{user!.fullName}</strong>
              <span>{ROLE_LABELS[user!.role]}{user!.position ? ` · ${user!.position}` : ''}</span>
            </span>
          </NavLink>
          <button className="nav-link logout" onClick={handleLogout}>
            <Icon name="logout" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>
      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />}

      <main id="main-content" className="content" ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
