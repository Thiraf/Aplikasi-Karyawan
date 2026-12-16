/** Token injeksi ClientProxy untuk tiap microservice. */
export const AUTH_SERVICE = 'AUTH_SERVICE';
export const EMPLOYEE_SERVICE = 'EMPLOYEE_SERVICE';
export const ATTENDANCE_SERVICE = 'ATTENDANCE_SERVICE';

/**
 * Message pattern (kontrak komunikasi antar service via TCP).
 * Login, logout & ganti password tidak lewat TCP: client memanggil endpoint
 * Better Auth (/api/auth/*) yang di-proxy API Gateway ke auth-service.
 */
export const AUTH_PATTERNS = {
  VERIFY_SESSION: 'auth.verify_session',
  CREATE_USER: 'auth.create_user',
  UPDATE_USER: 'auth.update_user',
  REMOVE_USER: 'auth.remove_user',
  ENSURE_SUPER_ADMIN: 'auth.ensure_super_admin',
} as const;

export const EMPLOYEE_PATTERNS = {
  FIND_ALL: 'employee.find_all',
  FIND_ONE: 'employee.find_one',
  FIND_BY_IDS: 'employee.find_by_ids',
  FIND_BY_USER: 'employee.find_by_user',
  CHECK_UNIQUE: 'employee.check_unique',
  CREATE: 'employee.create',
  UPDATE: 'employee.update',
  REMOVE: 'employee.remove',
  ACTIVE_IDS: 'employee.active_ids',
  IDS_BY_ROLES: 'employee.ids_by_roles',
} as const;

export const ATTENDANCE_PATTERNS = {
  CREATE: 'attendance.create',
  FIND_ONE: 'attendance.find_one',
  PHOTOS_BY_EMPLOYEE: 'attendance.photos_by_employee',
  FIND_ALL: 'attendance.find_all',
  TODAY: 'attendance.today',
  STATS: 'attendance.stats',
} as const;
