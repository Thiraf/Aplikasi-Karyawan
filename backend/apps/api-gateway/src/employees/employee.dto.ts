import { OmitType, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean, IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, ValidateIf,
} from 'class-validator';
import { PASSWORD_MESSAGE, PASSWORD_PATTERN, Role } from '@app/common';
import { PaginationQueryDto } from '../common/pagination.dto';

export const emptyToNull = ({ value }: { value: unknown }) => (value === '' ? null : value);
/** Format nomor telepon: angka, spasi, +, -; 6-20 karakter. Dipakai juga di halaman profil. */
export const PHONE_PATTERN = /^[0-9+\-\s]{6,20}$/;
export const PHONE_MESSAGE = 'Nomor telepon tidak valid';

export class CreateEmployeeDto {
  /** NIK karyawan. @example EMP-0001 */
  @IsString()
  @IsNotEmpty({ message: 'NIK wajib diisi' })
  @MaxLength(20)
  @Matches(/^[A-Za-z0-9-]+$/, { message: 'NIK hanya boleh huruf, angka, dan tanda -' })
  employeeCode!: string;

  /** @example Budi Santoso */
  @IsString()
  @IsNotEmpty({ message: 'Nama lengkap wajib diisi' })
  @MaxLength(100)
  fullName!: string;

  /** @example budi@dexa.local */
  @IsEmail({}, { message: 'Format email tidak valid' })
  @MaxLength(100)
  email!: string;

  /** Minimal 8 karakter, mengandung huruf besar, huruf kecil, dan angka. */
  @IsString()
  @MaxLength(128)
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  password!: string;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_, v) => v !== null)
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phone?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(100)
  department?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(100)
  position?: string | null;

  @IsOptional()
  @IsEnum(Role, { message: 'Hak akses harus SUPER_ADMIN, ADMIN, atau EMPLOYEE' })
  role?: Role;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  /** Format YYYY-MM-DD. @example 2024-01-15 */
  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_, v) => v !== null)
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Tanggal bergabung harus format YYYY-MM-DD' })
  joinDate?: string | null;
}

export class UpdateEmployeeDto extends PartialType(OmitType(CreateEmployeeDto, ['password'] as const)) {
  /** Isi hanya jika ingin mereset password karyawan. */
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsString()
  @MaxLength(128)
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  password?: string;
}

export class QueryEmployeesDto extends PaginationQueryDto {
  /** Cari berdasarkan nama, email, NIK, atau departemen. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  isActive?: boolean;
}
