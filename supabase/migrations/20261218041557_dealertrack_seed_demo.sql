do $$
declare v_now timestamptz := now(); v_oid int; v_no int := 0;
begin
  if (select value from dealertrack.config where key = 'app_env') <> 'development' then
    raise exception 'Data demo hanya boleh dimuat di environment development';
  end if;
  insert into dealertrack.dealers(id, kode, nama, alamat, kota) values
    (1, 'DLR-001', 'CV Maju Jaya Fiktif', 'Jl. Contoh No. 1, Kota Simulasi', 'Kota Simulasi'),
    (2, 'DLR-002', 'UD Sentosa Fiktif', 'Jl. Latihan No. 2, Kota Simulasi', 'Kota Simulasi');
  perform setval('dealertrack.dealers_id_seq', 2);
  insert into dealertrack.users(id, nama, hp, role, dealer_id, aktif) values
    (1, 'Budi Dealer', '081100000101', 'dealer', 1, true),
    (2, 'Sari Dealer', '081100000102', 'dealer', 2, true),
    (3, 'Admin Satu', '081100000201', 'admin', null, true),
    (4, 'Admin Dua', '081100000202', 'admin', null, true),
    (5, 'Gudang Satu', '081100000301', 'gudang', null, true),
    (6, 'Gudang Dua', '081100000302', 'gudang', null, true),
    (7, 'Dealer Nonaktif', '081100000199', 'dealer', 1, false);
  perform setval('dealertrack.users_id_seq', 7);
  insert into dealertrack.products(id, sku, nama, satuan, harga, stok, aktif) values
    (1, 'SIM-A001', 'Produk Simulasi A', 'pcs', 25000, 120, true),
    (2, 'SIM-B002', 'Produk Simulasi B', 'box', 48000, 80, true),
    (3, 'SIM-C003', 'Produk Simulasi C', 'unit', 125000, 40, true),
    (4, 'SIM-D004', 'Produk Simulasi D', 'pcs', 15000, 200, true),
    (5, 'SIM-E005', 'Produk Simulasi E', 'unit', 310000, 12, true),
    (6, 'SIM-F006', 'Produk Simulasi F', 'box', 72500, 0, true),
    (7, 'SIM-G007', 'Produk Simulasi G', 'unit', 500000, 6, true),
    (8, 'SIM-H008', 'Produk Simulasi H', 'pcs', 10000, 150, true),
    (9, 'SIM-I009', 'Produk Simulasi I', 'liter', 89000, 30, false),
    (10, 'SIM-J010', 'Produk Simulasi J', 'set', 199000, 25, true);
  perform setval('dealertrack.products_id_seq', 10);
end $$;

create or replace function dealertrack.seed_order(p_dealer int, p_by int, p_t0 timestamptz, p_items int[][], p_catatan text) returns int
language plpgsql security definer set search_path = dealertrack, pg_catalog as $$
declare v_oid int; v_day text := to_char(p_t0 at time zone 'Asia/Jakarta', 'YYYYMMDD'); v_n int; i int;
begin
  insert into dealertrack.order_seq as s(day, n) values (v_day, 1) on conflict (day) do update set n = s.n + 1 returning s.n into v_n;
  insert into dealertrack.orders(order_no, dealer_id, status, alamat, catatan, total, created_by, created_at, updated_at)
    values ('ORD-' || v_day || '-' || lpad(v_n::text, 4, '0'), p_dealer, 'SUBMITTED', (select alamat from dealertrack.dealers where id = p_dealer), coalesce(p_catatan, ''), 0, p_by, p_t0, p_t0)
    returning id into v_oid;
  for i in 1 .. array_length(p_items, 1) loop
    insert into dealertrack.order_items(order_id, product_id, sku, nama, satuan, qty, harga, subtotal)
      select v_oid, p.id, p.sku, p.nama, p.satuan, p_items[i][2], p.harga, p_items[i][2] * p.harga from dealertrack.products p where p.id = p_items[i][1];
  end loop;
  update dealertrack.orders set total = (select sum(subtotal) from dealertrack.order_items where order_id = v_oid) where id = v_oid;
  insert into dealertrack.status_history(order_id, from_status, to_status, changed_by, role, changed_at) values (v_oid, null, 'SUBMITTED', p_by, 'dealer', p_t0);
  return v_oid;
