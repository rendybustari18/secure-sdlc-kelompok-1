import OrderDetail from '@/components/OrderDetail';
import { area, getOrder } from '@/lib/page';

export default async function Detail({ params, searchParams }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const a = await area('dealer'); if (!a) return null;
  return <OrderDetail user={a.user} data={await getOrder(a.token, id)} sp={sp} back="/dealer/pesanan" />;
}
