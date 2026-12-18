import Head from '@/components/Head';
import Kpi from '@/components/Kpi';
import OrderTable from '@/components/OrderTable';
import { area, listOrders } from '@/lib/page';
import { rpc } from '@/lib/rpc';

export default async function GudangDashboard() {
  const a = await area('gudang'); if (!a) return null;
  const [d, l] = await Promise.all([rpc('dt_dashboard', { p_token: a.token }), listOrders(a.token, { view: 'antrean' })]);
  const c = (s) => d.counts?.[s] || 0;
  return (
    <>
      <Head title="Dashboard" sub="Ringkasan pekerjaan gudang" />
      <div className="kpis">
        <Kpi n={c('CONFIRMED')} label="Siap dikemas" href="/gudang/antrean" hot={c('CONFIRMED') > 0} />
        <Kpi n={c('PACKING')} label="Sedang dikemas" href="/gudang/antrean" />
        <Kpi n={c('SHIPPED')} label="Dalam pengiriman" href="/gudang/pengiriman" />
        <Kpi n={d.delivered_today || 0} label="Diterima hari ini" href="/gudang/pengiriman" />
      </div>
      <h2>Antrean berikutnya</h2>
      <OrderTable rows={l.rows.slice(0, 5)} cols={['no', 'dealer', 'konf', 'status']} base="/gudang/pesanan" empty="Antrean kosong." />
    </>
  );
}
