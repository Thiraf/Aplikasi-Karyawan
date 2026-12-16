import {
  BadRequestException, Body, Controller, Get, Inject, Post, Query, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { promises as fs } from 'fs';
import {
  ATTENDANCE_PATTERNS, ATTENDANCE_SERVICE, AttendanceDto, AttendanceType, EMPLOYEE_PATTERNS, EMPLOYEE_SERVICE,
  EmployeeDto, AuthUser, Paginated, Role, sendRpc,
} from '@app/common';
import { CurrentUser, Roles } from '../common/decorators';
import { CreateAttendanceDto, QueryAttendancesDto, QueryMyAttendancesDto, StatsQueryDto } from './attendance.dto';

@ApiTags('Attendances')
@ApiBearerAuth()
@Controller('attendances')
export class AttendancesController {
  constructor(
    @Inject(ATTENDANCE_SERVICE) private readonly attendanceClient: ClientProxy,
    @Inject(EMPLOYEE_SERVICE) private readonly employeeClient: ClientProxy,
  ) {}

  /** Absen WFH (check-in / check-out) dengan foto bukti. Tanggal & jam dicatat oleh server. */
  @Post()
  @UseInterceptors(FileInterceptor('photo'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['type', 'photo'],
      properties: {
        type: { type: 'string', enum: Object.values(AttendanceType) },
        notes: { type: 'string' },
        photo: { type: 'string', format: 'binary' },
      },
    },
  })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAttendanceDto,
    @UploadedFile() photo?: Express.Multer.File,
  ) {
    if (!photo) throw new BadRequestException('Foto bukti WFH wajib diunggah');
    const photoUrl = '/' + photo.path.replace(/\\/g, '/');
    try {
      return await sendRpc<AttendanceDto>(this.attendanceClient, ATTENDANCE_PATTERNS.CREATE, {
        employeeId: user.employeeId,
        type: dto.type,
        notes: dto.notes,
        photoUrl,
      });
    } catch (err) {
      await fs.unlink(photo.path).catch(() => undefined); // jangan simpan foto yatim
      throw err;
    }
  }

  /** Status absen hari ini milik user yang login. */
  @Get('today')
  today(@CurrentUser() user: AuthUser) {
    return sendRpc(this.attendanceClient, ATTENDANCE_PATTERNS.TODAY, { employeeId: user.employeeId });
  }

  /** Riwayat absensi milik user yang login. */
  @Get('me')
  mine(@CurrentUser() user: AuthUser, @Query() query: QueryMyAttendancesDto) {
    return sendRpc<Paginated<AttendanceDto>>(this.attendanceClient, ATTENDANCE_PATTERNS.FIND_ALL, {
      ...query,
      employeeId: user.employeeId,
    });
  }

  /** [Admin HRD] Monitoring seluruh absensi (view only). */
  @Roles(Role.ADMIN)
  @Get()
  async findAll(@Query() query: QueryAttendancesDto) {
    const result = await sendRpc<Paginated<AttendanceDto>>(this.attendanceClient, ATTENDANCE_PATTERNS.FIND_ALL, query);
    // API composition: lengkapi data absensi dengan data karyawan dari employee-service
    const ids = [...new Set(result.data.map((a) => a.employeeId))];
    const employees = await sendRpc<EmployeeDto[]>(this.employeeClient, EMPLOYEE_PATTERNS.FIND_BY_IDS, { ids });
    const byId = new Map(employees.map((e) => [e.id, e]));
    return {
      ...result,
      data: result.data.map((a) => {
        const e = byId.get(a.employeeId);
        return {
          ...a,
          employee: e
            ? { id: e.id, employeeCode: e.employeeCode, fullName: e.fullName, department: e.department, position: e.position }
            : null,
        };
      }),
    };
  }

  /** [Admin HRD] Ringkasan kehadiran harian (hanya karyawan aktif). */
  @Roles(Role.ADMIN)
  @Get('stats')
  async stats(@Query() query: StatsQueryDto) {
    const employeeIds = await sendRpc<number[]>(this.employeeClient, EMPLOYEE_PATTERNS.ACTIVE_IDS, {});
    const attendance = await sendRpc<{ date: string; checkedIn: number; checkedOut: number }>(
      this.attendanceClient, ATTENDANCE_PATTERNS.STATS, { date: query.date, employeeIds },
    );
    const totalEmployees = employeeIds.length;
    return { ...attendance, totalEmployees, notCheckedIn: Math.max(0, totalEmployees - attendance.checkedIn) };
  }
}
