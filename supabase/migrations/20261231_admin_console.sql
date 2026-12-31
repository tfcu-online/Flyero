-- Admin console: roles, permissions, TOTP two-factor, RLS rewiring.

create table if not exists public.admin_users (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  full_name    text,
  admin_role   text not null default 'sub' check (admin_role in ('super', 'sub')),
  title        text not null default 'Administrator',
  permissions  text[] not null default array['flights', 'bookings'],
  totp_secret  text,
  totp_enabled boolean not null default false,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  created_by   uuid
);

alter table public.admin_users enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = auth.uid() and a.active
  );
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = auth.uid() and a.active and a.admin_role = 'super'
  );
$$;

drop policy if exists admin_users_read on public.admin_users;
create policy admin_users_read on public.admin_users
  for select using (user_id = auth.uid() or public.is_super_admin());

drop policy if exists admin_users_write on public.admin_users;
create policy admin_users_write on public.admin_users
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- Base32 decoder, needed to check authenticator codes.
create or replace function public.base32_decode(encoded text) returns bytea
language plpgsql immutable as $$
declare
  alphabet text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  bits text := '';
  cleaned text := upper(replace(encoded, '=', ''));
  i int;
  out bytea := '\x'::bytea;
begin
  for i in 1..length(cleaned) loop
    bits := bits || (position(substr(cleaned, i, 1) in alphabet) - 1)::bit(5)::text;
  end loop;
  for i in 0..(length(bits) / 8 - 1) loop
    out := out || set_byte('\x00'::bytea, 0, substr(bits, i * 8 + 1, 8)::bit(8)::int);
  end loop;
  return out;
end $$;

-- Creates (or rotates) the authenticator secret for the signed-in admin.
-- Re-uses a pending secret so re-opening the gate does not invalidate a scanned QR code.
create or replace function public.create_admin_totp(force_new boolean default false) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  alphabet text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  existing text;
  raw bytea;
  secret text := '';
  i int;
  buffer int := 0;
  bits int := 0;
begin
  if not public.is_admin() then
    raise exception 'not an administrator';
  end if;
  if not force_new then
    select totp_secret into existing
      from public.admin_users
     where user_id = auth.uid() and totp_secret is not null and totp_enabled = false;
    if existing is not null then
      return existing;
    end if;
  end if;
  raw := gen_random_bytes(20);
  for i in 0..19 loop
    buffer := (buffer << 8) | get_byte(raw, i);
    bits := bits + 8;
    while bits >= 5 loop
      secret := secret || substr(alphabet, ((buffer >> (bits - 5)) & 31) + 1, 1);
      bits := bits - 5;
    end loop;
  end loop;
  update public.admin_users
     set totp_secret = secret, totp_enabled = false
   where user_id = auth.uid();
  return secret;
end $$;

create or replace function public.verify_admin_totp(code text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  secret text;
  time_step bigint := floor(extract(epoch from now()) / 30)::bigint;
  candidate bigint;
  digest bytea;
  byte_offset int;
  bin_value int;
  expected text;
  drift int;
begin
  select totp_secret into secret
    from public.admin_users
   where user_id = auth.uid() and active;
  if secret is null or length(trim(code)) <> 6 then
    return false;
  end if;

  for drift in -1..1 loop
    candidate := time_step + drift;
    digest := hmac(int8send(candidate), public.base32_decode(secret), 'sha1');
    byte_offset := get_byte(digest, 19) & 15;
    bin_value := ((get_byte(digest, byte_offset) & 127) << 24)
               | (get_byte(digest, byte_offset + 1) << 16)
               | (get_byte(digest, byte_offset + 2) << 8)
               | get_byte(digest, byte_offset + 3);
    expected := lpad((bin_value % 1000000)::text, 6, '0');
    if expected = trim(code) then
      update public.admin_users set totp_enabled = true where user_id = auth.uid();
      return true;
    end if;
  end loop;

  return false;
end $$;

grant execute on function public.is_admin(), public.is_super_admin(),
  public.create_admin_totp(boolean), public.verify_admin_totp(text) to authenticated;

-- Admin checks now come from admin_users rather than the JWT claim, so a super
-- admin can promote teammates from the console without a service-role key.
drop policy if exists public_read_flights on public.flights;
create policy public_read_flights on public.flights
  for select using ((active and approved) or public.is_admin());
drop policy if exists public_update_flights on public.flights;
create policy public_update_flights on public.flights
  for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists public_delete_flights on public.flights;
create policy public_delete_flights on public.flights
  for delete using (public.is_admin());

drop policy if exists public_read_bookings on public.bookings;
create policy public_read_bookings on public.bookings
  for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists public_update_bookings on public.bookings;
create policy public_update_bookings on public.bookings
  for update using (user_id = auth.uid() or public.is_admin());
drop policy if exists public_delete_bookings on public.bookings;
create policy public_delete_bookings on public.bookings
  for delete using (public.is_admin());

drop policy if exists payments_owner_read on public.payments;
create policy payments_owner_read on public.payments
  for select using (
    exists (select 1 from public.bookings b where b.id = payments.booking_id and b.user_id = auth.uid())
    or public.is_admin()
  );
drop policy if exists payments_admin_update on public.payments;
create policy payments_admin_update on public.payments
  for update using (public.is_admin());

drop policy if exists notifications_admin_write on public.notifications;
create policy notifications_admin_write on public.notifications
  for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications
  for select using ((active and (audience = 'all' or user_id = auth.uid())) or public.is_admin());

drop policy if exists payment_methods_admin_write on public.payment_methods;
create policy payment_methods_admin_write on public.payment_methods
  for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists payment_methods_read on public.payment_methods;
create policy payment_methods_read on public.payment_methods
  for select using (active or public.is_admin());
