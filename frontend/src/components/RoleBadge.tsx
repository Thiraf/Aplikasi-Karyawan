import { ROLE_LABELS } from '../lib/access';
import type { Role } from '../lib/types';
import { Badge } from './Badge';

const TONE = { SUPER_ADMIN: 'accent', ADMIN: 'info', EMPLOYEE: 'neutral' } as const;

/** Label hak akses dengan warna berbeda per tingkat. */
export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={TONE[role]}>{ROLE_LABELS[role]}</Badge>;
}
