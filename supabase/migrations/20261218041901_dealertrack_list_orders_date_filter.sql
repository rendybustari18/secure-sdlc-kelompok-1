drop function if exists public.dt_list_orders(text, text, text, text, text, int);
create or replace function public.dt_list_orders(p_secret text, p_token text, p_view text, p_status text, p_q text, p_dealer int, p_from date, p_to date) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_u dealertrack.users; v_rows jsonb; v_dealers jsonb;
begin
  perform dealertrack.check_secret(p_secret);
  v_u := dealertrack.auth(p_token);
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', b.id, 'no', b.order_no, 'dealer', b.dealer_nama, 'dealer_id', b.dealer_id, 'status', b.status, 'total', b.total, 'items', b.item_count,
      'created_at', b.created_at, 'confirmed_at', b.confirmed_at, 'kurir', b.kurir, 'resi', b.resi,
      'shipped_at', b.shipped_at, 'delivered_at', b.delivered_at)
    order by case
      when p_view = 'masuk' then extract(epoch from b.created_at)
      when p_view = 'antrean' then extract(epoch from b.confirmed_at)
      when p_view = 'pengiriman' then -extract(epoch from b.shipped_at)
      else -extract(epoch from b.created_at) end), '[]'::jsonb)
  into v_rows
  from (
    select o.id, o.order_no, o.status, o.total, o.created_at, o.confirmed_at, o.dealer_id, d.nama dealer_nama,
           s.kurir, s.resi, s.shipped_at, s.delivered_at,
           (select count(*) from dealertrack.order_items i where i.order_id = o.id) item_count
      from dealertrack.orders o
      join dealertrack.dealers d on d.id = o.dealer_id
      left join dealertrack.shipments s on s.order_id = o.id
     where dealertrack.can_see(v_u.role, v_u.dealer_id, o.dealer_id, o.status)
       and (p_view is distinct from 'masuk' or o.status = 'SUBMITTED')
       and (p_view is distinct from 'antrean' or o.status in ('CONFIRMED','PACKING'))
       and (p_view is distinct from 'pengiriman' or o.status in ('SHIPPED','DELIVERED'))
       and (coalesce(p_status, '') = '' or o.status = p_status)
       and (p_dealer is null or v_u.role <> 'admin' or o.dealer_id = p_dealer)
       and (p_from is null or (o.created_at at time zone 'Asia/Jakarta')::date >= p_from)
       and (p_to is null or (o.created_at at time zone 'Asia/Jakarta')::date <= p_to)
       and (coalesce(p_q, '') = '' or o.order_no ilike '%' || p_q || '%' or d.nama ilike '%' || p_q || '%' or coalesce(s.resi, '') ilike '%' || p_q || '%')
     order by o.created_at desc
     limit 300) b;
  if v_u.role = 'admin' then
    select jsonb_agg(jsonb_build_object('id', id, 'nama', nama) order by nama) into v_dealers from dealertrack.dealers;
  end if;
  return jsonb_build_object('ok', true, 'rows', v_rows, 'dealers', coalesce(v_dealers, '[]'::jsonb));
end $$;
revoke all on function public.dt_list_orders(text, text, text, text, text, int, date, date) from public, authenticated;
grant execute on function public.dt_list_orders(text, text, text, text, text, int, date, date) to anon;
