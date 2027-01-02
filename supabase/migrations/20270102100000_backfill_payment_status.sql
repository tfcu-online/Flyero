/*
# Bring existing bookings' payment status in line with their status

Until now the desk's Confirm Payment only wrote `bookings.status`, while the
public ticket reads `bookings.payment_status` through `verify_ticket`. Tickets
the admin had already confirmed therefore still said "unpaid".

The app now writes both together. This backfill repairs the rows that were
confirmed or flagged before that fix, without touching a payment that was
deliberately set to something else.
*/

update public.bookings
   set payment_status = 'paid'
 where status = 'confirmed'
   and coalesce(payment_status, '') in ('', 'pending', 'unpaid');

update public.bookings
   set payment_status = 'flagged'
 where status = 'rejected'
   and coalesce(payment_status, '') in ('', 'pending', 'unpaid');
