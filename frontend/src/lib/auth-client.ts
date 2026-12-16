import { createAuthClient } from 'better-auth/react';

const TOKEN_KEY = 'wfh.session-token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/**
 * Client Better Auth. Endpoint /api/auth/* diteruskan API Gateway ke auth-service.
 * Sesi dibawa sebagai Bearer token (plugin bearer di server), disimpan di localStorage.
 */
export const authClient = createAuthClient({
  baseURL: window.location.origin,
  fetchOptions: {
    auth: { type: 'Bearer', token: () => tokenStore.get() ?? '' },
    onSuccess: (ctx) => {
      const token = ctx.response.headers.get('set-auth-token');
      if (token) tokenStore.set(token);
    },
  },
});

/** Pesan error Better Auth (berdasarkan kode) dalam Bahasa Indonesia. */
const AUTH_ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Email atau password salah',
  INVALID_EMAIL: 'Format email tidak valid',
  INVALID_PASSWORD: 'Password lama tidak sesuai',
  PASSWORD_TOO_SHORT: 'Password minimal 8 karakter',
  PASSWORD_TOO_LONG: 'Password terlalu panjang',
  BANNED_USER: 'Akun Anda dinonaktifkan. Silakan hubungi HRD',
};

export function authErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined) {
  if (!error) return 'Terjadi kesalahan';
  if (error.status === 429) return 'Terlalu banyak percobaan. Silakan tunggu sebentar';
  return (error.code && AUTH_ERRORS[error.code]) || error.message || 'Terjadi kesalahan';
}
