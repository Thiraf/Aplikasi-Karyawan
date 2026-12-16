import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ATTENDANCE_PATTERNS } from '@app/common';
import { AttendanceService, CreateAttendanceInput, FindAttendancesQuery } from './attendance.service';

@Controller()
export class AttendanceController {
  constructor(private readonly attendances: AttendanceService) {}

  @MessagePattern(ATTENDANCE_PATTERNS.CREATE)
  create(@Payload() data: CreateAttendanceInput) {
    return this.attendances.create(data);
  }

  @MessagePattern(ATTENDANCE_PATTERNS.FIND_ALL)
  findAll(@Payload() query: FindAttendancesQuery) {
    return this.attendances.findAll(query ?? {});
  }

  @MessagePattern(ATTENDANCE_PATTERNS.TODAY)
  today(@Payload() data: { employeeId: number }) {
    return this.attendances.today(data.employeeId);
  }

  @MessagePattern(ATTENDANCE_PATTERNS.STATS)
  stats(@Payload() data: { date?: string; employeeIds?: number[] }) {
    return this.attendances.stats(data?.date, data?.employeeIds);
  }
}
