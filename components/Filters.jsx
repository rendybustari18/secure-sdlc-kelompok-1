import { STATUS, STATUS_ORDER } from '@/lib/format';

// Form GET biasa: nilai filter dikirim lewat URL, divalidasi ulang di server & database.
export default function Filters({ sp, status = true, q = 'Cari no. order', dates = false, dealers = null }) {
  return (
    <form className="bar" method="get">
      {q && <input name="q" type="search" placeholder={q} defaultValue={sp.q || ''} aria-label={q} />}
      {status && (
        <select name="status" defaultValue={sp.status || ''} aria-label="Status">
          <option value="">Semua status</option>
          {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS[s][0]}</option>)}
        </select>
      )}
      {dealers && (
        <select name="dealer" defaultValue={sp.dealer || ''} aria-label="Dealer">
          <option value="">Semua dealer</option>
          {dealers.map((d) => <option key={d.id} value={d.id}>{d.nama}</option>)}
        </select>
      )}
      {dates && <><label className="small mute" htmlFor="from" style={{ margin: 0 }}>Dari</label><input id="from" name="from" type="date" defaultValue={sp.from || ''} />
        <label className="small mute" htmlFor="to" style={{ margin: 0 }}>s.d.</label><input id="to" name="to" type="date" defaultValue={sp.to || ''} /></>}
      <button className="btn sm" type="submit">Terapkan</button>
      <a className="btn sec sm" href="?">Reset</a>
    </form>
  );
}
