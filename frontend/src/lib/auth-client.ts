import { createAuthClient } from 'better-auth/react';

/**
 * Client Better Auth. Endpoint /api/auth/* diteruskan API Gateway ke auth-service.
 * Sesi disimpan server di cookie httpOnly + SameSite=Lax: tidak bisa dibaca JavaScript,
 * sehingga token tidak dapat dicuri lewat serangan XSS (berbeda dengan localStorage).
 */
export const authClient = createAuthClient({
  baseURL: window.location.origin,
  fetchOptions: { credentials: 'include' },
});

/** Pesan error Better Auth (berdasarkan kode) dalam Bahasa Indonesia. */
const AUTH_ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Email atau password salah',
  INVALID_EMAIL: 'Format email tidak valid',
  INVALID_PASSWORD: 'Password lama tidak sesuai',
  PASSWORD_TOO_SHORT: 'Password minimal 8 karakter',
  PASSWORD_TOO_LONG: 'Password terlalu panjang',
  PASSWORD_TOO_WEAK: 'Password minimal 8 karakter dan wajib mengandung huruf besar, huruf kecil, serta angka',
  BANNED_USER: 'Akun Anda dinonaktifkan. Silakan hubungi HRD',
};

export function authErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined) {
  if (!error) return 'Terjadi kesalahan';
  if (error.status === 429) return 'Terlalu banyak percobaan. Demi keamanan, silakan tunggu 1 menit lalu coba lagi';
  return (error.code && AUTH_ERRORS[error.code]) || error.message || 'Terjadi kesalahan';
}
