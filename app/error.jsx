'use client';
// Halaman error generik tanpa detail teknis (SR-CF-01, MSG-99).
export default function Error({ reset }) {
  return (
    <main className="main" style={{ maxWidth: 640, margin: '0 auto' }}>
      <h1>Terjadi kesalahan</h1>
      <p className="mute">MSG-99 — Terjadi kesalahan. Silakan coba lagi atau hubungi admin.</p>
      <div className="bar"><button className="btn" onClick={() => reset()}>Coba lagi</button><a className="btn sec" href="/">Ke beranda</a></div>
    </main>
  );
}
