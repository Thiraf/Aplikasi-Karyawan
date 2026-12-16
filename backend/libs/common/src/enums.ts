export enum Role {
  ADMIN = 'ADMIN',
  EMPLOYEE = 'EMPLOYEE',
}

export enum AttendanceType {
  CHECK_IN = 'CHECK_IN',
  CHECK_OUT = 'CHECK_OUT',
}

/** Pemetaan role domain <-> role plugin admin Better Auth. */
export const toAuthRole = (role: Role): 'admin' | 'user' => (role === Role.ADMIN ? 'admin' : 'user');
export const fromAuthRole = (role?: string | null): Role =>
  (role ?? '').split(',').map((r) => r.trim()).includes('admin') ? Role.ADMIN : Role.EMPLOYEE;
