'use client';
import { useEffect, useState } from 'react';

export default function ResendButton({ readyAt }) {
  const calc = () => Math.max(0, Math.ceil((readyAt - Date.now()) / 1000));
  const [left, setLeft] = useState(calc);
  useEffect(() => { const t = setInterval(() => setLeft(calc()), 1000); return () => clearInterval(t); });
  return (
    <button className="btn sec sm" type="submit" disabled={left > 0}>
      {left > 0 ? `Minta ulang OTP (${left} dtk)` : 'Minta ulang OTP'}
    </button>
  );
}
