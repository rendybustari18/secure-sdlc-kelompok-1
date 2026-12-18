create extension if not exists pgcrypto with schema extensions;
create schema if not exists dealertrack;
revoke all on schema dealertrack from public, anon, authenticated;

create table dealertrack.config(key text primary key, value text not null);
create table dealertrack.dealers(id serial primary key, kode text unique not null, nama text not null, alamat text not null, kota text not null, aktif boolean not null default true);
create table dealertrack.users(
  id serial primary key, nama text not null,
  hp text unique not null check (hp ~ '^08[0-9]{8,11}$'),
  role text not null check (role in ('dealer','admin','gudang')),
  dealer_id int references dealertrack.dealers(id),
  aktif boolean not null default true,
  fail_streak int not null default 0, locked_until timestamptz, last_login timestamptz,
  check ((role = 'dealer') = (dealer_id is not null)));
create table dealertrack.otp(
  id bigserial primary key, user_id int references dealertrack.users(id), phone_key text not null, otp_hash text not null,
  expires_at timestamptz not null, attempts int not null default 0, used_at timestamptz, invalidated_at timestamptz,
  ip text, created_at timestamptz not null default now());
create index otp_phone_idx on dealertrack.otp(phone_key, created_at desc);
create table dealertrack.otp_requests(id bigserial primary key, phone_key text not null, ip text, created_at timestamptz not null default now());
create index otpreq_phone_idx on dealertrack.otp_requests(phone_key, created_at);
create index otpreq_ip_idx on dealertrack.otp_requests(ip, created_at);
create table dealertrack.sessions(token_hash text primary key, user_id int not null references dealertrack.users(id), created_at timestamptz not null default now(), last_seen timestamptz not null default now(), revoked_at timestamptz);
create table dealertrack.products(id serial primary key, sku text unique not null, nama text not null, satuan text not null, harga bigint not null check (harga > 0), stok int not null check (stok >= 0), aktif boolean not null default true);
create table dealertrack.orders(
  id serial primary key, order_no text unique not null, dealer_id int not null references dealertrack.dealers(id),
  status text not null check (status in ('SUBMITTED','CONFIRMED','PACKING','SHIPPED','DELIVERED','REJECTED','CANCELLED')),
  alamat text not null check (length(alamat) between 10 and 255), catatan text not null default '' check (length(catatan) <= 255),
  total bigint not null, reason text, created_by int not null references dealertrack.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), confirmed_at timestamptz);
create index orders_dealer_status_idx on dealertrack.orders(dealer_id, status);
create index orders_status_idx on dealertrack.orders(status, created_at);
create table dealertrack.order_items(
  id serial primary key, order_id int not null references dealertrack.orders(id) on delete cascade,
  product_id int not null references dealertrack.products(id), sku text not null, nama text not null, satuan text not null,
  qty int not null check (qty between 1 and 1000), harga bigint not null, subtotal bigint not null,
  unique (order_id, product_id));
create index items_order_idx on dealertrack.order_items(order_id);
create table dealertrack.status_history(
  id bigserial primary key, order_id int not null references dealertrack.orders(id), from_status text, to_status text not null,
  note text not null default '', changed_by int references dealertrack.users(id), role text, changed_at timestamptz not null default now());
create index hist_order_idx on dealertrack.status_history(order_id, changed_at);
create table dealertrack.shipments(
  order_id int primary key references dealertrack.orders(id), kurir text not null,
  resi text unique not null check (resi ~ '^[A-Z0-9]{8,20}$'), shipped_at timestamptz not null, delivered_at timestamptz,
  penerima text not null default '' check (length(penerima) <= 100), created_by int references dealertrack.users(id));
create table dealertrack.audit_logs(id bigserial primary key, at timestamptz not null default now(), user_id int, aksi text not null, objek text, objek_id text, ip text, ua text, detail text);
create index audit_at_idx on dealertrack.audit_logs(at desc);
create table dealertrack.order_seq(day text primary key, n int not null);

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'dealertrack' loop
    execute format('alter table dealertrack.%I enable row level security', t);
  end loop; end $$;
revoke all on all tables in schema dealertrack from public, anon, authenticated;
revoke all on all sequences in schema dealertrack from public, anon, authenticated;

create or replace function dealertrack.no_modify() returns trigger language plpgsql set search_path = pg_catalog as $$
begin raise exception 'append-only table: % not allowed', tg_op; end $$;
create trigger audit_append_only before update or delete on dealertrack.audit_logs for each row execute function dealertrack.no_modify();
create trigger history_append_only before update or delete on dealertrack.status_history for each row execute function dealertrack.no_modify();

insert into dealertrack.config(key, value) values
  ('otp_pepper', encode(extensions.gen_random_bytes(32), 'hex')),
  ('otp_simulation', 'true'),
  ('app_env', 'development'),
  ('rpc_secret_hash', 'unset');
