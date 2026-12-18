import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import Countdown from '@/components/Countdown';
import { SIM_COOKIE, simEnabled } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Panel Simulasi OTP – Ditekel Mesi' };

// Pengganti SMS. Hanya ada bila APP_ENV=development DAN OTP_SIMULATION=true; selain itu 404 (SR-AU-08).
// OTP dibaca dari cookie httpOnly milik browser peminta saja, bukan dari daftar semua OTP (SR-AU-09).
export default async function SimPanel() {
  if (!simEnabled()) notFound();
  let o = null;
  try { o = JSON.parse((await cookies()).get(SIM_COOKIE)?.value || 'null'); } catch {}
  const live = o && o.exp > Date.now();
  return (
    <>
      <Header sim />
      <main className="main" style={{ maxWidth: 560, width: '100%', margin: '0 auto' }}>
        <h1>Panel Simulasi OTP</h1>
        {live ? (
          <div className="card" style={{ display: 'grid', gap: 12 }}>
            <p className="mute small" style={{ margin: 0 }}>OTP untuk {o.hp}</p>
            <div className="otpbig">{o.code}</div>
            <p style={{ margin: 0 }}>Berlaku <b><Countdown until={o.exp} doneText="— sudah kedaluwarsa" /></b> lagi. Sekali pakai, maksimal 5 kali salah.</p>
          </div>
        ) : (
          <div className="note">Belum ada OTP aktif untuk sesi browser ini. Minta OTP di halaman login, lalu muat ulang halaman ini.</div>
        )}
        <div className="note">Panel ini hanya ada di lingkungan latihan. Di production halaman ini mengembalikan 404, dan hanya OTP milik browser ini yang tampil. Nomor tidak terdaftar atau nonaktif tetap mendapat pesan yang sama, tetapi OTP tidak dibuat.</div>
        <div className="bar"><a className="btn" href="/login">Kembali ke login</a></div>
      </main>
    </>
  );
}
