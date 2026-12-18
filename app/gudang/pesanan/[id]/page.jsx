import OrderDetail from '@/components/OrderDetail';
import { area, getOrder } from '@/lib/page';

export default async function Detail({ params, searchParams }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const a = await area('gudang'); if (!a) return null;
  const data = await getOrder(a.token, id);
  const back = ['CONFIRMED', 'PACKING'].includes(data?.order?.status) ? '/gudang/antrean' : '/gudang/pengiriman';
  return <OrderDetail user={a.user} data={data} sp={sp} back={back} />;
}
