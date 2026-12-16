import {
  BadRequestException, Body, Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseIntPipe, Post,
  Query, Res, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientProxy } from '@nestjs/microservices';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { existsSync } from 'fs';
import {
  ATTENDANCE_PATTERNS, ATTENDANCE_SERVICE, AttendanceDto, AttendanceType, AuthUser, EMPLOYEE_PATTERNS, EMPLOYEE_SERVICE,
  ADMIN_ROLES, EmployeeDto, Paginated, isAdminRole, sendRpc,
} from '@app/common';
import { audit } from '../common/audit';
import { CurrentUser, Roles } from '../common/decorators';
import { deleteFiles, isGenuineImage, resolvePhotoPath } from '../common/security';
import { CreateAttendanceDto, QueryAttendancesDto, QueryMyAttendancesDto, StatsQueryDto } from './attendance.dto';

/** Path foto internal tidak pernah dikirim ke client; diganti URL endpoint terproteksi. */
function withPhotoUrl<T extends AttendanceDto>(a: T): T {
  return { ...a, photoUrl: `/api/attendances/${a.id}/photo` };
}

@ApiTags('Attendances')
@ApiBearerAuth()
@Controller('attendances')
export class AttendancesController {
  private readonly uploadDir: string;

  constructor(
    @Inject(ATTENDANCE_SERVICE) private readonly attendanceClient: ClientProxy,
    @Inject(EMPLOYEE_SERVICE) private readonly employeeClient: ClientProxy,
    config: ConfigService,
  ) {
    this.uploadDir = config.get<string>('UPLOAD_DIR', 'uploads');
  }

  /** Absen WFH (check-in / check-out) dengan foto bukti. Tanggal & jam dicatat oleh server. */
  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('photo'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['type', 'photo'],
      properties: {
        type: { type: 'string', enum: Object.values(AttendanceType) },
        notes: { type: 'string', maxLength: 255 },
        photo: { type: 'string', format: 'binary', description: 'JPG/PNG/WEBP, maks. 5 MB' },
      },
    },
  })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAttendanceDto,
    @UploadedFile() photo?: Express.Multer.File,
  ) {
    if (!photo) throw new BadRequestException('Foto bukti WFH wajib diunggah');
    try {
      if (!(await isGenuineImage(photo.path, photo.mimetype))) {
        throw new BadRequestException('File bukan gambar JPG, PNG, atau WEBP yang valid');
      }
      const created = await sendRpc<AttendanceDto>(this.attendanceClient, ATTENDANCE_PATTERNS.CREATE, {
        employeeId: user.employeeId,
        type: dto.type,
        notes: dto.notes,
        photoUrl: '/' + photo.path.replace(/\\/g, '/'),
      });
      audit(user, 'attendance.create', { attendanceId: created.id, type: created.type });
      return withPhotoUrl(created);
    } catch (err) {
      await deleteFiles([photo.path]); // jangan simpan foto yatim / berbahaya
      throw err;
    }
  }

  /** Status absen hari ini milik user yang login. */
  @Get('today')
  async today(@CurrentUser() user: AuthUser) {
    const t = await sendRpc<{ date: string; checkIn: AttendanceDto | null; checkOut: AttendanceDto | null }>(
      this.attendanceClient, ATTENDANCE_PATTERNS.TODAY, { employeeId: user.employeeId },
    );
    return { ...t, checkIn: t.checkIn && withPhotoUrl(t.checkIn), checkOut: t.checkOut && withPhotoUrl(t.checkOut) };
  }

  /** Riwayat absensi milik user yang login. */
  @Get('me')
  async mine(@CurrentUser() user: AuthUser, @Query() query: QueryMyAttendancesDto) {
    const result = await sendRpc<Paginated<AttendanceDto>>(this.attendanceClient, ATTENDANCE_PATTERNS.FIND_ALL, {
      ...query,
      employeeId: user.employeeId,
    });
    return { ...result, data: result.data.map(withPhotoUrl) };
  }

  /** [Admin HRD] Monitoring seluruh absensi (view only). */
  @Roles(...ADMIN_ROLES)
  @Get()
  async findAll(@Query() { role, ...query }: QueryAttendancesDto) {
    // filter hak akses: data role ada di employee-service, jadi ambil dulu ID karyawannya
    const employeeIds = role
      ? await sendRpc<number[]>(this.employeeClient, EMPLOYEE_PATTERNS.IDS_BY_ROLES, { roles: [role] })
      : undefined;
    const result = await sendRpc<Paginated<AttendanceDto>>(this.attendanceClient, ATTENDANCE_PATTERNS.FIND_ALL, {
      ...query,
      employeeIds,
    });
    // API composition: lengkapi data absensi dengan data karyawan dari employee-service
    const ids = [...new Set(result.data.map((a) => a.employeeId))];
    const employees = await sendRpc<EmployeeDto[]>(this.employeeClient, EMPLOYEE_PATTERNS.FIND_BY_IDS, { ids });
    const byId = new Map(employees.map((e) => [e.id, e]));
    return {
      ...result,
      data: result.data.map((a) => {
        const e = byId.get(a.employeeId);
        return withPhotoUrl({
          ...a,
          employee: e
            ? { id: e.id, employeeCode: e.employeeCode, fullName: e.fullName, department: e.department, position: e.position, role: e.role }
            : null,
        });
      }),
    };
  }

  /** [Admin HRD] Ringkasan kehadiran harian (hanya karyawan aktif). */
  @Roles(...ADMIN_ROLES)
  @Get('stats')
  async stats(@Query() query: StatsQueryDto) {
    const employeeIds = await sendRpc<number[]>(this.employeeClient, EMPLOYEE_PATTERNS.ACTIVE_IDS, {});
    const attendance = await sendRpc<{ date: string; checkedIn: number; checkedOut: number }>(
      this.attendanceClient, ATTENDANCE_PATTERNS.STATS, { date: query.date, employeeIds },
    );
    const totalEmployees = employeeIds.length;
    return { ...attendance, totalEmployees, notCheckedIn: Math.max(0, totalEmployees - attendance.checkedIn) };
  }

  /**
   * Foto bukti absensi. Hanya pemilik absensi atau Admin HRD yang boleh melihat
   * (foto wajah termasuk data pribadi — UU PDP No. 27/2022).
   */
  @Get(':id/photo')
  @ApiProduces('image/jpeg', 'image/png', 'image/webp')
  async photo(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Res() res: Response) {
    const attendance = await sendRpc<AttendanceDto>(this.attendanceClient, ATTENDANCE_PATTERNS.FIND_ONE, { id });
    if (attendance.employeeId !== user.employeeId && !isAdminRole(user.role)) {
      throw new ForbiddenException('Anda tidak memiliki akses ke foto ini');
    }
    const file = resolvePhotoPath(attendance.photoUrl, this.uploadDir);
    if (!existsSync(file)) throw new NotFoundException('Foto tidak ditemukan');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('Content-Disposition', 'inline');
    res.sendFile(file);
  }
}
