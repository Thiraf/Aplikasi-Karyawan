/** Tanggal hari ini (YYYY-MM-DD) pada zona waktu tertentu, mis. Asia/Jakarta. */
export function todayIn(timeZone: string, date: Date = new Date()): string {
  // en-CA menghasilkan format YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
