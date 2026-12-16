import { HttpStatus, Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientProxy } from '@nestjs/microservices';
import { InjectRepository } from '@nestjs/typeorm';
import { firstValueFrom, timeout } from 'rxjs';
import { Brackets, In, Repository } from 'typeorm';
import { AUTH_PATTERNS, AUTH_SERVICE, EmployeeDto, Paginated, Role, paginate, rpcError } from '@app/common';
import { Employee } from './employee.entity';

export interface FindEmployeesQuery {
  search?: string;
  role?: Role;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface EmployeeProfileInput {
  employeeCode: string;
  fullName: string;
  email: string;
  phone?: string | null;
  department?: string | null;
  position?: string | null;
  role?: Role;
  isActive?: boolean;
  joinDate?: string | null;
}

export interface CreateEmployeeInput extends EmployeeProfileInput {
  userId: string;
}

export type UpdateEmployeeInput = Partial<EmployeeProfileInput>;

@Injectable()
export class EmployeeService implements OnApplicationBootstrap {
  private readonly logger = new Logger(EmployeeService.name);

  constructor(
    @InjectRepository(Employee) private readonly repo: Repository<Employee>,
    @Inject(AUTH_SERVICE) private readonly authClient: ClientProxy,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap() {
    await this.migrateRoleColumn();
    // dijalankan di background agar service tetap bisa start walau auth-service belum siap
    void this.seedAdmin();
  }

  /**
   * Migrasi idempoten untuk database lama: kolom employees.role ditambah nilai SUPER_ADMIN
   * (lihat database/migrations/002_super_admin.sql). Tidak melakukan apa-apa bila sudah ada.
   */
  private async migrateRoleColumn() {
    const [col] = await this.repo.query(
      `SELECT COLUMN_TYPE AS type FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'employees' AND COLUMN_NAME = 'role'`,
    );
    if (!col || String(col.type).includes('SUPER_ADMIN')) return;
    await this.repo.query(
      `ALTER TABLE employees MODIFY role ENUM('SUPER_ADMIN','ADMIN','EMPLOYEE') NOT NULL DEFAULT 'EMPLOYEE'
       COMMENT 'Cermin auth_users.role (sumber kebenaran otorisasi)'`,
    );
    this.logger.log('Migrasi: kolom employees.role kini mendukung SUPER_ADMIN');
  }

  /**
   * Membuat akun (Better Auth) + profil Super Admin default bila belum ada Super Admin.
   * Pada database lama, admin HRD default (SEED_ADMIN_EMAIL) dinaikkan menjadi Super Admin.
   */
  private async seedAdmin(attempt = 1): Promise<void> {
    try {
      if ((await this.repo.count({ where: { role: Role.SUPER_ADMIN } })) > 0) return;
      const email = this.config.get<string>('SEED_ADMIN_EMAIL', 'admin@dexa.local').toLowerCase();
      const name = 'Administrator HRD';
      const { userId } = await firstValueFrom(
        this.authClient
          .send<{ userId: string }>(AUTH_PATTERNS.ENSURE_SUPER_ADMIN, {
            email,
            name,
            password: this.config.get<string>('SEED_ADMIN_PASSWORD', 'Admin123!'),
          })
          .pipe(timeout(5000)),
      );
      const existing = await this.repo.findOne({ where: { userId } });
      if (existing) {
        await this.repo.update(existing.id, { role: Role.SUPER_ADMIN });
        this.logger.log(`Profil ${email} dinaikkan menjadi Super Admin`);
        return;
      }
      await this.repo.save(
        this.repo.create({
          userId,
          employeeCode: 'HRD-0001',
          fullName: name,
          email,
          department: 'Human Resources',
          position: 'HR Administrator',
          role: Role.SUPER_ADMIN,
          isActive: true,
        }),
      );
      this.logger.log(`Profil Super Admin default dibuat: ${email}`);
    } catch (err: any) {
      if (attempt >= 20) return this.logger.error(`Gagal membuat admin default: ${err?.message ?? err}`);
      this.logger.warn(`Menunggu auth-service untuk seeding admin (percobaan ${attempt})...`);
      await new Promise((r) => setTimeout(r, 3000));
      return this.seedAdmin(attempt + 1);
    }
  }

  async findAll(q: FindEmployeesQuery): Promise<Paginated<EmployeeDto>> {
    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(q.limit) || 10));
    const qb = this.repo.createQueryBuilder('e').orderBy('e.fullName', 'ASC');

