import { Transform } from 'class-transformer';
import { IsDefined, Matches, ValidateIf } from 'class-validator';
import { PHONE_MESSAGE, PHONE_PATTERN, emptyToNull } from './employees/employee.dto';

/**
 * Data yang boleh diubah karyawan sendiri lewat halaman profil: HANYA nomor telepon.
 * Field lain (NIK, nama, email, jabatan, role, status) ditolak oleh ValidationPipe
 * (forbidNonWhitelisted) karena merupakan data master milik HRD.
 */
export class UpdateProfileDto {
  /** Kosongkan ('' atau null) untuk menghapus nomor telepon. @example 081234567890 */
  @IsDefined({ message: 'Nomor telepon wajib dikirim (boleh kosong)' })
  @Transform(emptyToNull)
  @ValidateIf((_, v) => v !== null)
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phone!: string | null;
}
