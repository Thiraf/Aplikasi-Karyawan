import { Role } from './enums';

/**
 * Kebijakan hak akses pengelolaan akun (dipakai gateway & auth-service agar aturannya satu sumber).
 *
 * | Pelaku      | Akun karyawan | Akun Admin | Akun Super Admin | Akun sendiri                               |
 * |-------------|---------------|------------|------------------|--------------------------------------------|
 * | SUPER_ADMIN | CRUD          | CRUD       | (dirinya)        | ubah data saja (tidak hapus/role/nonaktif) |
 * | ADMIN       | CRUD          | lihat      | lihat            | ubah data saja (tidak hapus/role/nonaktif) |
 * | EMPLOYEE    | –             | –          | –                | lewat halaman profil                       |
 *
 * Super Admin hanya SATU akun: dibuat oleh seeding (SEED_ADMIN_EMAIL) dan tidak bisa diberikan
 * ke akun lain lewat aplikasi. Karena Super Admin juga tidak bisa menghapus, menonaktifkan, atau
 * menurunkan role dirinya sendiri, jumlahnya selalu tepat satu.
 *
 * Admin tidak boleh mengelola sesama Admin: mencegah satu akun HRD (mis. yang diretas atau
 * disalahgunakan) mengunci atau menghapus rekan HRD lain. Hanya Super Admin yang mengatur Admin.
 */
export const ADMIN_ROLES: Role[] = [Role.SUPER_ADMIN, Role.ADMIN];

export const isAdminRole = (role?: Role | null): boolean => !!role && ADMIN_ROLES.includes(role);

/** Boleh mengubah/menonaktifkan/menghapus akun orang LAIN dengan role `target`? */
export function canManageRole(actor: Role, target: Role): boolean {
  if (actor === Role.SUPER_ADMIN) return true;
  if (actor === Role.ADMIN) return target === Role.EMPLOYEE;
  return false;
}

/** Role yang boleh diberikan `actor` ke akun orang lain (SUPER_ADMIN tidak pernah bisa diberikan). */
export function assignableRoles(actor: Role): Role[] {
  if (actor === Role.SUPER_ADMIN) return [Role.EMPLOYEE, Role.ADMIN];
  if (actor === Role.ADMIN) return [Role.EMPLOYEE];
  return [];
}

/** Pesan penolakan saat `actor` mencoba memberikan `role` yang tidak diizinkan. */
export function roleAssignError(role: Role): string {
  return role === Role.SUPER_ADMIN
    ? 'Super Admin hanya boleh satu akun dan tidak dapat diberikan ke akun lain'
    : `Hanya Super Admin yang dapat memberikan hak akses ${ROLE_LABELS[role]}`;
}

export const ROLE_LABELS: Record<Role, string> = {
  [Role.SUPER_ADMIN]: 'Super Admin',
  [Role.ADMIN]: 'Admin HRD',
  [Role.EMPLOYEE]: 'Karyawan',
};
