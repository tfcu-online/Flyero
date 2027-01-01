import { useEffect, useMemo, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { AirlineLogo } from '@/components/AirlineLogo';
import { ArrowRight, Check, ChevronDown, Clock3, CreditCard, Landmark, Luggage, Plane, ShieldCheck, Smartphone, Sparkles, Wallet } from 'lucide-react';
import { listPaymentMethods, paymentSpeed, type PaymentMethod } from '@/lib/site';

type CheckoutFlight = { image_url: string; destination_city: string; origin_code: string; origin_city: string; destination_code: string; departure_time: string; arrival_time: string; duration: string; stops: string; airline_code: string; airline: string; cabin: string; seats_left: number; price: number };

const seats = ['A', 'B', 'C', 'D', 'E', 'F'].flatMap((letter) => Array.from({ length: 6 }, (_, index) => `${index + 1}${letter}`));
const blockedSeats = new Set(['2A', '2B', '4E', '5F', '6A', '6B', '6C']);
const addons = { bags: 65, priority: 29, insurance: 42 };
const dateLabel = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const money = (value: number) => `$${value.toLocaleString('en-US')}`;

const CRYPTO_KINDS = ['btc', 'bitcoin', 'usdt', 'eth', 'usdc', 'sol', 'crypto'];

const isCrypto = (method?: PaymentMethod) =>
  Boolean(method && CRYPTO_KINDS.includes((method.kind ?? '').toLowerCase()));


const APP_KINDS = ['venmo', 'paypal', 'cashapp', 'cash_app', 'chime', 'zelle', 'wise', 'revolut'];

const countLabel = (count: number) => `${count} ${count === 1 ? 'method' : 'methods'}`;

function groupOf(method: PaymentMethod) {
  const kind = (method.kind ?? '').toLowerCase();
  if (CRYPTO_KINDS.includes(kind)) return 'crypto';
  if (APP_KINDS.includes(kind)) return 'apps';
  return 'other';
}

function PaymentChoice({ item, method, onPick }: { item: PaymentMethod; method: string; onPick: (kind: string) => void }) {
  return (
    <label className={`payment-choice ${method === item.kind ? 'chosen' : ''}`}>
      <input type="radio" name="payment_method" value={item.kind} checked={method === item.kind} onChange={() => onPick(item.kind)} />
      <span>
        <strong>{item.label}<span className={`speed-chip ${paymentSpeed(item).tone}`}>{paymentSpeed(item).label}</span></strong>
        <small>{item.details}</small>
        {item.instructions && <small className="payment-hint">{item.instructions}</small>}
      </span>
    </label>
  );
}

function PaymentPicker({ methods, method, onPick }: { methods: PaymentMethod[]; method: string; onPick: (kind: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const chosen = methods.find((entry) => entry.kind === method);
  const busiest = chosen ? groupOf(chosen) : '';

  const groups = [
    { key: 'crypto', label: 'Crypto', hint: 'Bitcoin, USDT and Ethereum', icon: <Wallet size={17} /> },
    { key: 'apps', label: 'Payment apps', hint: 'Cash App, PayPal, Venmo and more', icon: <Smartphone size={17} /> },
  ]
    .map((group) => ({ ...group, items: methods.filter((entry) => groupOf(entry) === group.key) }))
    .filter((group) => group.items.length > 0);

  const singles = methods.filter((entry) => groupOf(entry) === 'other');

  return (
    <div className="payment-choice-grid">
      {groups.map((group) => {
        const inside = group.key === busiest;
        const expanded = open === group.key;
        return (
          <div className={`payment-group ${expanded ? 'open' : ''} ${inside ? 'selected' : ''}`} key={group.key}>
            <button type="button" className="payment-group-head" onClick={() => setOpen(expanded ? null : group.key)} aria-expanded={expanded}>
              <span className="payment-group-icon">{group.icon}</span>
              <span className="payment-group-copy">
                <strong>{group.label}</strong>
                <small>{inside && chosen ? chosen.label : `${countLabel(group.items.length)} · ${group.hint}`}</small>
              </span>
              <ChevronDown size={17} className="payment-group-arrow" />
            </button>
            {expanded && <div className="payment-group-body">{group.items.map((item) => <PaymentChoice key={item.id} item={item} method={method} onPick={onPick} />)}</div>}
          </div>
        );
      })}
      {singles.length > 0 && (
        <div className={`payment-group singles ${open === 'singles' ? 'open' : ''} ${busiest === 'other' ? 'selected' : ''}`}>
          <button type="button" className="payment-group-head" onClick={() => setOpen(open === 'singles' ? null : 'singles')} aria-expanded={open === 'singles'}>
            <span className="payment-group-icon">{singles.some((entry) => /bank/i.test(entry.kind)) ? <Landmark size={17} /> : <CreditCard size={17} />}</span>
            <span className="payment-group-copy">
              <strong>Bank or card</strong>
              <small>{busiest === 'other' && chosen ? chosen.label : `${countLabel(singles.length)} · Transfer or card payment`}</small>
            </span>
            <ChevronDown size={17} className="payment-group-arrow" />
          </button>
          {open === 'singles' && <div className="payment-group-body">{singles.map((item) => <PaymentChoice key={item.id} item={item} method={method} onPick={onPick} />)}</div>}
        </div>
      )}
    </div>
  );
}

function WalletQr({ value, label }: { value: string; label: string }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    let active = true;
    setSrc('');
    if (!value.trim()) return;
    void QRCode.toDataURL(value.trim(), { margin: 1, width: 320, errorCorrectionLevel: 'M' })
      .then((url) => { if (active) setSrc(url); })
      .catch(() => { if (active) setSrc(''); });
    return () => { active = false; };
  }, [value]);

  if (!value.trim()) {
    return <p className="payment-warning">This method has no wallet address saved yet. Ask the desk for the address before you pay.</p>;
  }

  return (
    <div className="wallet-qr">
      {src ? <img src={src} alt={`${label} wallet QR code`} /> : <span className="wallet-qr-busy">Building QR code…</span>}
      <div>
        <small>Scan with your wallet app</small>
        <code>{value}</code>
        <small>Send the exact amount in one transfer, then submit the booking.</small>
      </div>
    </div>
  );
}


export function EnhancedCheckout({ flight, travelDate, passengers, setTravelDate, setPassengers, onSubmit, onBack }: { flight: CheckoutFlight; travelDate: string; passengers: number; setTravelDate: (value: string) => void; setPassengers: (value: number) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onBack: () => void }) {
  const [seat, setSeat] = useState('3A');
  const [bags, setBags] = useState(0);
  const [priority, setPriority] = useState(false);
  const [insurance, setInsurance] = useState(false);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [method, setMethod] = useState('');

  useEffect(() => {
    void listPaymentMethods().then((list) => {
      const available = list.filter((item) => item.active);
      setMethods(available);
      setMethod(available[0]?.kind ?? '');
    });
  }, []);
  const addonTotal = bags * addons.bags + (priority ? addons.priority : 0) + (insurance ? addons.insurance : 0);
  const total = useMemo(() => flight.price * passengers + addonTotal, [addonTotal, flight.price, passengers]);
  return <main className="checkout-page"><button className="back-link" onClick={onBack}>← Choose another flight</button><div className="checkout-layout enhanced-checkout"><section><div className="eyebrow coral"><span /> Complete your booking</div><h1>Almost ready<br />for takeoff.</h1><p className="checkout-intro">Choose your seat and extras, then confirm your trip.</p><form className="checkout-form" onSubmit={onSubmit}><input type="hidden" name="seat_number" value={seat} /><input type="hidden" name="checked_bags" value={bags} /><input type="hidden" name="priority_boarding" value={priority ? 'true' : 'false'} /><input type="hidden" name="travel_insurance" value={insurance ? 'true' : 'false'} /><div className="form-section"><h3><span>01</span> Passenger details</h3><div className="form-grid"><label>Full name<input name="name" placeholder="e.g. John Doe" required /></label><label>Email address<input type="email" name="email" placeholder="you@example.com" required /></label><label>Phone number<input name="phone" placeholder="+1 234 567 8900" /></label><label>Gender<select name="gender" defaultValue="Female"><option>Female</option><option>Male</option><option>Prefer not to say</option></select></label></div></div><div className="form-section"><h3><span>02</span> Trip details</h3><div className="form-grid"><label>Departure date<input type="date" value={travelDate} onChange={(event) => setTravelDate(event.target.value)} required /></label><label>Passengers<select value={passengers} onChange={(event) => setPassengers(Number(event.target.value))}><option value={1}>1 passenger</option><option value={2}>2 passengers</option><option value={3}>3 passengers</option><option value={4}>4 passengers</option></select></label></div></div><div className="form-section seat-section"><h3><span>03</span> Choose your seat</h3><div className="seat-legend"><span><i className="seat-dot available" /> Available</span><span><i className="seat-dot selected" /> Selected</span><span><i className="seat-dot unavailable" /> Unavailable</span></div><div className="seat-map"><div className="seat-column-labels"><span>A</span><span>B</span><span className="aisle" /><span>C</span><span>D</span><span>E</span><span>F</span></div>{Array.from({ length: 6 }, (_, row) => <div className="seat-row" key={row}><small>{row + 1}</small>{['A', 'B', '|', 'C', 'D', 'E', 'F'].map((letter, index) => letter === '|' ? <span className="aisle" key={index} /> : <button type="button" key={letter} className={`${seat === `${row + 1}${letter}` ? 'selected' : ''} ${blockedSeats.has(`${row + 1}${letter}`) ? 'unavailable' : ''}`} disabled={blockedSeats.has(`${row + 1}${letter}`)} onClick={() => setSeat(`${row + 1}${letter}`)}>{letter}</button>)}</div>)}</div><p className="seat-selected"><Check size={15} /> Seat {seat} selected</p></div><div className="form-section"><h3><span>04</span> Add a little more comfort</h3><div className="addon-grid"><label className={`addon-card ${bags ? 'chosen' : ''}`}><input type="checkbox" checked={bags > 0} onChange={(event) => setBags(event.target.checked ? 1 : 0)} /><Luggage size={21} /><span><strong>Checked bag</strong><small>$65 per bag · up to 23kg</small></span><select value={bags} onChange={(event) => setBags(Number(event.target.value))}><option value={0}>None</option><option value={1}>1 bag</option><option value={2}>2 bags</option></select></label><label className={`addon-card ${priority ? 'chosen' : ''}`}><input type="checkbox" checked={priority} onChange={(event) => setPriority(event.target.checked)} /><Sparkles size={21} /><span><strong>Priority boarding</strong><small>Board early · $29</small></span></label><label className={`addon-card ${insurance ? 'chosen' : ''}`}><input type="checkbox" checked={insurance} onChange={(event) => setInsurance(event.target.checked)} /><ShieldCheck size={21} /><span><strong>Travel insurance</strong><small>Cover from $42</small></span></label></div></div><div className="form-section payment-section"><h3><span>05</span> How would you like to pay?</h3>{methods.length === 0 ? <p className="empty-small">No payment method is open right now. Contact support and we will send you a payment link.</p> : <><PaymentPicker methods={methods} method={method} onPick={setMethod} />
          {(() => {
            const chosen = methods.find((entry) => entry.kind === method);
            return chosen && isCrypto(chosen) ? <WalletQr value={chosen.details ?? ''} label={chosen.label} /> : null;
          })()}</>}{method && <p className="payment-note"><ShieldCheck size={15} /> Send the exact fare with your booking reference. Our team confirms every payment before your e-ticket is issued, so your booking shows as waiting until an admin approves the payment.</p>}</div><button className="primary-button confirm-button" type="submit"><ShieldCheck size={18} /> Submit booking for confirmation</button><p className="secure-note"><ShieldCheck size={15} /> Your booking is reviewed by our team before the e-ticket is issued.</p></form></section><aside className="booking-summary"><span className="summary-label">Your selected flight</span><img src={flight.image_url} alt={flight.destination_city} /><div className="summary-destination"><div><small>{flight.origin_code}</small><strong>{flight.origin_city}</strong></div><ArrowRight /><div><small>{flight.destination_code}</small><strong>{flight.destination_city}</strong></div></div><div className="summary-detail"><span><Clock3 size={16} /> {flight.duration}</span><span><Plane size={16} /> {flight.stops}</span><span>Seat {seat} · {dateLabel(travelDate)}</span></div><div className="summary-airline"><AirlineLogo className="large-logo" code={flight.airline_code} /><span>{flight.airline}<small className="summary-sub"><span>{flight.cabin}</span><span>{flight.seats_left} seats left</span></small></span></div><div className="summary-breakdown"><span>Flight × {passengers}<b>{money(flight.price * passengers)}</b></span>{bags > 0 && <span>Checked bag × {bags}<b>{money(bags * addons.bags)}</b></span>}{priority && <span>Priority boarding<b>{money(addons.priority)}</b></span>}{insurance && <span>Travel insurance<b>{money(addons.insurance)}</b></span>}</div><div className="summary-total"><span>Total fare</span><strong>{money(total)}</strong><small>Taxes included · secure checkout</small><span className="paid-badge pending"><i><ArrowRight size={13} strokeWidth={3} /></i>Waiting for confirmation</span></div></aside></div></main>;
}
