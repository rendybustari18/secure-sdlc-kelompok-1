import Head from '@/components/Head';
import Filters from '@/components/Filters';
import OrderTable from '@/components/OrderTable';
import { area, listOrders } from '@/lib/page';

export default async function Kelola({ searchParams }) {
  const sp = await searchParams;
  const a = await area('admin'); if (!a) return null;
  const l = await listOrders(a.token, sp);
  return (
    <>
      <Head title="Kelola Pesanan" sub="Semua order semua dealer" />
      <Filters sp={sp} q="Cari no. order / dealer" dates dealers={l.dealers} />
      <OrderTable rows={l.rows} cols={['no', 'dealer', 'tgl', 'total', 'status']} base="/admin/pesanan" />
    </>
  );
}
