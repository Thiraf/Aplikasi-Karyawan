import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, setUnauthorizedHandler } from '../lib/api';
import { authClient, authErrorMessage } from '../lib/auth-client';
import type { Employee } from '../lib/types';
import { isAdminRole } from '../lib/access';

/** Logout otomatis bila tidak ada aktivitas (perangkat ditinggal / dipakai bergantian). */
const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const ACTIVITY_EVENTS = ['mousedown', 'keydown', 'touchstart', 'scroll'] as const;

interface AuthState {
  user: Employee | null;
  loading: boolean;
  isAdmin: boolean;
  /** Alasan sesi terakhir berakhir (ditampilkan di halaman login). */
  endReason: string | null;
  login: (email: string, password: string) => Promise<Employee>;
  logout: (reason?: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [endReason, setEndReason] = useState<string | null>(null);
  const userRef = useRef<Employee | null>(null);
  userRef.current = user;

  const loadProfile = useCallback(async () => {
    const { data } = await api.get<Employee>('/me');
    setUser(data);
    return data;
  }, []);

  const logout = useCallback(async (reason?: string) => {
    await authClient.signOut().catch(() => undefined);
    setUser(null);
    setEndReason(reason ?? null);
  }, []);

  // pulihkan sesi dari cookie saat aplikasi dibuka
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (userRef.current) setEndReason('Sesi Anda telah berakhir. Silakan login kembali');
      setUser(null);
    });
    loadProfile()
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, [loadProfile]);

  // auto-logout saat idle
  useEffect(() => {
    if (!user) return;
    let timer = window.setTimeout(expire, IDLE_TIMEOUT_MS);
    function expire() {
      void logout('Anda keluar otomatis karena tidak ada aktivitas selama 30 menit');
    }
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(expire, IDLE_TIMEOUT_MS);
    };
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [user, logout]);

  const login = useCallback(
    async (email: string, password: string) => {
      setEndReason(null);
      const { error } = await authClient.signIn.email({ email, password });
      if (error) throw new Error(authErrorMessage(error));
      try {
        return await loadProfile();
      } catch {
        await authClient.signOut().catch(() => undefined);
        setUser(null);
        throw new Error('Akun ini belum terdaftar sebagai karyawan. Hubungi HRD');
      }
    },
    [loadProfile],
  );

  const refresh = useCallback(async () => {
    await loadProfile();
  }, [loadProfile]);

  const value = useMemo(
    () => ({ user, loading, isAdmin: isAdminRole(user?.role), endReason, login, logout, refresh }),
    [user, loading, endReason, login, logout, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return ctx;
}
