-- Site settings, traveller management, payment methods and notifications.

create table if not exists public.site_settings (
  id            int primary key default 1 check (id = 1),
  site_name     text not null default 'Flyero',
  support_email text not null default 'support@flyero365.com',
  support_phone text not null default '+1 (800) 555-0142',
  logo_url      text not null default '/flyero-mark.png',
  tagline       text not null default 'Fly anywhere. Book in minutes.',
  updated_at    timestamptz not null default now()
);
insert into public.site_settings (id) values (1) on conflict (id) do nothing;

alter table public.site_settings enable row level security;
drop policy if exists site_settings_read on public.site_settings;
create policy site_settings_read on public.site_settings for select using (true);
drop policy if exists site_settings_write on public.site_settings;
create policy site_settings_write on public.site_settings for all
  using (public.is_super_admin()) with check (public.is_super_admin());
grant select on public.site_settings to anon, authenticated;
grant insert, update on public.site_settings to authenticated;

alter table public.profiles add column if not exists status text not null default 'active';
alter table public.profiles add column if not exists verification_status text not null default 'unverified';
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists suspended_reason text;

drop policy if exists profiles_admin_write on public.profiles;
create policy profiles_admin_write on public.profiles for all
  using (public.is_admin()) with check (public.is_admin());
grant delete on public.profiles to authenticated;

create table if not exists public.verification_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  document_type text not null default 'Passport',
  document_ref  text,
  document_path text,
  note          text,
  status        text not null default 'pending',
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz
);
alter table public.verification_requests enable row level security;
drop policy if exists verification_own on public.verification_requests;
create policy verification_own on public.verification_requests for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists verification_insert on public.verification_requests;
create policy verification_insert on public.verification_requests for insert
  to authenticated with check (user_id = auth.uid() or public.is_admin());
drop policy if exists verification_admin on public.verification_requests;
create policy verification_admin on public.verification_requests for update
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update on public.verification_requests to authenticated;

-- payment_methods already exists from the first build (id, label, kind, details, instructions, active).
insert into public.payment_methods (label, kind, details, instructions, active, sort_order) values
  ('Direct bank transfer', 'bank_transfer', 'Flyero Ltd · IBAN GB00 FLYE 0000 0000 0000 00', 'Send the exact fare and use your booking reference as the payment note.', true, 1),
  ('Bitcoin (BTC)',        'btc',           'Add your BTC wallet address in Admin > Payments', 'Send the exact equivalent to the wallet address shown.', true, 2),
  ('Tether (USDT)',        'usdt',          'Add your USDT (TRC-20) wallet address in Admin > Payments', 'Send USDT on the TRC-20 network.', true, 3),
  ('Ethereum (ETH)',       'eth',           'Add your ETH wallet address in Admin > Payments', 'Send ETH to the wallet address shown.', true, 4),
  ('Venmo',                'venmo',         '@flyero - set your Venmo handle in Admin > Payments', 'Send the fare to the Flyero Venmo handle.', true, 5),
  ('Chime',                'chime',         '$flyero - set your Chime tag in Admin > Payments', 'Send the fare to the Flyero Chime tag.', true, 6)
on conflict do nothing;

alter table public.payment_methods enable row level security;
drop policy if exists payment_methods_read on public.payment_methods;
create policy payment_methods_read on public.payment_methods for select using (true);
drop policy if exists payment_methods_admin_write on public.payment_methods;
create policy payment_methods_admin_write on public.payment_methods for all
  using (public.is_super_admin()) with check (public.is_super_admin());
grant select on public.payment_methods to anon, authenticated;
grant insert, update, delete on public.payment_methods to authenticated;

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  body       text not null,
  audience   text not null default 'all',
  created_by uuid,
  created_at timestamptz not null default now()
);
create table if not exists public.notification_targets (
  notification_id uuid not null references public.notifications (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  read_at         timestamptz,
  primary key (notification_id, user_id)
);
alter table public.notifications enable row level security;
alter table public.notification_targets enable row level security;
drop policy if exists notifications_admin on public.notifications;
create policy notifications_admin on public.notifications for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications for select
  using (audience = 'all' or exists (
    select 1 from public.notification_targets t
    where t.notification_id = id and t.user_id = auth.uid()
  ));
drop policy if exists notification_targets_read on public.notification_targets;
create policy notification_targets_read on public.notification_targets for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists notification_targets_admin on public.notification_targets;
create policy notification_targets_admin on public.notification_targets for all
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.notifications to authenticated;
grant select, insert, update, delete on public.notification_targets to authenticated;

alter table public.bookings add column if not exists payment_method text;
alter table public.bookings add column if not exists payment_status text not null default 'pending';

insert into storage.buckets (id, name, public)
values ('verification', 'verification', false)
on conflict (id) do nothing;

drop policy if exists verification_upload on storage.objects;
create policy verification_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'verification' and owner = auth.uid());
drop policy if exists verification_read on storage.objects;
create policy verification_read on storage.objects for select to authenticated
  using (bucket_id = 'verification' and (owner = auth.uid() or public.is_admin()));
