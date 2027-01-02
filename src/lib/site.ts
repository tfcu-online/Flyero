import { supabase } from '@/lib/supabase';

export type SiteSettings = {
  id: number;
  site_name: string;
  support_email: string;
  support_phone: string;
  logo_url: string;
  tagline: string;
};

export const DEFAULT_SITE: SiteSettings = {
  id: 1,
  site_name: 'Flyero',
  support_email: 'support@flyero365.com',
  support_phone: '+1 (800) 555-0142',
  logo_url: '/flyero-mark.png',
  tagline: 'Fly anywhere. Book in minutes.',
};

export async function fetchSiteSettings(): Promise<SiteSettings> {
  const { data } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle();
  return { ...DEFAULT_SITE, ...(data ?? {}) } as SiteSettings;
}

export async function saveSiteSettings(patch: Partial<SiteSettings>): Promise<string | null> {
  const { error } = await supabase
    .from('site_settings')
    .upsert({ id: 1, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  return error?.message ?? null;
}

export type PaymentMethod = {
  id: string;
  label: string;
  kind: string;
  details: string;
  instructions: string;
  active: boolean;
  sort_order: number;
  speed?: string | null;
  speed_rank?: number | null;
};

const CRYPTO_KINDS = ['btc', 'usdt', 'eth', 'crypto', 'bitcoin', 'usdc', 'sol'];
export const GIFT_KINDS = ['gift_card', 'gift_flyero', 'gift_razer_gold', 'gift_steam', 'gift_apple', 'gift_visa'];
export const isGiftCardKind = (kind?: string | null) => GIFT_KINDS.includes((kind ?? '').toLowerCase());

export function paymentSpeed(method: PaymentMethod): { label: string; tone: 'fastest' | 'fast' | 'slow' } {
  const kind = (method.kind ?? '').toLowerCase();
  const stored = (method.speed ?? '').trim();
  if (stored) {
    const tone = /fastest/i.test(stored) ? 'fastest' : /fast|instant|same day/i.test(stored) ? 'fast' : 'slow';
    return { label: stored, tone };
  }
  if (CRYPTO_KINDS.includes(kind)) return { label: 'Fastest', tone: 'fastest' };
  if (GIFT_KINDS.includes(kind)) return { label: 'Under 2 min', tone: 'fastest' };
  if (kind === 'bank_transfer') return { label: 'Up to 3 days', tone: 'slow' };
  return { label: 'Fast', tone: 'fast' };
}

export async function sendBookingEmail(booking: {
  email: string | null;
  name: string;
  reference: string;
  origin?: string;
  destination?: string;
  travelDate?: string;
  seat?: string;
  total?: string;
  note?: string;
}): Promise<string | null> {
  if (!booking.email) return 'This booking has no email address.';
  const { error } = await supabase.functions.invoke('send-booking-email', {
    body: {
      email: booking.email,
      name: booking.name,
      reference: booking.reference,
      ticketNumber: booking.reference,
      origin: booking.origin,
      destination: booking.destination,
      travelDate: booking.travelDate,
      seat: booking.seat,
      total: booking.total,
      note: booking.note ?? 'Your e-ticket is attached to this booking and ready to download from your account.',
    },
  });
  return error?.message ?? null;
}

export async function listPaymentMethods(): Promise<PaymentMethod[]> {
  const { data } = await supabase.from('payment_methods').select('*').order('sort_order');
  return (data as PaymentMethod[]) ?? [];
}

export async function savePaymentMethod(id: string, patch: Partial<PaymentMethod>): Promise<string | null> {
  const { error } = await supabase.from('payment_methods').update(patch).eq('id', id);
  return error?.message ?? null;
}

export type Traveller = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  status: string;
  verification_status: string;
  created_at: string | null;
  mileage_credits?: number | null;
};

export async function listTravellers(): Promise<Traveller[]> {
  const columns = 'id, email, full_name, phone, status, verification_status, created_at';
  const withMileage = await supabase
    .from('profiles')
    .select(`${columns}, mileage_credits`)
    .order('created_at', { ascending: false });
  if (!withMileage.error) return (withMileage.data as Traveller[]) ?? [];
  const { data } = await supabase.from('profiles').select(columns).order('created_at', { ascending: false });
  return (data as Traveller[]) ?? [];
}

/** Mileage credits a traveller has banked. Missing column reads as zero. */
export async function getMileageCredits(userId: string): Promise<number> {
  const { data, error } = await supabase.from('profiles').select('mileage_credits').eq('id', userId).maybeSingle();
  if (error) return 0;
  return Math.max(0, Number((data as { mileage_credits?: number } | null)?.mileage_credits ?? 0));
}

export async function setMileageCredits(userId: string, credits: number): Promise<string | null> {
  const { error } = await supabase
    .from('profiles')
    .update({ mileage_credits: Math.max(0, Math.round(credits)) })
    .eq('id', userId);
  return error?.message ?? null;
}

export async function addMileageByEmail(email: string, delta: number): Promise<string | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, mileage_credits')
    .ilike('email', email)
    .maybeSingle();
  if (error || !data) return error?.message ?? 'Traveller not found';
  const current = Number((data as { mileage_credits?: number }).mileage_credits ?? 0);
  return setMileageCredits(String((data as { id: string }).id), current + delta);
}

