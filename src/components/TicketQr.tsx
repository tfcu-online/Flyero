import { useEffect, useState } from "react";
import { qrDataUrlForPayload, ticketQrPayload, type TicketIdentity } from "@/lib/ticket";

/**
 * The same QR code the downloaded documents carry, drawn on screen from the same payload.
 * It replaces the third-party image service the boarding pass used to call.
 */
export function TicketQr({ booking, width = 200, className }: { booking: TicketIdentity; width?: number; className?: string }) {
  const payload = ticketQrPayload(booking);
  const [src, setSrc] = useState("");

  useEffect(() => {
    let active = true;
    void qrDataUrlForPayload(payload, width)
      .then((url) => { if (active) setSrc(url); })
      .catch(() => { if (active) setSrc(""); });
    return () => { active = false; };
  }, [payload, width]);

  return src
    ? <img className={className} src={src} alt="Ticket QR code" />
    : <span className={className ? `${className} qr-busy` : "qr-busy"} aria-label="Building QR code" />;
}
