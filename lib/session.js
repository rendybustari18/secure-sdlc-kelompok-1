import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { rpc } from './rpc';

export const SESSION_COOKIE = 'dt_session';
export const LOGIN_COOKIE = 'dt_login';
export const SIM_COOKIE = 'dt_sim_otp';

// Panel Simulasi OTP hanya hidup bila DUA saklar aktif (SR-AU-08).
// Database punya saklar ketiga: dealertrack.config(otp_simulation).
export const simEnabled = () =>
  process.env.APP_ENV === 'development' && process.env.OTP_SIMULATION === 'true';

export const cookieBase = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/'
};

export const HOME = { dealer: '/dealer', admin: '/admin', gudang: '/gudang' };
export const DETAIL = { dealer: '/dealer/pesanan', admin: '/admin/pesanan', gudang: '/gudang/pesanan' };

export async function getToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value || null;
}

export async function clientIp() {
  const h = await headers();
  const ip = h.get('x-real-ip') || (h.get('x-forwarded-for') || '').split(',')[0];
  return (ip || 'unknown').trim().slice(0, 64);
}

export async function userAgent() {
  return ((await headers()).get('user-agent') || '').slice(0, 300);
}

// cache(): satu kali cek sesi per request walau dipanggil di layout dan page.
export const getMe = cache(async function getMe() {
  const token = await getToken();
  if (!token) return { user: null, token: null };
  const r = await rpc('dt_me', { p_token: token });
  if (!r.ok) return { user: null, token: null, idle: r.idle };
  return { user: r.user, token };
});

// Pengecekan akses per area role (SR-AZ-01). Database juga memeriksa ulang di setiap RPC.
export async function requireRole(role) {
  const { user, token, idle } = await getMe();
  if (!user) redirect(idle ? '/logout?r=idle' : '/login');
  return { user, token, denied: user.role !== role };
}
