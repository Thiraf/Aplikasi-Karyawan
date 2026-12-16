import axios, { AxiosError } from 'axios';
import { tokenStore } from './auth-client';

/** Client HTTP untuk API Gateway (/api). Token sesi Better Auth disisipkan otomatis. */
export const api = axios.create({ baseURL: '/api', timeout: 20000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => (onUnauthorized = fn);

api.interceptors.response.use(
  (res) => res,
  (err: AxiosError) => {
    if (err.response?.status === 401) onUnauthorized?.();
    return Promise.reject(err);
  },
);

/** Mengambil pesan error yang ramah dari respons API. */
export function errorMessage(err: unknown, fallback = 'Terjadi kesalahan, silakan coba lagi'): string {
  if (axios.isAxiosError(err)) {
    const msg = (err.response?.data as { message?: string | string[] } | undefined)?.message;
    if (Array.isArray(msg)) return msg[0];
    if (msg) return msg;
    if (err.code === 'ECONNABORTED') return 'Koneksi ke server terlalu lama';
    if (!err.response) return 'Tidak dapat terhubung ke server';
  }
  return fallback;
}
