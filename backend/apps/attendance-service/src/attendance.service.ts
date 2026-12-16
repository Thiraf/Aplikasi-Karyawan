import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AttendanceDto, AttendanceType, Paginated, paginate, rpcError, todayIn } from '@app/common';
import { Attendance } from './attendance.entity';

export interface CreateAttendanceInput {
  employeeId: number;
  type: AttendanceType;
  photoUrl: string;
  notes?: string | null;
}

export interface FindAttendancesQuery {
  employeeId?: number;
  /** Batasi ke daftar karyawan tertentu (mis. hasil filter hak akses dari gateway). */
  employeeIds?: number[];
  type?: AttendanceType;
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  page?: number;
  limit?: number;
}

@Injectable()
export class AttendanceService {
  private readonly timeZone: string;

  constructor(
    @InjectRepository(Attendance) private readonly repo: Repository<Attendance>,
    config: ConfigService,
  ) {
    this.timeZone = config.get<string>('APP_TIMEZONE', 'Asia/Jakarta');
  }

  async create(input: CreateAttendanceInput): Promise<AttendanceDto> {
    // Tanggal & jam diambil dari server agar tidak bisa dimanipulasi dari sisi client
    const now = new Date();
    const attendanceDate = todayIn(this.timeZone, now);
    const today = await this.repo.find({ where: { employeeId: input.employeeId, attendanceDate } });

    if (today.some((a) => a.type === input.type)) {
      const label = input.type === AttendanceType.CHECK_IN ? 'check-in' : 'check-out';
      throw rpcError(HttpStatus.CONFLICT, `Anda sudah melakukan ${label} hari ini`);
    }
    if (input.type === AttendanceType.CHECK_OUT && !today.some((a) => a.type === AttendanceType.CHECK_IN)) {
      throw rpcError(HttpStatus.BAD_REQUEST, 'Silakan lakukan check-in terlebih dahulu');
    }

    try {
      const saved = await this.repo.save(
        this.repo.create({
          employeeId: input.employeeId,
          attendanceDate,
          type: input.type,
          attendedAt: now,
          photoUrl: input.photoUrl,
          notes: input.notes?.trim() || null,
        }),
      );
      return toDto(saved);
    } catch (err: any) {
      // pengaman jika ada 2 request bersamaan (dijaga unique index di DB)
      if (err?.code === 'ER_DUP_ENTRY') throw rpcError(HttpStatus.CONFLICT, 'Absensi untuk hari ini sudah tercatat');
      if (err?.code === 'ER_NO_REFERENCED_ROW_2') throw rpcError(HttpStatus.NOT_FOUND, 'Karyawan tidak ditemukan');
      throw err;
    }
  }

  async findAll(q: FindAttendancesQuery): Promise<Paginated<AttendanceDto>> {
    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(q.limit) || 10));
    const qb = this.repo.createQueryBuilder('a').orderBy('a.attendedAt', 'DESC');

    if (q.employeeId) qb.andWhere('a.employeeId = :employeeId', { employeeId: q.employeeId });
    if (Array.isArray(q.employeeIds)) {
      // daftar kosong = tidak ada karyawan yang cocok -> hasil kosong
      if (!q.employeeIds.length) return paginate([], 0, page, limit);
      qb.andWhere('a.employeeId IN (:...employeeIds)', { employeeIds: q.employeeIds });
    }
    if (q.type) qb.andWhere('a.type = :type', { type: q.type });
    if (q.from) qb.andWhere('a.attendanceDate >= :from', { from: q.from });
    if (q.to) qb.andWhere('a.attendanceDate <= :to', { to: q.to });

    const [rows, total] = await qb.skip((page - 1) * limit).take(limit).getManyAndCount();
    return paginate(rows.map(toDto), total, page, limit);
  }

  async findOne(id: number): Promise<AttendanceDto> {
    const row = await this.repo.findOne({ where: { id } });
    if (!row) throw rpcError(HttpStatus.NOT_FOUND, 'Data absensi tidak ditemukan');
    return toDto(row);
  }

  /** Path seluruh foto milik seorang karyawan (untuk dihapus bersama datanya). */
  async photosByEmployee(employeeId: number): Promise<string[]> {
    const rows = await this.repo.find({ select: { photoUrl: true }, where: { employeeId } });
    return rows.map((r) => r.photoUrl);
  }

  async today(employeeId: number) {
    const date = todayIn(this.timeZone);
    const rows = await this.repo.find({ where: { employeeId, attendanceDate: date } });
    const find = (t: AttendanceType) => {
      const row = rows.find((r) => r.type === t);
      return row ? toDto(row) : null;
    };
    return { date, checkIn: find(AttendanceType.CHECK_IN), checkOut: find(AttendanceType.CHECK_OUT) };
  }

  /** Jumlah karyawan yang check-in / check-out pada suatu tanggal, dibatasi pada employeeIds bila diberikan. */
  async stats(date?: string, employeeIds?: number[]) {
    const day = date || todayIn(this.timeZone);
    if (employeeIds && employeeIds.length === 0) return { date: day, checkedIn: 0, checkedOut: 0 };
    const qb = this.repo
      .createQueryBuilder('a')
      .select('a.type', 'type')
      .addSelect('COUNT(DISTINCT a.employeeId)', 'total')
      .where('a.attendanceDate = :day', { day });
    if (employeeIds) qb.andWhere('a.employeeId IN (:...employeeIds)', { employeeIds });
    const rows = await qb.groupBy('a.type').getRawMany<{ type: AttendanceType; total: string }>();
    const count = (t: AttendanceType) => Number(rows.find((r) => r.type === t)?.total ?? 0);
    return { date: day, checkedIn: count(AttendanceType.CHECK_IN), checkedOut: count(AttendanceType.CHECK_OUT) };
  }
}

function toDto(a: Attendance): AttendanceDto {
  return {
    id: Number(a.id),
    employeeId: a.employeeId,
    attendanceDate: a.attendanceDate,
    type: a.type,
    attendedAt: a.attendedAt,
    photoUrl: a.photoUrl,
    notes: a.notes,
  };
}
