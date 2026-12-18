import Head from '@/components/Head';
import Filters from '@/components/Filters';
import OrderTable from '@/components/OrderTable';
import { area, listOrders } from '@/lib/page';

export default async function PesananSaya({ searchParams }) {
  const sp = await searchParams;
  const a = await area('dealer'); if (!a) return null;
  const l = await listOrders(a.token, sp);
  return (
    <>
      <Head title="Pesanan Saya" sub={`Semua order milik ${a.user.dealer_nama}`} />
      <Filters sp={sp} dates />
      <OrderTable rows={l.rows} cols={['no', 'tgl', 'item', 'total', 'status', 'resi']} base="/dealer/pesanan" />
    </>
  );
}
