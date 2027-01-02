import QRCode from "qrcode";

/**
 * The one ticket identity every QR code is drawn from: the boarding pass on screen, the downloaded
 * e-ticket, and the downloaded boarding pass. The payload is a verification link, so a phone camera
 * opens the verification page, and it carries the reference, the flight number and the ticket
 * number so a scan agrees with what the documents print.
 *
 * Nothing mutable goes in: no seat, no boarding group, no check-in state. Those change after the
 * documents are issued, and the code on a printed pass must still be the code we verify.
 */
export type FlightIdentity = {
  flight_id?: string | null;
  airline_code?: string | null;
  flight_number?: string | null;
};

export type TicketIdentity = FlightIdentity & {
  booking_reference: string;
  ticket_number?: string | null;
  flights?: FlightIdentity | null;
};

export const CANONICAL_ORIGIN = "https://flyero.trustonline.workers.dev";

const siteOrigin = () =>
  typeof window !== "undefined" && window.location.origin ? window.location.origin : CANONICAL_ORIGIN;

export const verifyUrl = (reference: string) =>
  `${siteOrigin()}/verify?ref=${encodeURIComponent(reference.trim().toUpperCase())}`;

/** A stable four digit tail, so a flight without a stored number still prints the same one twice. */
const stableDigits = (seed: string) => {
  let hash = 7;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) % 9000;
  return String(1000 + hash);
};

/**
 * The airline flight number. Set one on the flight and it wins; otherwise it is derived and stable.
 * Takes a booking (whose flight hangs off `flights`) or a flight row from the inventory.
 */
export const flightNumber = (identity: FlightIdentity & { booking_reference?: string | null; flights?: FlightIdentity | null }) => {
  const stored = (identity.flights?.flight_number ?? identity.flight_number ?? "").trim().toUpperCase();
  if (stored) return stored;
  const code = (identity.flights?.airline_code ?? identity.airline_code ?? "").trim().toUpperCase() || "FY";
  const seed = identity.flight_id || identity.flights?.flight_id || identity.booking_reference || "";
  return `${code}${stableDigits(seed)}`;
};

/** The exact string behind every ticket QR code. */
export const ticketQrPayload = (booking: TicketIdentity) => {
  const url = new URL(verifyUrl(booking.booking_reference));
  url.searchParams.set("flight", flightNumber(booking));
  if (booking.ticket_number) url.searchParams.set("ticket", booking.ticket_number.toUpperCase());
  return url.toString();
};

export const qrDataUrlForPayload = (payload: string, width = 512) =>
  QRCode.toDataURL(payload, {
    margin: 0,
    width,
    errorCorrectionLevel: "M",
    color: { dark: "#101d3d", light: "#ffffff" },
  });

export const ticketQrDataUrl = (booking: TicketIdentity, width = 512) =>
  qrDataUrlForPayload(ticketQrPayload(booking), width);