export async function setTravellerStatus(id: string, status: string, reason?: string): Promise<string | null> {
  const { error } = await supabase
    .from('profiles')
    .update({ status, suspended_reason: status === 'suspended' ? reason ?? null : null })
    .eq('id', id);
  return error?.message ?? null;
}

export async function setTravellerVerified(id: string, verified: boolean): Promise<string | null> {
  const { error } = await supabase
    .from('profiles')
    .update({ verification_status: verified ? 'verified' : 'unverified' })
    .eq('id', id);
  return error?.message ?? null;
}

export async function removeTraveller(id: string): Promise<string | null> {
  // Accounts are archived rather than erased so booking history and tickets stay intact.
  return setTravellerStatus(id, 'deleted');
}

export type VerificationRequest = {
  id: string;
  user_id: string;
  document_type: string;
  document_ref: string | null;
  document_path: string | null;
  note: string | null;
  status: string;
  created_at: string;
  profiles?: { email: string | null; full_name: string | null } | null;
};

export async function listVerificationRequests(): Promise<VerificationRequest[]> {
  const { data } = await supabase
    .from('verification_requests')
    .select('*')
    .order('created_at', { ascending: false });
  return (data as VerificationRequest[]) ?? [];
}

export async function submitVerification(input: {
  userId: string;
  documentType: string;
  documentRef: string;
  note: string;
  file?: File | null;
}): Promise<string | null> {
  let documentPath: string | null = null;
  if (input.file) {
    const path = `${input.userId}/${Date.now()}-${input.file.name.replace(/[^\w.-]/g, '_')}`;
    const { error: uploadError } = await supabase.storage.from('verification').upload(path, input.file, { upsert: true });
    if (!uploadError) documentPath = path;
  }
  const { error } = await supabase.from('verification_requests').insert({
    user_id: input.userId,
    document_type: input.documentType,
    document_ref: input.documentRef,
    note: input.note,
    document_path: documentPath,
  });
  if (error) return error.message;
  await supabase.from('profiles').update({ verification_status: 'pending' }).eq('id', input.userId);
  return null;
}

export async function reviewVerification(request: VerificationRequest, approve: boolean): Promise<string | null> {
  const { error } = await supabase
    .from('verification_requests')
    .update({ status: approve ? 'approved' : 'rejected', reviewed_at: new Date().toISOString() })
    .eq('id', request.id);
  if (error) return error.message;
  return setTravellerVerified(request.user_id, approve);
}

export async function verificationFileUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from('verification').createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  audience: string;
  created_at: string;
  scheduled_at?: string | null;
  sent_at?: string | null;
};

export async function listAllNotifications(): Promise<AppNotification[]> {
  const { data } = await supabase.from('notifications').select('*').order('created_at', { ascending: false });
  return (data as AppNotification[]) ?? [];
}

