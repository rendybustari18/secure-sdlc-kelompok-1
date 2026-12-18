'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { rpc } from '@/lib/rpc';
import { message } from '@/lib/format';
import {
  SESSION_COOKIE, LOGIN_COOKIE, SIM_COOKIE, cookieBase, simEnabled, HOME, DETAIL,
  getToken, clientIp, userAgent, getMe
} from '@/lib/session';

// Server Actions Next.js menolak request yang Origin-nya berbeda dari host (proteksi CSRF, SR-IV-04).

const normHp = (v) => {
  v = String(v || '').replace(/[\s-]/g, '');
  if (v.startsWith('+62')) v = '0' + v.slice(3);
  else if (v.startsWith('62')) v = '0' + v.slice(2);
  return v;
};
const qs = (o) => '?' + new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();

async function doRequestOtp(hp) {
  const jar = await cookies();
  if (!/^08\d{8,11}$/.test(hp)) redirect('/login' + qs({ m: 'MSG-07' }));
  const r = await rpc('dt_request_otp', { p_phone: hp, p_ip: await clientIp() });
  if (!r.ok) redirect('/login' + qs({ m: r.msg, wait: r.wait }));
  jar.set(LOGIN_COOKIE, JSON.stringify({ hp, at: Date.now() }), { ...cookieBase, maxAge: 600 });
  // OTP hanya diteruskan ke browser peminta, dan hanya di mode simulasi (SR-AU-08, SR-AU-09).
  if (simEnabled() && r.sim_code) {
    jar.set(SIM_COOKIE, JSON.stringify({ code: r.sim_code, hp: hp.slice(0, 4) + '****' + hp.slice(-4), exp: Date.now() + 180000 }), { ...cookieBase, maxAge: 180 });
  } else {
    jar.delete(SIM_COOKIE);
  }
  redirect('/login' + qs({ m: 'MSG-01' }));
}

export async function requestOtpAction(formData) {
  await doRequestOtp(normHp(formData.get('hp')));
}

export async function resendOtpAction() {
  const raw = (await cookies()).get(LOGIN_COOKIE)?.value;
  let hp = '';
  try { hp = JSON.parse(raw || '{}').hp || ''; } catch {}
  if (!hp) redirect('/login');
  await doRequestOtp(hp);
}

export async function changeNumberAction() {
  const jar = await cookies();
  jar.delete(LOGIN_COOKIE);
  jar.delete(SIM_COOKIE);
  redirect('/login');
}

export async function verifyOtpAction(formData) {
  const jar = await cookies();
  let hp = '';
  try { hp = JSON.parse(jar.get(LOGIN_COOKIE)?.value || '{}').hp || ''; } catch {}
  if (!hp) redirect('/login');
  const code = String(formData.get('code') || '').trim();
  if (!/^\d{6}$/.test(code)) redirect('/login' + qs({ m: 'FORMAT' }));
  const r = await rpc('dt_verify_otp', { p_phone: hp, p_code: code, p_ip: await clientIp(), p_ua: await userAgent() });
  if (!r.ok) {
    if (r.msg === 'MSG-05' || r.burned) jar.delete(SIM_COOKIE);
    redirect('/login' + qs({ m: r.msg, left: r.left, until: r.until, burned: r.burned ? '1' : '' }));
  }
  // Sesi baru dengan token acak baru setiap login (SR-SM-01). Token disimpan ter-hash di database.
  jar.set(SESSION_COOKIE, r.token, cookieBase);
  jar.delete(LOGIN_COOKIE);
  jar.delete(SIM_COOKIE);
  redirect(HOME[r.role] || '/');
}

export async function logoutAction() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await rpc('dt_logout', { p_token: token, p_ip: await clientIp(), p_reason: 'logout' });
  jar.delete(SESSION_COOKIE);
  redirect('/login');
}

export async function createOrderAction(_prev, formData) {
  const token = await getToken();
  if (!token) redirect('/login');
  let items;
  try { items = JSON.parse(String(formData.get('items') || '[]')); } catch { items = null; }
  if (!Array.isArray(items)) return { error: message('MSG-23') };
  // Hanya produk & qty yang dikirim; harga, total dan dealer ditentukan database (SR-AZ-03).
  const clean = items.slice(0, 50).map((i) => ({ pid: Number(i?.pid), qty: Number(i?.qty) }));
  const r = await rpc('dt_create_order', {
    p_token: token,
    p_items: clean,
    p_alamat: String(formData.get('alamat') || '').slice(0, 400),
    p_catatan: String(formData.get('catatan') || '').slice(0, 400),
    p_ip: await clientIp()
  });
  if (!r.ok) return { error: message(r.msg, r) || message('MSG-99') };
  redirect(`/dealer/pesanan/${r.id}` + qs({ m: 'MSG-20', no: r.no }));
}

const ALLOWED_TO = ['CONFIRMED', 'REJECTED', 'CANCELLED', 'PACKING', 'SHIPPED', 'DELIVERED'];
const toTs = (v) => (v && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? `${v}:00+07:00` : null);

export async function changeStatusAction(formData) {
  const { user, token } = await getMe();
  if (!user) redirect('/login');
  const id = Number(formData.get('id'));
  const to = String(formData.get('to') || '');
  const base = DETAIL[user.role];
  if (!Number.isInteger(id) || id < 1 || !ALLOWED_TO.includes(to)) redirect(`${base}/${id || 0}` + qs({ m: 'MSG-42' }));
  const r = await rpc('dt_change_status', {
    p_token: token, p_id: id, p_to: to,
    p_note: String(formData.get('note') || '').slice(0, 400),
    p_kurir: String(formData.get('kurir') || ''),
    p_resi: String(formData.get('resi') || '').slice(0, 40),
    p_at: toTs(String(formData.get('at') || '')),
    p_penerima: String(formData.get('penerima') || '').slice(0, 200),
    p_ip: await clientIp()
  });
  redirect(`${base}/${id}` + qs({ m: r.msg, no: r.no, resi: r.resi, produk: r.produk }));
}
