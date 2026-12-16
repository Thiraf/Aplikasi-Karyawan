import { useEffect, useState } from 'react';
import { formatDate, formatTime } from '../lib/format';

/** Jam digital real-time (WIB). Tidak diumumkan tiap detik ke screen reader (aria-live off). */
export function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="live-clock" role="timer" aria-live="off" aria-label={`Waktu sekarang ${formatTime(now)} WIB, ${formatDate(now)}`}>
      <span className="live-clock-label" aria-hidden="true">Waktu saat ini · WIB</span>
      <span className="live-clock-time" aria-hidden="true">{formatTime(now, true)}</span>
      <span className="live-clock-date" aria-hidden="true">{formatDate(now)}</span>
    </div>
  );
}