export async function sendNotification(input: {
  title: string;
  body: string;
  audience: 'all' | 'selected';
  userIds: string[];
  createdBy?: string;
}): Promise<string | null> {
  const { data, error } = await supabase
    .from('notifications')
    .insert({ title: input.title, body: input.body, audience: input.audience, created_by: input.createdBy ?? null })
    .select()
    .maybeSingle();
  if (error) return error.message;
  if (input.audience === 'selected' && data) {
    const rows = input.userIds.map((userId) => ({ notification_id: (data as AppNotification).id, user_id: userId }));
    if (rows.length) {
      const { error: targetError } = await supabase.from('notification_targets').insert(rows);
      if (targetError) return targetError.message;
    }
  }
  return null;
}

/** True when the database has the scheduling columns the editor can use. */
export async function notificationsSupportScheduling(): Promise<boolean> {
  const { error } = await supabase.from('notifications').select('scheduled_at, sent_at').limit(1);
  return !error;
}

export async function updateNotification(
  id: string,
  patch: { title: string; body: string; audience: string; scheduledAt?: string | null; scheduled: boolean },
): Promise<string | null> {
  const base = { title: patch.title, body: patch.body, audience: patch.audience };
  const full = patch.scheduled
    ? { ...base, scheduled_at: patch.scheduledAt ?? null, sent_at: null }
    : { ...base, scheduled_at: null, sent_at: new Date().toISOString() };
  const { error } = await supabase.from('notifications').update(full).eq('id', id);
  if (!error) return null;
  // Older databases have no scheduling columns; keep the text edits rather than failing the save.
  const { error: fallback } = await supabase.from('notifications').update(base).eq('id', id);
  return fallback?.message ?? (patch.scheduled ? 'Saved the text, but this database cannot store a send date yet.' : null);
}

export async function deleteNotification(id: string): Promise<string | null> {
  const { error } = await supabase.from('notifications').delete().eq('id', id);
  return error?.message ?? null;
}

export async function listMyNotifications(): Promise<AppNotification[]> {
  // Row level security already limits this to broadcasts plus notifications aimed at the caller.
  const { data } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(20);
  return (data as AppNotification[]) ?? [];
}

/** What the traveller desk records about a booking. */
export type BookingActivity = 'confirmed' | 'flagged' | 'cancelled' | 'checked_in' | 'deleted';

export type BookingHistoryEntry = {
  id: string;
  booking_reference: string | null;
  passenger_name: string | null;
  passenger_email: string | null;
  route: string | null;
  travel_date: string | null;
  total_amount: number | string | null;
  status: string | null;
  payment_method: string | null;
  action: BookingActivity;
  note: string | null;
  actor_name: string | null;
  actor_email: string | null;
  created_at: string;
};

type HistoryBooking = {
  id: string;
  booking_reference: string;
  passenger_name: string;
  passenger_email: string;
  travel_date: string;
  status: string;
  total_amount?: number | string | null;
  payment_method?: string | null;
  payment_txid?: string | null;
  seat_number?: string | null;
  boarding_group?: string | null;
  flights?: { origin_city: string; destination_city: string } | null;
};

/**
 * Writes one line of desk history. Call it before the booking is changed or removed — the row is the
 * only copy left once a booking is deleted.
 */
export async function logBookingActivity(input: {
  booking: HistoryBooking;
  action: BookingActivity;
  actor: { id?: string | null; name?: string | null; email?: string | null };
  note?: string;
}): Promise<string | null> {
  const { booking, action, actor, note } = input;
  const { error } = await supabase.from('booking_history').insert({
    booking_id: booking.id,
    booking_reference: booking.booking_reference,
    passenger_name: booking.passenger_name,
    passenger_email: booking.passenger_email,
    route: booking.flights ? `${booking.flights.origin_city} → ${booking.flights.destination_city}` : null,
    travel_date: booking.travel_date || null,
    total_amount: booking.total_amount ?? null,
    status: booking.status,
    payment_method: booking.payment_method ?? null,
    payment_txid: booking.payment_txid ?? null,
    seat_number: booking.seat_number ?? null,
    boarding_group: booking.boarding_group ?? null,
    action,
    note: note ?? null,
    actor_id: actor.id ?? null,
    actor_name: actor.name ?? null,
    actor_email: actor.email ?? null,
  });
  return error?.message ?? null;
}

