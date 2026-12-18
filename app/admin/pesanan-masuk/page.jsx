import Head from '@/components/Head';
import OrderTable from '@/components/OrderTable';
import { area, listOrders } from '@/lib/page';

export default async function PesananMasuk() {
  const a = await area('admin'); if (!a) return null;
  const l = await listOrders(a.token, { view: 'masuk' });
  return (
    <>
      <Head title="Pesanan Masuk" sub="Order menunggu keputusan, terlama dulu" />
      <OrderTable rows={l.rows} cols={['no', 'dealer', 'tgl', 'umur', 'item', 'total']} base="/admin/pesanan" empty="Tidak ada order yang menunggu." />
    </>
  );
}
