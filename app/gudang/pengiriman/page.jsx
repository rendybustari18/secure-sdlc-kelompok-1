import Head from '@/components/Head';
import Filters from '@/components/Filters';
import OrderTable from '@/components/OrderTable';
import { area, listOrders } from '@/lib/page';

export default async function Pengiriman({ searchParams }) {
  const sp = await searchParams;
  const a = await area('gudang'); if (!a) return null;
  const l = await listOrders(a.token, { view: 'pengiriman', q: sp.q });
  return (
    <>
      <Head title="Status Pengiriman" sub="Order dikirim dan diterima" />
      <Filters sp={sp} status={false} q="Cari resi / no. order" />
      <OrderTable rows={l.rows} cols={['no', 'dealer', 'kurir', 'resi', 'kirim', 'terima', 'status']} base="/gudang/pesanan" />
    </>
  );
}
