import Chip from './Chip';
import Head from './Head';
import Flash from './Flash';
import { rp, dt, STATUS, KURIR, ROLE } from '@/lib/format';
import { changeStatusAction } from '@/app/actions';

const nowWib = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16);

function Act({ id, to, label, cls = '', children, open }) {
  // Tombol hanya tampil untuk transisi yang sah bagi role ini; database tetap memeriksa ulang (SR-AZ-04).
  if (!children) {
    return (
      <form action={changeStatusAction}>
        <input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={to} />
        <button className={'btn ' + cls} type="submit">{label}</button>
      </form>
    );
  }
  return (
    <details className="act" open={open}>
      <summary>{label}</summary>
      <form action={changeStatusAction} style={{ marginTop: 12 }}>
        <input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={to} />
        {children}
        <button className={'btn ' + cls} type="submit">{label}</button>
      </form>
    </details>
  );
}

export default function OrderDetail({ user, data, sp, back }) {
  if (!data?.ok) {
    return (
      <>
        <div><a className="btn sec sm" href={back}>← Kembali</a></div>
        <Head title="Order tidak ditemukan" sub="MSG-91" />
        <div className="card empty">Order tidak ditemukan.</div>
      </>
    );
  }
  const { order: o, items = [], history = [], shipment: s } = data;
  const role = user.role;
  const acts = [];
  if (role === 'dealer' && o.status === 'SUBMITTED') {
    acts.push(<Act key="c" id={o.id} to="CANCELLED" label="Batalkan order" cls="bad">
      <div className="field"><label htmlFor="note">Alasan pembatalan (opsional, maks 255)</label><textarea id="note" name="note" maxLength={255} /></div>
    </Act>);
  }
  if (role === 'admin' && o.status === 'SUBMITTED') {
    acts.push(<Act key="k" id={o.id} to="CONFIRMED" label="Konfirmasi order" />);
    acts.push(<Act key="t" id={o.id} to="REJECTED" label="Tolak order" cls="bad">
      <div className="field"><label htmlFor="note">Alasan penolakan (5–255 karakter, terlihat oleh dealer)</label><textarea id="note" name="note" minLength={5} maxLength={255} required /></div>
    </Act>);
  }
  if (role === 'gudang' && o.status === 'CONFIRMED') acts.push(<Act key="p" id={o.id} to="PACKING" label="Mulai packing" />);
  if (role === 'gudang' && o.status === 'PACKING') {
    acts.push(<Act key="s" id={o.id} to="SHIPPED" label="Kirim (input resi)" open>
      <div className="field"><label htmlFor="kurir">Kurir</label><select id="kurir" name="kurir" required>{KURIR.map((k) => <option key={k}>{k}</option>)}</select></div>
      <div className="field"><label htmlFor="resi">Nomor resi (8–20 huruf kapital / angka)</label><input id="resi" name="resi" required minLength={8} maxLength={20} pattern="[A-Za-z0-9]{8,20}" autoComplete="off" style={{ textTransform: 'uppercase' }} /></div>
      <div className="field"><label htmlFor="at">Tanggal kirim (WIB)</label><input id="at" name="at" type="datetime-local" defaultValue={nowWib()} required /></div>
    </Act>);
  }
  if (role === 'gudang' && o.status === 'SHIPPED') {
    acts.push(<Act key="d" id={o.id} to="DELIVERED" label="Tandai diterima" open>
      <div className="field"><label htmlFor="at">Tanggal terima (WIB)</label><input id="at" name="at" type="datetime-local" defaultValue={nowWib()} required /></div>
      <div className="field"><label htmlFor="penerima">Nama penerima (opsional, fiktif)</label><input id="penerima" name="penerima" maxLength={100} /></div>
    </Act>);
  }
  const showStock = role === 'admin' && o.status === 'SUBMITTED';

  return (
    <>
      <div><a className="btn sec sm" href={back}>← Kembali</a></div>
      <Flash sp={sp} />
      <Head title={o.no} sub={`${o.dealer} · dibuat ${dt(o.created_at)}`}><Chip s={o.status} /></Head>
      {acts.length > 0 && <div className="bar" style={{ alignItems: 'start' }}>{acts}</div>}
      <div className="grid2">
        <div className="stackcol">
          {o.status === 'REJECTED' && <div className="card" style={{ borderColor: 'var(--bad)' }}><b>Alasan penolakan</b><p style={{ margin: '4px 0 0' }}>{o.reason}</p></div>}
          {o.status === 'CANCELLED' && o.reason && <div className="card"><b>Alasan pembatalan</b><p style={{ margin: '4px 0 0' }}>{o.reason}</p></div>}
          {s && <div className="card"><b>Pengiriman</b><p style={{ margin: '4px 0 0' }}>{s.kurir} · resi <b>{s.resi}</b><br /><span className="mute small">Dikirim {dt(s.shipped_at)}{s.delivered_at ? ` · diterima ${dt(s.delivered_at)}${s.penerima ? ' oleh ' + s.penerima : ''}` : ''}</span></p></div>}
          <div className="card scroll" style={{ padding: '8px 12px' }}>
            <table>
              <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Harga</th><th className="num">Subtotal</th>{showStock && <th className="num">Stok kini</th>}</tr></thead>
              <tbody>
                {items.map((i, k) => (
                  <tr key={k}>
                    <td><b>{i.nama}</b><br /><span className="mute small">{i.sku}</span></td>
                    <td className="num">{i.qty} {i.satuan}</td><td className="num">{rp(i.harga)}</td><td className="num">{rp(i.subtotal)}</td>
                    {showStock && <td className="num" style={i.stok < i.qty ? { color: 'var(--bad)', fontWeight: 600 } : undefined}>{i.stok}</td>}
                  </tr>
                ))}
                <tr><td colSpan={3}><b>Total</b></td><td className="num"><b>{rp(o.total)}</b></td>{showStock && <td />}</tr>
              </tbody>
            </table>
          </div>
          <div className="card"><b>Alamat kirim</b><p style={{ margin: '4px 0 10px' }}>{o.alamat}</p><b>Catatan</b><p style={{ margin: '4px 0 0' }}>{o.catatan || <span className="mute">—</span>}</p></div>
        </div>
        <div className="card">
          <h2 style={{ fontSize: 22, marginBottom: 12 }}>History status</h2>
          <ol className="tl">
            {history.map((h, k) => (
              <li key={k}>
                <div className="rail"><span className="dot" style={{ background: STATUS[h.to]?.[1] }} />{k < history.length - 1 && <span className="line" />}</div>
                <div className="body"><b>{STATUS[h.to]?.[0] || h.to}</b><br /><span className="small mute">{dt(h.at)} · {h.by}{h.role ? ` (${ROLE[h.role]})` : ''}</span>{h.note && <><br /><span className="small">“{h.note}”</span></>}</div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </>
  );
}
