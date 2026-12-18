create or replace function public.dt_dashboard(p_secret text, p_token text) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_u dealertrack.users; v_counts jsonb; v_today date := (now() at time zone 'Asia/Jakarta')::date; v_res jsonb;
begin
  perform dealertrack.check_secret(p_secret);
  v_u := dealertrack.auth(p_token);
  select coalesce(jsonb_object_agg(status, c), '{}') into v_counts from (
    select o.status, count(*) c from dealertrack.orders o
     where dealertrack.can_see(v_u.role, v_u.dealer_id, o.dealer_id, o.status) group by o.status) t;
  v_res := jsonb_build_object('ok', true, 'counts', v_counts);
  if v_u.role = 'admin' then
    v_res := v_res || jsonb_build_object(
      'confirmed_today', (select count(*) from dealertrack.status_history where to_status = 'CONFIRMED' and (changed_at at time zone 'Asia/Jakarta')::date = v_today),
      'rejected_today', (select count(*) from dealertrack.status_history where to_status = 'REJECTED' and (changed_at at time zone 'Asia/Jakarta')::date = v_today),
      'oldest_submitted', (select min(created_at) from dealertrack.orders where status = 'SUBMITTED'));
  elsif v_u.role = 'gudang' then
    v_res := v_res || jsonb_build_object(
      'delivered_today', (select count(*) from dealertrack.status_history where to_status = 'DELIVERED' and (changed_at at time zone 'Asia/Jakarta')::date = v_today));
  end if;
  return v_res;
end $$;

create or replace function public.dt_products(p_secret text, p_token text, p_q text, p_ip text) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_u dealertrack.users;
begin
  perform dealertrack.check_secret(p_secret);
  v_u := dealertrack.auth(p_token);
  if v_u.role <> 'dealer' then
    perform dealertrack.audit(v_u.id, 'Akses ditolak', 'katalog', null, p_ip, 'role ' || v_u.role);
    return jsonb_build_object('ok', false, 'msg', 'MSG-90');
  end if;
  return jsonb_build_object('ok', true, 'rows', coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'sku', sku, 'nama', nama, 'satuan', satuan, 'harga', harga, 'stok', stok) order by nama)
      from dealertrack.products
     where aktif and (coalesce(p_q, '') = '' or nama ilike '%' || p_q || '%' or sku ilike '%' || p_q || '%')), '[]'::jsonb));
end $$;

create or replace function public.dt_create_order(p_secret text, p_token text, p_items jsonb, p_alamat text, p_catatan text, p_ip text) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_u dealertrack.users; v_it jsonb; v_q numeric; v_pid numeric; v_m jsonb := '{}'::jsonb; v_k text; v_p dealertrack.products;
        v_tot bigint := 0; v_cnt int; v_oid int; v_no text; v_n int; v_day text; v_addr text; v_note text;
