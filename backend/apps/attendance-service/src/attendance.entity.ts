import { BeforeInsert, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { AttendanceType } from '@app/common';

@Entity({ name: 'attendances' })
@Index('uq_attendance_per_day', ['employeeId', 'attendanceDate', 'type'], { unique: true })
export class Attendance {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id!: number;

  @Column({ name: 'employee_id', type: 'int', unsigned: true })
  employeeId!: number;

  @Column({ name: 'attendance_date', type: 'date' })
  attendanceDate!: string;

  @Column({ type: 'enum', enum: AttendanceType })
  type!: AttendanceType;

  @Column({ name: 'attended_at', type: 'datetime', precision: 3 })
  attendedAt!: Date;

  @Column({ name: 'photo_url', type: 'varchar', length: 255 })
  photoUrl!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  notes!: string | null;

  @Column({ name: 'created_at', type: 'datetime', precision: 3 })
  createdAt!: Date;

  @BeforeInsert()
  setCreated() {
    this.createdAt = new Date();
  }
}
