import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import { admin, bearer } from 'better-auth/plugins';
import { defaultAc, userAc } from 'better-auth/plugins/admin/access';
import type { Pool } from 'mysql2/promise';
import {
  CLIENT_IP_HEADER, PASSWORD_MAX, PASSWORD_MESSAGE, PASSWORD_MIN, SESSION_COOKIE_PREFIX, assignableRoles, canManageRole,
  fromAuthRole, isStrongPassword, roleAssignError,
} from '@app/common';

export interface BetterAuthSettings {
  pool: Pool;
  secret: string;
  baseURL: string;
  trustedOrigins: string[];
  sessionHours: number;
  secureCookies: boolean;
}

/** Endpoint yang menerima password baru -> wajib lolos kebijakan password. */
const PASSWORD_FIELDS: Record<string, 'newPassword' | 'password'> = {
  '/change-password': 'newPassword',
  '/reset-password': 'newPassword',
  '/admin/set-user-password': 'newPassword',
  '/admin/create-user': 'password',
};

const ts = { createdAt: 'created_at', updatedAt: 'updated_at' };

/**
 * Hak plugin admin untuk Super Admin & Admin: kelola user & sesi, TANPA impersonate
 * (masuk sebagai orang lain tidak dibutuhkan aplikasi ini). Batasan siapa boleh mengelola
 * siapa (hierarki role) diterapkan oleh enforceRoleHierarchy di bawah.
 */
const managerAc = defaultAc.newRole({
  user: ['create', 'list', 'set-role', 'ban', 'delete', 'set-password', 'set-email', 'get', 'update'],
  session: ['list', 'revoke', 'delete'],
});

/** Endpoint plugin admin yang menargetkan satu akun lewat body.userId. */
const TARGETED_ADMIN_PATHS = new Set([
  '/admin/update-user', '/admin/set-role', '/admin/ban-user', '/admin/unban-user',
  '/admin/set-user-password', '/admin/remove-user', '/admin/revoke-user-sessions',
]);
/** Yang boleh dilakukan terhadap akun sendiri lewat endpoint admin (ubah data & password). */
const SELF_ALLOWED_PATHS = new Set(['/admin/update-user', '/admin/set-user-password']);

const forbidden = (message: string) => new APIError('FORBIDDEN', { message, code: 'ROLE_HIERARCHY' });
const asRoles = (value: unknown): string[] => (Array.isArray(value) ? value : [value]).map(String);

/**
 * Hierarki role ditegakkan DI DALAM Better Auth (bukan hanya di gateway), sehingga
 * tidak bisa dilewati walaupun endpoint /admin/* dipanggil langsung:
 * - Super Admin (hanya satu): boleh mengelola semua akun lain; akun sendiri hanya boleh diubah datanya;
 *   role superadmin tidak bisa diberikan ke akun lain.
 * - Admin: hanya boleh mengelola akun Karyawan; tidak bisa menyentuh Admin lain / Super Admin.
 */
async function enforceRoleHierarchy(ctx: any) {
  if (!ctx.path.startsWith('/admin/')) return;
  if (ctx.path === '/admin/impersonate-user') throw forbidden('Fitur masuk sebagai pengguna lain tidak diizinkan');

  const session = await getSessionFromCtx(ctx);
  if (!session) return; // panggilan server-side tanpa sesi (seeding) -> diputuskan plugin admin
  const actor = fromAuthRole(session.user.role as string);
  const body = (ctx.body ?? {}) as Record<string, any>;
  const allowed = assignableRoles(actor);
  const checkNewRole = (role: unknown) => {
    const denied = asRoles(role).map(fromAuthRole).find((r) => !allowed.includes(r));
    if (denied) throw forbidden(roleAssignError(denied));
  };

  if (ctx.path === '/admin/create-user') return checkNewRole(body.role ?? 'user');
  if (!TARGETED_ADMIN_PATHS.has(ctx.path)) return;

  const newRole = ctx.path === '/admin/set-role' ? body.role : body.data?.role;
  if (body.userId === session.user.id) {
    if (!SELF_ALLOWED_PATHS.has(ctx.path) || newRole !== undefined) {
      throw forbidden('Anda tidak dapat menghapus, menonaktifkan, atau mengubah hak akses akun sendiri');
    }
    return;
  }
  const target = await ctx.context.internalAdapter.findUserById(String(body.userId ?? ''));
  if (!target) return; // biarkan plugin admin mengembalikan USER_NOT_FOUND
  if (!canManageRole(actor, fromAuthRole(target.role))) {
    throw forbidden('Admin tidak dapat mengelola akun Admin lain atau Super Admin');
  }
  if (newRole !== undefined) checkNewRole(newRole);
}

/**
 * Konfigurasi Better Auth.
 * - Login email & password; pendaftaran mandiri DIMATIKAN (akun hanya dibuat HRD).
 * - Sesi disimpan di cookie httpOnly + SameSite=Lax (tidak bisa dibaca JavaScript -> aman dari XSS).
 *   Plugin bearer tetap aktif untuk klien API (mis. Swagger).
 * - Rate limit: maks. 5 percobaan login / menit per IP.
 * - Plugin admin: role (superadmin / admin / user), ban (= karyawan nonaktif), buat/hapus user,
 *   reset password. Hierarki role ditegakkan oleh enforceRoleHierarchy.
 */
export function createBetterAuth(s: BetterAuthSettings) {
  return betterAuth({
    appName: 'Absensi WFH Dexa Group',
    secret: s.secret,
    baseURL: s.baseURL,
    basePath: '/api/auth',
    trustedOrigins: s.trustedOrigins,
    database: s.pool,
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      revokeSessionsOnPasswordReset: true,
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
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/change-password': { window: 60, max: 5 },
      },
    },
    advanced: {
      cookiePrefix: SESSION_COOKIE_PREFIX,
      useSecureCookies: s.secureCookies, // wajib true di production (HTTPS)
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', path: '/' },
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        await enforceRoleHierarchy(ctx);
        const field = PASSWORD_FIELDS[ctx.path];
        if (!field) return;
        const value = (ctx.body as Record<string, unknown> | undefined)?.[field];
        if (!isStrongPassword(value)) {
          throw new APIError('BAD_REQUEST', { message: PASSWORD_MESSAGE, code: 'PASSWORD_TOO_WEAK' });
        }
      }),
    },
    plugins: [
      bearer(),
      admin({
        defaultRole: 'user',
        adminRoles: ['superadmin', 'admin'],
        roles: { superadmin: managerAc, admin: managerAc, user: userAc },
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
