-- Gift cards replace mobile money, and the card photo lives in a private bucket.

alter table public.bookings
  add column if not exists payment_proof_path text;

delete from public.payment_methods where kind = 'mobile_money';

insert into public.payment_methods (label, kind, details, instructions, active, sort_order)
select * from (values
  ('Flyero gift card', 'gift_flyero', 'E-code or physical card · any value', 'Upload a photo or screenshot of the card, add the receipt if you have one, then type the code exactly as printed.', true, 3),
  ('Razer Gold', 'gift_razer_gold', 'E-code or physical card · any value', 'Upload a photo or screenshot of the card, add the receipt if you have one, then type the code exactly as printed.', true, 4),
  ('Steam', 'gift_steam', 'E-code or physical card · any value', 'Upload a photo or screenshot of the card, add the receipt if you have one, then type the code exactly as printed.', true, 5),
  ('Apple', 'gift_apple', 'E-code or physical card · any value', 'Upload a photo or screenshot of the card, add the receipt if you have one, then type the code exactly as printed.', true, 6),
  ('Visa', 'gift_visa', 'E-code or physical card · any value', 'Upload a photo or screenshot of the card, add the receipt if you have one, then type the code exactly as printed.', true, 7)
) as v(label, kind, details, instructions, active, sort_order)
where not exists (
  select 1 from public.payment_methods p where p.kind = v.kind
);

-- Private bucket: travellers upload, only signed-in staff can read a link.
insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', false)
on conflict (id) do update set public = false;

drop policy if exists payment_proofs_upload on storage.objects;
create policy payment_proofs_upload on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'payment-proofs');

drop policy if exists payment_proofs_read on storage.objects;
create policy payment_proofs_read on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-proofs');
