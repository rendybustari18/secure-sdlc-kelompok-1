import Head from '@/components/Head';
import Kpi from '@/components/Kpi';
import OrderTable from '@/components/OrderTable';
import { area, listOrders } from '@/lib/page';
import { rpc } from '@/lib/rpc';
import { STATUS, STATUS_ORDER } from '@/lib/format';

export default async function DealerDashboard() {
  const a = await area('dealer'); if (!a) return null;
  const [d, l] = await Promise.all([rpc('dt_dashboard', { p_token: a.token }), listOrders(a.token)]);
  const c = (s) => d.counts?.[s] || 0;
  return (
    <>
      <Head title="Dashboard" sub={`${a.user.dealer_nama} · ringkasan semua order Anda`}><a className="btn" href="/dealer/katalog">Buat order</a></Head>
      <div className="kpis">{STATUS_ORDER.map((s) => <Kpi key={s} n={c(s)} label={STATUS[s][0]} href={`/dealer/pesanan?status=${s}`} hot={s === 'SUBMITTED' && c(s) > 0} />)}</div>
      <h2>Order terbaru</h2>
      <OrderTable rows={l.rows.slice(0, 5)} cols={['no', 'tgl', 'total', 'status']} base="/dealer/pesanan" empty="Belum ada order." />
    </>
  );
}
