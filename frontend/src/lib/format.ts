export const TIME_ZONE = 'Asia/Jakarta';

export const formatTime = (iso: string | Date, withSeconds = false) =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: withSeconds ? '2-digit' : undefined,
    hour12: false,
  }).format(new Date(iso));

export const formatDate = (value: string | Date, style: 'long' | 'short' = 'long') => {
  // tanggal 'YYYY-MM-DD' diperlakukan sebagai tanggal kalender (tanpa geser zona waktu)
  const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00+07:00`) : new Date(value);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TIME_ZONE,
    weekday: style === 'long' ? 'long' : undefined,
    day: 'numeric',
    month: style === 'long' ? 'long' : 'short',
    year: 'numeric',
  }).format(date);
};

/** YYYY-MM-DD di zona waktu kantor. */
export const todayISO = (offsetDays = 0) => {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(d);
};

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

export const ATTENDANCE_LABEL = { CHECK_IN: 'Check-in', CHECK_OUT: 'Check-out' } as const;
