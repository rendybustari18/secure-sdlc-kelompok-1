'use client';
import { useActionState, useState } from 'react';
import { createOrderAction } from '@/app/actions';
import { rp } from '@/lib/format';

// Keranjang di browser hanya untuk kenyamanan. Saat dikirim, server & database memvalidasi ulang
// produk, qty, stok, dan menghitung harga serta total sendiri (SR-AZ-03, SR-IV-01).
export default function Cart({ products, defaultAddr }) {
  const [cart, setCart] = useState([]);
  const [qty, setQty] = useState({});
  const [err, setErr] = useState('');
  const [review, setReview] = useState(false);
  const [alamat, setAlamat] = useState(defaultAddr);
  const [catatan, setCatatan] = useState('');
  const [state, formAction, pending] = useActionState(createOrderAction, null);
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const rows = cart.map((c) => ({ ...c, p: byId[c.pid] })).filter((r) => r.p);
  const total = rows.reduce((a, r) => a + r.qty * r.p.harga, 0);
  const isQty = (v) => Number.isInteger(v) && v >= 1 && v <= 1000;

  function add(p) {
    const q = Number(qty[p.id] ?? 1);
    if (!isQty(q)) return setErr('MSG-24 · Qty harus bilangan bulat 1–1.000.');
    const cur = cart.find((c) => c.pid === p.id);
    const nq = (cur?.qty || 0) + q;
    if (nq > p.stok) return setErr(`MSG-21 · Qty ${p.nama} melebihi stok tersedia (${p.stok}).`);
    if (!cur && cart.length >= 20) return setErr('MSG-23 · Order harus berisi 1–20 produk.');
    setErr('');
    setCart(cur ? cart.map((c) => (c.pid === p.id ? { ...c, qty: nq } : c)) : [...cart, { pid: p.id, qty: q }]);
  }
  function setLine(pid, v) {
    const q = Number(v), p = byId[pid];
    if (!isQty(q)) return setErr('MSG-24 · Qty harus bilangan bulat 1–1.000.');
    if (q > p.stok) return setErr(`MSG-21 · Qty ${p.nama} melebihi stok tersedia (${p.stok}).`);
    setErr('');
    setCart(cart.map((c) => (c.pid === pid ? { ...c, qty: q } : c)));
  }
  function toReview() {
    const a = alamat.trim();
    if (!rows.length) return setErr('MSG-23 · Order harus berisi 1–20 produk.');
    if (a.length < 10 || a.length > 255) return setErr('Alamat kirim wajib 10–255 karakter.');
    if (catatan.trim().length > 255) return setErr('Catatan maksimal 255 karakter.');
    setErr(''); setReview(true);
  }
  const serverErr = state?.error;

  return (
    <div className="cartgrid">
      <div className="card scroll" style={{ padding: 12 }}>
        <table className="stack ptable">
          <thead><tr><th>Produk</th><th className="num">Harga</th><th className="num">Stok</th><th>Qty</th></tr></thead>
          <tbody>
            {products.length === 0 && <tr><td colSpan={4} className="empty">Produk tidak ditemukan.</td></tr>}
            {products.map((p) => (
              <tr key={p.id}>
                <td><b>{p.nama}</b><br /><span className="mute small sku">{p.sku} · {p.satuan}</span></td>
                <td className="num">{rp(p.harga)}</td>
                <td className="num">{p.stok > 0 ? p.stok : <span className="chip" style={{ color: 'var(--bad)' }}>Stok habis</span>}</td>
                <td>
                  <div className="bar" style={{ flexWrap: 'nowrap' }}>
                    <input type="number" min={1} max={1000} step={1} value={qty[p.id] ?? 1} disabled={p.stok < 1}
                      onChange={(e) => setQty({ ...qty, [p.id]: e.target.value })} style={{ width: 76 }} aria-label={`Qty ${p.nama}`} />
                    <button className="btn sm" type="button" disabled={p.stok < 1} onClick={() => add(p)}>Tambah</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2 style={{ fontSize: 24, marginBottom: 10 }}>Keranjang ({rows.length})</h2>
        {(err || serverErr) && (
          <div className="flash e" role="alert" style={{ marginBottom: 12 }}>
            {serverErr ? <>{serverErr.code && <small>{serverErr.code}</small>}{serverErr.text}</> : err}
          </div>
        )}
        {rows.length ? (
          <table><tbody>
            {rows.map((r) => (
              <tr key={r.pid}>
                <td><b>{r.p.nama}</b><br /><span className="mute small">{rp(r.p.harga)} / {r.p.satuan}</span></td>
                <td><input type="number" min={1} max={1000} step={1} defaultValue={r.qty} onBlur={(e) => setLine(r.pid, e.target.value)} style={{ width: 84 }} aria-label="Qty" disabled={review} /></td>
                <td className="num">{rp(r.qty * r.p.harga)}<br />{!review && <button className="btn sec sm" type="button" onClick={() => setCart(cart.filter((c) => c.pid !== r.pid))}>Hapus</button>}</td>
              </tr>
            ))}
            <tr><td colSpan={2}><b>Perkiraan total</b></td><td className="num"><b>{rp(total)}</b></td></tr>
          </tbody></table>
        ) : <p className="mute">Keranjang masih kosong. Tambahkan produk dari katalog.</p>}

        <form action={formAction} style={{ marginTop: 12 }}>
          <input type="hidden" name="items" value={JSON.stringify(cart)} />
          <div className="field"><label htmlFor="alamat">Alamat kirim (10–255 karakter)</label>
            <textarea id="alamat" name="alamat" maxLength={255} value={alamat} onChange={(e) => setAlamat(e.target.value)} readOnly={review} /></div>
          <div className="field"><label htmlFor="catatan">Catatan (opsional, maks 255)</label>
            <textarea id="catatan" name="catatan" maxLength={255} value={catatan} onChange={(e) => setCatatan(e.target.value)} readOnly={review} /></div>
          {!review ? (
            <button className="btn" type="button" style={{ width: '100%' }} disabled={!rows.length} onClick={toReview}>Lanjut ke ringkasan</button>
          ) : (
            <div className="stackcol" style={{ gap: 10 }}>
              <div className="note">Periksa ringkasan di atas. Harga, total dan dealer dihitung server dari katalog dan sesi login saat order dikirim.</div>
              <div className="bar">
                <button className="btn sec" type="button" onClick={() => setReview(false)} disabled={pending}>Ubah</button>
                <button className="btn" type="submit" disabled={pending} style={{ flex: 1 }}>{pending ? 'Mengirim…' : 'Kirim order'}</button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
