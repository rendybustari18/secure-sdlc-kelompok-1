import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { rpc } from '@/lib/rpc';
import { SESSION_COOKIE } from '@/lib/session';

// Dipakai saat sesi sudah tidak berlaku (idle 30 menit). Sesi yang masih aktif TIDAK diakhiri lewat GET,
// sehingga link ini tidak bisa dipakai untuk memaksa orang logout.
export async function GET(req) {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const me = await rpc('dt_me', { p_token: token });
    if (me.ok) return NextResponse.redirect(new URL('/', req.url));
    await rpc('dt_logout', { p_token: token, p_ip: null, p_reason: 'idle' });
  }
  const res = NextResponse.redirect(new URL('/login?m=MSG-06', req.url));
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
