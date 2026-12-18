import { rpc } from '@/lib/rpc';
import { clientIp } from '@/lib/session';
import { HOME } from '@/lib/session';
import Head from './Head';

// Halaman 403 (MSG-90). Percobaan akses dicatat di audit log (SR-AZ-01, SR-LG-01).
export default async function Denied({ user, token, area }) {
  await rpc('dt_denied', { p_token: token, p_path: area, p_ip: await clientIp() });
  return (
    <>
      <Head title="Akses ditolak" sub="MSG-90" />
      <div className="card">
        <p style={{ marginTop: 0 }}>Anda tidak memiliki akses ke halaman ini. Percobaan ini sudah dicatat di log audit.</p>
        <a className="btn" href={HOME[user.role]}>Kembali ke dashboard</a>
      </div>
    </>
  );
}
