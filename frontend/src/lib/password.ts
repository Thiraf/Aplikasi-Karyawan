/** Kebijakan password — sama persis dengan yang ditegakkan server. */
export const PASSWORD_RULES = [
  { id: 'length', label: 'Minimal 8 karakter', test: (p: string) => p.length >= 8 && p.length <= 128 },
  { id: 'upper', label: 'Huruf besar (A–Z)', test: (p: string) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'Huruf kecil (a–z)', test: (p: string) => /[a-z]/.test(p) },
  { id: 'digit', label: 'Angka (0–9)', test: (p: string) => /\d/.test(p) },
] as const;

export const PASSWORD_HINT = 'Minimal 8 karakter, mengandung huruf besar, huruf kecil, dan angka';

export const isStrongPassword = (p: string) => PASSWORD_RULES.every((r) => r.test(p));
