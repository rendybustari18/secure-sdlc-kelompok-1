create or replace function dealertrack.check_secret(p text) returns void
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
begin
  if p is null or encode(digest(p, 'sha256'), 'hex') is distinct from (select value from dealertrack.config where key = 'rpc_secret_hash') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create or replace function dealertrack.mask(p text) returns text
language sql immutable set search_path = pg_catalog as $$
  select case when p is null then null else left(p, 4) || '****' || right(p, 4) end $$;

create or replace function dealertrack.hkey(v text) returns text
language sql stable security definer set search_path = dealertrack, extensions, pg_catalog as $$
  select encode(hmac(v, (select value from dealertrack.config where key = 'otp_pepper'), 'sha256'), 'hex') $$;

create or replace function dealertrack.audit(p_uid int, p_aksi text, p_objek text, p_objek_id text, p_ip text, p_detail text) returns void
language sql security definer set search_path = dealertrack, pg_catalog as $$
  insert into dealertrack.audit_logs(user_id, aksi, objek, objek_id, ip, detail) values (p_uid, p_aksi, p_objek, p_objek_id, p_ip, p_detail) $$;

create or replace function dealertrack.auth(p_token text) returns dealertrack.users
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_s dealertrack.sessions; v_u dealertrack.users;
begin
  select * into v_s from dealertrack.sessions
   where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and revoked_at is null;
  if v_s.token_hash is null or v_s.last_seen < now() - interval '30 minutes' then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  select * into v_u from dealertrack.users where id = v_s.user_id and aktif;
  if v_u.id is null then raise exception 'unauthorized' using errcode = '28000'; end if;
  update dealertrack.sessions set last_seen = now() where token_hash = v_s.token_hash;
  return v_u;
end $$;

create or replace function dealertrack.can_see(p_role text, p_user_dealer int, p_order_dealer int, p_status text) returns boolean
language sql immutable set search_path = pg_catalog as $$
  select p_role = 'admin'
      or (p_role = 'dealer' and p_order_dealer = p_user_dealer)
      or (p_role = 'gudang' and p_status in ('CONFIRMED','PACKING','SHIPPED','DELIVERED')) $$;

revoke all on all functions in schema dealertrack from public, anon, authenticated;

-- ===================== public RPC =====================
create or replace function public.dt_request_otp(p_secret text, p_phone text, p_ip text) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_pk text; v_last timestamptz; v_first timestamptz; v_n int; v_u dealertrack.users; v_code text; v_b bytea; v_sim boolean;
begin
  perform dealertrack.check_secret(p_secret);
  if p_phone is null or p_phone !~ '^08[0-9]{8,11}$' then
    return jsonb_build_object('ok', false, 'msg', 'MSG-07');
  end if;
  v_pk := dealertrack.hkey(p_phone);
  select max(created_at) into v_last from dealertrack.otp_requests where phone_key = v_pk;
  if v_last is not null and v_last > now() - interval '60 seconds' then
    return jsonb_build_object('ok', false, 'msg', 'MSG-04', 'wait', ceil(extract(epoch from v_last + interval '60 seconds' - now())));
  end if;
  select count(*), min(created_at) into v_n, v_first from dealertrack.otp_requests where phone_key = v_pk and created_at > now() - interval '15 minutes';
  if v_n >= 3 then
    perform dealertrack.audit(null, 'Rate limit OTP per nomor', 'otp', null, p_ip, dealertrack.mask(p_phone));
    return jsonb_build_object('ok', false, 'msg', 'MSG-04', 'wait', ceil(extract(epoch from v_first + interval '15 minutes' - now())));
  end if;
  select count(*), min(created_at) into v_n, v_first from dealertrack.otp_requests where ip = p_ip and created_at > now() - interval '1 hour';
  if v_n >= 10 then
    perform dealertrack.audit(null, 'Rate limit OTP per IP', 'otp', null, p_ip, null);
    return jsonb_build_object('ok', false, 'msg', 'MSG-04', 'wait', ceil(extract(epoch from v_first + interval '1 hour' - now())));
  end if;
  insert into dealertrack.otp_requests(phone_key, ip) values (v_pk, p_ip);
  update dealertrack.otp set invalidated_at = now() where phone_key = v_pk and used_at is null and invalidated_at is null;
  select * into v_u from dealertrack.users where hp = p_phone and aktif;
  v_sim := coalesce((select value from dealertrack.config where key = 'otp_simulation'), 'false') = 'true';
  v_code := null;
  if v_u.id is not null and (v_u.locked_until is null or v_u.locked_until < now()) then
    v_b := gen_random_bytes(4);
    v_code := lpad((((get_byte(v_b,0)::bigint << 24) | (get_byte(v_b,1) << 16) | (get_byte(v_b,2) << 8) | get_byte(v_b,3)) % 1000000)::text, 6, '0');
    insert into dealertrack.otp(user_id, phone_key, otp_hash, expires_at, ip)
      values (v_u.id, v_pk, dealertrack.hkey(v_code || ':' || v_pk), now() + interval '3 minutes', p_ip);
    perform dealertrack.audit(v_u.id, 'Minta OTP', 'otp', null, p_ip, dealertrack.mask(p_phone));
  else
    perform dealertrack.audit(null, 'Minta OTP (tidak terdaftar / nonaktif / terkunci, OTP tidak dibuat)', 'otp', null, p_ip, dealertrack.mask(p_phone));
  end if;
  return jsonb_build_object('ok', true, 'msg', 'MSG-01', 'sim_code', case when v_sim then v_code end, 'expires_in', 180);
end $$;

