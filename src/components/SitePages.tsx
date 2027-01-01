import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, BadgeCheck, CheckCircle2, Clock3, Globe2, Headphones, Mail, MapPin, Phone, Plane,
  Radio, ShieldCheck, Sparkles, Ticket, Wallet,
} from 'lucide-react';
import type { Flight } from '@/App';
import { fetchLiveNearby } from '@/lib/liveFlights';
import { listPaymentMethods, paymentSpeed, type PaymentMethod } from '@/lib/site';

const money = (value: number) => `$${value.toLocaleString('en-US')}`;

type DealProps = { flights: Flight[]; onBook: (flight: Flight) => void; onSearch: () => void };

export function DealsPage({ flights, onBook, onSearch }: DealProps) {
  const [cabin, setCabin] = useState<'all' | 'economy' | 'business'>('all');
  const [live, setLive] = useState<{ city: string; count: number } | null>(null);

  const deals = useMemo(() => {
    const list = flights.filter((flight) => flight.active !== false);
    if (cabin === 'all') return list;
    return list.filter((flight) => (flight.cabin ?? 'Economy').toLowerCase().includes(cabin));
  }, [flights, cabin]);

  useEffect(() => {
    const city = flights[0]?.destination_city;
    if (!city) return;
    void fetchLiveNearby(flights[0].destination_code || city).then((result) => {
      if (result) setLive({ city, count: result.count });
    });
  }, [flights]);

  return (
    <main className="page">
      <section className="page-hero deals-hero">
        <span className="eyebrow coral"><span /> Flight deals</span>
        <h1>Promo fares on<br />popular global routes</h1>
        <p>Fresh discounts across Africa, Europe, the Americas, the Middle East and Asia-Pacific.</p>
        {live && (
          <span className="live-pill"><Radio size={14} /> {live.count} aircraft airborne near {live.city} right now</span>
        )}
      </section>

      <section className="page-body">
        <div className="cabin-filter">
          {(['all', 'economy', 'business'] as const).map((option) => (
            <button key={option} className={cabin === option ? 'is-on' : ''} onClick={() => setCabin(option)}>
              {option === 'all' ? 'All cabins' : option === 'economy' ? 'Economy' : 'Business'}
            </button>
          ))}
        </div>

        {deals.length === 0 ? (
          <div className="page-empty">
            <Plane size={26} />
            <h2>No fares in this cabin yet</h2>
            <p>Try another cabin or search a route and we will price it live.</p>
            <button className="primary-button" onClick={onSearch}>Search flights</button>
          </div>
        ) : (
          <div className="deal-grid page-deal-grid">
            {deals.map((flight) => {
              const discount = flight.original_price ? Math.round((1 - flight.price / flight.original_price) * 100) : 0;
              const badge = discount >= 28 ? `-${discount}%` : flight.seats_left <= 3 ? 'Flash sale' : 'Best seller';
              return (
                <article className="deal-card" key={flight.id}>
                  <div className="deal-image">
                    <img src={flight.image_url} alt={`${flight.destination_city} skyline`} />
                    <span className="deal-badge">{badge}</span>
                    <div className="deal-location">
                      <small>{flight.origin_code} <Plane size={13} /> {flight.destination_code}</small>
                      <h3>{flight.destination_city}</h3>
                      <span>from {flight.origin_city}</span>
                    </div>
                  </div>
                  <div className="deal-body">
                    <div className="airline-line">
                      <img className="mini-logo" src={`https://pics.avs.io/200/200/${flight.airline_code}.png`} alt="" />
                      <span>{flight.airline}</span>
                    </div>
                    <span className="muted">{flight.cabin ?? 'Economy'} · Round trip</span>
                    <div className="deal-price">
                      <div>
                        <strong>{money(flight.price)}</strong>
                        <del>{flight.original_price ? money(flight.original_price) : ''}</del>
                      </div>
                      <button onClick={() => onBook(flight)} aria-label={`Book flight to ${flight.destination_city}`}>
                        <ArrowRight />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export function AboutPage({ onSearch }: { onSearch: () => void }) {
  const steps = [
    { title: 'Search', copy: 'Enter where you are and where you are going. We show the airlines flying that route.' },
    { title: 'Customise', copy: 'Pick your cabin class and baggage. Your total updates as you go.' },
    { title: 'Confirm', copy: 'Our team reviews your booking and confirms it for you.' },
    { title: 'Get your e-ticket', copy: 'Download a barcoded e-ticket you can verify at any time.' },
    { title: 'Check in online', copy: 'Check in and get a QR boarding pass on your phone.' },
  ];

  return (
    <main className="page">
      <section className="page-hero">
        <span className="eyebrow coral"><span /> About Flyero</span>
        <h1>Booked by people,<br />not by a call queue.</h1>
        <p>Flyero is a small travel desk that finds the airline flying your route, holds your fare, and issues a ticket you can check in with from your phone.</p>
      </section>

      <section className="page-body">
        <div className="page-stats">
          <div><Globe2 size={20} /><strong>60+</strong><small>global hubs</small></div>
          <div><Plane size={20} /><strong>40+</strong><small>airlines</small></div>
          <div><ShieldCheck size={20} /><strong>100%</strong><small>reviewed bookings</small></div>
          <div><Headphones size={20} /><strong>24/7</strong><small>live support</small></div>
        </div>

        <h2 className="page-h2">From search to boarding in five steps</h2>
        <div className="step-grid">
          {steps.map((step, index) => (
            <article className="step-card" key={step.title}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </article>
          ))}
        </div>

        <div className="page-split">
          <div>
            <h2 className="page-h2">Why travellers stay with us</h2>
            <ul className="check-list">
              <li><CheckCircle2 size={18} /> Every fare is reviewed by a person before it is issued.</li>
              <li><CheckCircle2 size={18} /> e-tickets and boarding passes download straight to your phone.</li>
              <li><CheckCircle2 size={18} /> Live chat with the team that actually books your flight.</li>
              <li><CheckCircle2 size={18} /> Change of plan? Message us and we rebook the same day.</li>
            </ul>
          </div>
          <div className="page-note">
            <Ticket size={22} />
            <h3>Pay the way that suits you</h3>
            <p>Bank transfer, crypto or a money app. Choose your method at checkout and send the fare with your booking reference.</p>
            <button className="primary-button small-button" onClick={onSearch}>Find a flight</button>
          </div>
        </div>
      </section>
    </main>
  );
}

export function ContactPage({ email, phone }: { email: string; phone: string }) {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [sent, setSent] = useState('');

  useEffect(() => {
    void listPaymentMethods().then((list) => setMethods(list.filter((item) => item.active)));
  }, []);

  return (
    <main className="page">
      <section className="page-hero">
        <span className="eyebrow coral"><span /> Contact</span>
        <h1>Talk to the desk<br />that books your seat.</h1>
        <p>Email, phone or live chat. A real person answers, usually within the hour.</p>
      </section>

      <section className="page-body">
        <div className="contact-grid">
          <a className="contact-card" href={`mailto:${email}`}>
            <Mail size={20} />
            <strong>Email</strong>
            <span>{email}</span>
          </a>
          <a className="contact-card" href={`tel:${phone.replace(/[^+\d]/g, '')}`}>
            <Phone size={20} />
            <strong>Phone</strong>
            <span>{phone}</span>
          </a>
          <button className="contact-card" onClick={() => void import('@/lib/tawk').then((mod) => mod.openSupportChat())}>
            <Headphones size={20} />
            <strong>Live chat</strong>
            <span>Open the chat window</span>
          </button>
          <div className="contact-card static">
            <Clock3 size={20} />
            <strong>Hours</strong>
            <span>Every day, 24 hours</span>
          </div>
        </div>

        <div className="page-split">
          <form
            className="contact-form"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const subject = encodeURIComponent(`Website enquiry from ${form.get('name')}`);
              const body = encodeURIComponent(`${form.get('message')}\n\nReply to: ${form.get('email')}`);
              window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
              setSent('Your mail app is opening with the message ready to send.');
            }}
          >
            <h2 className="page-h2">Send a message</h2>
            <label>Your name<input name="name" required placeholder="Ada Okafor" /></label>
            <label>Email<input name="email" type="email" required placeholder="you@example.com" /></label>
            <label>Message<textarea name="message" rows={4} required placeholder="How can we help?" /></label>
            <button className="primary-button" type="submit">Send message</button>
            {sent && <p className="form-note"><CheckCircle2 size={15} /> {sent}</p>}
          </form>

          <div className="page-note">
            <Wallet size={22} />
            <h3>Payment methods we accept</h3>
            <ul className="plain-list payment-speed-list">
              {methods.map((method) => (
                <li key={method.id}>
                  <BadgeCheck size={15} />
                  <span>{method.label}</span>
                  <span className={`speed-chip ${paymentSpeed(method).tone}`}>{paymentSpeed(method).label}</span>
                </li>
              ))}
            </ul>
            <p className="page-note-tip">Crypto is the fastest way to clear a fare. Chime and Venmo clear fast too. A bank transfer can take up to 3 days to confirm.</p>
            <div className="page-note-foot"><MapPin size={15} /> Flyero Travel Ltd · London, United Kingdom</div>
          </div>
        </div>
      </section>
    </main>
  );
}

export function useDealCount(flights: Flight[]) {
  return flights.filter((flight) => flight.active !== false).length;
}

export const aboutHighlights = [Sparkles];