begin
  perform dealertrack.check_secret(p_secret);
  v_u := dealertrack.auth(p_token);
  if v_u.role <> 'dealer' then
    perform dealertrack.audit(v_u.id, 'Akses ditolak', 'buat order', null, p_ip, 'role ' || v_u.role);
    return jsonb_build_object('ok', false, 'msg', 'MSG-90');
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then return jsonb_build_object('ok', false, 'msg', 'MSG-23'); end if;
  for v_it in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_it -> 'pid') <> 'number' or jsonb_typeof(v_it -> 'qty') <> 'number' then
      return jsonb_build_object('ok', false, 'msg', 'MSG-24');
    end if;
    v_q := (v_it ->> 'qty')::numeric; v_pid := (v_it ->> 'pid')::numeric;
    if v_q <> trunc(v_q) or v_q < 1 or v_q > 1000 then return jsonb_build_object('ok', false, 'msg', 'MSG-24'); end if;
    if v_pid <> trunc(v_pid) or v_pid < 1 or v_pid > 2147483647 then return jsonb_build_object('ok', false, 'msg', 'MSG-22'); end if;
    v_k := v_pid::int::text;
    v_m := jsonb_set(v_m, array[v_k], to_jsonb(coalesce((v_m ->> v_k)::int, 0) + v_q::int));
  end loop;
  select count(*) into v_cnt from jsonb_object_keys(v_m);
  if v_cnt < 1 or v_cnt > 20 then return jsonb_build_object('ok', false, 'msg', 'MSG-23'); end if;
  v_addr := trim(coalesce(p_alamat, '')); v_note := trim(coalesce(p_catatan, ''));
  if length(v_addr) < 10 or length(v_addr) > 255 then return jsonb_build_object('ok', false, 'msg', 'ADDR'); end if;
  if length(v_note) > 255 then return jsonb_build_object('ok', false, 'msg', 'NOTE'); end if;
  for v_k in select jsonb_object_keys(v_m) loop
    select * into v_p from dealertrack.products where id = v_k::int;
    if v_p.id is null or not v_p.aktif then return jsonb_build_object('ok', false, 'msg', 'MSG-22'); end if;
    if (v_m ->> v_k)::int > 1000 then return jsonb_build_object('ok', false, 'msg', 'MSG-24'); end if;
    if (v_m ->> v_k)::int > v_p.stok then
      return jsonb_build_object('ok', false, 'msg', 'MSG-21', 'produk', v_p.nama, 'stok', v_p.stok);
    end if;
    v_tot := v_tot + (v_m ->> v_k)::int * v_p.harga;
  end loop;
  v_day := to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD');
  insert into dealertrack.order_seq as s(day, n) values (v_day, 1)
    on conflict (day) do update set n = s.n + 1 returning s.n into v_n;
  v_no := 'ORD-' || v_day || '-' || lpad(v_n::text, 4, '0');
  insert into dealertrack.orders(order_no, dealer_id, status, alamat, catatan, total, created_by)
    values (v_no, v_u.dealer_id, 'SUBMITTED', v_addr, v_note, v_tot, v_u.id) returning id into v_oid;
  insert into dealertrack.order_items(order_id, product_id, sku, nama, satuan, qty, harga, subtotal)
    select v_oid, p.id, p.sku, p.nama, p.satuan, (v_m ->> p.id::text)::int, p.harga, (v_m ->> p.id::text)::int * p.harga
      from dealertrack.products p where v_m ? p.id::text;
  insert into dealertrack.status_history(order_id, from_status, to_status, changed_by, role) values (v_oid, null, 'SUBMITTED', v_u.id, v_u.role);
  perform dealertrack.audit(v_u.id, 'Buat order', 'order', v_oid::text, p_ip, format('%s · %s item · Rp%s', v_no, v_cnt, v_tot));
  return jsonb_build_object('ok', true, 'msg', 'MSG-20', 'id', v_oid, 'no', v_no);
end $$;

create or replace function public.dt_list_orders(p_secret text, p_token text, p_view text, p_status text, p_q text, p_dealer int) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_u dealertrack.users; v_rows jsonb;
begin
  perform dealertrack.check_secret(p_secret);
  v_u := dealertrack.auth(p_token);
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', b.id, 'no', b.order_no, 'dealer', b.dealer_nama, 'status', b.status, 'total', b.total, 'items', b.item_count,
      'created_at', b.created_at, 'confirmed_at', b.confirmed_at, 'kurir', b.kurir, 'resi', b.resi,
      'shipped_at', b.shipped_at, 'delivered_at', b.delivered_at)
    order by case
      when p_view = 'masuk' then extract(epoch from b.created_at)
      when p_view = 'antrean' then extract(epoch from b.confirmed_at)
      when p_view = 'pengiriman' then -extract(epoch from b.shipped_at)
      else -extract(epoch from b.created_at) end), '[]'::jsonb)
  into v_rows
  from (
    select o.id, o.order_no, o.status, o.total, o.created_at, o.confirmed_at, d.nama dealer_nama,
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
       and (coalesce(p_q, '') = '' or o.order_no ilike '%' || p_q || '%' or d.nama ilike '%' || p_q || '%' or coalesce(s.resi, '') ilike '%' || p_q || '%')
     order by o.created_at desc
     limit 300) b;
  return jsonb_build_object('ok', true, 'rows', v_rows);
