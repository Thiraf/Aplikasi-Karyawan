import { ExecutionContext, SetMetadata, createParamDecorator } from '@nestjs/common';
import { AuthUser, Role } from '@app/common';

export const IS_PUBLIC_KEY = 'isPublic';
/** Menandai endpoint yang boleh diakses tanpa login. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ROLES_KEY = 'roles';
/** Membatasi endpoint untuk role tertentu, mis. @Roles(Role.ADMIN). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Mengambil user yang sedang login (hasil verifikasi sesi Better Auth). */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user,
);
