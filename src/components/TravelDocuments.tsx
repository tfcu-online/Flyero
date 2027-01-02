import QRCode from "qrcode";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useState } from "react";
import type { Booking } from "@/App";
import { Download, FileText, Printer } from "lucide-react";

type DocumentKind = "eticket" | "boarding";

const fallbackPhoto =
  "https://images.pexels.com/photos/460672/pexels-photo-460672.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";

// Passengers walking out to board — used as the faint backdrop of the document body.
const boardingPhoto =
  "https://images.pexels.com/photos/723240/pexels-photo-723240.jpeg?auto=compress&cs=tinysrgb&h=760&w=1200";

const esc = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ] as string,
  );

const longDate = (value: string) =>
  new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

const compactDate = (value: string) =>
  new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** 18:35 and 6:35 PM both print as 6:35 PM. */
const clockLabel = (value?: string | null) => {
  const match = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec((value ?? "").trim());
  if (!match) return value ?? "--:--";
  const suffix = match[3] ?? (Number(match[1]) >= 12 ? "PM" : "AM");
  const hours = match[3] ? Number(match[1]) : Number(match[1]) % 12 || 12;
  return `${hours}:${match[2]} ${suffix.toUpperCase()}`;
};

const clockMinutes = (value?: string | null) => {
  const match = /^(\d{1,2}):(\d{2})/.exec(value ?? "");
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

const durationMinutes = (value?: string | null) => {
  const hours = /(\d+)\s*h/i.exec(value ?? "");
  const minutes = /(\d+)\s*m/i.exec(value ?? "");
  if (!hours && !minutes) return null;
  return (hours ? Number(hours[1]) * 60 : 0) + (minutes ? Number(minutes[1]) : 0);
};

/** Local date the aircraft lands, worked out from the block time. */
const arrivalDate = (travelDate: string, departure?: string | null, arrival?: string | null, duration?: string | null) => {
  const depart = clockMinutes(departure);
  const block = durationMinutes(duration);
  let days = 0;
  if (depart !== null && block !== null) days = Math.floor((depart + block) / 1440);
  else {
    const land = clockMinutes(arrival);
    if (depart !== null && land !== null && land <= depart) days = 1;
  }
  const date = new Date(`${travelDate}T12:00:00`);
  date.setDate(date.getDate() + days);
  return isoDate(date);
};

export const verifyUrl = (reference: string) => {
  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "https://flyero.trustonline.workers.dev";
  return `${origin}/verify?ref=${encodeURIComponent(reference)}`;
};

const ETICKET_WIDTH = 794;
const ETICKET_HEIGHT = 1123;
/* The signed-off e-ticket artwork: every rule, label, term and footer is printed on it.
   Values are placed over it in the artwork's own pixel space. */
const PAPER_WIDTH = 1448;
const PAPER_HEIGHT = 2048;
/* The downloadable boarding pass is a 12 x 5 in landscape sheet carrying the same layout as
   the e-ticket without the terms. Laid out at 150 px to the inch and rasterised at 2x, so the
   file is 300 dpi. jsPDF measures px at 96 to the inch. */
const PASS_WIDTH = 1800;
const PASS_HEIGHT = 750;
const PASS_PDF_WIDTH = 12 * 96;
const PASS_PDF_HEIGHT = 5 * 96;

const footerNotice =
  "Arrive at the airport 2 hours before departure · Gate closes 30 minutes before boarding";

const ruleGradient =
  "linear-gradient(90deg, #ff3b3b 0%, #e83f8f 24%, #a13bff 50%, #4a6bff 74%, #6fa8ff 100%)";

const planeIcon = (size: number, color = "#ffffff") =>
  `<svg class="plane" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" aria-hidden="true"><path d="M21.6 11.1 13.4 8.9 9.7 2.4c-.2-.3-.5-.5-.9-.5h-1c-.5 0-.8.4-.7.9l1.4 6.9-4.1-1.2-1.6-2c-.2-.2-.4-.3-.7-.3h-.8c-.4 0-.7.4-.6.8l.9 4.2-.9 4.2c-.1.4.2.8.6.8h.8c.3 0 .5-.1.7-.3l1.6-2 4.1-1.2-1.4 6.9c-.1.5.2.9.7.9h1c.4 0 .7-.2.9-.5l3.7-6.5 8.2-2.2c.5-.1.8-.5.8-1s-.3-.9-.8-1z"/></svg>`;

const tickIcon = (size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#16a34a"/><path d="M6.4 12.4 10.2 16.2 17.6 8.8" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const statusChip = (label: string, size: number, tone: "light" | "dark") =>
  `<span class="status status-${tone}"><b>${esc(label)}</b>${tickIcon(size)}</span>`;

const paperUrl = () =>
  `${typeof window !== "undefined" && window.location.origin ? window.location.origin : ""}/eticket-paper.png`;

const brandMark = () =>
  `${typeof window !== "undefined" && window.location.origin ? window.location.origin : ""}/flyero-mark.png`;

const footerBar = (fontSize: number, iconSize: number, height: number) => `
    <div class="bar" style="height:${height}px">
      <img class="bar-logo" src="${esc(brandMark())}" alt="" />
      <span class="bar-note" style="font-size:${fontSize}px">${esc(footerNotice)}</span>
      <span class="bar-icon">${planeIcon(iconSize)}</span>
    </div>`;

export function buildDocumentHtml(
  booking: Booking,
  kind: DocumentKind,
  qrDataUrl: string,
) {
  const isBoarding = kind === "boarding";
  const origin = booking.flights?.origin_city ?? "Origin";
  const destination = booking.flights?.destination_city ?? "Destination";
  const originCode =
    booking.flights?.origin_code?.toUpperCase() ??
    origin.slice(0, 3).toUpperCase();
  const destinationCode =
    booking.flights?.destination_code?.toUpperCase() ??
    destination.slice(0, 3).toUpperCase();
  const airline = booking.flights?.airline ?? "Flyero";
  const photo = booking.flights?.image_url || fallbackPhoto;
  const title = isBoarding ? "Boarding Pass" : "E-Ticket";
  const badge = isBoarding ? "Verified boarding pass" : "Verified e-ticket";
  const seat = booking.seat_number ?? (isBoarding ? "--" : "Pending check-in");
  const departureTime = booking.flights?.departure_time ?? "--:--";
  const arrivalTime = booking.flights?.arrival_time ?? "--:--";
  const gender = booking.passenger_gender || "Not specified";
  const stopoverCities = String(booking.flights?.stopover_cities ?? "")
    .split(",")
    .map((city) => city.trim())
    .filter(Boolean);
  const stopoverLabel = stopoverCities.length
    ? stopoverCities.join(" -> ")
    : "Non-stop";
  const stopCount = stopoverCities.length;
  // An admin can pin the arrival date on the booking; otherwise it follows the times and duration.
  const landingDate =
    booking.arrival_date ??
    arrivalDate(
      booking.travel_date,
      booking.flights?.departure_time,
      booking.flights?.arrival_time,
      booking.flights?.duration,
    );

  const reference = booking.booking_reference;
  const stopsVia = stopCount
    ? `VIA ${stopoverLabel.toUpperCase()}`
    : "DIRECT";
  const flightTimeLabel = String(booking.flights?.duration ?? "--")
    .toUpperCase()
    .replace(/\s+/g, "");
  const passStops = stopCount
    ? `${stopCount} stop${stopCount > 1 ? "s" : ""} · via ${stopoverLabel}`
    : "0 stops · direct";

  // Shared reset: every document renders upright, non-italic text on a single baseline grid.
  const baseCss = `
    .flydoc, .flydoc * { font-style: normal; font-synthesis: none; box-sizing: border-box; }
    .flydoc { display: flex; flex-direction: column; overflow: hidden; background: #ffffff; color: #101d3d; font-family: "Helvetica Neue", Arial, Helvetica, sans-serif; border-radius: 0; border: 0; }
    .flydoc .brand { font-weight: 800; letter-spacing: -0.4px; }
    .flydoc .brand .word { color: inherit; }
    .flydoc .brand .dot { color: #ff3b3b; }
    .flydoc .plane { display: block; flex: none; }
    .flydoc .qr { display: block; border: 0; border-radius: 0; box-shadow: none; padding: 0; background: #fff; }
    .flydoc .rule { width: 100%; background: ${ruleGradient}; flex: none; }
    .flydoc .status { display: inline-flex; align-items: center; gap: 9px; }
    .flydoc .status svg, .flydoc .bar svg { display: block; flex: none; }
    .flydoc .brand-logo { display: block; border-radius: 5px; background: #ffffff; object-fit: contain; }
    .flydoc .status b { font-weight: 800; letter-spacing: 3px; text-transform: uppercase; }
    /* Padding does the centring so the label keeps equal space above and below. */
    .flydoc .badge { display: inline-block; font-weight: 800; text-transform: uppercase; color: #0b1736; background: #f7b500; border-bottom: 5px solid #c9931a; letter-spacing: 1.5px; line-height: 1; text-align: center; }
    .flydoc .status-light b { color: #16a34a; }
    .flydoc .status-dark b { color: #4ade80; }
    .flydoc .soft { color: #7b88a1; font-style: italic; font-synthesis: style; }
    .flydoc .bar { background: #ff3b3b; color: #ffffff; display: flex; flex-wrap: nowrap; align-items: center; justify-content: space-between; gap: 12px; padding: 0 18px; flex: none; }
    .flydoc .bar .bar-icon { display: block; line-height: 0; flex: none; }
    .flydoc .bar .bar-note { flex: 1 1 auto; min-width: 0; text-align: center; white-space: nowrap; overflow: hidden; color: #ffffff; line-height: 1; align-self: center; }
    .flydoc .bar .bar-logo { width: 16px; height: 16px; border-radius: 4px; background: #ffffff; display: block; flex: none; }
    /* The sheet layout is shared by both documents; each one only sets the size variables. */
    .flydoc .sheet { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; position: relative; }
    .flydoc .sheet:before { content: ''; position: absolute; inset: 0; background-image: url('${esc(boardingPhoto)}'); background-size: cover; background-position: center 42%; opacity: .3; }
    .flydoc .sheet:after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(250, 251, 255, .68) 0%, rgba(240, 245, 253, .86) 100%); }
    .flydoc .sheet > * { position: relative; z-index: 1; }
    .flydoc .body { flex: 1 1 auto; display: flex; flex-direction: column; justify-content: flex-start; gap: var(--sheet-gap, 22px); padding: var(--body-pad, 22px 34px 10px); }
    .flydoc .route { border: 1px solid #e2e8f5; background: rgba(255, 255, 255, .78); padding: var(--route-pad, 30px 24px); margin-bottom: var(--route-gap, 0); }
    .flydoc .route .ports { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 14px; }
    .flydoc .route .port b { display: block; font-size: var(--port-size, 26px); font-weight: 800; color: #0b1736; line-height: 1; letter-spacing: -0.6px; }
    .flydoc .route .port span { display: block; font-size: var(--port-city, 11px); color: #6b7a95; margin-top: 3px; }
    .flydoc .route .port.right { text-align: right; }
    .flydoc .route .flightpath { display: block; border-top: 1px solid #c9d4ec; position: relative; }
    .flydoc .route .flightpath:after { content: ''; position: absolute; right: 0; top: -5px; border-left: 10px solid #ff3b3b; border-top: 5px solid transparent; border-bottom: 5px solid transparent; }
    .flydoc .route .times { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: var(--times-gap, 14px); }
    .flydoc .route .time.right { text-align: right; }
    .flydoc .route .times small { display: block; font-size: var(--label-size, 9px); letter-spacing: 1.3px; text-transform: uppercase; color: #7b88a1; }
    .flydoc .route .times b { display: block; font-size: var(--time-size, 30px); font-weight: 800; color: #0b1736; line-height: 1.1; margin-top: 3px; }
    .flydoc .route .times span { display: block; font-size: var(--date-size, 10px); letter-spacing: 0.6px; color: #4d5b75; margin-top: 2px; }
    .flydoc .route .meta { display: flex; justify-content: space-between; gap: 10px; margin-top: var(--meta-gap, 14px); padding-top: 12px; border-top: 1px solid #eef2fa; font-size: var(--meta-size, 10px); letter-spacing: 1.1px; text-transform: uppercase; color: #5b6a86; }
    .flydoc .foot-qr { margin-top: auto; padding-top: 8px; display: flex; align-items: center; justify-content: center; gap: 14px; }
    .flydoc .foot-qr .qr { width: var(--qr-size, 150px); height: var(--qr-size, 150px); }
    .flydoc .foot-qr small { font-size: 8px; letter-spacing: 1px; text-transform: uppercase; color: #7b88a1; text-align: center; }
    .flydoc .passenger { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: var(--pax-pad, 12px 0 10px); color: #101d3d; border-bottom: 1px solid #e2e8f5; }
    .flydoc .passenger small { display: block; font-size: var(--label-size, 9px); letter-spacing: 1.6px; text-transform: uppercase; color: #6b7a95; }
    .flydoc .passenger .name { display: block; margin-top: 4px; font-size: var(--name-size, 31px); font-weight: 800; letter-spacing: -0.5px; color: #0b1736; line-height: 1.15; }
    .flydoc .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--grid-gap, 18px 20px); margin-top: 2px; }
    .flydoc .grid div { border-bottom: 1px solid rgba(226, 232, 245, .95); padding-bottom: var(--grid-pad, 8px); }
    .flydoc .grid small { display: block; font-size: var(--label-size, 9px); letter-spacing: 1.2px; text-transform: uppercase; color: #6b7a95; }
    .flydoc .grid strong { display: block; font-size: var(--value-size, 14.5px); line-height: 1.4; color: #101d3d; margin-top: 3px; }
  `;

  if (isBoarding) {
    // Same sheet as the e-ticket — header, route card, passenger, detail grid, QR and footer —
    // on 12 x 5 in landscape stock and without the terms block.
    const boardingCells: [string, string][] = [
      ["Reference", reference],
      ["Travel date", longDate(booking.travel_date)],
      ["Airline", airline],
      ["Cabin", "Economy"],
      ["Seat", seat],
      ["Routing", stopoverLabel],
      ["Passenger type", "Adult"],
      ["Gender", gender],
      ["Total paid", `${Number(booking.total_amount).toLocaleString("en-US")} USD`],
    ];

    return `<div class="flydoc pass-paper" xmlns="http://www.w3.org/1999/xhtml">
    <style>
      ${baseCss}
      .flydoc.pass-paper { position: relative; width: ${PASS_WIDTH}px; height: ${PASS_HEIGHT}px; overflow: hidden; background: #ffffff; color: #0a1633; font-family: Roboto, "Helvetica Neue", Arial, sans-serif; }
      /* Header */
      .flydoc.pass-paper .head { flex: none; position: relative; padding: 18px 40px 18px; background-image: url('${esc(photo)}'); background-size: cover; background-position: center 40%; color: #ffffff; }
      .flydoc.pass-paper .head:before { content: ''; position: absolute; inset: 0; background: linear-gradient(112deg, rgba(6, 16, 44, .96) 20%, rgba(9, 26, 74, .9) 62%, rgba(12, 40, 110, .78)); }
      .flydoc.pass-paper .head > * { position: relative; }
      .flydoc.pass-paper .head-top { display: flex; align-items: center; justify-content: space-between; gap: 30px; }
      .flydoc.pass-paper .brand { display: inline-flex; align-items: center; gap: 12px; font-size: 32px; font-weight: 700; letter-spacing: -0.5px; line-height: 1; }
      .flydoc.pass-paper .brand-logo { width: 38px; height: 38px; border-radius: 8px; }
      .flydoc.pass-paper .head-right { display: flex; align-items: center; gap: 30px; }
      .flydoc.pass-paper .badge { font-size: 14px; padding: 10px 20px; letter-spacing: 1.7px; border-bottom-width: 5px; }
      .flydoc.pass-paper .ref { font-size: 21px; font-weight: 500; letter-spacing: 3.2px; color: #ffffff; line-height: 1; white-space: nowrap; }
      .flydoc.pass-paper .ref b { font-weight: 700; letter-spacing: 1.8px; }
      .flydoc.pass-paper h1 { margin: 12px 0 0; font-size: 60px; line-height: 1; font-weight: 700; letter-spacing: -1.2px; text-transform: uppercase; }
      .flydoc.pass-paper .sub { margin: 8px 0 0; font-size: 15px; font-weight: 500; letter-spacing: 3px; color: #cfd9f2; }
      .flydoc.pass-paper .rule { height: 8px; }
      /* Body: route card and QR, then the passenger, then the detail grid. */
      .flydoc.pass-paper .body { flex: 1 1 auto; display: grid; grid-template-columns: 1fr 300px; grid-template-rows: auto auto auto; gap: 14px 40px; align-content: space-between; padding: 10px 44px 14px; }
      .flydoc.pass-paper .route { grid-column: 1; grid-row: 1; border: 1px solid #e2e8f5; background: rgba(255, 255, 255, .95); padding: 9px 24px 8px; }
      .flydoc.pass-paper .ports { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 22px; }
      .flydoc.pass-paper .port b { font-size: 42px; font-weight: 700; letter-spacing: -1.2px; line-height: 1; color: #0a1633; }
      .flydoc.pass-paper .port span { display: block; font-size: 17px; color: #808b9e; margin-top: 3px; letter-spacing: 0.9px; }
      .flydoc.pass-paper .port.right { text-align: right; }
      .flydoc.pass-paper .times { gap: 40px; margin-top: 6px; }
      .flydoc.pass-paper .times small { font-size: 14px; font-weight: 500; letter-spacing: 2.4px; }
      .flydoc.pass-paper .times b { font-size: 34px; font-weight: 700; letter-spacing: 2.4px; margin-top: 4px; line-height: 1; color: #0a1633; }
      .flydoc.pass-paper .times span { font-size: 16px; letter-spacing: 0.9px; color: #767e8c; margin-top: 6px; }
      .flydoc.pass-paper .meta { margin-top: 6px; padding-top: 6px; font-size: 15px; letter-spacing: 2.2px; font-weight: 500; color: #7d879a; }
      .flydoc.pass-paper .qrblock { grid-column: 2; grid-row: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; }
      .flydoc.pass-paper .qrblock .qr { width: 168px; height: 168px; }
      .flydoc.pass-paper .qrblock small { font-size: 11px; font-weight: 500; letter-spacing: 2.2px; text-transform: uppercase; color: #7d879a; }
      .flydoc.pass-paper .passenger { grid-column: 1 / span 2; grid-row: 2; display: flex; align-items: center; justify-content: space-between; gap: 30px; border-bottom: 1px solid #e2e8f5; padding-bottom: 6px; }
      .flydoc.pass-paper .passenger small { display: block; font-size: 14px; font-weight: 500; letter-spacing: 3px; text-transform: uppercase; color: #7d879a; }
      .flydoc.pass-paper .passenger .name { display: block; margin-top: 4px; font-size: 40px; font-weight: 700; letter-spacing: -0.8px; color: #0a1633; line-height: 1; }
      .flydoc.pass-paper .status b { font-size: 20px; letter-spacing: 3.6px; }
      .flydoc.pass-paper .grid { grid-column: 1 / span 2; grid-row: 3; grid-template-columns: repeat(3, 1fr); gap: 4px 40px; }
      .flydoc.pass-paper .grid div { border-bottom: 1px solid #e6ebf6; padding-bottom: 2px; }
      .flydoc.pass-paper .grid small { font-size: 13px; font-weight: 500; letter-spacing: 2.2px; color: #7d879a; }
      .flydoc.pass-paper .grid strong { font-size: 20px; font-weight: 500; letter-spacing: -0.4px; color: #0a1633; margin-top: 5px; line-height: 1; }
      .flydoc.pass-paper .sheet:before { opacity: .2; }
.flydoc.pass-paper .sheet:after { background: linear-gradient(180deg, rgba(250, 251, 255, .72) 0%, rgba(240, 245, 253, .9) 100%); }
.flydoc.pass-paper .bar { padding: 0 44px; }
    </style>
    <div class="head">
      <div class="head-top">
        <span class="brand"><img class="brand-logo" src="${esc(brandMark())}" alt="" /><span class="word">Flyero<span class="dot">.</span></span></span>
        <span class="head-right">
          <span class="badge">${esc(badge)}</span>
          <span class="ref"><b>REF</b> ${esc(reference)}</span>
        </span>
      </div>
      <h1>${esc(title)}</h1>
      <p class="sub">Issued by Flyero · Electronic document ${esc(reference)}</p>
    </div>
    <div class="rule"></div>
    <div class="sheet">
      <div class="body">
        <div class="route">
          <div class="ports">
            <div class="port"><b>${esc(originCode)}</b><span>${esc(origin)}</span></div>
            <i class="flightpath"></i>
            <div class="port right"><b>${esc(destinationCode)}</b><span>${esc(destination)}</span></div>
          </div>
          <div class="times">
            <div class="time"><small>Departure</small><b>${esc(clockLabel(departureTime))}</b><span>${esc(compactDate(booking.travel_date))}</span></div>
            <div class="time right"><small>Arrival</small><b>${esc(clockLabel(arrivalTime))}</b><span>${esc(compactDate(landingDate))}</span></div>
          </div>
          <div class="meta"><span>Flight time ${esc(flightTimeLabel)}</span><span>${esc(passStops)}</span></div>
        </div>
        <div class="qrblock">
          <img class="qr" src="${esc(qrDataUrl)}" alt="" />
          <small>Scan to verify</small>
        </div>
        <div class="passenger">
          <div><small>Passenger</small><span class="name">${esc(booking.passenger_name)}</span></div>
          ${statusChip("Confirmed", 34, "light")}
        </div>
        <div class="grid">${boardingCells
          .map(
            ([label, value]) =>
              `<div><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`,
          )
          .join("")}</div>
      </div>
    </div>
    ${footerBar(15, 26, 54)}
  </div>`;
  }

  const paperCells: [string, string][] = [
    ["g-ref", reference],
    ["g-date", longDate(booking.travel_date)],
    ["g-airline", airline],
    ["g-cabin", "Economy"],
    ["g-seat", seat],
    ["g-routing", stopoverLabel],
    ["g-type", "Adult"],
    ["g-gender", gender],
    ["g-total", `${Number(booking.total_amount).toLocaleString("en-US")} USD`],
  ];

  // Everything is measured off the artwork: labels, rules, terms and the footer stay untouched,
  // only the values the booking supplies are printed on top, at the position they occupy on it.
  return `<div class="flydoc et-paper" xmlns="http://www.w3.org/1999/xhtml">
    <style>
      .flydoc.et-paper { position: relative; width: ${PAPER_WIDTH}px; height: ${PAPER_HEIGHT}px; background: #ffffff; overflow: hidden; font-family: Roboto, "Helvetica Neue", Arial, sans-serif; font-style: normal; font-synthesis: none; color: #0a1633; }
      .flydoc.et-paper * { box-sizing: border-box; }
      .flydoc.et-paper .paper { position: absolute; left: 0; top: 0; width: ${PAPER_WIDTH}px; height: ${PAPER_HEIGHT}px; display: block; }
      .flydoc.et-paper .v { position: absolute; margin: 0; padding: 0; line-height: 1; white-space: nowrap; font-weight: 700; }
      .flydoc.et-paper .qr { position: absolute; left: 977px; top: 441px; width: 410px; height: 410px; display: block; padding: 0; border: 0; border-radius: 0; }
      /* Header */
      .flydoc.et-paper .ref { right: 62px; top: 74px; font-size: 28px; letter-spacing: 3.2px; color: #ffffff; }
      .flydoc.et-paper .ref b { font-weight: 700; letter-spacing: 1.6px; }
      .flydoc.et-paper .subref { left: 494px; top: 288px; font-size: 18.5px; font-weight: 500; letter-spacing: 3.9px; color: #cfd9f2; }
      /* Route card */
      .flydoc.et-paper .from-code { left: 107px; top: 508px; font-size: 48px; letter-spacing: -0.04em; }
      .flydoc.et-paper .from-city { left: 107px; top: 560px; font-size: 18.5px; font-weight: 400; letter-spacing: 0.82px; color: #808b9e; }
      .flydoc.et-paper .to-code { right: 575px; top: 508px; font-size: 48px; letter-spacing: -0.04em; }
      .flydoc.et-paper .to-city { right: 575px; top: 560px; font-size: 18.5px; font-weight: 400; letter-spacing: 0.82px; color: #808b9e; }
      .flydoc.et-paper .dep-time { left: 107px; top: 652px; font-size: 44px; letter-spacing: 6.2px; }
      .flydoc.et-paper .dep-date { left: 106px; top: 703px; font-size: 18.5px; font-weight: 500; letter-spacing: 0.85px; color: #767e8c; }
      .flydoc.et-paper .arr-time { right: 567px; top: 652px; font-size: 44px; letter-spacing: 6.2px; }
      .flydoc.et-paper .arr-date { right: 574px; top: 703px; font-size: 18.5px; font-weight: 500; letter-spacing: 0.85px; color: #767e8c; }
      .flydoc.et-paper .flight-time { left: 243px; top: 779px; font-size: 17px; font-weight: 500; letter-spacing: 2.7px; color: #7d879a; }
      /* "STOPS ·" is printed on the artwork, so only the count and the via-list are drawn. */
      .flydoc.et-paper .stops-count { left: 435px; top: 779px; font-size: 17px; font-weight: 500; letter-spacing: 2.6px; color: #7d879a; }
      .flydoc.et-paper .stops-via { left: 541px; top: 779px; font-size: 17px; font-weight: 500; letter-spacing: 2.6px; color: #7d879a; }
      /* Passenger and details */
      .flydoc.et-paper .pax-name { left: 62px; top: 1006px; font-size: 56px; letter-spacing: -0.7px; }
      .flydoc.et-paper .g { font-size: 26px; font-weight: 500; letter-spacing: -0.8px; }
      .flydoc.et-paper .g-ref { left: 61px; top: 1150px; }
      .flydoc.et-paper .g-date { left: 515px; top: 1150px; }
      .flydoc.et-paper .g-airline { left: 969px; top: 1150px; }
      .flydoc.et-paper .g-cabin { left: 61px; top: 1260px; }
      .flydoc.et-paper .g-seat { left: 516px; top: 1260px; }
      .flydoc.et-paper .g-routing { left: 970px; top: 1260px; }
      .flydoc.et-paper .g-type { left: 61px; top: 1370px; }
      .flydoc.et-paper .g-gender { left: 515px; top: 1370px; }
      .flydoc.et-paper .g-total { left: 970px; top: 1370px; }
    </style>
    <img class="paper" src="${esc(paperUrl())}" alt="" />
    <span class="v ref"><b>REF</b> ${esc(reference)}</span>
    <span class="v subref">${esc(reference)}</span>
    <span class="v from-code">${esc(originCode)}</span>
    <span class="v from-city">${esc(origin)}</span>
    <span class="v to-code">${esc(destinationCode)}</span>
    <span class="v to-city">${esc(destination)}</span>
    <span class="v dep-time">${esc(clockLabel(departureTime))}</span>
    <span class="v dep-date">${esc(compactDate(booking.travel_date))}</span>
    <span class="v arr-time">${esc(clockLabel(arrivalTime))}</span>
    <span class="v arr-date">${esc(compactDate(landingDate))}</span>
    <span class="v flight-time">${esc(flightTimeLabel)}</span>
    <span class="v stops-count">${esc(String(stopCount))}</span>
    <span class="v stops-via">${esc(stopsVia)}</span>
    <span class="v pax-name">${esc(booking.passenger_name)}</span>
    <img class="qr" src="${esc(qrDataUrl)}" alt="" />
    ${paperCells
      .map(
        ([key, value]) =>
          `<span class="v g ${key}">${esc(value)}</span>`,
      )
      .join("\n    ")}
  </div>`;
}

// Documents are styled through class names embedded in the markup, so two renders
// must never share the DOM at once or their styles bleed into each other.
let renderQueue: Promise<unknown> = Promise.resolve();
const serialise = <T,>(task: () => Promise<T>): Promise<T> => {
  const run = renderQueue.then(task, task);
  renderQueue = run.catch(() => undefined);
  return run;
};

let sharedLayer: HTMLDivElement | null = null;

function getLayer() {
  if (!sharedLayer) {
    sharedLayer = document.createElement("div");
    sharedLayer.style.cssText = `position: fixed; left: -10000px; top: 0; width: ${Math.max(PAPER_WIDTH, PASS_WIDTH)}px;`;
    document.body.appendChild(sharedLayer);
  }
  return sharedLayer;
}

export function renderDocument(
  booking: Booking,
  kind: DocumentKind,
  format: "png" | "jpeg" = "png",
): Promise<string> {
  return serialise(() => renderDocumentNow(booking, kind, format));
}

async function renderDocumentNow(
  booking: Booking,
  kind: DocumentKind,
  format: "png" | "jpeg",
): Promise<string> {
  const qrDataUrl = await QRCode.toDataURL(verifyUrl(booking.booking_reference), {
    margin: 0,
    width: 512,
    errorCorrectionLevel: "M",
    color: { dark: "#101d3d", light: "#ffffff" },
  });
  const layer = getLayer();
  const host = document.createElement("div");
  host.innerHTML = buildDocumentHtml(booking, kind, qrDataUrl);
  const node = host.firstElementChild as HTMLElement;
  layer.appendChild(node);
  // html2canvas measures a font's ascent with a hidden 1px <img> probe appended to <body>.
  // Tailwind's preflight makes every <img> a block box, which drops the probe onto the next
  // line, so it reports a whole line box as the ascent and draws every text run about 0.4em
  // too low. Keep the probe inline for the duration of the render.
  const probeFix = document.createElement("style");
  probeFix.textContent =
    'body > div[style*="white-space: nowrap"] > img{display:inline-block !important}';
  document.head.appendChild(probeFix);
  try {
    await document.fonts.ready;
    const canvas = await html2canvas(node, {
      // The e-ticket artwork is already print resolution; the pass sheet is laid out at 150 px
      // to the inch, so 2x gives it the same 300 dpi.
      scale: kind === "boarding" ? 2 : 1.35,
      // A transparent backdrop lets the rounded boarding-pass stock keep its corners.
      backgroundColor: kind === "boarding" ? undefined : "#ffffff",
      useCORS: true,
      logging: false,
    });
    // PDF pages embed the raster as JPEG: the 300 dpi PNG runs to ~16 MB, a slow download on a
    // phone, while the same page as JPEG stays around 2 MB.
    return format === "jpeg"
      ? canvas.toDataURL("image/jpeg", 0.95)
      : canvas.toDataURL("image/png");
  } finally {
    probeFix.remove();
    node.remove();
  }
}

async function downloadPng(booking: Booking, kind: DocumentKind) {
  const dataUrl = await renderDocument(booking, kind);
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `flyero-${kind === "boarding" ? "boarding-pass" : "e-ticket"}-${booking.booking_reference}.png`;
  link.click();
}

async function buildPdf(booking: Booking, kind: DocumentKind) {
  const dataUrl = await renderDocument(booking, kind, "jpeg");
  const isBoarding = kind === "boarding";
  const width = isBoarding ? PASS_PDF_WIDTH : ETICKET_WIDTH;
  const height = isBoarding ? PASS_PDF_HEIGHT : ETICKET_HEIGHT;
  const pdf = new jsPDF({
    unit: "px",
    format: [width, height],
    orientation: isBoarding ? "landscape" : "portrait",
    hotfixes: ["px_scaling"],
  });
  pdf.addImage(dataUrl, "JPEG", 0, 0, width, height);
  return pdf;
}

async function downloadPdf(booking: Booking, kind: DocumentKind) {
  buildPdf(booking, kind).then((pdf) =>
    pdf.save(
      `flyero-${kind === "boarding" ? "boarding-pass" : "e-ticket"}-${booking.booking_reference}.pdf`,
    ),
  );
}

async function printDocument(booking: Booking, kind: DocumentKind) {
  const pdf = await buildPdf(booking, kind);
  const blobUrl = pdf.output("bloburl") as unknown as string;
  const frame = document.createElement("iframe");
  frame.style.cssText =
    "position: fixed; right: 0; bottom: 0; width: 0; height: 0; border: 0;";
  frame.src = blobUrl;
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  };
  document.body.appendChild(frame);
  setTimeout(() => {
    frame.remove();
    URL.revokeObjectURL(blobUrl);
  }, 60000);
}

export const openETicket = (booking: Booking) =>
  downloadPng(booking, "eticket");
export const openBoardingPassDoc = (booking: Booking) =>
  downloadPng(booking, "boarding");
export const openETicketPdf = (booking: Booking) =>
  downloadPdf(booking, "eticket");
export const openBoardingPassPdf = (booking: Booking) =>
  downloadPdf(booking, "boarding");
export const printETicket = (booking: Booking) =>
  printDocument(booking, "eticket");
export const printBoardingPassDoc = (booking: Booking) =>
  printDocument(booking, "boarding");

export function DocumentDownloads({
  booking,
  kind,
  className,
}: {
  booking: Booking;
  kind: DocumentKind;
  className?: string;
}) {
  const [busy, setBusy] = useState<"png" | "pdf" | "print" | null>(null);
  const run = async (target: "png" | "pdf" | "print") => {
    setBusy(target);
    try {
      if (target === "png") await downloadPng(booking, kind);
      else if (target === "pdf") await downloadPdf(booking, kind);
      else await printDocument(booking, kind);
    } catch {
      setBusy(null);
      return;
    }
    setBusy(null);
  };
  const label = kind === "boarding" ? "boarding pass" : "e-ticket";
  return (
    <div className={className ?? "boarding-actions"}>
      <button
        className="primary-button"
        disabled={busy !== null}
        onClick={() => void run("pdf")}
      >
        <FileText size={17} />{" "}
        {busy === "pdf" ? "Preparing…" : `Download ${label} PDF`}
      </button>
      <button
        className="outline-button"
        disabled={busy !== null}
        onClick={() => void run("print")}
      >
        <Printer size={17} /> {busy === "print" ? "Opening…" : "Print"}
      </button>
      <button
        className="outline-button"
        disabled={busy !== null}
        onClick={() => void run("png")}
      >
        <Download size={17} /> {busy === "png" ? "Preparing…" : "Save image"}
      </button>
    </div>
  );
}
