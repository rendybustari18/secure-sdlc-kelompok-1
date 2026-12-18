import { redirect } from 'next/navigation';
import { getMe, HOME } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { user, idle } = await getMe();
  if (idle) redirect('/logout?r=idle');
  redirect(user ? HOME[user.role] : '/login');
}
