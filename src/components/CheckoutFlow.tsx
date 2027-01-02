import { useEffect, useMemo, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { AirlineLogo } from '@/components/AirlineLogo';
import { ArrowRight, Check, ChevronDown, Clock3, Gauge, Gift, Landmark, Luggage, Plane, ShieldCheck, Smartphone, Sparkles, Upload, Wallet } from 'lucide-react';
import { formatMiles, milesLabel, MILEAGE_PER_BOOKING, routeMileage } from '@/lib/mileage';
import { isGiftCardKind, listPaymentMethods, paymentSpeed, type PaymentMethod } from '@/lib/site';

type CheckoutFlight = { image_url: string; destination_city: string; origin_code: string; origin_city: string; destination_code: string; departure_time: string; arrival_time: string; duration: string; stops: string; airline_code: string; airline: string; cabin: string; seats_left: number; price: number };

const CABIN_ROWS = 20;
const SEAT_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const allSeats = Array.from({ length: CABIN_ROWS }, (_, row) => SEAT_LETTERS.map((letter) => `${row + 1}${letter}`)).flat();

// Seats are taken deterministically per flight so the map stays put between renders
// while still matching the seat count the flight advertises.
function takenSeats(flightId: string, seatsLeft: number): Set<string> {
  const taken = Math.min(allSeats.length - 1, Math.max(0, allSeats.length - Math.max(1, seatsLeft)));
  let state = [...flightId].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 2147483647, 11) || 11;
  const random = () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648;
  const order = allSeats.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return new Set(order.slice(0, taken).map((index) => allSeats[index]));
}
const addons = { bags: 65, priority: 29, insurance: 42 };
const dateLabel = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const money = (value: number) => `$${value.toLocaleString('en-US')}`;

const CRYPTO_KINDS = ['btc', 'bitcoin', 'usdt', 'eth', 'usdc', 'sol', 'crypto'];
const APP_KINDS = ['venmo', 'paypal', 'cashapp', 'cash_app', 'chime', 'zelle', 'wise', 'revolut'];
const GIFT_BRANDS = 'Flyero · Razer Gold · Steam · Apple · Visa';

const isCrypto = (method?: PaymentMethod) =>
  Boolean(method && CRYPTO_KINDS.includes((method.kind ?? '').toLowerCase()));

const countLabel = (count: number) => `${count} ${count === 1 ? 'method' : 'methods'}`;

function groupOf(method: PaymentMethod) {
  const kind = (method.kind ?? '').toLowerCase();
  if (CRYPTO_KINDS.includes(kind)) return 'crypto';
  if (APP_KINDS.includes(kind)) return 'apps';
  if (isGiftCardKind(kind)) return 'gift';
  return 'cards';
}

type PaymentGroup = { key: string; label: string; speed: string; tone: string; hint: string; icon: React.ReactNode };

const PAYMENT_GROUPS: PaymentGroup[] = [
  { key: 'crypto', label: 'Crypto', speed: 'Fastest', tone: 'fastest', hint: 'Bitcoin, USDT and Ethereum', icon: <Wallet size={17} /> },
  { key: 'apps', label: 'Payment Apps', speed: 'Fast', tone: 'fast', hint: 'Cash App, PayPal, Venmo and Chime', icon: <Smartphone size={17} /> },
  { key: 'gift', label: 'Gift Cards', speed: 'Under 2 min', tone: 'fastest', hint: GIFT_BRANDS, icon: <Gift size={17} /> },
  { key: 'cards', label: 'Bank & Cards', speed: '1 – 3 Days', tone: 'slow', hint: 'Bank transfer or debit card', icon: <Landmark size={17} /> },
];

const EXPLORERS: Record<string, (ref: string) => string> = {
  btc: (ref) => `https://mempool.space/tx/${ref}`,
  bitcoin: (ref) => `https://mempool.space/tx/${ref}`,
  eth: (ref) => `https://etherscan.io/tx/${ref}`,
  usdc: (ref) => `https://etherscan.io/tx/${ref}`,
  usdt: (ref) => `https://tronscan.org/#/transaction/${ref}`,
  sol: (ref) => `https://solscan.io/tx/${ref}`,
};

