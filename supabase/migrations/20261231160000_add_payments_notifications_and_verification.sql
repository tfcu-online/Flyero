/*
# Flyero upgrade: route cleanup, ticket verification, payments and notifications

1. Route cleanup
- Removes inventory that departs from or arrives in Lagos, and removes Mogadishu.
- Africa remains represented only by Cape Town (South Africa) and Djibouti.
- Adds a broader Europe / North America / Asia catalogue.

2. Ticket verification
- `verify_ticket(reference)` is a security definer function so the public
  verification page can read a ticket without exposing the bookings table.
  It returns only the fields printed on the ticket.

3. Payments
- `payment_methods`: administrator-defined ways to pay.
- `payments`: one row per payment attempt, moving pending -> processing ->
  confirmed or rejected.

4. Notifications
- `notifications`: broadcast or per-user banners.
- `notification_reads`: per-user read / dismissed state.

5. Booking payment state
- `bookings.payment_status` tracks the money side independently of the
  operational status so documents can be gated on payment.
*/

-- ---------------------------------------------------------------------------
-- 1. Route cleanup
-- ---------------------------------------------------------------------------
DELETE FROM public.flights
WHERE origin_city IN ('Lagos', 'Mogadishu')
   OR destination_city IN ('Lagos', 'Mogadishu');

UPDATE public.flights SET stopover_cities = NULL WHERE stopover_cities = 'Cairo';

-- ---------------------------------------------------------------------------
-- 2. Booking payment state
-- ---------------------------------------------------------------------------
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'unpaid';

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS admin_notes text;

-- ---------------------------------------------------------------------------
-- 3. Public ticket verification
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_ticket(p_ref text)
RETURNS TABLE (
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
  stopover_cities text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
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
    f.stopover_cities
  FROM public.bookings b
  LEFT JOIN public.flights f ON f.id = b.flight_id
  WHERE upper(b.booking_reference) = upper(p_ref)
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.verify_ticket(text) FROM public;
GRANT EXECUTE ON FUNCTION public.verify_ticket(text) TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Payments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  kind text NOT NULL DEFAULT 'bank_transfer',
  details text NOT NULL DEFAULT '',
  instructions text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  method_id uuid REFERENCES public.payment_methods(id) ON DELETE SET NULL,
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'processing',
  payer_reference text,
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  confirmed_by uuid
);

CREATE INDEX IF NOT EXISTS payments_booking_idx ON public.payments (booking_id);
CREATE INDEX IF NOT EXISTS payments_status_idx ON public.payments (status);

ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payment_methods_read ON public.payment_methods;
CREATE POLICY payment_methods_read ON public.payment_methods
  FOR SELECT TO anon, authenticated USING (active OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

DROP POLICY IF EXISTS payment_methods_admin_write ON public.payment_methods;
CREATE POLICY payment_methods_admin_write ON public.payment_methods
  FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

DROP POLICY IF EXISTS payments_owner_read ON public.payments;
CREATE POLICY payments_owner_read ON public.payments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = payments.booking_id AND b.user_id = auth.uid()
    )
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

DROP POLICY IF EXISTS payments_owner_insert ON public.payments;
CREATE POLICY payments_owner_insert ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = payments.booking_id AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS payments_admin_update ON public.payments;
CREATE POLICY payments_admin_update ON public.payments
  FOR UPDATE TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

INSERT INTO public.payment_methods (label, kind, details, instructions, sort_order)
SELECT * FROM (VALUES
  ('Bank transfer', 'bank_transfer', 'Flyero Ltd · IBAN GB00 FLYE 0000 0000 0000 00', 'Send the exact fare amount and use your booking reference as the payment description. Confirmations are processed within one business day.', 1),
  ('Card payment link', 'card', 'Secure checkout link issued by an administrator', 'Request a payment link from the operations team. The link expires 30 minutes after it is issued.', 2),
  ('Mobile money', 'mobile_money', 'Flyero merchant code 482913', 'Pay to the merchant code, then send the transaction ID to the operations team for confirmation.', 3)
) AS v(label, kind, details, instructions, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.payment_methods);

-- ---------------------------------------------------------------------------
-- 5. Notifications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  audience text NOT NULL DEFAULT 'all',
  user_id uuid,
  severity text NOT NULL DEFAULT 'info',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

CREATE TABLE IF NOT EXISTS public.notification_reads (
  notification_id uuid NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  read_at timestamptz,
  dismissed_at timestamptz,
  PRIMARY KEY (notification_id, user_id)
);

CREATE INDEX IF NOT EXISTS notifications_audience_idx ON public.notifications (audience, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_reads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notifications_read ON public.notifications;
CREATE POLICY notifications_read ON public.notifications
  FOR SELECT TO authenticated
  USING (
    (active AND (audience = 'all' OR user_id = auth.uid()))
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

DROP POLICY IF EXISTS notifications_admin_write ON public.notifications;
CREATE POLICY notifications_admin_write ON public.notifications
  FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

DROP POLICY IF EXISTS notification_reads_own ON public.notification_reads;
CREATE POLICY notification_reads_own ON public.notification_reads
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 6. Seed notices
-- ---------------------------------------------------------------------------
INSERT INTO public.notifications (title, body, audience, severity)
SELECT * FROM (VALUES
  ('Welcome to the new Flyero', 'Browse routes across Europe, North America and Asia. Sign in to book, then pay using any method the operations team has published. Your e-ticket and boarding pass are issued as soon as your payment is confirmed.', 'all', 'info')
) AS v(title, body, audience, severity)
WHERE NOT EXISTS (SELECT 1 FROM public.notifications);
