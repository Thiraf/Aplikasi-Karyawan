import { OmitType, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean, IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf,
} from 'class-validator';
import { Role } from '@app/common';
import { PaginationQueryDto } from '../common/pagination.dto';

const emptyToNull = ({ value }: { value: unknown }) => (value === '' ? null : value);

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

  @IsString()
  @MinLength(8, { message: 'Password minimal 8 karakter' })
  password!: string;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_, v) => v !== null)
  @Matches(/^[0-9+\-\s]{6,20}$/, { message: 'Nomor telepon tidak valid' })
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
  @IsEnum(Role, { message: 'Role harus ADMIN atau EMPLOYEE' })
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
  @MinLength(8, { message: 'Password minimal 8 karakter' })
  password?: string;
}

export class QueryEmployeesDto extends PaginationQueryDto {
  /** Cari berdasarkan nama, email, NIK, atau departemen. */
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  isActive?: boolean;
}