/** A transfer hash is only turned into a link when it looks like one. */
function explorerLink(kind: string, ref: string): string | null {
  const clean = ref.trim();
  if (!/^[A-Za-z0-9]{8,100}$/.test(clean)) return null;
  return EXPLORERS[(kind ?? '').toLowerCase()]?.(clean) ?? null;
}

function PaymentChoice({ item, method, onPick, showSpeed }: { item: PaymentMethod; method: string; onPick: (kind: string) => void; showSpeed: boolean }) {
  const speed = paymentSpeed(item);
  return (
    <label className={`payment-choice ${method === item.kind ? 'chosen' : ''}`}>
      <input type="radio" name="payment_method" value={item.kind} checked={method === item.kind} onChange={() => onPick(item.kind)} />
      <span>
        <strong>{item.label}{showSpeed && <span className={`speed-chip ${speed.tone}`}>{speed.label}</span>}</strong>
        <small>{item.details}</small>
      </span>
    </label>
  );
}

function ProofField({ name, label, hint, onPreview, preview }: { name: string; label: string; hint: string; onPreview: (src: string) => void; preview: string }) {
  return (
    <label className="proof-field">
      <span>{label}</span>
      <input
        type="file"
        name={name}
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          onPreview(file ? URL.createObjectURL(file) : '');
        }}
      />
      <span className="proof-picker"><Upload size={15} /> Choose a photo or screenshot</span>
      <small>{hint}</small>
      {preview && <img className="proof-preview" src={preview} alt="Uploaded payment proof" />}
    </label>
  );
}

function GiftCardDetails({ method }: { method: PaymentMethod }) {
  const [cardPreview, setCardPreview] = useState('');
  const [receiptPreview, setReceiptPreview] = useState('');
  return (
    <div className="payment-details gift-details">
      <p className="gift-brands"><small>Accepted cards</small>{GIFT_BRANDS}</p>
      <p className="payment-hint">We take e-codes and physical cards. Upload a photo or screenshot of the card or code, add the receipt if you have one, then type the code exactly as printed. Gift cards are checked in under 2 minutes.</p>
      <ProofField name="payment_proof" label="Card or code photo" hint="Front of the card, or a screenshot of the e-code." onPreview={setCardPreview} preview={cardPreview} />
      <ProofField name="payment_receipt" label="Receipt (optional)" hint="The till slip or order email, if you have one." onPreview={setReceiptPreview} preview={receiptPreview} />
      <label className="txid-field">
        <span>Gift card code</span>
        <input name="payment_txid" placeholder="Type the code exactly as printed" autoComplete="off" spellCheck={false} required />
        <small>Required. Copy every character, dashes included — a wrong code cannot be redeemed.</small>
      </label>
      <p className="gift-note"><Clock3 size={14} /> {method.label} payments are verified in under 2 minutes.</p>
    </div>
  );
}

function PaymentDetails({ method }: { method: PaymentMethod }) {
  const [ref, setRef] = useState('');
  const crypto = isCrypto(method);
  const link = crypto ? explorerLink(method.kind, ref) : null;

  if (isGiftCardKind(method.kind)) {
    return (
      <div className="payment-details">
        <GiftCardDetails method={method} />
      </div>
    );
  }

  return (
    <div className="payment-details">
      {crypto
        ? <WalletQr value={method.details ?? ''} label={method.label} />
        : method.details ? <p className="payment-account"><small>Send to</small><code>{method.details}</code></p> : null}
      {method.instructions && <p className="payment-hint">{method.instructions}</p>}
      <label className="txid-field">
        <span>{crypto ? 'Transaction ID (TXID)' : 'Payment reference'}</span>
        <input
          name="payment_txid"
          value={ref}
          onChange={(event) => setRef(event.target.value)}
          placeholder={crypto ? 'Paste the TXID from your wallet' : 'Reference from your bank or app'}
          autoComplete="off"
          required
        />
        <small>Required. Add it after you send the money so we can match the payment instead of waiting for a manual check.</small>
      </label>
      {link && <a className="txid-link" href={link} target="_blank" rel="noreferrer">Check this transaction on the explorer <ArrowRight size={14} /></a>}
    </div>
  );
}

