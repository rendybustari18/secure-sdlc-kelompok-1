'use client';
import { useEffect, useState } from 'react';

// Hitung mundur tampilan saja; batas sebenarnya ditegakkan database.
// Sisa waktu dihitung ulang dari prop `until` setiap render (bukan disalin ke state).
export default function Countdown({ until, doneText = 'kedaluwarsa', prefix = '' }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  if (left <= 0) return <span suppressHydrationWarning>{doneText}</span>;
  const m = Math.floor(left / 60), s = String(left % 60).padStart(2, '0');
  return <span suppressHydrationWarning>{prefix}{m}:{s}</span>;
}
