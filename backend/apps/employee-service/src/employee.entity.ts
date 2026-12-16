import { BeforeInsert, BeforeUpdate, Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { Role } from '@app/common';

@Entity({ name: 'employees' })
export class Employee {
  @PrimaryGeneratedColumn({ type: 'int', unsigned: true })
  id!: number;

  /** Relasi ke akun login Better Auth (auth_users.id). */
  @Column({ name: 'user_id', type: 'varchar', length: 36, unique: true })
  userId!: string;

  @Column({ name: 'employee_code', type: 'varchar', length: 20, unique: true })
  employeeCode!: string;

  @Column({ name: 'full_name', type: 'varchar', length: 100 })
  fullName!: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  email!: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  department!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  position!: string | null;

  @Column({ type: 'enum', enum: Role, default: Role.EMPLOYEE })
  role!: Role;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'join_date', type: 'date', nullable: true })
  joinDate!: string | null;

  @Column({ name: 'created_at', type: 'datetime', precision: 3 })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'datetime', precision: 3 })
  updatedAt!: Date;

  // timestamp diisi aplikasi (UTC) agar tidak bergantung zona waktu server MySQL
  @BeforeInsert()
  setCreated() {
    this.createdAt = this.updatedAt = new Date();
  }

  @BeforeUpdate()
  setUpdated() {
    this.updatedAt = new Date();
  }
}
