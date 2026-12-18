import Head from '@/components/Head';
import Kpi from '@/components/Kpi';
import OrderTable from '@/components/OrderTable';
import { area, listOrders } from '@/lib/page';
import { rpc } from '@/lib/rpc';
import { age } from '@/lib/format';

export default async function AdminDashboard() {
  const a = await area('admin'); if (!a) return null;
  const [d, l] = await Promise.all([rpc('dt_dashboard', { p_token: a.token }), listOrders(a.token, { view: 'masuk' })]);
  const sub = d.counts?.SUBMITTED || 0;
  return (
    <>
      <Head title="Dashboard" sub="Ringkasan pesanan semua dealer" />
      <div className="kpis">
        <Kpi n={sub} label="Menunggu keputusan" href="/admin/pesanan-masuk" hot={sub > 0} />
        <Kpi n={d.confirmed_today || 0} label="Dikonfirmasi hari ini" href="/admin/kelola?status=CONFIRMED" />
        <Kpi n={d.rejected_today || 0} label="Ditolak hari ini" href="/admin/kelola?status=REJECTED" />
        <Kpi n={d.oldest_submitted ? age(d.oldest_submitted) : '—'} label="Umur order tertua" href="/admin/pesanan-masuk" />
      </div>
      <h2>Order terlama yang menunggu keputusan</h2>
      <OrderTable rows={l.rows.slice(0, 5)} cols={['no', 'dealer', 'umur', 'total']} base="/admin/pesanan" empty="Tidak ada order yang menunggu." />
    </>
  );
}
