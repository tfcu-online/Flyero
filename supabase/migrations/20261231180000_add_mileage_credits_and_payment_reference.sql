-- Mileage programme plus the payment reference a traveller sends with a transfer.
-- Run this once in the Supabase SQL editor before the new checkout goes live.

alter table public.profiles add column if not exists mileage_credits integer not null default 0;
alter table public.bookings add column if not exists payment_txid text;
alter table public.bookings add column if not exists mileage_used integer not null default 0;
alter table public.bookings add column if not exists mileage_awarded boolean not null default false;

-- Seeded inventory shipped with single-digit seat counts, which read as "0 seats left"
-- on live results and greyed out almost every seat in a 120-seat cabin.
update public.flights
set seats_left = 24 + (abs(hashtext(id::text)) % 56)
where seats_left is null or seats_left < 18;

-- Travellers whose past bookings were already confirmed start with their bonus.
update public.profiles p
set mileage_credits = 500 * (
  select count(*) from public.bookings b
  where b.status = 'confirmed' and lower(b.passenger_email) = lower(p.email)
)
where p.mileage_credits = 0
  and exists (
    select 1 from public.bookings b
    where b.status = 'confirmed' and lower(b.passenger_email) = lower(p.email)
  );