create or replace function public.dt_verify_otp(p_secret text, p_phone text, p_code text, p_ip text, p_ua text) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_pk text; v_u dealertrack.users; v_o dealertrack.otp; v_att int; v_streak int; v_tok text;
begin
  perform dealertrack.check_secret(p_secret);
  if p_phone is null or p_phone !~ '^08[0-9]{8,11}$' or p_code is null or p_code !~ '^[0-9]{6}$' then
    return jsonb_build_object('ok', false, 'msg', 'FORMAT');
  end if;
  v_pk := dealertrack.hkey(p_phone);
  select * into v_u from dealertrack.users where hp = p_phone and aktif;
  if v_u.id is null then
    perform dealertrack.audit(null, 'Login gagal', 'otp', null, p_ip, dealertrack.mask(p_phone) || ' – OTP tidak berlaku');
    return jsonb_build_object('ok', false, 'msg', 'MSG-03');
  end if;
  if v_u.locked_until is not null and v_u.locked_until > now() then
    return jsonb_build_object('ok', false, 'msg', 'MSG-05', 'until', v_u.locked_until);
  end if;
  select * into v_o from dealertrack.otp
   where phone_key = v_pk and used_at is null and invalidated_at is null and expires_at > now() and attempts < 5
   order by id desc limit 1 for update;
  if v_o.id is null then
    perform dealertrack.audit(v_u.id, 'Login gagal', 'otp', null, p_ip, dealertrack.mask(p_phone) || ' – OTP tidak berlaku');
    return jsonb_build_object('ok', false, 'msg', 'MSG-03');
  end if;
  update dealertrack.otp set attempts = attempts + 1 where id = v_o.id and attempts < 5 returning attempts into v_att;
  if v_att is null then return jsonb_build_object('ok', false, 'msg', 'MSG-03'); end if;
  if v_o.otp_hash <> dealertrack.hkey(p_code || ':' || v_pk) then
    perform dealertrack.audit(v_u.id, 'Login gagal', 'otp', null, p_ip, format('%s – OTP salah (%s/5)', dealertrack.mask(p_phone), v_att));
    if v_att >= 5 then
      update dealertrack.users set fail_streak = fail_streak + 1 where id = v_u.id returning fail_streak into v_streak;
      if v_streak >= 3 then
        update dealertrack.users set fail_streak = 0, locked_until = now() + interval '15 minutes' where id = v_u.id;
        perform dealertrack.audit(v_u.id, 'Nomor terkunci 15 menit', 'user', v_u.id::text, p_ip, dealertrack.mask(p_phone));
        return jsonb_build_object('ok', false, 'msg', 'MSG-05', 'until', now() + interval '15 minutes');
      end if;
      return jsonb_build_object('ok', false, 'msg', 'MSG-03', 'burned', true, 'streak', v_streak);
    end if;
    return jsonb_build_object('ok', false, 'msg', 'MSG-02', 'left', 5 - v_att);
  end if;
  update dealertrack.otp set used_at = now() where id = v_o.id and used_at is null;
  if not found then return jsonb_build_object('ok', false, 'msg', 'MSG-03'); end if;
  update dealertrack.users set fail_streak = 0, last_login = now() where id = v_u.id;
  v_tok := encode(gen_random_bytes(32), 'hex');
  insert into dealertrack.sessions(token_hash, user_id) values (encode(digest(v_tok, 'sha256'), 'hex'), v_u.id);
  insert into dealertrack.audit_logs(user_id, aksi, objek, ip, ua, detail) values (v_u.id, 'Login berhasil', 'session', p_ip, left(p_ua, 300), dealertrack.mask(p_phone));
  return jsonb_build_object('ok', true, 'token', v_tok, 'role', v_u.role);
end $$;

create or replace function public.dt_logout(p_secret text, p_token text, p_ip text, p_reason text) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_uid int;
begin
  perform dealertrack.check_secret(p_secret);
  update dealertrack.sessions set revoked_at = now()
   where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and revoked_at is null returning user_id into v_uid;
  if v_uid is not null then
    perform dealertrack.audit(v_uid, case when p_reason = 'idle' then 'Sesi habis (idle 30 menit)' else 'Logout' end, 'session', null, p_ip, null);
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.dt_me(p_secret text, p_token text) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_u dealertrack.users; v_d dealertrack.dealers; v_idle boolean;
begin
  perform dealertrack.check_secret(p_secret);
  begin
    v_u := dealertrack.auth(p_token);
  exception when sqlstate '28000' then
    select (s.last_seen < now() - interval '30 minutes') into v_idle from dealertrack.sessions s
     where s.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and s.revoked_at is null;
    return jsonb_build_object('ok', false, 'idle', coalesce(v_idle, false));
  end;
  select * into v_d from dealertrack.dealers where id = v_u.dealer_id;
  return jsonb_build_object('ok', true, 'user', jsonb_build_object(
    'id', v_u.id, 'nama', v_u.nama, 'role', v_u.role, 'dealer_id', v_u.dealer_id,
    'dealer_nama', v_d.nama, 'dealer_alamat', v_d.alamat, 'hp', dealertrack.mask(v_u.hp)));
end $$;

create or replace function public.dt_denied(p_secret text, p_token text, p_path text, p_ip text) returns jsonb
language plpgsql security definer set search_path = dealertrack, extensions, pg_catalog as $$
declare v_u dealertrack.users;
begin
  perform dealertrack.check_secret(p_secret);
  v_u := dealertrack.auth(p_token);
  perform dealertrack.audit(v_u.id, 'Akses ditolak', 'halaman', left(p_path, 200), p_ip, 'role ' || v_u.role);
  return jsonb_build_object('ok', true);
end $$;
