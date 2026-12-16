import { AttendanceType, Role } from './enums';

/** Data master karyawan. */
export interface EmployeeDto {
  id: number;
  userId: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string | null;
  department: string | null;
  position: string | null;
  role: Role;
  isActive: boolean;
  joinDate: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Hasil verifikasi sesi Better Auth oleh auth-service. */
export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  role: Role;
}

/**
 * Kredensial sesi Better Auth dari request client: cookie httpOnly (browser)
 * atau header Authorization: Bearer (klien API / Swagger).
 */
export interface AuthCredentials {
  cookie?: string;
  authorization?: string;
}

/** User yang sedang login, ditempel API Gateway ke request. */
export interface AuthUser extends SessionUser {
  employeeId: number;
  /** Diteruskan ke auth-service agar operasi admin diotorisasi oleh Better Auth. */
  credentials: AuthCredentials;
}

/** Perubahan akun login yang disinkronkan ke Better Auth. */
export interface AuthUserChanges {
  name?: string;
  email?: string;
  role?: Role;
  active?: boolean;
  password?: string;
}

export interface AttendanceDto {
  id: number;
  employeeId: number;
  attendanceDate: string;
  type: AttendanceType;
  attendedAt: Date;
  photoUrl: string;
  notes: string | null;
  employee?: Pick<EmployeeDto, 'id' | 'employeeCode' | 'fullName' | 'department' | 'position'> | null;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export function paginate<T>(data: T[], total: number, page: number, limit: number): Paginated<T> {
  return { data, meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}
