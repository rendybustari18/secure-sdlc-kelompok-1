export default function NotFound() {
  return (
    <main className="main" style={{ maxWidth: 640, margin: '0 auto' }}>
      <h1>Halaman tidak ditemukan</h1>
      <p className="mute">404 — halaman ini tidak ada atau tidak tersedia di environment ini.</p>
      <a className="btn" href="/">Kembali</a>
    </main>
  );
}
