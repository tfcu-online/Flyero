import { useCallback, useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  Camera,
  QrCode,
  ScanLine,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { SupportLauncher } from "@/components/SupportLauncher";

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
  ticket_number: string | null;
  flight_number: string | null;
};

// payments are confirmed at the desk, so the row reads a person's words rather than the raw column.
const PAYMENT_WORDS: Record<string, string> = {
  paid: "Paid",
  unpaid: "Unpaid",
  pending: "Awaiting confirmation",
  flagged: "Flagged",
  cancelled: "Cancelled",
};
const paymentWords = (value: string | null) =>
  value ? PAYMENT_WORDS[value.toLowerCase()] ?? value : "Waiting";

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

// Ticket QR codes hold either the verification link or the bare reference.
function referenceFromScan(raw: string) {
  const value = raw.trim();
  if (!value) return "";
  const fromQuery = value.match(/[?&]ref=([A-Za-z0-9-]+)/);
  if (fromQuery) return fromQuery[1].toUpperCase();
  const fromPath = value.match(/\/verify\/([A-Za-z0-9-]+)/);
  if (fromPath) return fromPath[1].toUpperCase();
  const bare = value.match(/^[A-Za-z0-9-]{4,24}$/);
  return bare ? bare[0].toUpperCase() : "";
}

