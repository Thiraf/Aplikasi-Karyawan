import { Logger } from '@nestjs/common';
import type { AuthUser } from '@app/common';

const logger = new Logger('Audit');

/**
 * Jejak audit aktivitas penting (siapa melakukan apa, terhadap data apa).
 * Ditulis sebagai satu baris JSON agar mudah dikirim ke sistem log terpusat.
 */
export function audit(actor: AuthUser, action: string, target?: Record<string, unknown>) {
  logger.log(
    JSON.stringify({
      at: new Date().toISOString(),
      actor: { userId: actor.userId, employeeId: actor.employeeId, email: actor.email, role: actor.role },
      action,
      target,
    }),
  );
}
