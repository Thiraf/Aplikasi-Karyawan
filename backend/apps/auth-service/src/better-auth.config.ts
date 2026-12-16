import { betterAuth } from 'better-auth';
import { admin, bearer } from 'better-auth/plugins';
import type { Pool } from 'mysql2/promise';

export interface BetterAuthSettings {
  pool: Pool;
  secret: string;
  baseURL: string;
  trustedOrigins: string[];
  sessionHours: number;
}

const ts = { createdAt: 'created_at', updatedAt: 'updated_at' };

/**
 * Konfigurasi Better Auth.
 * - Login email & password, pendaftaran mandiri DIMATIKAN (akun hanya dibuat oleh HRD).
 * - Plugin bearer  : client mengirim token sesi via header Authorization: Bearer <token>.
 * - Plugin admin   : role (admin/user), ban (= karyawan nonaktif), buat/hapus user, reset password.
 * - Tabel diberi prefix auth_ dan kolom snake_case agar seragam dengan skema lain.
 */
export function createBetterAuth(s: BetterAuthSettings) {
  return betterAuth({
    appName: 'Absensi WFH Karyawan',
    secret: s.secret,
    baseURL: s.baseURL,
    basePath: '/api/auth',
    trustedOrigins: s.trustedOrigins,
    database: s.pool,
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    session: {
      modelName: 'auth_sessions',
      expiresIn: s.sessionHours * 60 * 60,
      updateAge: 60 * 60,
      fields: { ...ts, expiresAt: 'expires_at', ipAddress: 'ip_address', userAgent: 'user_agent', userId: 'user_id' },
    },
    user: {
      modelName: 'auth_users',
      fields: { ...ts, emailVerified: 'email_verified' },
    },
    account: {
      modelName: 'auth_accounts',
      fields: {
        ...ts,
        accountId: 'account_id',
        providerId: 'provider_id',
        userId: 'user_id',
        accessToken: 'access_token',
        refreshToken: 'refresh_token',
        idToken: 'id_token',
        accessTokenExpiresAt: 'access_token_expires_at',
        refreshTokenExpiresAt: 'refresh_token_expires_at',
      },
    },
    verification: {
      modelName: 'auth_verifications',
      fields: { ...ts, expiresAt: 'expires_at' },
    },
    plugins: [
      bearer(),
      admin({
        defaultRole: 'user',
        adminRoles: ['admin'],
        bannedUserMessage: 'Akun Anda dinonaktifkan. Silakan hubungi HRD',
        schema: {
          user: { fields: { banReason: 'ban_reason', banExpires: 'ban_expires' } },
          session: { fields: { impersonatedBy: 'impersonated_by' } },
        },
      }),
    ],
  });
}

export type BetterAuthInstance = ReturnType<typeof createBetterAuth>;
