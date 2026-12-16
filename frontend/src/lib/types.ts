export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE';
export type AttendanceType = 'CHECK_IN' | 'CHECK_OUT';

export interface Employee {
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
  createdAt: string;
  updatedAt: string;
}

export interface Attendance {
  id: number;
  employeeId: number;
  attendanceDate: string;
  type: AttendanceType;
  attendedAt: string;
  photoUrl: string;
  notes: string | null;
  employee?: Pick<Employee, 'id' | 'employeeCode' | 'fullName' | 'department' | 'position' | 'role'> | null;
}

export interface TodayStatus {
  date: string;
  checkIn: Attendance | null;
  checkOut: Attendance | null;
}

export interface DailyStats {
  date: string;
  checkedIn: number;
  checkedOut: number;
  totalEmployees: number;
  notCheckedIn: number;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}