end $$;

create or replace function public.dt_get_order(p_secret text, p_token text, p_id int, p_ip text) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_u dealertrack.users; v_o dealertrack.orders;
begin
  perform dealertrack.check_secret(p_secret);
  v_u := dealertrack.auth(p_token);
  select * into v_o from dealertrack.orders where id = p_id;
  if v_o.id is null or not dealertrack.can_see(v_u.role, v_u.dealer_id, v_o.dealer_id, v_o.status) then
    perform dealertrack.audit(v_u.id, 'Akses order ditolak', 'order', p_id::text, p_ip, 'role ' || v_u.role);
    return jsonb_build_object('ok', false, 'msg', 'MSG-91');
  end if;
  return jsonb_build_object('ok', true,
    'order', jsonb_build_object('id', v_o.id, 'no', v_o.order_no, 'status', v_o.status, 'alamat', v_o.alamat, 'catatan', v_o.catatan,
       'total', v_o.total, 'reason', v_o.reason, 'created_at', v_o.created_at, 'confirmed_at', v_o.confirmed_at,
       'dealer', (select nama from dealertrack.dealers where id = v_o.dealer_id)),
    'items', (select jsonb_agg(jsonb_build_object('nama', i.nama, 'sku', i.sku, 'satuan', i.satuan, 'qty', i.qty, 'harga', i.harga, 'subtotal', i.subtotal,
                 'stok', case when v_u.role = 'admin' then p.stok end) order by i.id)
                from dealertrack.order_items i join dealertrack.products p on p.id = i.product_id where i.order_id = v_o.id),
    'history', (select jsonb_agg(jsonb_build_object('to', h.to_status, 'from', h.from_status, 'note', h.note, 'at', h.changed_at,
                 'by', coalesce(u.nama, 'Sistem'), 'role', h.role) order by h.changed_at, h.id)
                from dealertrack.status_history h left join dealertrack.users u on u.id = h.changed_by where h.order_id = v_o.id),
    'shipment', (select jsonb_build_object('kurir', s.kurir, 'resi', s.resi, 'shipped_at', s.shipped_at, 'delivered_at', s.delivered_at, 'penerima', s.penerima)
                 from dealertrack.shipments s where s.order_id = v_o.id));
end $$;

