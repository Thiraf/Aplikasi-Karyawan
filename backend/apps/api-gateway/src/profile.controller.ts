import { Controller, Get, Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, EMPLOYEE_PATTERNS, EMPLOYEE_SERVICE, EmployeeDto, sendRpc } from '@app/common';
import { CurrentUser } from './common/decorators';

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
}
