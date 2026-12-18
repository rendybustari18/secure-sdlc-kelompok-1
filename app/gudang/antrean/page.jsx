import Head from '@/components/Head';
import OrderTable from '@/components/OrderTable';
import { area, listOrders } from '@/lib/page';

export default async function Antrean() {
  const a = await area('gudang'); if (!a) return null;
  const l = await listOrders(a.token, { view: 'antrean' });
  return (
    <>
      <Head title="Antrean Fulfillment" sub="Order siap dikemas dan sedang dikemas, urut waktu konfirmasi" />
      <OrderTable rows={l.rows} cols={['no', 'dealer', 'konf', 'item', 'status']} base="/gudang/pesanan" empty="Antrean kosong." />
    </>
  );
}