create or replace function public.dt_change_status(p_secret text, p_token text, p_id int, p_to text, p_note text, p_kurir text, p_resi text, p_at timestamptz, p_penerima text, p_ip text) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_u dealertrack.users; v_o dealertrack.orders; v_need text; v_short text; v_ship dealertrack.shipments; v_resi text; v_note text;
begin
  perform dealertrack.check_secret(p_secret);
  v_u := dealertrack.auth(p_token);
  select * into v_o from dealertrack.orders where id = p_id for update;
  if v_o.id is null or not dealertrack.can_see(v_u.role, v_u.dealer_id, v_o.dealer_id, v_o.status) then
    perform dealertrack.audit(v_u.id, 'Akses order ditolak', 'order', p_id::text, p_ip, 'role ' || v_u.role);
    return jsonb_build_object('ok', false, 'msg', 'MSG-91');
  end if;
  v_need := case v_o.status
    when 'SUBMITTED' then case p_to when 'CONFIRMED' then 'admin' when 'REJECTED' then 'admin' when 'CANCELLED' then 'dealer' end
    when 'CONFIRMED' then case p_to when 'PACKING' then 'gudang' end
    when 'PACKING' then case p_to when 'SHIPPED' then 'gudang' end
    when 'SHIPPED' then case p_to when 'DELIVERED' then 'gudang' end end;
  if v_need is null or v_need <> v_u.role then
    perform dealertrack.audit(v_u.id, 'Transisi status ditolak', 'order', v_o.id::text, p_ip, format('%s: %s → %s oleh %s', v_o.order_no, v_o.status, p_to, v_u.role));
    return jsonb_build_object('ok', false, 'msg', case when v_need is null then 'MSG-42' else 'MSG-90' end);
  end if;
  v_note := trim(coalesce(p_note, ''));
  if p_to = 'REJECTED' and (length(v_note) < 5 or length(v_note) > 255) then return jsonb_build_object('ok', false, 'msg', 'MSG-43'); end if;
  if p_to = 'CANCELLED' and length(v_note) > 255 then return jsonb_build_object('ok', false, 'msg', 'NOTE'); end if;
  if p_to = 'CONFIRMED' then
    perform 1 from dealertrack.products where id in (select product_id from dealertrack.order_items where order_id = v_o.id) for update;
    select string_agg(p.nama, ', ') into v_short from dealertrack.order_items i join dealertrack.products p on p.id = i.product_id
     where i.order_id = v_o.id and p.stok < i.qty;
    if v_short is not null then return jsonb_build_object('ok', false, 'msg', 'MSG-41', 'produk', v_short); end if;
    update dealertrack.products p set stok = p.stok - i.qty from dealertrack.order_items i where i.order_id = v_o.id and p.id = i.product_id;
  end if;
  if p_to = 'SHIPPED' then
    v_resi := upper(trim(coalesce(p_resi, '')));
    if coalesce(p_kurir, '') not in ('Kurir Simulasi A','Kurir Simulasi B','Kurir Simulasi C') or v_resi !~ '^[A-Z0-9]{8,20}$' then
      return jsonb_build_object('ok', false, 'msg', 'MSG-53');
    end if;
    if exists (select 1 from dealertrack.shipments where resi = v_resi) then return jsonb_build_object('ok', false, 'msg', 'MSG-52'); end if;
    if p_at is null or p_at > now() + interval '1 minute' then return jsonb_build_object('ok', false, 'msg', 'DATE_SHIP'); end if;
    insert into dealertrack.shipments(order_id, kurir, resi, shipped_at, created_by) values (v_o.id, p_kurir, v_resi, p_at, v_u.id);
  end if;
  if p_to = 'DELIVERED' then
    select * into v_ship from dealertrack.shipments where order_id = v_o.id;
    if p_at is null or p_at < v_ship.shipped_at or p_at > now() + interval '1 minute' then return jsonb_build_object('ok', false, 'msg', 'MSG-61'); end if;
    if length(coalesce(p_penerima, '')) > 100 then return jsonb_build_object('ok', false, 'msg', 'RECV'); end if;
    update dealertrack.shipments set delivered_at = p_at, penerima = trim(coalesce(p_penerima, '')) where order_id = v_o.id;
  end if;
  update dealertrack.orders set status = p_to, updated_at = now(),
         reason = case when p_to in ('REJECTED','CANCELLED') then nullif(v_note, '') else reason end,
         confirmed_at = case when p_to = 'CONFIRMED' then now() else confirmed_at end
   where id = v_o.id;
  insert into dealertrack.status_history(order_id, from_status, to_status, note, changed_by, role) values (v_o.id, v_o.status, p_to, v_note, v_u.id, v_u.role);
  perform dealertrack.audit(v_u.id, 'Ubah status', 'order', v_o.id::text, p_ip, format('%s: %s → %s', v_o.order_no, v_o.status, p_to));
  return jsonb_build_object('ok', true, 'no', v_o.order_no, 'resi', v_resi, 'msg', case p_to
    when 'CONFIRMED' then 'MSG-40' when 'REJECTED' then 'MSG-44' when 'CANCELLED' then 'MSG-30'
    when 'PACKING' then 'MSG-50' when 'SHIPPED' then 'MSG-51' when 'DELIVERED' then 'MSG-60' end);
end $$;

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'dt\_%' loop
    execute format('revoke all on function %s from public, authenticated', f);
    execute format('grant execute on function %s to anon', f);
  end loop;
end $$;
revoke all on all functions in schema dealertrack from public, anon, authenticated;
