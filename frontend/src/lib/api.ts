import axios, { AxiosError } from 'axios';

/**
 * Client HTTP untuk API Gateway (/api). Sesi ikut terkirim otomatis lewat cookie httpOnly
 * (same-origin), jadi tidak ada token yang perlu disimpan/disisipkan oleh JavaScript.
 */
export const api = axios.create({ baseURL: '/api', timeout: 20000, withCredentials: true });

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
    if (err.response?.status === 429) return 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat lagi';
    const msg = (err.response?.data as { message?: string | string[] } | undefined)?.message;
    if (Array.isArray(msg)) return msg[0];
    if (msg) return msg;
    if (err.code === 'ECONNABORTED') return 'Koneksi ke server terlalu lama';
    if (!err.response) return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda';
  }
  return fallback;
}
