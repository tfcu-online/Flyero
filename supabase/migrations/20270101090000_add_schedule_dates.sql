/*
# Flight schedule dates

The inventory form now records a departure date beside the departure time and
an arrival date beside the arrival time, and the booking editor can pin the
arrival date a traveller was promised.

1. `flights.departure_date` / `flights.arrival_date`: the scheduled dates shown
   in Admin > Flight inventory. Nullable, because older simulated routes only
   ever stored clock times.
2. `bookings.arrival_date`: optional override for the landing date printed on
   the e-ticket and boarding pass. When it is null both documents keep deriving
   the date from the travel date, the times and any stopover.

Every column is nullable with no default, so running this against a populated
database changes nothing that is already displayed.
*/

ALTER TABLE public.flights
  ADD COLUMN IF NOT EXISTS departure_date date;

ALTER TABLE public.flights
  ADD COLUMN IF NOT EXISTS arrival_date date;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS arrival_date date;
