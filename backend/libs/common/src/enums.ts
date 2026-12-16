export enum Role {
  /** Pemilik sistem: bebas mengelola semua akun lain, termasuk Admin. */
  SUPER_ADMIN = 'SUPER_ADMIN',
  /** Admin HRD: mengelola akun karyawan biasa saja. */
  ADMIN = 'ADMIN',
  EMPLOYEE = 'EMPLOYEE',
}

export enum AttendanceType {
  CHECK_IN = 'CHECK_IN',
  CHECK_OUT = 'CHECK_OUT',
}

/** Role di plugin admin Better Auth. */
export type AuthRole = 'superadmin' | 'admin' | 'user';

/** Pemetaan role domain <-> role plugin admin Better Auth. */
export const toAuthRole = (role: Role): AuthRole =>
  role === Role.SUPER_ADMIN ? 'superadmin' : role === Role.ADMIN ? 'admin' : 'user';

export const fromAuthRole = (role?: string | null): Role => {
  const roles = (role ?? '').split(',').map((r) => r.trim());
  if (roles.includes('superadmin')) return Role.SUPER_ADMIN;
  if (roles.includes('admin')) return Role.ADMIN;
  return Role.EMPLOYEE;
};