function PaymentPicker({ methods, method, onPick }: { methods: PaymentMethod[]; method: string; onPick: (kind: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const chosen = methods.find((entry) => entry.kind === method);
  const chosenGroup = chosen ? groupOf(chosen) : '';

  const groups = PAYMENT_GROUPS
    .map((group) => ({ ...group, items: methods.filter((entry) => groupOf(entry) === group.key) }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="payment-choice-grid">
      {groups.map((group) => {
        const expanded = open === group.key;
        const picked = chosenGroup === group.key;
        return (
          <div className={`payment-group ${expanded ? 'open' : ''} ${picked ? 'selected' : ''}`} key={group.key}>
            <button type="button" className="payment-group-head" onClick={() => setOpen(expanded ? null : group.key)} aria-expanded={expanded}>
              <span className="payment-group-icon">{group.icon}</span>
              <span className="payment-group-copy">
                <strong>{group.label}<span className={`speed-chip ${group.tone}`}>{group.speed}</span></strong>
                <small>{picked && chosen ? chosen.label : `${countLabel(group.items.length)} · ${group.hint}`}</small>
              </span>
              <ChevronDown size={17} className="payment-group-arrow" />
            </button>
            {expanded && (
              <div className="payment-group-body">
                {group.items.map((item) => (
                  <PaymentChoice
                    key={item.id}
                    item={item}
                    method={method}
                    onPick={onPick}
                    showSpeed={paymentSpeed(item).tone !== group.tone}
                  />
                ))}
                {picked && chosen && <PaymentDetails method={chosen} />}
              </div>
            )}
          </div>
        );
      })}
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


export function EnhancedCheckout({ flight, travelDate, passengers, setTravelDate, setPassengers, onSubmit, onBack, mileageCredits = 0 }: { flight: CheckoutFlight; travelDate: string; passengers: number; setTravelDate: (value: string) => void; setPassengers: (value: number) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onBack: () => void; mileageCredits?: number }) {
  const blockedSeats = useMemo(() => takenSeats(flight.airline + flight.origin_code + flight.destination_code, flight.seats_left), [flight]);
  const [seat, setSeat] = useState(() => allSeats.find((id) => !blockedSeats.has(id)) ?? '1A');
  const [bags, setBags] = useState(0);
  const [priority, setPriority] = useState(false);
  const [insurance, setInsurance] = useState(false);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [method, setMethod] = useState('');
  const [redeem, setRedeem] = useState(false);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    void listPaymentMethods().then((list) => setMethods(list.filter((item) => item.active)));
  }, []);
  const miles = routeMileage(flight.origin_code, flight.destination_code, flight.duration);
  const canRedeem = miles > 0 && mileageCredits >= miles;
  const addonTotal = bags * addons.bags + (priority ? addons.priority : 0) + (insurance ? addons.insurance : 0);
  const fareTotal = redeem && canRedeem ? 0 : flight.price * passengers;
  const total = useMemo(() => fareTotal + addonTotal, [fareTotal, addonTotal]);
  const needsPayment = total > 0;
  return (
    <main className="checkout-page">
      <button className="back-link" onClick={onBack}>← Choose another flight</button>
      <div className="checkout-layout enhanced-checkout">
        <section>
          <div className="eyebrow coral"><span /> Complete your booking</div>
          <h1>Almost ready<br />for takeoff.</h1>
          <p className="checkout-intro">Choose your seat and extras, then confirm your trip.</p>
          <form className="checkout-form" onSubmit={onSubmit}>
            <input type="hidden" name="seat_number" value={seat} />
            <input type="hidden" name="checked_bags" value={bags} />
            <input type="hidden" name="priority_boarding" value={priority ? 'true' : 'false'} />
            <input type="hidden" name="travel_insurance" value={insurance ? 'true' : 'false'} />
            <input type="hidden" name="total_amount" value={total} />
            <input type="hidden" name="mileage_used" value={redeem && canRedeem ? miles : 0} />

            <div className="form-section">
              <h3><span>01</span> Passenger details</h3>
              <div className="form-grid">
                <label>Full name<input name="name" placeholder="e.g. John Doe" required /></label>
                <label>Email address<input type="email" name="email" placeholder="you@example.com" required /></label>
                <label>Phone number<input name="phone" placeholder="+1 234 567 8900" /></label>
                <label>Gender<select name="gender" defaultValue="Female"><option>Female</option><option>Male</option><option>Prefer not to say</option></select></label>
              </div>
            </div>

            <div className="form-section">
              <h3><span>02</span> Trip details</h3>
              <div className="form-grid">
                <label>Departure date<input type="date" value={travelDate} onChange={(event) => setTravelDate(event.target.value)} required /></label>
                <label>Passengers<select value={passengers} onChange={(event) => setPassengers(Number(event.target.value))}><option value={1}>1 passenger</option><option value={2}>2 passengers</option><option value={3}>3 passengers</option><option value={4}>4 passengers</option></select></label>
              </div>
            </div>

            <div className="form-section seat-section">
              <h3><span>03</span> Choose your seat</h3>
              <div className="seat-legend">
                <span><i className="seat-dot available" /> Available</span>
                <span><i className="seat-dot selected" /> Selected</span>
                <span><i className="seat-dot unavailable" /> Unavailable</span>
              </div>
              <div className="seat-map">
                <div className="seat-column-labels"><span>A</span><span>B</span><span className="aisle" /><span>C</span><span>D</span><span>E</span><span>F</span></div>
                {Array.from({ length: CABIN_ROWS }, (_, row) => (
                  <div className="seat-row" key={row}>
                    <small>{row + 1}</small>
                    {['A', 'B', '|', 'C', 'D', 'E', 'F'].map((letter, index) => letter === '|'
                      ? <span className="aisle" key={index} />
                      : <button
                          type="button"
                          key={letter}
                          className={`${seat === `${row + 1}${letter}` ? 'selected' : ''} ${blockedSeats.has(`${row + 1}${letter}`) ? 'unavailable' : ''}`}
                          disabled={blockedSeats.has(`${row + 1}${letter}`)}
                          onClick={() => setSeat(`${row + 1}${letter}`)}
                        >{letter}</button>)}
                  </div>
                ))}
              </div>
              <p className="seat-selected"><Check size={15} /> Seat {seat} selected</p>
            </div>

            <div className="form-section">
              <h3><span>04</span> Add a little more comfort</h3>
              <div className="addon-grid">
                <label className={`addon-card ${bags ? 'chosen' : ''}`}>
                  <input type="checkbox" checked={bags > 0} onChange={(event) => setBags(event.target.checked ? 1 : 0)} />
                  <Luggage size={21} />
                  <span><strong>Checked bag</strong><small>$65 per bag · up to 23kg</small></span>
                  <select value={bags} onChange={(event) => setBags(Number(event.target.value))}><option value={0}>None</option><option value={1}>1 bag</option><option value={2}>2 bags</option></select>
                </label>
                <label className={`addon-card ${priority ? 'chosen' : ''}`}>
                  <input type="checkbox" checked={priority} onChange={(event) => setPriority(event.target.checked)} />
                  <Sparkles size={21} />
                  <span><strong>Priority boarding</strong><small>Board early · $29</small></span>
                </label>
                <label className={`addon-card ${insurance ? 'chosen' : ''}`}>
                  <input type="checkbox" checked={insurance} onChange={(event) => setInsurance(event.target.checked)} />
                  <ShieldCheck size={21} />
                  <span><strong>Travel insurance</strong><small>Cover from $42</small></span>
                </label>
              </div>
            </div>

            {miles > 0 && (
              <div className="form-section mileage-section">
                <h3><span>05</span> Mileage credit</h3>
                <label className={`mileage-redeem ${redeem ? 'chosen' : ''} ${canRedeem ? '' : 'locked'}`}>
                  <input type="checkbox" checked={redeem} disabled={!canRedeem} onChange={(event) => setRedeem(event.target.checked)} />
                  <Gauge size={21} />
                  <span>
                    <strong>This route costs {formatMiles(miles)}</strong>
                    <small>
                      {canRedeem
                        ? `You have ${milesLabel(mileageCredits)}. Tick to cover the fare with mileage instead of paying.`
                        : `You have ${milesLabel(mileageCredits)}. Every completed booking adds ${MILEAGE_PER_BOOKING} mileage.`}
                    </small>
                  </span>
                </label>
              </div>
            )}

            <div className="form-section payment-section">
              <h3><span>{miles > 0 ? '06' : '05'}</span> How would you like to pay?</h3>
              {!needsPayment ? (
                <p className="mileage-covered"><Sparkles size={16} /> This trip is covered by your mileage credit. No payment is needed.</p>
              ) : methods.length === 0 ? (
                <p className="empty-small">No payment method is open right now. Contact support and we will send you a payment link.</p>
              ) : (
                <>
                  <PaymentPicker methods={methods} method={method} onPick={(kind) => { setMethod(kind); setPaid(false); }} />
                  {!method && <p className="payment-pick-hint">Pick a payment method to open it and see where to send the money.</p>}
                  {method && (
                    <p className="payment-note">
                      <ShieldCheck size={15} /> {isGiftCardKind(methods.find((entry) => entry.kind === method)?.kind)
                        ? 'Upload the card photo and type the code above. Gift cards are checked in under 2 minutes, then your e-ticket is issued.'
                        : 'Send the exact fare with your booking reference, then paste the transaction ID above. Our team confirms every payment before your e-ticket is issued, so your booking shows as waiting until an admin approves the payment.'}
                    </p>
                  )}
                </>
              )}
            </div>

            {needsPayment && (
              <div className={`paid-confirm ${paid ? 'chosen' : ''}`}>
                <label>
                  <input type="checkbox" name="paid_confirmed" checked={paid} onChange={(event) => setPaid(event.target.checked)} />
                  I have paid
                </label>
                <small>
                  Only tick this once the money has actually left your account and the transaction ID or
                  payment reference is filled in above. Bookings are checked against the payment we
                  receive, so an unticked box or a missing reference holds your ticket up.
                </small>
              </div>
            )}

            <button className="primary-button confirm-button" type="submit" disabled={needsPayment && (!method || !paid)}>
              <ShieldCheck size={18} /> Submit booking for confirmation
            </button>
            <p className="secure-note"><ShieldCheck size={15} /> Your booking is reviewed by our team before the e-ticket is issued.</p>
          </form>
        </section>

        <aside className="booking-summary">
          <span className="summary-label">Your selected flight</span>
          <img src={flight.image_url} alt={flight.destination_city} />
          <div className="summary-destination">
            <div><small>{flight.origin_code}</small><strong>{flight.origin_city}</strong></div>
            <ArrowRight />
            <div><small>{flight.destination_code}</small><strong>{flight.destination_city}</strong></div>
          </div>
          <div className="summary-detail">
            <span><Clock3 size={16} /> {flight.duration}</span>
            <span><Plane size={16} /> {flight.stops}</span>
            {miles > 0 && <span><Gauge size={16} /> {formatMiles(miles)}</span>}
            <span>Seat {seat} · {dateLabel(travelDate)}</span>
          </div>
          <div className="summary-airline">
            <AirlineLogo className="large-logo" code={flight.airline_code} />
            <span>{flight.airline}<small className="summary-sub"><span>{flight.cabin}</span><span>{flight.seats_left} seats left</span></small></span>
          </div>
          <div className="summary-breakdown">
            <span>Flight × {passengers}<b>{money(flight.price * passengers)}</b></span>
            {bags > 0 && <span>Checked bag × {bags}<b>{money(bags * addons.bags)}</b></span>}
            {priority && <span>Priority boarding<b>{money(addons.priority)}</b></span>}
            {insurance && <span>Travel insurance<b>{money(addons.insurance)}</b></span>}
            {redeem && canRedeem && <span className="summary-mileage-row">Mileage credit<b>−{money(flight.price * passengers)}</b></span>}
          </div>
          <div className="summary-total">
            <span>Total fare</span>
            <strong>{money(total)}</strong>
            <small>Taxes included · secure checkout</small>
            <span className="paid-badge pending"><i><ArrowRight size={13} strokeWidth={3} /></i>Waiting for confirmation</span>
            <span className="summary-earn"><Gauge size={14} /> Earns {MILEAGE_PER_BOOKING} mileage when completed</span>
          </div>
        </aside>
      </div>
    </main>
  );
}
