/*
# Booking history

The traveller desk can now delete a booking outright, and the desk's other
actions (confirm payment, flag payment, cancel, manual check-in) are worth a
trail. This table keeps that trail: one row per action, holding the booking as
it stood at the time, who did it, and when.

Rows survive the booking itself — there is deliberately no foreign key — so a
deleted booking is still auditable.

Reading the history is a Super Admin privilege. Sub admins may still write to it
(their actions must be recorded) but the select policy hides the aggregate view
from them.
*/

create table if not exists public.booking_history (
  id                uuid primary key default gen_random_uuid(),
  booking_id        uuid,
  booking_reference text,
  passenger_name    text,
  passenger_email   text,
  route             text,
  travel_date       date,
  total_amount      numeric,
  status            text,
  payment_method    text,
  payment_txid      text,
  seat_number       text,
  boarding_group    text,
  action            text not null check (action in ('confirmed', 'flagged', 'cancelled', 'checked_in', 'deleted')),
  note              text,
  actor_id          uuid,
  actor_name        text,
  actor_email       text,
  created_at        timestamptz not null default now()
);

create index if not exists booking_history_created_at_idx
  on public.booking_history (created_at desc);

alter table public.booking_history enable row level security;

grant select, insert on public.booking_history to authenticated;

drop policy if exists booking_history_super_read on public.booking_history;
create policy booking_history_super_read on public.booking_history
  for select using (public.is_super_admin());

drop policy if exists booking_history_admin_insert on public.booking_history;
create policy booking_history_admin_insert on public.booking_history
  for insert to authenticated with check (public.is_admin());
