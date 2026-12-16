import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
import { AttendanceType, Role } from '@app/common';
import { PaginationQueryDto } from '../common/pagination.dto';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Body multipart/form-data. Field file foto bernama "photo". */
export class CreateAttendanceDto {
  @IsEnum(AttendanceType, { message: 'Jenis absen harus CHECK_IN atau CHECK_OUT' })
  type!: AttendanceType;

  /** Keterangan tambahan, mis. rencana kerja hari ini. */
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Catatan maksimal 255 karakter' })
  notes?: string;
}

export class QueryMyAttendancesDto extends PaginationQueryDto {
  /** YYYY-MM-DD */
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'Format tanggal harus YYYY-MM-DD' })
  from?: string;

  /** YYYY-MM-DD */
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'Format tanggal harus YYYY-MM-DD' })
  to?: string;

  @IsOptional()
  @IsEnum(AttendanceType)
  type?: AttendanceType;
}

export class QueryAttendancesDto extends QueryMyAttendancesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  employeeId?: number;

  /** Filter hak akses pemilik absensi: SUPER_ADMIN, ADMIN (Admin HRD), atau EMPLOYEE (Karyawan). */
  @IsOptional()
  @IsEnum(Role, { message: 'Filter hak akses harus SUPER_ADMIN, ADMIN, atau EMPLOYEE' })
  role?: Role;
}

export class StatsQueryDto {
  @IsOptional()
  @Matches(DATE_REGEX, { message: 'Format tanggal harus YYYY-MM-DD' })
  date?: string;
}
