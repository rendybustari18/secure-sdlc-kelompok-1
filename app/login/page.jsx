import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import Flash from '@/components/Flash';
import ResendButton from '@/components/ResendButton';
import { getMe, HOME, LOGIN_COOKIE, simEnabled } from '@/lib/session';
import { requestOtpAction, verifyOtpAction, resendOtpAction, changeNumberAction } from '@/app/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Masuk – Ditekel Mesi' };

// Akun demo fiktif dari seed data (Dokumen Kebutuhan bagian 8.3). Hanya ditampilkan di mode simulasi.
const DEMO = [
  ['Budi Dealer', 'Dealer', '081100000101'], ['Sari Dealer', 'Dealer', '081100000102'],
  ['Admin Satu', 'Admin Penjualan', '081100000201'], ['Admin Dua', 'Admin Penjualan', '081100000202'],
  ['Gudang Satu', 'Petugas Gudang', '081100000301'], ['Gudang Dua', 'Petugas Gudang', '081100000302'],
  ['Dealer Nonaktif', 'Akun nonaktif (uji negatif)', '081100000199']
];

const Hero = () => (
  <section className="hero">
    <h1>Pesan, proses, kirim — semua tercatat</h1>
    <p><b>Ditekel Mesi</b> — aplikasi pemesanan dealer dan pelacakan pengiriman Kelompok 2. Semua data di aplikasi ini fiktif untuk latihan Secure SDLC.</p>
    <svg viewBox="0 0 520 220" role="img" aria-label="Alur order dari dealer, admin, gudang, sampai diterima">
      <rect x="0" y="150" width="520" height="40" rx="20" fill="#0f3a4d" />
      <path d="M30 170H490" stroke="#3d6e82" strokeWidth="3" strokeDasharray="14 12" />
      <rect x="22" y="70" width="86" height="66" rx="10" fill="#e4f4f9" /><rect x="22" y="70" width="86" height="18" rx="9" fill="#ff2e7e" />
      <rect x="36" y="98" width="24" height="38" fill="#9fc4d2" /><rect x="70" y="98" width="26" height="18" fill="#9fc4d2" />
      <text x="65" y="210" textAnchor="middle" fill="#bfdbe6" fontSize="14">Dealer</text>
      <rect x="160" y="88" width="60" height="48" rx="6" fill="#e4f4f9" />
      <path d="M168 104h44M168 116h30M168 128h38" stroke="#06222e" strokeWidth="4" strokeLinecap="round" />
      <circle cx="218" cy="90" r="14" fill="#1f9d68" /><path d="M211 90l5 5 9-10" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
      <text x="190" y="210" textAnchor="middle" fill="#bfdbe6" fontSize="14">Admin</text>
      <path d="M268 136V84l40-22 40 22v52z" fill="#e4f4f9" /><rect x="290" y="104" width="36" height="32" fill="#0f3a4d" />
      <rect x="296" y="112" width="11" height="11" fill="#ff2e7e" /><rect x="309" y="112" width="11" height="11" fill="#e8862f" /><rect x="302" y="124" width="12" height="12" fill="#ff2e7e" />
      <text x="308" y="210" textAnchor="middle" fill="#bfdbe6" fontSize="14">Gudang</text>
      <rect x="380" y="104" width="70" height="44" rx="6" fill="#ff2e7e" /><path d="M450 116h26l18 18v14h-44z" fill="#e4f4f9" />
      <rect x="456" y="120" width="18" height="12" fill="#0f3a4d" />
      <circle cx="400" cy="152" r="12" fill="#06222e" stroke="#e4f4f9" strokeWidth="4" /><circle cx="472" cy="152" r="12" fill="#06222e" stroke="#e4f4f9" strokeWidth="4" />
      <text x="440" y="210" textAnchor="middle" fill="#bfdbe6" fontSize="14">Dikirim → Diterima</text>
    </svg>
  </section>
);

export default async function LoginPage({ searchParams }) {
  const sp = await searchParams;
  const { user, idle } = await getMe();
  if (idle) redirect('/logout?r=idle');
  if (user) redirect(HOME[user.role]);
  const sim = simEnabled();
  let pending = null;
  try { pending = JSON.parse((await cookies()).get(LOGIN_COOKIE)?.value || 'null'); } catch {}
  const masked = pending?.hp ? pending.hp.slice(0, 4) + '****' + pending.hp.slice(-4) : '';

  return (
    <>
      <Header sim={sim} />
      <div className="login">
        <Hero />
        <section className="lpane">
          <Flash sp={sp} />
          {!pending ? (
            <form className="lcard" action={requestOtpAction}>
              <h2>Masuk</h2>
              <p className="mute" style={{ margin: '0 0 16px' }}>Masukkan nomor HP terdaftar. {sim ? 'Kode OTP akan muncul di panel Simulasi OTP, bukan lewat SMS.' : 'Kode OTP akan dikirim ke nomor Anda.'}</p>
              <div className="field"><label htmlFor="hp">Nomor HP</label><input id="hp" name="hp" inputMode="tel" autoComplete="tel" placeholder="081100000101" required /></div>
              <button className="btn" type="submit" style={{ width: '100%' }}>Kirim OTP</button>
            </form>
          ) : (
            <div className="lcard">
              <form action={verifyOtpAction}>
                <h2>Masukkan OTP</h2>
                <p className="mute" style={{ margin: '0 0 16px' }}>Untuk nomor {masked}. Berlaku 3 menit, sekali pakai, maksimal 5 kali salah.</p>
                <div className="field"><label htmlFor="code">Kode OTP 6 digit</label><input id="code" name="code" className="otpin" inputMode="numeric" maxLength={6} autoComplete="one-time-code" placeholder="••••••" required /></div>
                <button className="btn" type="submit" style={{ width: '100%' }}>Masuk</button>
              </form>
              <div className="bar" style={{ marginTop: 12 }}>
                <form action={resendOtpAction}><ResendButton readyAt={(pending.at || 0) + 60000} /></form>
                {sim && <a className="btn sec sm" href="/simulasi-otp" target="_blank" rel="noopener">Buka panel Simulasi OTP</a>}
                <form action={changeNumberAction}><button className="btn sec sm" type="submit">Ganti nomor</button></form>
              </div>
            </div>
          )}
          {sim && (
            <div>
              <p className="small mute" style={{ margin: '0 0 6px' }}>Akun demo fiktif (klik untuk langsung meminta OTP):</p>
              <div className="demo">
                {DEMO.map(([n, r, hp]) => (
                  <form key={hp} action={requestOtpAction}><input type="hidden" name="hp" value={hp} />
                    <button type="submit">{n}<small>{r} · {hp}</small></button></form>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
