import type { FormEvent } from "react";
import { X } from "lucide-react";
import type { Booking, Flight } from "@/App";

type ModalShellProps = {
  label: string;
  title: string;
  eyebrow: string;
  note?: string;
  submitLabel: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  children: React.ReactNode;
};

function ModalShell({ label, title, eyebrow, note, submitLabel, onSubmit, onClose, children }: ModalShellProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={label} onMouseDown={onClose}>
      <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <span className="eyebrow coral"><span /> {eyebrow}</span>
            <h2>{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label={`Close ${label}`}><X size={18} /></button>
        </div>
        <form onSubmit={onSubmit}>
          {children}
          {note && <p className="payment-warning">{note}</p>}
          <div className="modal-actions">
            <button className="primary-button" type="submit">{submitLabel}</button>
            <button className="outline-button" type="button" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Add or edit a flight in the inventory. Field names are read by `saveFlight` in App.tsx. */
export function FlightFormModal({ open, flight, note, onSubmit, onClose }: {
  open: boolean;
  flight: Flight | null;
  note?: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <ModalShell
      label={flight ? "Edit flight" : "Simulate a flight"}
      title={flight ? "Edit flight" : "Simulate a flight"}
      eyebrow="Flight inventory"
      note={note}
      submitLabel={flight ? "Save flight" : "Publish flight"}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <div className="admin-form-grid">
        <label>Origin code<input name="origin_code" defaultValue={flight?.origin_code ?? ""} placeholder="JNB" required /></label>
        <label>Origin city<input name="origin_city" defaultValue={flight?.origin_city ?? ""} placeholder="Johannesburg" required /></label>
        <label>Destination code<input name="destination_code" defaultValue={flight?.destination_code ?? ""} placeholder="SAN" required /></label>
        <label>Destination city<input name="destination_city" defaultValue={flight?.destination_city ?? ""} placeholder="San Diego" required /></label>
        <label>Destination country<input name="destination_country" defaultValue={flight?.destination_country ?? ""} placeholder="United States" required /></label>
        <label>Airline<input name="airline" defaultValue={flight?.airline ?? ""} placeholder="Delta Air Lines" required /></label>
        <label>Airline code<input name="airline_code" defaultValue={flight?.airline_code ?? ""} placeholder="DL" required /></label>
        <label>
          Flight number
          <input name="flight_number" defaultValue={flight?.flight_number ?? ""} placeholder="DL 4821" />
          <small>Printed on the pass and encoded in the ticket QR. Left empty, one is derived from the airline code and the flight.</small>
        </label>
        <label>Departure date<input type="date" name="departure_date" defaultValue={flight?.departure_date ?? ""} /></label>
        <label>Departure time<input name="departure_time" defaultValue={flight?.departure_time ?? ""} placeholder="12:30 PM" required /></label>
        <label>Arrival date<input type="date" name="arrival_date" defaultValue={flight?.arrival_date ?? ""} /></label>
        <label>Arrival time<input name="arrival_time" defaultValue={flight?.arrival_time ?? ""} placeholder="1:35 PM" required /></label>
        <label>Duration<input name="duration" defaultValue={flight?.duration ?? ""} placeholder="33h 11m" required /></label>
        <label>Fare (USD)<input type="number" name="price" min="0" step="0.01" defaultValue={flight?.price ?? ""} required /></label>
        <label>Seats left<input type="number" name="seats_left" min="0" defaultValue={flight?.seats_left ?? 9} required /></label>
        <label className="wide-field">
          Stopovers
          <input name="stopover_cities" defaultValue={flight?.stopover_cities ?? ""} placeholder="Suriname, Atlanta" />
          <small>Comma separated. Leave empty for a non-stop flight.</small>
        </label>
        <label className="wide-field">Route image URL<input name="image_url" defaultValue={flight?.image_url ?? ""} placeholder="https://…" /></label>
      </div>
    </ModalShell>
  );
}

/** Correct a booking at the desk. Field names are read by `saveBooking` in App.tsx. */
export function BookingFormModal({ booking, note, onSubmit, onClose }: {
  booking: Booking | null;
  note?: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  if (!booking) return null;
  return (
    <ModalShell
      label="Modify booking"
      title={`Modify ${booking.booking_reference}`}
      eyebrow="Traveller desk"
      note={note}
      submitLabel="Save booking"
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <div className="admin-form-grid">
        <label>Passenger<input name="passenger_name" defaultValue={booking.passenger_name} required /></label>
        <label>Email<input type="email" name="passenger_email" defaultValue={booking.passenger_email} required /></label>
        <label>Phone<input name="passenger_phone" defaultValue={booking.passenger_phone ?? ""} /></label>
        <label>
          Gender
          <select name="passenger_gender" defaultValue={booking.passenger_gender ?? "Prefer not to say"}>
            <option>Female</option><option>Male</option><option>Prefer not to say</option>
          </select>
        </label>
        <label>Travel date<input type="date" name="travel_date" defaultValue={booking.travel_date} required /></label>
        <label>Arrival date<input type="date" name="arrival_date" defaultValue={booking.arrival_date ?? ""} /></label>
        <label>Seat<input name="seat_number" defaultValue={booking.seat_number ?? ""} placeholder="20A" /></label>
        <label>Total paid (USD)<input type="number" name="total_amount" min="0" step="0.01" defaultValue={booking.total_amount} required /></label>
        <label>
          Status
          <select name="status" defaultValue={booking.status}>
            <option value="pending">Waiting for payment</option>
            <option value="confirmed">Confirmed / paid</option>
            <option value="rejected">Flagged</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <small>Confirmed also marks the ticket paid, and the traveller is notified.</small>
        </label>
        {booking.flight_id && <label>Airline<input name="airline" defaultValue={booking.flights?.airline ?? ""} /></label>}
        {booking.flight_id && <label>Airline code<input name="airline_code" defaultValue={booking.flights?.airline_code ?? ""} /></label>}
        {booking.flight_id && (
          <label>
            Flight number
            <input name="flight_number" defaultValue={booking.flights?.flight_number ?? ""} placeholder="DL 4821" />
            <small>The number lives on the flight, so every ticket on it prints the same one.</small>
          </label>
        )}
        {booking.flight_id && <label>Departure time<input name="departure_time" defaultValue={booking.flights?.departure_time ?? ""} /></label>}
        {booking.flight_id && <label>Arrival time<input name="arrival_time" defaultValue={booking.flights?.arrival_time ?? ""} /></label>}
      </div>
    </ModalShell>
  );
}
