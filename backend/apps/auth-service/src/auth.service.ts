import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { APIError } from 'better-auth/api';
import { AuthUserChanges, Role, SessionUser, fromAuthRole, rpcError, toAuthRole } from '@app/common';
import type { BetterAuthInstance } from './better-auth.config';
import { BETTER_AUTH } from './constants';

/** Terjemahan pesan error Better Auth yang mungkin tampil ke pengguna. */
const MESSAGES: Record<string, string> = {
  USER_ALREADY_EXISTS: 'Email sudah digunakan akun lain',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Email sudah digunakan akun lain',
  PASSWORD_TOO_SHORT: 'Password minimal 8 karakter',
  PASSWORD_TOO_LONG: 'Password terlalu panjang',
  USER_NOT_FOUND: 'Akun login tidak ditemukan',
  YOU_CANNOT_BAN_YOURSELF: 'Anda tidak dapat menonaktifkan akun sendiri',
  YOU_CANNOT_REMOVE_YOURSELF: 'Anda tidak dapat menghapus akun sendiri',
};

/**
 * Operasi akun yang dipakai service lain melalui TCP.
 * Semua operasi admin dijalankan lewat endpoint plugin admin Better Auth dengan
 * token sesi milik admin yang meminta, sehingga hak akses tetap diperiksa Better Auth.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(@Inject(BETTER_AUTH) private readonly auth: BetterAuthInstance) {}

  async verifySession(token: string): Promise<SessionUser> {
    const session = await this.auth.api.getSession({ headers: bearer(token) }).catch(() => null);
    if (!session || session.user.banned) {
      throw rpcError(HttpStatus.UNAUTHORIZED, 'Sesi tidak valid atau sudah berakhir, silakan login ulang');
    }
    const { user } = session;
    return { userId: user.id, email: user.email, name: user.name, role: fromAuthRole(user.role) };
  }

  async createUser(adminToken: string, input: { email: string; password: string; name: string; role: Role }) {
    const res = await this.call(() =>
      this.auth.api.createUser({
        headers: bearer(adminToken),
        body: { email: input.email, password: input.password, name: input.name, role: toAuthRole(input.role) },
      }),
    );
    return { userId: res.user.id };
  }

  async updateUser(adminToken: string, userId: string, changes: AuthUserChanges) {
    const headers = bearer(adminToken);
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
    }
    if (changes.active === false) {
      // ban = karyawan nonaktif: login ditolak & seluruh sesi aktifnya langsung dicabut
      await this.call(() => this.auth.api.banUser({ headers, body: { userId, banReason: 'Dinonaktifkan oleh HRD' } }));
    } else if (changes.active === true) {
      await this.call(() => this.auth.api.unbanUser({ headers, body: { userId } }));
    }
    return { success: true };
  }

  async removeUser(adminToken: string, userId: string) {
    await this.call(() => this.auth.api.removeUser({ headers: bearer(adminToken), body: { userId } }));
    return { success: true };
  }

  /** Seeding: pastikan akun admin HRD default ada. Dipanggil employee-service saat start. */
  async ensureAdmin(input: { email: string; password: string; name: string }) {
    const ctx = await this.auth.$context;
    const existing = await ctx.internalAdapter.findUserByEmail(input.email.toLowerCase());
    if (existing) return { userId: existing.user.id, created: false };

    // dipanggil server-side tanpa header sesi -> diizinkan oleh plugin admin
    const res = await this.call(() =>
      this.auth.api.createUser({ body: { email: input.email, password: input.password, name: input.name, role: 'admin' } }),
    );
    this.logger.log(`Akun admin HRD default dibuat di Better Auth: ${input.email}`);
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

function bearer(token: string): Headers {
  return new Headers({ authorization: `Bearer ${token}` });
}
