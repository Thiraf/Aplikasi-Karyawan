/**
 * Kebijakan keamanan bersama (dipakai API Gateway & auth-service).
 */

/** Password: 8–128 karakter, minimal 1 huruf besar, 1 huruf kecil, dan 1 angka. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;
export const PASSWORD_MESSAGE =
  'Password minimal 8 karakter dan wajib mengandung huruf besar, huruf kecil, serta angka';

export function isStrongPassword(value: unknown): value is string {
  return typeof value === 'string' && PASSWORD_PATTERN.test(value);
}

/** Nilai rahasia yang tidak boleh dipakai di production. */
export const INSECURE_DEFAULTS = {
  secret: 'ganti-dengan-secret-acak-minimal-32-karakter',
  adminPassword: 'Admin123!',
} as const;

export const isProduction = () => process.env.NODE_ENV === 'production';

/**
 * Validasi konfigurasi keamanan saat service start. Melempar error (service batal
 * jalan) bila secret lemah, atau bila nilai bawaan dipakai di production.
 */
export function assertSecureConfig(opts: { requireAuthSecret?: boolean } = {}): void {
  const problems: string[] = [];
  const secret = process.env.BETTER_AUTH_SECRET ?? '';
  if (opts.requireAuthSecret) {
    if (secret.length < 32) problems.push('BETTER_AUTH_SECRET wajib diisi minimal 32 karakter acak');
    if (secret === INSECURE_DEFAULTS.secret) problems.push('BETTER_AUTH_SECRET masih memakai contoh dari .env.example');
  }
  if (isProduction()) {
    if ((process.env.SEED_ADMIN_PASSWORD ?? INSECURE_DEFAULTS.adminPassword) === INSECURE_DEFAULTS.adminPassword) {
      problems.push('SEED_ADMIN_PASSWORD wajib diganti dari nilai bawaan di production');
    }
    if (!(process.env.CORS_ORIGIN ?? '').startsWith('https://')) {
      problems.push('CORS_ORIGIN wajib memakai https:// di production');
    }
  }
  if (problems.length) {
    throw new Error(`Konfigurasi tidak aman:\n - ${problems.join('\n - ')}`);
  }
}

/** Header berisi IP asli client, diisi & ditimpa oleh API Gateway (tidak pernah dipercaya dari client). */
export const CLIENT_IP_HEADER = 'x-dexa-client-ip';

/** Prefix cookie sesi Better Auth. */
export const SESSION_COOKIE_PREFIX = 'dexa-wfh';
