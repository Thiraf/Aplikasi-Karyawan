import type { Role } from './types';

/**
 * Cermin kebijakan hak akses backend (backend/libs/common/src/access.ts) untuk tampilan.
 * Backend tetap menjadi penentu akhir; aturan di sini hanya agar tombol yang tidak
 * diizinkan tidak ditampilkan.
 */
export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin HRD',
  EMPLOYEE: 'Karyawan',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  SUPER_ADMIN: 'Mengelola semua akun, termasuk Admin HRD',
  ADMIN: 'Mengelola data & akun karyawan, memantau absensi',
  EMPLOYEE: 'Absen WFH dan melihat riwayat sendiri',
};

export const isAdminRole = (role?: Role | null) => role === 'SUPER_ADMIN' || role === 'ADMIN';

/** Boleh mengubah/menghapus akun orang lain dengan role `target`? */
export function canManageRole(actor: Role, target: Role) {
  if (actor === 'SUPER_ADMIN') return true;
  if (actor === 'ADMIN') return target === 'EMPLOYEE';
  return false;
}

/** Role yang boleh diberikan `actor` ke akun lain. Super Admin hanya satu, jadi tidak pernah bisa dipilih. */
export function assignableRoles(actor: Role): Role[] {
  if (actor === 'SUPER_ADMIN') return ['EMPLOYEE', 'ADMIN'];
  if (actor === 'ADMIN') return ['EMPLOYEE'];
  return [];
}
