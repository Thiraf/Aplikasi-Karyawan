import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { APIError } from 'better-auth/api';
import { AuthCredentials, AuthUserChanges, Role, SessionUser, fromAuthRole, rpcError, toAuthRole } from '@app/common';
import type { BetterAuthInstance } from './better-auth.config';
import { BETTER_AUTH } from './constants';

/** Terjemahan pesan error Better Auth yang mungkin tampil ke pengguna. */
const MESSAGES: Record<string, string> = {
  USER_ALREADY_EXISTS: 'Email sudah digunakan akun lain',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Email sudah digunakan akun lain',
  PASSWORD_TOO_SHORT: 'Password minimal 8 karakter',
  PASSWORD_TOO_WEAK: 'Password minimal 8 karakter dan wajib mengandung huruf besar, huruf kecil, serta angka',
  PASSWORD_TOO_LONG: 'Password terlalu panjang',
  USER_NOT_FOUND: 'Akun login tidak ditemukan',
  YOU_CANNOT_BAN_YOURSELF: 'Anda tidak dapat menonaktifkan akun sendiri',
  YOU_CANNOT_REMOVE_YOURSELF: 'Anda tidak dapat menghapus akun sendiri',
  YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE: 'Hak akses tidak dikenal',
};

/**
 * Operasi akun yang dipakai service lain melalui TCP.
 * Semua operasi admin dijalankan lewat endpoint plugin admin Better Auth dengan
 * kredensial sesi (cookie / bearer) milik admin yang meminta, sehingga hak akses
 * tetap diperiksa oleh Better Auth.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(@Inject(BETTER_AUTH) private readonly auth: BetterAuthInstance) {}

  async verifySession(credentials: AuthCredentials): Promise<SessionUser> {
    const session = await this.auth.api.getSession({ headers: toHeaders(credentials) }).catch(() => null);
    if (!session || session.user.banned) {
      throw rpcError(HttpStatus.UNAUTHORIZED, 'Sesi tidak valid atau sudah berakhir, silakan login ulang');
    }
    const { user } = session;
    return { userId: user.id, email: user.email, name: user.name, role: fromAuthRole(user.role) };
  }

  async createUser(admin: AuthCredentials, input: { email: string; password: string; name: string; role: Role }) {
    const res = await this.call(() =>
      this.auth.api.createUser({
        headers: toHeaders(admin),
        body: { email: input.email, password: input.password, name: input.name, role: toAuthRole(input.role) },
      }),
    );
    return { userId: res.user.id };
  }

  async updateUser(admin: AuthCredentials, userId: string, changes: AuthUserChanges) {
    const headers = toHeaders(admin);
    const data: Record<string, string> = {};
    if (changes.name !== undefined) data.name = changes.name;
    if (changes.email !== undefined) data.email = changes.email;

    if (Object.keys(data).length) {
      await this.call(() => this.auth.api.adminUpdateUser({ headers, body: { userId, data } }));
    }
    if (changes.role !== undefined) {
      await this.call(() => this.auth.api.setRole({ headers, body: { userId, role: toAuthRole(changes.role!) } }));
    }
    if (changes.password) {
      await this.call(() => this.auth.api.setUserPassword({ headers, body: { userId, newPassword: changes.password! } }));
      // password direset HRD -> paksa login ulang di semua perangkat
      await this.call(() => this.auth.api.revokeUserSessions({ headers, body: { userId } }));
    }
    if (changes.active === false) {
      // ban = karyawan nonaktif: login ditolak & seluruh sesi aktifnya langsung dicabut
      await this.call(() => this.auth.api.banUser({ headers, body: { userId, banReason: 'Dinonaktifkan oleh HRD' } }));
    } else if (changes.active === true) {
      await this.call(() => this.auth.api.unbanUser({ headers, body: { userId } }));
    }
    return { success: true };
  }

  async removeUser(admin: AuthCredentials, userId: string) {
    await this.call(() => this.auth.api.removeUser({ headers: toHeaders(admin), body: { userId } }));
    return { success: true };
  }

  /**
   * Seeding: pastikan akun Super Admin default ada. Dipanggil employee-service saat start bila
   * belum ada Super Admin sama sekali. Akun lama dengan email yang sama (mis. admin HRD default
   * dari versi sebelumnya) dinaikkan menjadi Super Admin.
   */
  async ensureSuperAdmin(input: { email: string; password: string; name: string }) {
    const ctx = await this.auth.$context;
    const existing = await ctx.internalAdapter.findUserByEmail(input.email.toLowerCase());
    if (existing) {
      if (fromAuthRole((existing.user as { role?: string | null }).role) !== Role.SUPER_ADMIN) {
        await ctx.internalAdapter.updateUser(existing.user.id, { role: toAuthRole(Role.SUPER_ADMIN) });
        this.logger.log(`Akun ${input.email} dinaikkan menjadi Super Admin`);
      }
      return { userId: existing.user.id, created: false };
    }

    // dipanggil server-side tanpa header sesi -> diizinkan oleh plugin admin
    const res = await this.call(() =>
      this.auth.api.createUser({
        body: { email: input.email, password: input.password, name: input.name, role: toAuthRole(Role.SUPER_ADMIN) },
      }),
    );
    this.logger.log(`Akun Super Admin default dibuat di Better Auth: ${input.email}`);
    return { userId: res.user.id, created: true };
  }

  /** Mengubah APIError Better Auth menjadi RpcException ber-status HTTP. */
  private async call<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof APIError) {
        const code = (err.body as { code?: string } | undefined)?.code ?? '';
        throw rpcError(err.statusCode, MESSAGES[code] ?? err.body?.message ?? err.message);
      }
      throw err;
    }
  }
}

/** Hanya header kredensial yang diteruskan ke Better Auth. */
function toHeaders(c: AuthCredentials | undefined): Headers {
  const headers = new Headers();
  if (c?.cookie) headers.set('cookie', c.cookie);
  if (c?.authorization) headers.set('authorization', c.authorization);
  return headers;
}
