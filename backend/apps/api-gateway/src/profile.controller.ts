import { Body, Controller, Get, Inject, Patch } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, EMPLOYEE_PATTERNS, EMPLOYEE_SERVICE, EmployeeDto, sendRpc } from '@app/common';
import { audit } from './common/audit';
import { CurrentUser } from './common/decorators';
import { UpdateProfileDto } from './profile.dto';

@ApiTags('Profile')
@ApiBearerAuth()
@Controller('me')
export class ProfileController {
  constructor(@Inject(EMPLOYEE_SERVICE) private readonly employeeClient: ClientProxy) {}

  /** Profil karyawan milik user yang sedang login (role diambil dari sesi Better Auth). */
  @Get()
  async me(@CurrentUser() user: AuthUser) {
    const employee = await sendRpc<EmployeeDto>(this.employeeClient, EMPLOYEE_PATTERNS.FIND_ONE, { id: user.employeeId });
    return { ...employee, role: user.role };
  }

  /**
   * Karyawan memperbarui nomor teleponnya sendiri. Target selalu akun yang sedang login
   * (dari sesi, bukan dari parameter), sehingga tidak bisa dipakai mengubah data orang lain.
   */
  @Patch()
  async updateMe(@Body() dto: UpdateProfileDto, @CurrentUser() user: AuthUser) {
    const employee = await sendRpc<EmployeeDto>(this.employeeClient, EMPLOYEE_PATTERNS.UPDATE, {
      id: user.employeeId,
      changes: { phone: dto.phone },
    });
    audit(user, 'profile.update', { employeeId: user.employeeId, fields: ['phone'] });
    return { ...employee, role: user.role };
  }
}
