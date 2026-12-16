import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ClientProxy } from '@nestjs/microservices';
import {
  AUTH_PATTERNS, AUTH_SERVICE, AuthUser, EMPLOYEE_PATTERNS, EMPLOYEE_SERVICE, EmployeeDto, Role, SessionUser, sendRpc,
} from '@app/common';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators';
import { extractCredentials } from './security';

/**
 * Guard global: setiap request (kecuali @Public) wajib membawa sesi Better Auth,
 * baik lewat cookie httpOnly (browser) maupun header Authorization: Bearer (klien API).
 * Sesi diverifikasi auth-service, lalu dicocokkan dengan data karyawan di employee-service.
 */
@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(AUTH_SERVICE) private readonly authClient: ClientProxy,
    @Inject(EMPLOYEE_SERVICE) private readonly employeeClient: ClientProxy,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const credentials = extractCredentials(req);
    if (!credentials) throw new UnauthorizedException('Silakan login terlebih dahulu');

    const session = await sendRpc<SessionUser>(this.authClient, AUTH_PATTERNS.VERIFY_SESSION, { credentials });
    const employee = await sendRpc<EmployeeDto | null>(this.employeeClient, EMPLOYEE_PATTERNS.FIND_BY_USER, {
      userId: session.userId,
    });
    if (!employee) throw new UnauthorizedException('Akun ini belum terdaftar sebagai karyawan');
    if (!employee.isActive) throw new UnauthorizedException('Akun Anda dinonaktifkan. Silakan hubungi HRD');

    const user: AuthUser = { ...session, employeeId: employee.id, credentials };
    req.user = user;
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!roles?.length) return true;
    const user: AuthUser | undefined = ctx.switchToHttp().getRequest().user;
    if (!user || !roles.includes(user.role)) {
      throw new ForbiddenException('Anda tidak memiliki akses ke fitur ini');
    }
    return true;
  }
}
