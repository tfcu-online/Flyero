/*
# Flight numbers, and the ticket number on a verification

The QR code on every ticket is now built from one identity: the booking reference, the flight number
and the ticket number (`src/lib/ticket.ts`). Scanning it opens the verification page, which should
print the same ticket number the e-ticket prints, so the two cannot disagree.

`flights.flight_number` holds the airline's number (`DL 4821`). The app derives a stable stand-in when
a flight has none, so a document issued before this column existed still shows the same number on
every copy.
*/

alter table public.flights
  add column if not exists flight_number text;

-- The OUT columns change, so the function is replaced rather than patched in place.
drop function if exists public.verify_ticket(text);

create function public.verify_ticket(p_ref text)
returns table (
  reference text,
  passenger_name text,
  passenger_gender text,
  travel_date date,
  passengers integer,
  seat_number text,
  boarding_group text,
  status text,
  payment_status text,
  total_amount numeric,
  origin_city text,
  origin_code text,
  destination_city text,
  destination_code text,
  destination_country text,
  airline text,
  departure_time text,
  arrival_time text,
  duration text,
  stopover_cities text,
  ticket_number text,
  flight_number text
)
language sql
security definer
set search_path = public
as $$
  select
    b.booking_reference,
    b.passenger_name,
    b.passenger_gender,
    b.travel_date,
    b.passengers,
    b.seat_number,
    b.boarding_group,
    b.status,
    b.payment_status,
    b.total_amount,
    f.origin_city,
    f.origin_code,
    f.destination_city,
    f.destination_code,
    f.destination_country,
    f.airline,
    f.departure_time,
    f.arrival_time,
    f.duration,
    f.stopover_cities,
    b.ticket_number,
    f.flight_number
  from public.bookings b
  left join public.flights f on f.id = b.flight_id
  where upper(b.booking_reference) = upper(p_ref)
  limit 1;
$$;
