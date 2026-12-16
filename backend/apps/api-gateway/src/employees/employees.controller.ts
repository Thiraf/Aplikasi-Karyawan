import {
  BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Inject, Logger, Param, ParseIntPipe, Patch, Post,
  Query,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import {
  ATTENDANCE_PATTERNS, ATTENDANCE_SERVICE, AUTH_PATTERNS, AUTH_SERVICE, AuthUser, AuthUserChanges, EMPLOYEE_PATTERNS,
  ADMIN_ROLES, EMPLOYEE_SERVICE, EmployeeDto, Paginated, ROLE_LABELS, Role, assignableRoles, canManageRole, roleAssignError, sendRpc,
} from '@app/common';
import { audit } from '../common/audit';
import { deleteFiles, resolvePhotoPath } from '../common/security';
import { CurrentUser, Roles } from '../common/decorators';
import { CreateEmployeeDto, QueryEmployeesDto, UpdateEmployeeDto } from './employee.dto';

/**
 * Data karyawan tersebar di 2 service: akun login (auth-service / Better Auth) dan
 * profil karyawan (employee-service). Gateway mengorkestrasi keduanya; bila langkah
 * kedua gagal, langkah pertama dikompensasi (pola saga sederhana).
 *
 * Hierarki role (lihat libs/common/src/access.ts):
 * - Super Admin (hanya satu akun): CRUD semua akun lain; akun sendiri hanya bisa diubah datanya.
 * - Admin: CRUD akun Karyawan saja; akun Admin lain & Super Admin hanya bisa dilihat.
 */
@ApiTags('Employees (Admin HRD)')
@ApiBearerAuth()
@Roles(...ADMIN_ROLES)
@Controller('employees')
export class EmployeesController {
  private readonly logger = new Logger(EmployeesController.name);

  constructor(
    @Inject(EMPLOYEE_SERVICE) private readonly employeeClient: ClientProxy,
    @Inject(AUTH_SERVICE) private readonly authClient: ClientProxy,
    @Inject(ATTENDANCE_SERVICE) private readonly attendanceClient: ClientProxy,
    private readonly config: ConfigService,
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
    assertCanAssign(admin.role, role);
    await sendRpc(this.employeeClient, EMPLOYEE_PATTERNS.CHECK_UNIQUE, {
      email: dto.email,
      employeeCode: dto.employeeCode,
    });

    const { userId } = await sendRpc<{ userId: string }>(this.authClient, AUTH_PATTERNS.CREATE_USER, {
      admin: admin.credentials,
      email: dto.email.trim().toLowerCase(),
      name: dto.fullName.trim(),
      password,
      role,
    });

    try {
      if (dto.isActive === false) {
        await sendRpc(this.authClient, AUTH_PATTERNS.UPDATE_USER, { admin: admin.credentials, userId, changes: { active: false } });
      }
      const created = await sendRpc<EmployeeDto>(this.employeeClient, EMPLOYEE_PATTERNS.CREATE, { ...profile, role, userId });
      audit(admin, 'employee.create', { employeeId: created.id, employeeCode: created.employeeCode, role });
      return created;
    } catch (err) {
      // kompensasi: hapus akun login yang sudah terlanjur dibuat
      await sendRpc(this.authClient, AUTH_PATTERNS.REMOVE_USER, { admin: admin.credentials, userId }).catch((e) =>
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
      // akun sendiri: data boleh diubah, tapi status & hak akses tidak (mencegah terkunci dari sistem)
      if (dto.isActive === false) throw new BadRequestException('Anda tidak dapat menonaktifkan akun sendiri');
      if (dto.role && dto.role !== current.role) throw new BadRequestException('Anda tidak dapat mengubah hak akses akun sendiri');
    } else {
      assertCanManage(admin.role, current.role, 'mengubah');
      if (dto.role && dto.role !== current.role) assertCanAssign(admin.role, dto.role);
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
      await sendRpc(this.authClient, AUTH_PATTERNS.UPDATE_USER, { admin: admin.credentials, userId: current.userId, changes });
    }
    const updated = await sendRpc<EmployeeDto>(this.employeeClient, EMPLOYEE_PATTERNS.UPDATE, { id, changes: profile });
    audit(admin, 'employee.update', {
      employeeId: id,
      fields: Object.keys(dto).filter((k) => k !== 'password'),
      passwordReset: !!password,
      ...(changes.active !== undefined && { active: changes.active }),
      ...(changes.role !== undefined && { role: changes.role }),
    });
    return updated;
  }

  /** Menghapus karyawan, riwayat absensi beserta file fotonya, dan akun login-nya. */
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() admin: AuthUser) {
    if (id === admin.employeeId) throw new BadRequestException('Anda tidak dapat menghapus akun sendiri');
    const current = await sendRpc<EmployeeDto>(this.employeeClient, EMPLOYEE_PATTERNS.FIND_ONE, { id });
    assertCanManage(admin.role, current.role, 'menghapus');
    const photos = await sendRpc<string[]>(this.attendanceClient, ATTENDANCE_PATTERNS.PHOTOS_BY_EMPLOYEE, { employeeId: id });

    await sendRpc(this.employeeClient, EMPLOYEE_PATTERNS.REMOVE, { id });
    await sendRpc(this.authClient, AUTH_PATTERNS.REMOVE_USER, { admin: admin.credentials, userId: current.userId });

    // minimisasi data pribadi: foto ikut dihapus dari penyimpanan
    const uploadDir = this.config.get<string>('UPLOAD_DIR', 'uploads');
    await deleteFiles(photos.flatMap((p) => { try { return [resolvePhotoPath(p, uploadDir)]; } catch { return []; } }));
    audit(admin, 'employee.delete', { employeeId: id, employeeCode: current.employeeCode, photosDeleted: photos.length });
    return { success: true };
  }
}

/** Menolak bila pelaku tidak berhak mengelola akun dengan role `target` (mis. Admin -> Admin lain). */
function assertCanManage(actor: Role, target: Role, action: string) {
  if (!canManageRole(actor, target)) {
    throw new ForbiddenException(`${ROLE_LABELS[actor]} tidak dapat ${action} akun ${ROLE_LABELS[target]}. Hubungi Super Admin.`);
  }
}

/** Menolak role yang tidak boleh diberikan pelaku (Admin -> Admin, siapa pun -> Super Admin kedua). */
function assertCanAssign(actor: Role, role: Role) {
  if (!assignableRoles(actor).includes(role)) {
    throw new ForbiddenException(roleAssignError(role));
  }
}