export default function VerifyPage() {
  const [value, setValue] = useState(referenceFromLocation);
  const [reference, setReference] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "verified" | "missing">(
    referenceFromLocation() ? "loading" : "idle",
  );
  const [ticket, setTicket] = useState<Verification | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopScan = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);

  const verify = useCallback(async (input: string) => {
    // A pasted scan result is the whole verification link; keep only the reference it carries.
    const clean = (referenceFromScan(input) || input.trim()).toUpperCase();
    if (!clean) return;
    setValue(clean);
    setReference(clean);
    setState("loading");
    setTicket(null);

    const { data, error } = await supabase.rpc("verify_ticket", { p_ref: clean });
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
  }, []);

  useEffect(() => {
    const initial = referenceFromLocation();
    if (initial) void verify(initial);
  }, [verify]);

  useEffect(() => {
    if (!scanning) return;

    const Detector = (
      window as unknown as {
        BarcodeDetector?: new (options: { formats: string[] }) => {
          detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;

    if (!Detector) {
      setScanNote(
        "This browser cannot scan QR codes. Type the reference printed on your ticket instead.",
      );
      stopScan();
      return;
    }

    let cancelled = false;
    let timer = 0;
    const detector = new Detector({ formats: ["qr_code"] });
    const video = videoRef.current;

    void navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (video) {
          video.srcObject = stream;
          void video.play();
        }
        const tick = async () => {
          if (cancelled) return;
          try {
            const codes = await detector.detect(video as HTMLVideoElement);
            const found = codes
              .map((code) => referenceFromScan(code.rawValue ?? ""))
              .find((ref) => ref);
            if (found) {
              stopScan();
              void verify(found);
              return;
            }
          } catch {
            /* the frame was not ready, try the next one */
          }
          timer = window.setTimeout(() => void tick(), 350);
        };
        void tick();
      })
      .catch(() => {
        setScanNote("We could not open the camera. Allow camera access, or type the reference.");
        stopScan();
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [scanning, stopScan, verify]);

  const itineraryStops = String(ticket?.stopover_cities ?? "")
    .split(",")
    .map((city) => city.trim())
    .filter(Boolean);

  return (
    <div className="verify-page">
      <header className="verify-topbar">
        <a className="verify-brand" href="/">
          <span className="brand-mark">
            <img src="/flyero-mark.png" alt="" />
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
        <form
          className="verify-search"
          onSubmit={(event) => {
            event.preventDefault();
            void verify(value);
          }}
        >
          <div className="verify-search-head">
            <span className="verify-search-icon">
              <ShieldCheck size={20} />
            </span>
            <div className="verify-search-copy">
              <h1>Verify a ticket</h1>
              <p>Type the ticket or booking reference, or scan the QR code on the document.</p>
            </div>
          </div>
          <div className="verify-search-row">
            <label>
              <span>Ticket or booking reference</span>
              <div className="verify-input">
                <QrCode size={18} />
                <input
                  value={value}
                  onChange={(event) => setValue(event.target.value.toUpperCase())}
                  placeholder="FYTEST01"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={24}
                />
              </div>
            </label>
            <button className="primary-button verify-submit" type="submit">
              <Search size={18} /> Verify
            </button>
            <button
              className="outline-button verify-scan-button"
              type="button"
              onClick={() => {
                setScanNote("");
                setScanning(true);
              }}
            >
              <ScanLine size={18} /> Scan QR
            </button>
          </div>
          {scanNote && <p className="verify-scan-note">{scanNote}</p>}
        </form>

        {state === "idle" && (
          <div className="verify-card verify-hint">
            <Camera size={22} />
            <p>
              The reference is printed next to the barcode on your e-ticket or boarding pass.
              It looks like FYTEST01.
            </p>
          </div>
        )}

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
                <h2>Ticket verified</h2>
                <p>
                  This document is an authentic Flyero ticket and the itinerary below is
                  current.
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
                    {ticket.destination_code ?? "--"} · {ticket.destination_city ?? "--"}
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
                  <dd>{ticket.status === "confirmed" ? "Confirmed" : ticket.status === "cancelled" ? "Cancelled" : "Waiting"}</dd>
                </div>
                {ticket.flight_number && (
                  <div>
                    <dt>Flight number</dt>
                    <dd>{ticket.flight_number}</dd>
                  </div>
                )}
                {ticket.ticket_number && (
                  <div>
                    <dt>Ticket number</dt>
                    <dd>{ticket.ticket_number}</dd>
                  </div>
                )}
                <div>
                  <dt>Payment status</dt>
                  <dd>{paymentWords(ticket.payment_status)}</dd>
                </div>
                <div>
                  <dt>Fare paid</dt>
                  <dd>${Number(ticket.total_amount ?? 0).toLocaleString("en-US")}</dd>
                </div>
              </dl>

              <div className="verify-itinerary">
                <h2>Itinerary</h2>
                <ol>
                  <li>
                    <b>{ticket.origin_city}</b> — depart {ticket.departure_time} on{" "}
                    {longDate(ticket.travel_date)}
                  </li>
                  {itineraryStops.map((stop) => (
                    <li key={stop}>
                      <b>{stop}</b> — connection
                    </li>
                  ))}
                  <li>
                    <b>{ticket.destination_city}</b> — arrive {ticket.arrival_time}
                  </li>
                </ol>
              </div>

              <p className="verify-disclaimer">
                This verification confirms only that Flyero holds a booking record matching
                this reference. It does not confirm that the passenger has checked in, that
                the flight is operating to schedule, or that travel documents are valid.
                Always confirm the departure gate and time with the operating airline.
                Flyero accepts no liability for decisions made in reliance on this page.
              </p>
            </div>
          </>
        )}

        {state === "missing" && (
          <>
            <div className="verify-status is-invalid">
              <ShieldAlert size={30} />
              <div>
                <h2>Not verified</h2>
                <p>No ticket matches {reference ? <b>{reference}</b> : "that reference"}.</p>
              </div>
            </div>
            <div className="verify-card">
              <p className="verify-disclaimer">
                A ticket could not be verified. This can happen when the reference was
                mistyped, the booking was cancelled, or the document was not issued by
                Flyero. Check the reference and try again, or contact support with the
                booking reference printed on your ticket. Do not travel on the strength of
                an unverified document.
              </p>
            </div>
          </>
        )}

        <p className="verify-foot">
          <ShieldCheck size={15} /> Flyero document verification ·{" "}
          <a href="/policies/privacy">Privacy</a> · <a href="/policies/terms">Terms</a>
        </p>
      </main>

      {scanning && (
        <div className="scan-overlay" role="dialog" aria-label="Scan ticket QR code">
          <div className="scan-panel">
            <div className="scan-head">
              <span>Scan the QR code</span>
              <button type="button" onClick={stopScan} aria-label="Close scanner">
                <X size={18} />
              </button>
            </div>
            <div className="scan-frame">
              <video ref={videoRef} muted playsInline />
              <span className="scan-corners" aria-hidden="true" />
            </div>
            <p>Point the camera at the QR code on your e-ticket or boarding pass.</p>
          </div>
        </div>
      )}
      <SupportLauncher />
    </div>
  );
}
