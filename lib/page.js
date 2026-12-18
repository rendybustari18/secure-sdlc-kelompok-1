import 'server-only';
import { requireRole, clientIp } from './session';
import { rpc } from './rpc';

export async function area(role) {
  const r = await requireRole(role);
  return r.denied ? null : r;
}

const dateOk = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const STATUSES = ['SUBMITTED', 'CONFIRMED', 'PACKING', 'SHIPPED', 'DELIVERED', 'REJECTED', 'CANCELLED'];

export async function listOrders(token, { view = null, status, q, dealer, from, to } = {}) {
  return rpc('dt_list_orders', {
    p_token: token, p_view: view,
    p_status: STATUSES.includes(status) ? status : null,
    p_q: typeof q === 'string' && q.trim() ? q.trim().slice(0, 60) : null,
    p_dealer: /^\d+$/.test(dealer || '') ? Number(dealer) : null,
    p_from: dateOk(from), p_to: dateOk(to)
  });
}

export async function getOrder(token, id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) return { ok: false, msg: 'MSG-91' };
  return rpc('dt_get_order', { p_token: token, p_id: n, p_ip: await clientIp() });
}
