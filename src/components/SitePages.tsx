import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, CheckCircle2, Clock3, Globe2, Headphones, Mail, MapPin, Phone, Plane,
  Radio, ShieldCheck, Sparkles, Ticket,
} from 'lucide-react';
import type { Flight } from '@/App';
import { fetchLiveNearby } from '@/lib/liveFlights';
import { AirlineLogo } from "@/components/AirlineLogo";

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
                      <AirlineLogo className="mini-logo" code={flight.airline_code} />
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
            <h3>Booked with a real desk</h3>
            <p>Send your booking and our team confirms the fare, then issues your e-ticket. No call queue and no waiting on hold.</p>
            <button className="primary-button small-button" onClick={onSearch}>Find a flight</button>
          </div>
        </div>
      </section>
    </main>
  );
}

export function ContactPage({ email, phone }: { email: string; phone: string }) {
  const [sent, setSent] = useState('');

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
            <MapPin size={22} />
            <h3>Flyero Travel Ltd</h3>
            <p>London, United Kingdom. A real person reads every message and answers, usually within the hour.</p>
            <div className="page-note-foot"><Clock3 size={15} /> Open every day, 24 hours</div>
          </div>
        </div>
      </section>
    </main>
  );
}

export function HelpPage({ email, phone, onCheckIn, onContact }: { email: string; phone: string; onCheckIn: () => void; onContact: () => void }) {
  const topics = [
    {
      icon: <Ticket size={20} />,
      title: 'Check in and get your boarding pass',
      copy: 'Enter your booking reference and surname, then download a QR boarding pass to your phone.',
      action: 'Check in now',
      onClick: onCheckIn,
    },
    {
      icon: <Plane size={20} />,
      title: 'Baggage allowances',
      copy: 'Cabin and checked limits for each cabin class, plus what to do with sports equipment.',
      action: 'Read the baggage policy',
      href: '/policies/baggage',
    },
    {
      icon: <Clock3 size={20} />,
      title: 'Change or cancel a booking',
      copy: 'What we can change, what it costs, and how long a refund takes once a payment clears.',
      action: 'Read the refund policy',
      href: '/policies/refunds',
    },
    {
      icon: <ShieldCheck size={20} />,
      title: 'Verify an e-ticket',
      copy: 'Scan the QR code on a ticket, or paste the reference, to confirm it was issued by us.',
      action: 'Open verification',
      href: '/verify',
    },
    {
      icon: <Globe2 size={20} />,
      title: 'Documents and visas',
      copy: 'Passport validity, visas and health forms to check before you fly.',
      action: 'Read the terms',
      href: '/policies/terms',
    },
    {
      icon: <Headphones size={20} />,
      title: 'Talk to a person',
      copy: 'Email, phone or live chat with the desk that books your seat.',
      action: 'Contact the desk',
      onClick: onContact,
    },
  ];

  return (
    <main className="page">
      <section className="page-hero">
        <span className="eyebrow coral"><span /> Help centre</span>
        <h1>Answers before<br />you have to ask.</h1>
        <p>Check-in, baggage, changes and documents. If the answer is not here, the desk is one tap away.</p>
      </section>

      <section className="page-body">
        <div className="help-grid">
          {topics.map((topic) => (
            <article className="help-card" key={topic.title}>
              <span className="help-icon">{topic.icon}</span>
              <h3>{topic.title}</h3>
              <p>{topic.copy}</p>
              {topic.href ? (
                <a className="help-link" href={topic.href}>{topic.action} <ArrowRight size={15} /></a>
              ) : (
                <button className="help-link" onClick={topic.onClick}>{topic.action} <ArrowRight size={15} /></button>
              )}
            </article>
          ))}
        </div>

        <div className="page-split">
          <div>
            <h2 className="page-h2">Still stuck?</h2>
            <ul className="check-list">
              <li><CheckCircle2 size={18} /> Email {email} and a person reads it, usually within the hour.</li>
              <li><CheckCircle2 size={18} /> Call {phone} any time, every day of the year.</li>
              <li><CheckCircle2 size={18} /> Live chat reaches the same team that issues your ticket.</li>
            </ul>
          </div>
          <div className="page-note">
            <Headphones size={22} />
            <h3>Talk to the desk</h3>
            <p>Bookings, changes, refunds and documents are all handled by the same team.</p>
            <button className="primary-button small-button" onClick={onContact}>Contact us</button>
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
