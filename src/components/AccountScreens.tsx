import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Bell, Check, Clock3, Gauge, LogIn, Mail, Plane, RefreshCw, ShieldCheck, UserPlus, LogOut } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { getMileageCredits } from '@/lib/site';
import { hasSupportChat, openSupportChat } from '@/lib/tawk';
import { DEFAULT_SITE, type SiteSettings } from '@/lib/site';
import { NotificationInbox, VerificationCard } from '@/components/TravellerExtras';
import { AirlineLogo } from '@/components/AirlineLogo';
import { MILEAGE_PER_BOOKING, milesLabel } from '@/lib/mileage';

type AccountBooking = { id: string; booking_reference: string; passenger_name: string; passenger_email: string; travel_date: string; total_amount: number; status: string; checkin_status?: string; seat_number?: string | null; flights?: { origin_city: string; destination_city: string; airline: string; airline_code?: string | null } | null };

type AuthMode = 'signin' | 'signup';

export function AuthScreen({ mode, onModeChange, onBack, onSuccess, site = DEFAULT_SITE, reason = '' }: { mode: AuthMode; onModeChange: (mode: AuthMode) => void; onBack: () => void; onSuccess: (user: User) => void; site?: SiteSettings; reason?: string }) {
  const supportEmail = site.support_email;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));

    if (mode === 'signin') {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (signInError) {
        const message = signInError.message.toLowerCase();
        setError(message.includes('invalid') || message.includes('credentials')
          ? 'That email and password do not match an account. Check both and try again, or contact support to have your password reset.'
          : signInError.message);
        return;
      }
      if (data.user) { onSuccess(data.user); return; }
      setError('Sign in failed. Please try again.');
      return;
    }

    const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
    if (signUpError) {
      setBusy(false);
      const message = signUpError.message.toLowerCase();
      setError(message.includes('already')
        ? 'An account already exists for that email. Sign in with the same email and password instead.'
        : signUpError.message);
      return;
    }
    if (data.session && data.user) { setBusy(false); onSuccess(data.user); return; }

    const { data: signedIn } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (signedIn?.user) { onSuccess(signedIn.user); return; }
    setError('Account created, but we could not sign you in automatically. Sign in with the same email and password.');
  };

  if (forgotMode) {
    return (
      <main className="account-page">
        <button className="back-link" onClick={onBack}>← Back to explore</button>
        <div className="account-layout">
          <section>
            <div className="eyebrow coral"><span /> Password help</div>
            <h1>Password resets<br />go through support.</h1>
            <p>Send us the email address on your account and our team will reset the password for you.</p>
            <div className="account-benefits">
              <span><ShieldCheck size={17} /> Verified against your booking history</span>
              <span><Clock3 size={17} /> Usually handled within one working day</span>
            </div>
          </section>
          <div className="account-card">
            <div className="account-icon"><Mail /></div>
            <h2>Contact support</h2>
            <p>Email us from the address you signed up with. Do not send your password.</p>
            {hasSupportChat && (
              <button className="primary-button" type="button" onClick={() => openSupportChat()}>
                Start live chat
              </button>
            )}
            <a className="outline-button" href={`mailto:${supportEmail}?subject=Password%20reset%20request`}>Email support</a>
            <p className="account-support">{supportEmail}</p>
            <button type="button" className="account-switch" onClick={() => setForgotMode(false)}>Back to sign in</button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="account-page">
      <button className="back-link" onClick={onBack}>← Back to explore</button>
      <div className="account-layout">
        <section>
          <div className="eyebrow coral"><span /> Your Flyero account</div>
          <h1>
            {mode === 'signin' ? <>Welcome back,<br />traveller.</> : <>Start your next<br />journey.</>}
          </h1>
          <p>{reason || 'Save your trips, check in faster, and keep every boarding pass in one place.'}</p>
          <div className="account-benefits">
            <span><ShieldCheck size={17} /> Secure booking history</span>
            <span><Plane size={17} /> Upcoming trips at a glance</span>
            <span><Bell size={17} /> Personal price alerts</span>
          </div>
        </section>
        <form className="account-card" onSubmit={submit}>
          <div className="account-icon">{mode === 'signin' ? <LogIn /> : <UserPlus />}</div>
          <h2>{mode === 'signin' ? 'Sign in to Flyero' : 'Create your account'}</h2>
          <p>{mode === 'signin' ? 'Use the email and password you signed up with.' : 'Create it once, then sign in with the same email and password.'}</p>
          <label>Email address<input type="email" name="email" placeholder="you@example.com" autoComplete="email" required /></label>
          <label>Password<input type="password" name="password" placeholder="At least 6 characters" minLength={6} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required /></label>
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'} <ArrowRight size={17} />
          </button>
          <button type="button" className="account-switch" onClick={() => setForgotMode(true)}>Forgot password? Contact support</button>
          <button type="button" className="account-switch" onClick={() => onModeChange(mode === 'signin' ? 'signup' : 'signin')}>
            {mode === 'signin' ? 'New to Flyero? Create an account' : 'Already have an account? Sign in'}
          </button>
        </form>
      </div>
    </main>
  );
}

