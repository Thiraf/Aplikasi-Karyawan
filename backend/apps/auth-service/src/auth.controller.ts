import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AUTH_PATTERNS, AuthUserChanges, Role } from '@app/common';
import { AuthService } from './auth.service';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @MessagePattern(AUTH_PATTERNS.VERIFY_SESSION)
  verifySession(@Payload() data: { token: string }) {
    return this.auth.verifySession(data.token);
  }

  @MessagePattern(AUTH_PATTERNS.CREATE_USER)
  createUser(@Payload() data: { adminToken: string; email: string; password: string; name: string; role: Role }) {
    return this.auth.createUser(data.adminToken, data);
  }

  @MessagePattern(AUTH_PATTERNS.UPDATE_USER)
  updateUser(@Payload() data: { adminToken: string; userId: string; changes: AuthUserChanges }) {
    return this.auth.updateUser(data.adminToken, data.userId, data.changes);
  }

  @MessagePattern(AUTH_PATTERNS.REMOVE_USER)
  removeUser(@Payload() data: { adminToken: string; userId: string }) {
    return this.auth.removeUser(data.adminToken, data.userId);
  }

  @MessagePattern(AUTH_PATTERNS.ENSURE_ADMIN)
  ensureAdmin(@Payload() data: { email: string; password: string; name: string }) {
    return this.auth.ensureAdmin(data);
  }
}
