import Shell from '@/components/Shell';
import Denied from '@/components/Denied';
import { requireRole } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function Layout({ children }) {
  const { user, token, denied } = await requireRole('dealer');
  return <Shell user={user}>{denied ? <Denied user={user} token={token} area="/dealer" /> : children}</Shell>;
}