    if (q.search?.trim()) {
      const s = `%${q.search.trim()}%`;
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('e.fullName LIKE :s', { s })
            .orWhere('e.email LIKE :s', { s })
            .orWhere('e.employeeCode LIKE :s', { s })
            .orWhere('e.department LIKE :s', { s }),
        ),
      );
    }
    if (q.role) qb.andWhere('e.role = :role', { role: q.role });
    if (typeof q.isActive === 'boolean') qb.andWhere('e.isActive = :active', { active: q.isActive });

    const [rows, total] = await qb.skip((page - 1) * limit).take(limit).getManyAndCount();
    return paginate(rows.map(toDto), total, page, limit);
  }

  async findOne(id: number): Promise<EmployeeDto> {
    const employee = await this.repo.findOne({ where: { id } });
    if (!employee) throw rpcError(HttpStatus.NOT_FOUND, 'Karyawan tidak ditemukan');
    return toDto(employee);
  }

  async findByUser(userId: string): Promise<EmployeeDto | null> {
    const employee = await this.repo.findOne({ where: { userId } });
    return employee ? toDto(employee) : null;
  }

  async findByIds(ids: number[]): Promise<EmployeeDto[]> {
    if (!ids?.length) return [];
    const rows = await this.repo.find({ where: { id: In(ids) } });
    return rows.map(toDto);
  }

  /** Validasi NIK & email unik (dipanggil gateway sebelum membuat/mengubah akun di Better Auth). */
  async checkUnique(email?: string, employeeCode?: string, excludeId?: number): Promise<{ ok: true }> {
    if (email) {
      const found = await this.repo.findOne({ where: { email: email.trim().toLowerCase() } });
      if (found && found.id !== excludeId) throw rpcError(HttpStatus.CONFLICT, 'Email sudah digunakan karyawan lain');
    }
    if (employeeCode) {
      const found = await this.repo.findOne({ where: { employeeCode: employeeCode.trim().toUpperCase() } });
      if (found && found.id !== excludeId) throw rpcError(HttpStatus.CONFLICT, 'NIK sudah digunakan karyawan lain');
    }
    return { ok: true };
  }

  async create(input: CreateEmployeeInput): Promise<EmployeeDto> {
    await this.checkUnique(input.email, input.employeeCode);
    const saved = await this.repo.save(
      this.repo.create({
        userId: input.userId,
        employeeCode: input.employeeCode.trim().toUpperCase(),
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone || null,
        department: input.department || null,
        position: input.position || null,
        role: input.role ?? Role.EMPLOYEE,
        isActive: input.isActive ?? true,
        joinDate: input.joinDate || null,
      }),
    );
    return this.findOne(saved.id);
  }

  async update(id: number, input: UpdateEmployeeInput): Promise<EmployeeDto> {
    const employee = await this.repo.findOne({ where: { id } });
    if (!employee) throw rpcError(HttpStatus.NOT_FOUND, 'Karyawan tidak ditemukan');
    await this.checkUnique(input.email, input.employeeCode, id);

    if (input.email !== undefined) employee.email = input.email.trim().toLowerCase();
    if (input.employeeCode !== undefined) employee.employeeCode = input.employeeCode.trim().toUpperCase();
    if (input.fullName !== undefined) employee.fullName = input.fullName.trim();
    if (input.phone !== undefined) employee.phone = input.phone || null;
    if (input.department !== undefined) employee.department = input.department || null;
    if (input.position !== undefined) employee.position = input.position || null;
    if (input.role !== undefined) employee.role = input.role;
    if (input.isActive !== undefined) employee.isActive = input.isActive;
    if (input.joinDate !== undefined) employee.joinDate = input.joinDate || null;

    await this.repo.save(employee);
    return this.findOne(id);
  }

  async remove(id: number): Promise<{ success: true }> {
    const result = await this.repo.delete({ id });
    if (!result.affected) throw rpcError(HttpStatus.NOT_FOUND, 'Karyawan tidak ditemukan');
    return { success: true };
  }

  /** ID seluruh karyawan aktif (termasuk staf HRD), untuk statistik kehadiran. */
  async activeIds(): Promise<number[]> {
    const rows = await this.repo.find({ select: { id: true }, where: { isActive: true } });
    return rows.map((r) => r.id);
  }

  /** ID karyawan dengan hak akses tertentu (termasuk nonaktif), untuk filter monitoring absensi. */
  async idsByRoles(roles: Role[]): Promise<number[]> {
    if (!roles?.length) return [];
    const rows = await this.repo.find({ select: { id: true }, where: { role: In(roles) } });
    return rows.map((r) => r.id);
  }
}

function toDto(e: Employee): EmployeeDto {
  return {
    id: e.id,
    userId: e.userId,
    employeeCode: e.employeeCode,
    fullName: e.fullName,
    email: e.email,
    phone: e.phone,
    department: e.department,
    position: e.position,
    role: e.role,
    isActive: e.isActive,
    joinDate: e.joinDate,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}