end $$;

create or replace function dealertrack.seed_step(p_oid int, p_to text, p_by int, p_at timestamptz, p_note text) returns void
language plpgsql security definer set search_path = dealertrack, pg_catalog as $$
declare v_from text; v_role text;
begin
  select status into v_from from dealertrack.orders where id = p_oid;
  select role into v_role from dealertrack.users where id = p_by;
  update dealertrack.orders set status = p_to, updated_at = p_at,
     confirmed_at = case when p_to = 'CONFIRMED' then p_at else confirmed_at end,
     reason = case when p_to = 'REJECTED' then p_note else reason end where id = p_oid;
  insert into dealertrack.status_history(order_id, from_status, to_status, note, changed_by, role, changed_at) values (p_oid, v_from, p_to, coalesce(p_note, ''), p_by, v_role, p_at);
end $$;
revoke all on function dealertrack.seed_order(int, int, timestamptz, int[][], text) from public, anon, authenticated;
revoke all on function dealertrack.seed_step(int, text, int, timestamptz, text) from public, anon, authenticated;

do $$
declare n timestamptz := now(); o int;
begin
  o := dealertrack.seed_order(1, 1, n - interval '3 days', array[[1,10],[4,20]], 'Kirim sebelum jam 3 sore');
  perform dealertrack.seed_step(o, 'CONFIRMED', 3, n - interval '3 days' + interval '2 hours', null);
  perform dealertrack.seed_step(o, 'PACKING', 5, n - interval '3 days' + interval '5 hours', null);
  perform dealertrack.seed_step(o, 'SHIPPED', 5, n - interval '3 days' + interval '8 hours', null);
  insert into dealertrack.shipments(order_id, kurir, resi, shipped_at, created_by) values (o, 'Kurir Simulasi A', 'SIM2026000101', n - interval '3 days' + interval '8 hours', 5);
  perform dealertrack.seed_step(o, 'DELIVERED', 6, n - interval '2 days', null);
  update dealertrack.shipments set delivered_at = n - interval '2 days', penerima = 'Pak Andi (fiktif)' where order_id = o;

  o := dealertrack.seed_order(2, 2, n - interval '27 hours', array[[4,40]], null);
  perform dealertrack.seed_step(o, 'CONFIRMED', 4, n - interval '25 hours', null);
  perform dealertrack.seed_step(o, 'PACKING', 5, n - interval '20 hours', null);

  o := dealertrack.seed_order(2, 2, n - interval '24 hours', array[[7,10]], null);
  perform dealertrack.seed_step(o, 'REJECTED', 3, n - interval '21 hours', 'Stok simulasi tidak mencukupi');

  o := dealertrack.seed_order(1, 1, n - interval '22 hours', array[[2,5]], null);
  perform dealertrack.seed_step(o, 'CONFIRMED', 3, n - interval '20 hours', null);
  perform dealertrack.seed_step(o, 'PACKING', 6, n - interval '18 hours', null);
  perform dealertrack.seed_step(o, 'SHIPPED', 6, n - interval '15 hours', null);
  insert into dealertrack.shipments(order_id, kurir, resi, shipped_at, created_by) values (o, 'Kurir Simulasi B', 'SIM2026000102', n - interval '15 hours', 6);

  o := dealertrack.seed_order(2, 2, n - interval '6 hours', array[[5,3]], null);
  perform dealertrack.seed_step(o, 'CONFIRMED', 4, n - interval '2 hours', null);

  o := dealertrack.seed_order(1, 1, n - interval '3 hours', array[[3,2],[8,30]], 'Mohon dikemas rapi');
  o := dealertrack.seed_order(2, 2, n - interval '50 minutes', array[[1,15],[10,1]], null);
end $$;
