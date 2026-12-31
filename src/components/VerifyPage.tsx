import { useEffect, useState } from "react";
import { BadgeCheck, Plane, ShieldAlert, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Verification = {
  reference: string;
  passenger_name: string;
  passenger_gender: string | null;
  travel_date: string;
  passengers: number;
  seat_number: string | null;
  boarding_group: string | null;
  status: string;
  total_amount: number;
  origin_city: string | null;
  origin_code: string | null;
  destination_city: string | null;
  destination_code: string | null;
  destination_country: string | null;
  airline: string | null;
  departure_time: string | null;
  arrival_time: string | null;
  duration: string | null;
  stopover_cities: string | null;
  payment_status: string | null;
};

const longDate = (value: string) =>
  new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

export function referenceFromLocation() {
  const search = new URLSearchParams(window.location.search);
  const fromQuery = search.get("ref");
  if (fromQuery) return fromQuery.trim();
  const match = window.location.pathname.match(/\/verify\/?([A-Za-z0-9-]+)?/);
  return match?.[1]?.trim() ?? "";
}

export default function VerifyPage() {
  const [reference] = useState(referenceFromLocation);
  const [state, setState] = useState<"loading" | "verified" | "missing">(
    "loading",
  );
  const [ticket, setTicket] = useState<Verification | null>(null);

  useEffect(() => {
    let mounted = true;
    if (!reference) {
      setState("missing");
      return;
    }
    void supabase
      .rpc("verify_ticket", { p_ref: reference })
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error || !data) {
          setState("missing");
          return;
        }
        const row = Array.isArray(data) ? data[0] : data;
        if (!row) {
          setState("missing");
          return;
        }
        setTicket(row as Verification);
        setState("verified");
      });
    return () => {
      mounted = false;
    };
  }, [reference]);

  const itineraryStops = String(ticket?.stopover_cities ?? "")
    .split(",")
    .map((city) => city.trim())
    .filter(Boolean);

  return (
    <div className="verify-page">
      <header className="verify-topbar">
        <a className="verify-brand" href="/">
          <span className="brand-mark">
            <Plane size={22} strokeWidth={2.5} />
          </span>
          <span>
            Flyero<span className="brand-dot">.</span>
          </span>
        </a>
        <a className="verify-back" href="/">
          Back to site
        </a>
      </header>

      <main className="verify-main">
        {state === "loading" && (
          <div className="verify-card verify-loading">
            <span className="verify-spinner" aria-hidden="true" />
            <p>Checking ticket authenticity…</p>
          </div>
        )}

        {state === "verified" && ticket && (
          <>
            <div className="verify-status is-verified">
              <BadgeCheck size={30} />
              <div>
                <h1>Ticket verified</h1>
                <p>
                  This document is an authentic Flyero ticket and the itinerary
                  below is current.
                </p>
              </div>
            </div>

            <div className="verify-card">
              <div className="verify-route">
                <div>
                  <small>From</small>
                  <strong>
                    {ticket.origin_code ?? "--"} · {ticket.origin_city ?? "--"}
                  </strong>
                  <span>{ticket.departure_time ?? "--:--"}</span>
                </div>
                <div className="verify-route-line">
                  <i />
                  <span>{ticket.duration ?? "Non-stop"}</span>
                </div>
                <div style={{ textAlign: "right" }}>
                  <small>To</small>
                  <strong>
                    {ticket.destination_code ?? "--"} ·{" "}
                    {ticket.destination_city ?? "--"}
                  </strong>
                  <span>{ticket.arrival_time ?? "--:--"}</span>
                </div>
              </div>

              <dl className="verify-grid">
                <div>
                  <dt>Passenger</dt>
                  <dd>{ticket.passenger_name}</dd>
                </div>
                <div>
                  <dt>Gender</dt>
                  <dd>{ticket.passenger_gender || "Not specified"}</dd>
                </div>
                <div>
                  <dt>Booking reference</dt>
                  <dd>{ticket.reference}</dd>
                </div>
                <div>
                  <dt>Travel date</dt>
                  <dd>{longDate(ticket.travel_date)}</dd>
                </div>
                <div>
                  <dt>Airline</dt>
                  <dd>{ticket.airline ?? "--"}</dd>
                </div>
                <div>
                  <dt>Destination country</dt>
                  <dd>{ticket.destination_country ?? "--"}</dd>
                </div>
                <div>
                  <dt>Travellers</dt>
                  <dd>{ticket.passengers}</dd>
                </div>
                <div>
                  <dt>Seat</dt>
                  <dd>{ticket.seat_number ?? "Pending check-in"}</dd>
                </div>
                <div>
                  <dt>Boarding group</dt>
                  <dd>
                    {ticket.boarding_group
                      ? `Group ${ticket.boarding_group}`
                      : "Pending check-in"}
                  </dd>
                </div>
                <div>
                  <dt>Booking status</dt>
                  <dd>{ticket.status}</dd>
                </div>
                <div>
                  <dt>Payment status</dt>
                  <dd>{ticket.payment_status ?? "Not recorded"}</dd>
                </div>
                <div>
                  <dt>Fare paid</dt>
                  <dd>
                    ${Number(ticket.total_amount ?? 0).toLocaleString("en-US")}
                  </dd>
                </div>
              </dl>

              <div className="verify-itinerary">
                <h2>Itinerary</h2>
                <ol>
                  <li>
                    <b>{ticket.origin_city}</b> — depart{" "}
                    {ticket.departure_time} on {longDate(ticket.travel_date)}
                  </li>
                  {itineraryStops.map((stop) => (
                    <li key={stop}>
                      <b>{stop}</b> — connection
                    </li>
                  ))}
                  <li>
                    <b>{ticket.destination_city}</b> — arrive{" "}
                    {ticket.arrival_time}
                  </li>
                </ol>
              </div>

              <p className="verify-disclaimer">
                This verification confirms only that Flyero holds a booking
                record matching this reference. It does not confirm that the
                passenger has checked in, that the flight is operating to
                schedule, or that travel documents are valid. Always confirm the
                departure gate and time with the operating airline. Flyero
                accepts no liability for decisions made in reliance on this
                page.
              </p>
            </div>
          </>
        )}

        {state === "missing" && (
          <>
            <div className="verify-status is-invalid">
              <ShieldAlert size={30} />
              <div>
                <h1>Not verified</h1>
                <p>
                  No ticket matches{" "}
                  {reference ? <b>{reference}</b> : "the supplied reference"}.
                </p>
              </div>
            </div>
            <div className="verify-card">
              <p className="verify-disclaimer">
                A ticket could not be verified. This can happen when the
                reference was mistyped, the booking was cancelled, or the
                document was not issued by Flyero. If you believe this is an
                error, contact support with the booking reference printed on
                your ticket. Do not travel on the strength of an unverified
                document.
              </p>
            </div>
          </>
        )}

        <p className="verify-foot">
          <ShieldCheck size={15} /> Flyero document verification ·{" "}
          <a href="/policies/privacy">Privacy</a> ·{" "}
          <a href="/policies/terms">Terms</a>
        </p>
      </main>
    </div>
  );
}
