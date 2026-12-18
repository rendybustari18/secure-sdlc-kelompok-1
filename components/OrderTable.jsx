import Chip from './Chip';
import { rp, dt, age } from '@/lib/format';

const COLS = {
  no: ['No. order', (o, base) => <a href={`${base}/${o.id}`}><b>{o.no}</b></a>],
  tgl: ['Dibuat', (o) => dt(o.created_at)],
  dealer: ['Dealer', (o) => o.dealer],
  item: ['Item', (o) => o.items, 'num'],
  total: ['Total', (o) => rp(o.total), 'num'],
  status: ['Status', (o) => <Chip s={o.status} />],
  resi: ['Resi', (o) => o.resi || '—'],
  umur: ['Umur', (o) => age(o.created_at)],
  konf: ['Dikonfirmasi', (o) => dt(o.confirmed_at)],
  kurir: ['Kurir', (o) => o.kurir || '—'],
  kirim: ['Dikirim', (o) => dt(o.shipped_at)],
  terima: ['Diterima', (o) => dt(o.delivered_at)]
};

export default function OrderTable({ rows, cols, base, empty = 'Tidak ada order yang cocok.' }) {
  if (!rows?.length) return <div className="card empty">{empty}</div>;
  return (
    <div className="card scroll" style={{ padding: '6px 10px' }}>
      <table className="stack">
        <thead><tr>{cols.map((c) => <th key={c} className={COLS[c][2] || ''}>{COLS[c][0]}</th>)}</tr></thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id}>{cols.map((c) => <td key={c} className={COLS[c][2] || ''}>{COLS[c][1](o, base)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
