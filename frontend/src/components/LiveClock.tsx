import { useEffect, useState } from 'react';
import { formatDate, formatTime } from '../lib/format';

/** Jam digital real-time (WIB). */
export function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="live-clock">
      <span className="live-clock-time">{formatTime(now, true)}<small>WIB</small></span>
      <span className="live-clock-date">{formatDate(now)}</span>
    </div>
  );
}
