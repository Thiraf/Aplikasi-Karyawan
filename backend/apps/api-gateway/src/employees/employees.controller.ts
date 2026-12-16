import {
  BadRequestException, Body, Controller, Delete, Get, Inject, Logger, Param, ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AUTH_PATTERNS, AUTH_SERVICE, AuthUser, AuthUserChanges, EMPLOYEE_PATTERNS, EMPLOYEE_SERVICE, EmployeeDto, Paginated,
  Role, sendRpc,
} from '@app/common';
import { CurrentUser, Roles } from '../common/decorators';
import { CreateEmployeeDto, QueryEmployeesDto, UpdateEmployeeDto } from './employee.dto';

/**
 * Data karyawan tersebar di 2 service: akun login (auth-service / Better Auth) dan
 * profil karyawan (employee-service). Gateway mengorkestrasi keduanya; bila langkah
 * kedua gagal, langkah pertama dikompensasi (pola saga sederhana).
 */
@ApiTags('Employees (Admin HRD)')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('employees')
export class EmployeesController {
  private readonly logger = new Logger(EmployeesController.name);

  constructor(
    @Inject(EMPLOYEE_SERVICE) private readonly employeeClient: ClientProxy,
    @Inject(AUTH_SERVICE) private readonly authClient: ClientProxy,
  ) {}

  /** Daftar karyawan dengan pencarian & paginasi. */
  @Get()
  findAll(@Query() query: QueryEmployeesDto) {
    return sendRpc<Paginated<EmployeeDto>>(this.employeeClient, EMPLOYEE_PATTERNS.FIND_ALL, query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return sendRpc<EmployeeDto>(this.employeeClient, EMPLOYEE_PATTERNS.FIND_ONE, { id });
  }

  /** Menambah karyawan baru beserta akun login-nya (Better Auth). */
  @Post()
  async create(@Body() dto: CreateEmployeeDto, @CurrentUser() admin: AuthUser) {
    const { password, ...profile } = dto;
    const role = dto.role ?? Role.EMPLOYEE;
    await sendRpc(this.employeeClient, EMPLOYEE_PATTERNS.CHECK_UNIQUE, {
      email: dto.email,
      employeeCode: dto.employeeCode,
    });

    const { userId } = await sendRpc<{ userId: string }>(this.authClient, AUTH_PATTERNS.CREATE_USER, {
      adminToken: admin.token,
      email: dto.email.trim().toLowerCase(),
      name: dto.fullName.trim(),
      password,
      role,
    });

    try {
      if (dto.isActive === false) {
        await sendRpc(this.authClient, AUTH_PATTERNS.UPDATE_USER, { adminToken: admin.token, userId, changes: { active: false } });
      }
      return await sendRpc<EmployeeDto>(this.employeeClient, EMPLOYEE_PATTERNS.CREATE, { ...profile, role, userId });
    } catch (err) {
      // kompensasi: hapus akun login yang sudah terlanjur dibuat
      await sendRpc(this.authClient, AUTH_PATTERNS.REMOVE_USER, { adminToken: admin.token, userId }).catch((e) =>
        this.logger.error(`Kompensasi gagal, akun ${userId} perlu dihapus manual: ${e?.message}`),
      );
      throw err;
    }
  }

  /** Mengubah data karyawan (perubahan nama/email/role/status/password ikut disinkronkan ke akun login). */
  @Patch(':id')
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateEmployeeDto, @CurrentUser() admin: AuthUser) {
    const current = await sendRpc<EmployeeDto>(this.employeeClient, EMPLOYEE_PATTERNS.FIND_ONE, { id });
    if (id === admin.employeeId) {
      if (dto.isActive === false) throw new BadRequestException('Anda tidak dapat menonaktifkan akun sendiri');
      if (dto.role && dto.role !== current.role) throw new BadRequestException('Anda tidak dapat mengubah role akun sendiri');
    }
    await sendRpc(this.employeeClient, EMPLOYEE_PATTERNS.CHECK_UNIQUE, {
      email: dto.email,
      employeeCode: dto.employeeCode,
      excludeId: id,
    });

    const { password, ...profile } = dto;
    const changes: AuthUserChanges = {};
    if (dto.fullName !== undefined && dto.fullName.trim() !== current.fullName) changes.name = dto.fullName.trim();
    if (dto.email !== undefined && dto.email.trim().toLowerCase() !== current.email) changes.email = dto.email.trim().toLowerCase();
    if (dto.role !== undefined && dto.role !== current.role) changes.role = dto.role;
    if (dto.isActive !== undefined && dto.isActive !== current.isActive) changes.active = dto.isActive;
    if (password) changes.password = password;

    // akun login disinkronkan lebih dulu; bila gagal, profil tidak berubah
    if (Object.keys(changes).length) {
      await sendRpc(this.authClient, AUTH_PATTERNS.UPDATE_USER, { adminToken: admin.token, userId: current.userId, changes });
    }
    return sendRpc<EmployeeDto>(this.employeeClient, EMPLOYEE_PATTERNS.UPDATE, { id, changes: profile });
  }

  /** Menghapus karyawan, riwayat absensinya, dan akun login-nya. */
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() admin: AuthUser) {
    if (id === admin.employeeId) throw new BadRequestException('Anda tidak dapat menghapus akun sendiri');
    const current = await sendRpc<EmployeeDto>(this.employeeClient, EMPLOYEE_PATTERNS.FIND_ONE, { id });
    await sendRpc(this.employeeClient, EMPLOYEE_PATTERNS.REMOVE, { id });
    await sendRpc(this.authClient, AUTH_PATTERNS.REMOVE_USER, { adminToken: admin.token, userId: current.userId });
    return { success: true };
  }
}
