import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setUnauthorizedHandler } from '../lib/api';
import { authClient, authErrorMessage, tokenStore } from '../lib/auth-client';
import type { Employee } from '../lib/types';

interface AuthState {
  user: Employee | null;
  loading: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<Employee>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);

  const clear = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const loadProfile = useCallback(async () => {
    const { data } = await api.get<Employee>('/me');
    setUser(data);
    return data;
  }, []);

  // pulihkan sesi saat aplikasi dibuka
  useEffect(() => {
    setUnauthorizedHandler(clear);
    if (!tokenStore.get()) {
      setLoading(false);
      return;
    }
    loadProfile()
      .catch(clear)
      .finally(() => setLoading(false));
  }, [clear, loadProfile]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { data, error } = await authClient.signIn.email({ email, password });
      if (error) throw new Error(authErrorMessage(error));
      if (data?.token && !tokenStore.get()) tokenStore.set(data.token);
      try {
        return await loadProfile();
      } catch {
        await authClient.signOut().catch(() => undefined);
        clear();
        throw new Error('Akun ini belum terdaftar sebagai karyawan. Hubungi HRD');
      }
    },
    [clear, loadProfile],
  );

  const logout = useCallback(async () => {
    await authClient.signOut().catch(() => undefined);
    clear();
  }, [clear]);

  const refresh = useCallback(async () => {
    await loadProfile();
  }, [loadProfile]);

  const value = useMemo(
    () => ({ user, loading, isAdmin: user?.role === 'ADMIN', login, logout, refresh }),
    [user, loading, login, logout, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return ctx;
}