/** The aggregate desk history. The select policy answers only for a Super Admin. */
export async function listBookingHistory(limit = 200): Promise<BookingHistoryEntry[]> {
  const { data, error } = await supabase
    .from('booking_history')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data as BookingHistoryEntry[];
}

/** Tells one traveller their payment could not be confirmed, and how to put it right. */
export async function notifyBookingFlagged(input: {
  userId: string;
  reference: string;
  route: string;
  travelDate: string;
  createdBy?: string | null;
}): Promise<string | null> {
  const { error } = await supabase.from('notifications').insert({
    title: 'Problem with your payment — try again or chat to support',
    body:
      `We could not confirm the payment for ${input.route} on ${input.travelDate} (REF ${input.reference}). ` +
      'Check the amount and the reference you sent, then try again from your booking, or contact support through the live chat and we will sort it out with you.',
    audience: 'selected',
    user_id: input.userId,
    severity: 'error',
    created_by: input.createdBy ?? null,
  });
  return error?.message ?? null;
}

/** A notification aimed at one traveller, with that traveller's read / dismissed state. */
export type TravellerNotice = {
  id: string;
  title: string;
  body: string;
  severity: string;
  created_at: string;
  read: boolean;
  dismissed: boolean;
};

/**
 * Notifications addressed to one traveller — the messages the bell and the header banner show.
 * Broadcasts stay in the profile inbox; only messages aimed at this account belong here.
 */
export async function listTravellerNotices(userId: string): Promise<TravellerNotice[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, title, body, severity, created_at')
    .eq('user_id', userId)
    .eq('active', true)
    .order('created_at', { ascending: false })
    .limit(10);
  if (error || !data) return [];
  const items = data as Array<Omit<TravellerNotice, 'read' | 'dismissed'>>;
  if (items.length === 0) return [];
  const { data: reads } = await supabase
    .from('notification_reads')
    .select('notification_id, read_at, dismissed_at')
    .eq('user_id', userId)
    .in('notification_id', items.map((item) => item.id));
  const seen = new Map(
    ((reads ?? []) as Array<{ notification_id: string; read_at: string | null; dismissed_at: string | null }>).map(
      (row) => [row.notification_id, row],
    ),
  );
  return items.map((item) => ({
    ...item,
    read: Boolean(seen.get(item.id)?.read_at),
    dismissed: Boolean(seen.get(item.id)?.dismissed_at),
  }));
}

/** Marks a notice read, or read and dismissed so the banner stops coming back. */
export async function markNotice(userId: string, notificationId: string, dismiss: boolean): Promise<void> {
  const now = new Date().toISOString();
  await supabase
    .from('notification_reads')
    .upsert(
      {
        notification_id: notificationId,
        user_id: userId,
        read_at: now,
        ...(dismiss ? { dismissed_at: now } : {}),
      },
      { onConflict: 'notification_id,user_id' },
    );
}

/** Tells one traveller their booking cleared, so they can check in and collect the pass. */
export async function notifyBookingConfirmed(input: {
  userId: string;
  reference: string;
  route: string;
  travelDate: string;
  createdBy?: string | null;
}): Promise<string | null> {
  const { error } = await supabase.from('notifications').insert({
    title: 'Payment confirmed — check in and download your boarding pass',
    body:
      `Your flight ${input.route} on ${input.travelDate} (REF ${input.reference}) is confirmed and your payment has been approved. ` +
      'You can now check in online, then view and download your boarding pass from the menu section of your profile for a seamless experience.',
    audience: 'selected',
    user_id: input.userId,
    severity: 'success',
    created_by: input.createdBy ?? null,
  });
  return error?.message ?? null;
}

const PROOF_BUCKET = 'payment-proofs';

/** Stores a gift card photo in the private bucket and returns its path. */
export async function uploadPaymentProof(file: File, reference: string): Promise<string | null> {
  const extension = (file.name.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${reference}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${extension}`;
  const { error } = await supabase.storage
    .from(PROOF_BUCKET)
    .upload(path, file, { contentType: file.type || 'image/jpeg', upsert: false });
  return error ? null : path;
}

export async function paymentProofUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from(PROOF_BUCKET).createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}
