import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AUTH_PATTERNS, AuthCredentials, AuthUserChanges, Role } from '@app/common';
import { AuthService } from './auth.service';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @MessagePattern(AUTH_PATTERNS.VERIFY_SESSION)
  verifySession(@Payload() data: { credentials: AuthCredentials }) {
    return this.auth.verifySession(data.credentials);
  }

  @MessagePattern(AUTH_PATTERNS.CREATE_USER)
  createUser(@Payload() data: { admin: AuthCredentials; email: string; password: string; name: string; role: Role }) {
    return this.auth.createUser(data.admin, data);
  }

  @MessagePattern(AUTH_PATTERNS.UPDATE_USER)
  updateUser(@Payload() data: { admin: AuthCredentials; userId: string; changes: AuthUserChanges }) {
    return this.auth.updateUser(data.admin, data.userId, data.changes);
  }

  @MessagePattern(AUTH_PATTERNS.REMOVE_USER)
  removeUser(@Payload() data: { admin: AuthCredentials; userId: string }) {
    return this.auth.removeUser(data.admin, data.userId);
  }

  @MessagePattern(AUTH_PATTERNS.ENSURE_SUPER_ADMIN)
  ensureSuperAdmin(@Payload() data: { email: string; password: string; name: string }) {
    return this.auth.ensureSuperAdmin(data);
  }
}
