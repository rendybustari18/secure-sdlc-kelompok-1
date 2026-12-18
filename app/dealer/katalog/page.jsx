import Head from '@/components/Head';
import Cart from '@/components/Cart';
import { area } from '@/lib/page';
import { rpc } from '@/lib/rpc';
import { clientIp } from '@/lib/session';

export default async function Katalog({ searchParams }) {
  const sp = await searchParams;
  const a = await area('dealer'); if (!a) return null;
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 60) : '';
  const r = await rpc('dt_products', { p_token: a.token, p_q: q || null, p_ip: await clientIp() });
  return (
    <>
      <Head title="Katalog Produk" sub="Hanya produk aktif. Harga dan stok simulasi." />
      <form className="bar" method="get">
        <input name="q" type="search" placeholder="Cari nama atau SKU" defaultValue={q} aria-label="Cari produk" style={{ flex: 1 }} />
        <button className="btn sm" type="submit">Cari</button>
      </form>
      <Cart products={r.rows || []} defaultAddr={a.user.dealer_alamat || ''} />
    </>
  );
}
