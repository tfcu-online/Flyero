import { useEffect, useState, type FormEvent } from 'react';
import { BadgeCheck, Bell, Check, FileText, ShieldCheck, Upload } from 'lucide-react';
import { listMyNotifications, submitVerification, type AppNotification } from '@/lib/site';
import { supabase } from '@/lib/supabase';

export function VerificationCard({ userId }: { userId: string }) {
  const [status, setStatus] = useState('unverified');
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.from('profiles').select('verification_status').eq('id', userId).maybeSingle()
      .then(({ data }) => setStatus((data as { verification_status?: string } | null)?.verification_status ?? 'unverified'));
  }, [userId]);

  if (status === 'verified') {
    return (
      <div className="verify-card verified">
        <BadgeCheck size={20} />
        <div><strong>Account verified</strong><small>Your identity is confirmed. Check-in and ticketing run without extra checks.</small></div>
      </div>
    );
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const error = await submitVerification({
      userId,
      documentType: String(form.get('document_type') ?? 'Passport'),
      documentRef: String(form.get('document_ref') ?? ''),
      note: String(form.get('note') ?? ''),
      file: (form.get('document') as File | null) ?? null,
    });
    setBusy(false);
    if (error) { setMessage(error); return; }
    setStatus('pending');
    setOpen(false);
    setMessage('Documents received. Our team reviews them within one business day.');
  };

  return (
    <div className="verify-card">
      <ShieldCheck size={20} />
      <div>
        <strong>{status === 'pending' ? 'Verification in review' : 'Verify your account'}</strong>
        <small>
          {status === 'pending'
            ? 'Your documents are with our team. You will be notified once the check is complete.'
            : 'Add a passport or ID so we can confirm your identity before your flight.'}
        </small>
        {status !== 'pending' && (
          <button className="outline-button small-button" onClick={() => setOpen((value) => !value)}>
            <FileText size={15} /> {open ? 'Close' : 'Submit documents'}
          </button>
        )}
        {open && (
          <form className="verify-form" onSubmit={submit}>
            <label>Document type
              <select name="document_type" defaultValue="Passport">
                <option>Passport</option>
                <option>National ID</option>
                <option>Driver licence</option>
              </select>
            </label>
            <label>Document number<input name="document_ref" placeholder="A01234567" required /></label>
            <label className="wide-field">Upload a photo<input name="document" type="file" accept="image/*,.pdf" /></label>
            <label className="wide-field">Anything we should know?<input name="note" placeholder="Optional" /></label>
            <button className="primary-button small-button" type="submit" disabled={busy}>
              <Upload size={15} /> {busy ? 'Sending…' : 'Send for verification'}
            </button>
          </form>
        )}
        {message && <small className="verify-message"><Check size={14} /> {message}</small>}
      </div>
    </div>
  );
}

export function NotificationInbox({ userId }: { userId: string }) {
  const [items, setItems] = useState<AppNotification[]>([]);

  useEffect(() => {
    void listMyNotifications(userId).then(setItems);
  }, [userId]);

  if (items.length === 0) return null;

  return (
    <div className="inbox">
      <div className="inbox-head"><Bell size={17} /> Notifications</div>
      {items.slice(0, 5).map((item) => (
        <div className="inbox-row" key={item.id}>
          <strong>{item.title}</strong>
          <span>{item.body}</span>
          <small>{new Date(item.created_at).toLocaleDateString()}</small>
        </div>
      ))}
    </div>
  );
}