const statusLabel = (status: string) => {
  const value = status.toLowerCase();
  if (value === 'confirmed') return 'Confirmed';
  if (value === 'cancelled') return 'Cancelled';
  return 'Waiting';
};

function MileageCard({ userId }: { userId: string }) {
  const [credits, setCredits] = useState<number | null>(null);

  useEffect(() => { void getMileageCredits(userId).then(setCredits); }, [userId]);

  return (
    <div className="mileage-card">
      <span className="mileage-card-icon"><Gauge size={22} /></span>
      <div className="mileage-card-copy">
        <small>Mileage credit</small>
        <strong>{credits === null ? '—' : milesLabel(credits)}</strong>
        <p>
          Every completed booking adds {MILEAGE_PER_BOOKING} mileage. When your balance covers a route's
          distance, you can book that flight with mileage instead of paying.
        </p>
      </div>
    </div>
  );
}

export function TripsScreen({ user, bookings, onBack, onCheckIn, onSignOut }: { user: User; bookings: AccountBooking[]; onBack: () => void; onCheckIn: () => void; onSignOut: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = bookings.filter((booking) => booking.travel_date >= today);
  const past = bookings.filter((booking) => booking.travel_date < today);
  const [tab, setTab] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const shown = tab === 'upcoming' ? upcoming : tab === 'past' ? past : bookings;

  return (
    <main className="trips-page">
      <div className="trips-header">
        <div>
          <button className="back-link" onClick={onBack}>← Back to explore</button>
          <div className="eyebrow coral"><span /> My Flyero</div>
          <h1>Your trips,<br />all together.</h1>
          <p>{user.email}</p>
        </div>
        <button className="trips-signout" onClick={onSignOut} aria-label="Sign out" title="Sign out"><LogOut size={19} /></button>
      </div>
      <MileageCard userId={user.id} />
      <VerificationCard userId={user.id} />
      <NotificationInbox userId={user.id} />
      <div className="trip-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'upcoming'} className={tab === 'upcoming' ? 'active' : ''} onClick={() => setTab('upcoming')}>Upcoming trips <b>{upcoming.length}</b></button>
        <button role="tab" aria-selected={tab === 'past'} className={tab === 'past' ? 'active' : ''} onClick={() => setTab('past')}>Past trips <b>{past.length}</b></button>
        <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>All trips <b>{bookings.length}</b></button>
      </div>
      {shown.length === 0 ? (
        <div className="no-trips">
          <Plane size={30} />
          <h2>{tab === 'past' ? 'No trips behind you yet.' : tab === 'upcoming' ? 'Your next adventure starts here.' : 'Nothing booked yet.'}</h2>
          <p>{tab === 'past' ? 'Flights you have already flown will be listed here.' : 'Search for a flight to see it appear in your trip list.'}</p>
          <button className="primary-button" onClick={onBack}>Explore flights</button>
        </div>
      ) : (
        <div className="trip-list">
          {shown.map((booking) => (
            <article className="trip-card" key={booking.id}>
              <div className="trip-route">
                <span><small>From</small><strong>{booking.flights?.origin_city ?? 'Origin'}</strong></span>
                <ArrowRight size={18} />
                <span><small>To</small><strong>{booking.flights?.destination_city ?? 'Destination'}</strong></span>
              </div>
              <div className="trip-meta">
                <span><Clock3 size={15} /> {booking.travel_date}</span>
                <span><strong>{booking.booking_reference}</strong></span>
                <span className="trip-airline">
                  {booking.flights?.airline_code ? <AirlineLogo className="mini-logo" code={booking.flights.airline_code} /> : null}
                  {booking.flights?.airline ?? 'Airline'}
                </span>
              </div>
              <div className="trip-status">
                <span className={`status-dot ${booking.status}`}>
                  {booking.status === 'confirmed' ? <Check size={13} /> : <ArrowRight size={13} />}
                  {statusLabel(booking.status)}
                </span>
                {booking.checkin_status === 'checked_in'
                  ? <span className="checked"><Check size={14} /> Checked in · seat {booking.seat_number}</span>
                  : <button className="outline-button small-button" onClick={onCheckIn}>Check in</button>}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}


export function AlertsScreen({ user, onBack }: { user: User; onBack: () => void }) {
  const [alerts, setAlerts] = useState<Array<{ id: string; origin_code: string; destination_code: string; departure_date: string; target_price: number; latest_price?: number | null }>>([]);
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => { void supabase.from('price_alerts').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).then(({ data }) => setAlerts(data ?? [])); }, [user.id]);

  const addAlert = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = { origin_code: String(form.get('origin')).toUpperCase(), destination_code: String(form.get('destination')).toUpperCase(), departure_date: String(form.get('date')), target_price: Number(form.get('price')) };
    const { data } = await supabase.from('price_alerts').insert(payload).select().maybeSingle();
    if (data) { setAlerts((current) => [data, ...current]); setMessage('Price alert created.'); event.currentTarget.reset(); }
  };

  const checkPricesNow = async () => {
    setChecking(true);
    setMessage('');
    try {
      const result = await supabase.functions.invoke('check-price-alerts', { body: { user_id: user.id } });
      if (result.error) { setMessage('Could not check prices right now. Try again later.'); }
      else { setMessage('Price check complete. Latest fares updated below.'); const { data } = await supabase.from('price_alerts').select('*').eq('user_id', user.id).order('created_at', { ascending: false }); setAlerts(data ?? []); }
    } catch { setMessage('Price check is temporarily unavailable.'); }
    setChecking(false);
  };

  return <main className="alerts-page"><button className="back-link" onClick={onBack}>← Back to explore</button><div className="alerts-layout"><section><div className="eyebrow coral"><span /> Price watch</div><h1>Know when<br />fares move.</h1><p>Set a route and target fare. Flyero will keep watch for a better price.</p><form className="alert-form" onSubmit={addAlert}><label>From<input name="origin" placeholder="LOS" maxLength={3} required /></label><label>To<input name="destination" placeholder="LHR" maxLength={3} required /></label><label>Travel date<input name="date" type="date" required /></label><label>Alert below<input name="price" type="number" min="1" placeholder="500" required /></label><button className="primary-button" type="submit"><Bell size={17} /> Set price alert</button></form>{message && <div className="alert-success"><Check size={16} /> {message}</div>}</section><section className="alert-list"><div className="alert-list-header"><h2>Your active alerts</h2><button className="outline-button small-button check-now-btn" onClick={checkPricesNow} disabled={checking}><RefreshCw size={15} className={checking ? 'spinning' : ''} /> {checking ? 'Checking…' : 'Check prices now'}</button></div>{alerts.length === 0 ? <p className="empty-small">No alerts yet. Add a route to start watching.</p> : alerts.map((alert) => <div className="alert-row" key={alert.id}><span className="alert-route">{alert.origin_code} <ArrowRight size={14} /> {alert.destination_code}</span><span>Below ${alert.target_price}{alert.latest_price != null && <small className="latest-price"> · Now ${alert.latest_price}</small>}</span><small>{alert.departure_date}</small></div>)}</section></div></main>;
}
