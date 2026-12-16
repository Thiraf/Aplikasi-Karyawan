import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { EMPLOYEE_PATTERNS, Role } from '@app/common';
import { CreateEmployeeInput, EmployeeService, FindEmployeesQuery, UpdateEmployeeInput } from './employee.service';

@Controller()
export class EmployeeController {
  constructor(private readonly employees: EmployeeService) {}

  @MessagePattern(EMPLOYEE_PATTERNS.FIND_ALL)
  findAll(@Payload() query: FindEmployeesQuery) {
    return this.employees.findAll(query ?? {});
  }

  @MessagePattern(EMPLOYEE_PATTERNS.FIND_ONE)
  findOne(@Payload() data: { id: number }) {
    return this.employees.findOne(data.id);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.FIND_BY_USER)
  findByUser(@Payload() data: { userId: string }) {
    return this.employees.findByUser(data.userId);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.FIND_BY_IDS)
  findByIds(@Payload() data: { ids: number[] }) {
    return this.employees.findByIds(data.ids);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.CHECK_UNIQUE)
  checkUnique(@Payload() data: { email?: string; employeeCode?: string; excludeId?: number }) {
    return this.employees.checkUnique(data.email, data.employeeCode, data.excludeId);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.CREATE)
  create(@Payload() data: CreateEmployeeInput) {
    return this.employees.create(data);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.UPDATE)
  update(@Payload() data: { id: number; changes: UpdateEmployeeInput }) {
    return this.employees.update(data.id, data.changes);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.REMOVE)
  remove(@Payload() data: { id: number }) {
    return this.employees.remove(data.id);
  }

  @MessagePattern(EMPLOYEE_PATTERNS.ACTIVE_IDS)
  activeIds() {
    return this.employees.activeIds();
  }

  @MessagePattern(EMPLOYEE_PATTERNS.IDS_BY_ROLES)
  idsByRoles(@Payload() data: { roles: Role[] }) {
    return this.employees.idsByRoles(data.roles);
  }
}
