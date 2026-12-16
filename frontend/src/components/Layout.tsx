import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../lib/access';
import { useMediaQuery } from '../lib/useMediaQuery';
import { Avatar } from './Avatar';
import { BrandLogo } from './BrandLogo';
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

/** Breakpoint harus sama dengan styles.css. */
const MOBILE_QUERY = '(max-width: 860px)';
const COMPACT_QUERY = '(max-width: 1199px)';
const SIDEBAR_PREF_KEY = 'dexa-wfh.sidebar';

/** Preferensi ramping/lebar sidebar dari pengguna (null = ikuti ukuran layar). */
function readSidebarPref(): boolean | null {
  try {
    const v = localStorage.getItem(SIDEBAR_PREF_KEY);
    return v === 'collapsed' ? true : v === 'expanded' ? false : null;
  } catch {
    return null;
  }
}

/**
 * Kerangka halaman responsif:
 * - Desktop (>= 1200px): sidebar lebar, bisa diramping-kan (pilihan disimpan).
 * - Tablet / laptop kecil (861–1199px): sidebar ramping (ikon) secara default agar konten lega.
 * - Smartphone (<= 860px): top bar + sidebar sebagai laci (drawer) yang bisa dibuka-tutup.
 */
export function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const isCompactScreen = useMediaQuery(COMPACT_QUERY);
  const [pref, setPref] = useState<boolean | null>(readSidebarPref);
  const [open, setOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const firstRender = useRef(true);

  const collapsed = !isMobile && (pref ?? isCompactScreen);
  const drawerOpen = isMobile && open;

  const toggleCollapsed = () => {
    const next = !collapsed;
    setPref(next);
    try { localStorage.setItem(SIDEBAR_PREF_KEY, next ? 'collapsed' : 'expanded'); } catch { /* mode privat */ }
  };

  const closeDrawer = (restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) requestAnimationFrame(() => menuBtnRef.current?.focus());
  };

  // pindah halaman: tutup laci & pindahkan fokus ke konten utama (WCAG 2.4.3)
  useEffect(() => {
    setOpen(false);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    mainRef.current?.focus();
  }, [location.pathname]);

  // layar membesar melewati breakpoint mobile -> laci otomatis ditutup
  useEffect(() => { if (!isMobile) setOpen(false); }, [isMobile]);

  // laci terbuka: fokus ke tombol tutup, Esc menutup, halaman di belakang tidak ikut ter-scroll
  useEffect(() => {
    if (!drawerOpen) return;
    requestAnimationFrame(() => closeBtnRef.current?.focus());
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeDrawer();
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderNav = (items: NavItem[]) =>
    items.map((item) => (
      <li key={item.to}>
        <NavLink
          to={item.to}
          end
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          data-tip={collapsed ? item.label : undefined}
        >
          <Icon name={item.icon} size={20} />
          <span className="nav-text">{item.label}</span>
        </NavLink>
      </li>
    ));

  const roleText = `${ROLE_LABELS[user!.role]}${user!.position ? ` · ${user!.position}` : ''}`;

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''}`}>
      <a href="#main-content" className="skip-link">Lewati ke konten utama</a>

      {/* hanya tampil di smartphone */}
      <header className="topbar">
        <button
          ref={menuBtnRef}
          className="icon-btn"
          onClick={() => setOpen(true)}
          aria-label="Buka menu navigasi"
          aria-expanded={drawerOpen}
          aria-controls="sidebar"
        >
          <Icon name="menu" size={22} />
        </button>
        <BrandLogo height={20} />
        <NavLink to="/profil" className="topbar-avatar" aria-label={`Profil saya: ${user!.fullName}`}>
          <Avatar name={user!.fullName} size={34} />
        </NavLink>
      </header>

      <aside
        id="sidebar"
        className={`sidebar ${drawerOpen ? 'open' : ''}`}
        aria-label="Menu utama"
      >
        <div className="brand">
          <span className="brand-full"><BrandLogo height={26} subtitle="Portal Absensi WFH" /></span>
          <img className="brand-mark" src="/brand/dexa-icon-192.png" alt="Dexa Group" width={36} height={36} />
          {isMobile ? (
            <button ref={closeBtnRef} className="icon-btn sidebar-btn" onClick={() => closeDrawer()} aria-label="Tutup menu navigasi">
              <Icon name="x" size={20} />
            </button>
          ) : (
            <button
              className="icon-btn sidebar-btn collapse-btn"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Lebarkan sidebar' : 'Rampingkan sidebar'}
              aria-pressed={collapsed}
              data-tip={collapsed ? 'Lebarkan sidebar' : undefined}
            >
              <Icon name={collapsed ? 'panelOpen' : 'panelClose'} size={20} />
            </button>
          )}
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
          <NavLink
            to="/profil"
            className={({ isActive }) => `user-chip ${isActive ? 'active' : ''}`}
            aria-label={`Profil saya: ${user!.fullName}, ${roleText}`}
            data-tip={collapsed ? 'Profil saya' : undefined}
          >
            <Avatar name={user!.fullName} size={36} />
            <span className="user-chip-text" aria-hidden="true">
              <strong>{user!.fullName}</strong>
              <span>{roleText}</span>
            </span>
          </NavLink>
          <button className="nav-link logout" onClick={handleLogout} data-tip={collapsed ? 'Keluar' : undefined}>
            <Icon name="logout" size={20} />
            <span className="nav-text">Keluar</span>
          </button>
        </div>
      </aside>
      {drawerOpen && <div className="sidebar-backdrop" onClick={() => closeDrawer(false)} aria-hidden="true" />}

      <main id="main-content" className="content" ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
