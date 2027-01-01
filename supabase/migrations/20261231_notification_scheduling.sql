-- Lets an admin move a notification's send time forward or back from the console.
alter table public.notifications
  add column if not exists scheduled_at timestamptz,
  add column if not exists sent_at timestamptz;
