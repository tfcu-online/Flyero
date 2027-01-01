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

const shortDate = (value: string) =>
  new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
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
// IATA ATB boarding pass stock is 203.2 x 82.55 mm (8 x 3.25 in) — a 2.46:1 card.
const BOARDING_WIDTH = 768;
const BOARDING_HEIGHT = 312;

const footerNotice =
  "Arrive 2 hours before departure · Gate closes 30 minutes before boarding";

const ruleGradient = "linear-gradient(90deg, #ff3b3b 0%, #a13bff 45%, #3b6bff 100%)";

const disclaimers = [
  "This is a simulated Flyero booking record. Scan the QR code on this ticket to confirm it is authentic and to view the live itinerary for this booking.",
  "The named passenger must present a valid passport or national identity document at check-in. Tickets cannot be transferred to another traveller.",
  "Carriage is subject to the Flyero Conditions of Carriage and the operating airline's own terms. Fares include the base fare and taxes shown at booking; optional bags, seats and insurance are itemised separately.",
];

const planeIcon = (size: number, color = "#ffffff") =>
  `<svg class="plane" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" aria-hidden="true"><path d="M21.6 11.1 13.4 8.9 9.7 2.4c-.2-.3-.5-.5-.9-.5h-1c-.5 0-.8.4-.7.9l1.4 6.9-4.1-1.2-1.6-2c-.2-.2-.4-.3-.7-.3h-.8c-.4 0-.7.4-.6.8l.9 4.2-.9 4.2c-.1.4.2.8.6.8h.8c.3 0 .5-.1.7-.3l1.6-2 4.1-1.2-1.4 6.9c-.1.5.2.9.7.9h1c.4 0 .7-.2.9-.5l3.7-6.5 8.2-2.2c.5-.1.8-.5.8-1s-.3-.9-.8-1z"/></svg>`;

const tickIcon = (size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#16a34a"/><path d="M6.4 12.4 10.2 16.2 17.6 8.8" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const statusChip = (label: string, size: number, tone: "light" | "dark") =>
  `<span class="status status-${tone}"><b>${esc(label)}</b>${tickIcon(size)}</span>`;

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
  const stopsCell = stopCount
    ? `${stopCount} stop${stopCount > 1 ? "s" : ""} · via ${stopoverLabel}`
    : "Non-stop";
  const landingDate = arrivalDate(
    booking.travel_date,
    booking.flights?.departure_time,
    booking.flights?.arrival_time,
    booking.flights?.duration,
  );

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
    .flydoc .badge { display: inline-block; font-weight: 800; text-transform: uppercase; color: #0b1736; background: #f4b400; letter-spacing: 1.5px; line-height: 1; text-align: center; }
    .flydoc .status-light b { color: #16a34a; }
    .flydoc .status-dark b { color: #4ade80; }
    .flydoc .soft { color: #7b88a1; font-style: italic; font-synthesis: style; }
    .flydoc .bar { background: #ff3b3b; color: #ffffff; display: flex; flex-wrap: nowrap; align-items: center; justify-content: space-between; gap: 12px; padding: 0 18px; flex: none; }
    .flydoc .bar .bar-icon { display: block; line-height: 0; flex: none; }
    .flydoc .bar .bar-note { flex: 1 1 auto; min-width: 0; text-align: center; white-space: nowrap; overflow: hidden; color: #ffffff; line-height: 1; align-self: center; }
    .flydoc .bar .bar-logo { width: 16px; height: 16px; border-radius: 4px; background: #ffffff; display: block; flex: none; }
  `;

  if (isBoarding) {
    const cells = [
      ["Flight", booking.booking_reference],
      ["Date", shortDate(booking.travel_date)],
      ["Airline", airline],
      ["Class", "Economy"],
      ["Group", `Group ${booking.boarding_group ?? "--"}`],
      ["Stopovers", stopsCell],
    ]
      .map(
        ([label, value]) =>
          `<div><small>${esc(label)}</small><strong>${value}</strong></div>`,
      )
      .join("");

    return `<div class="flydoc" xmlns="http://www.w3.org/1999/xhtml">
    <style>
      ${baseCss}
      /* Boarding pass stock is a rounded card, unlike the square A4 e-ticket. */
      .flydoc { width: ${BOARDING_WIDTH}px; height: ${BOARDING_HEIGHT}px; border-radius: 18px; }
      .flydoc .head { border-radius: 18px 18px 0 0; }
      .flydoc .bar { border-radius: 0 0 18px 18px; }
      .flydoc .head { display: block; position: relative; background-image: url('${esc(photo)}'); background-size: cover; background-position: center; color: #fff; padding: 12px 22px 11px; }
      .flydoc .head:before { content: ''; position: absolute; inset: 0; background: linear-gradient(112deg, rgba(6, 16, 44, 0.96) 20%, rgba(9, 26, 74, 0.9) 62%, rgba(12, 40, 110, 0.78)); }
      .flydoc .head > * { position: relative; }
      .flydoc .head-top { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
      .flydoc .head .brand { font-size: 19px; display: inline-flex; align-items: center; gap: 8px; line-height: 1; }
      .flydoc .head-right { display: flex; align-items: center; gap: 12px; }
      .flydoc .head .badge { font-size: 8.5px; padding: 7px 13px; }
      .flydoc .head .ref { font-size: 11.5px; font-weight: 800; letter-spacing: 1.4px; color: #ffffff; white-space: nowrap; line-height: 1; display: inline-flex; align-items: center; }
      .flydoc .rule { height: 5px; }
      .flydoc .body { flex: 1; display: grid; grid-template-columns: 1fr 156px; gap: 16px; padding: 13px 22px 11px; position: relative; }
      .flydoc .body:before { content: ''; position: absolute; inset: 0; background-image: url('${esc(boardingPhoto)}'); background-size: cover; background-position: center 45%; opacity: .3; }
      .flydoc .body:after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(250, 251, 255, .74) 0%, rgba(243, 247, 254, .9) 100%); }
      .flydoc .body > * { position: relative; z-index: 1; }
      .flydoc .col { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
      .flydoc .route { display: grid; grid-template-columns: auto 1fr auto; align-items: end; gap: 12px; }
      .flydoc .route .port b { display: block; font-size: 24px; font-weight: 800; color: #0b1736; line-height: 1; letter-spacing: -0.5px; }
      .flydoc .route .port span { display: block; font-size: 8.5px; color: #6b7a95; margin-top: 2px; white-space: nowrap; }
      .flydoc .route .port.right { text-align: right; }
      .flydoc .route .flightpath { position: relative; border-top: 1px solid #c9d4ec; margin-bottom: 16px; }
      .flydoc .route .flightpath:after { content: ''; position: absolute; right: 0; top: -5px; border-left: 9px solid #ff3b3b; border-top: 4.5px solid transparent; border-bottom: 4.5px solid transparent; }
      .flydoc .name { font-size: 17px; font-weight: 800; color: #0b1736; letter-spacing: -0.3px; line-height: 1.2; }
      .flydoc .name small { display: block; font-size: 7.5px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #7b88a1; margin-bottom: 2px; }
      .flydoc .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px 14px; }
      .flydoc .grid div { border-bottom: 1px solid #e6ecf7; padding-bottom: 5px; }
      .flydoc .grid small { display: block; font-size: 7px; letter-spacing: 1.1px; text-transform: uppercase; color: #7b88a1; }
      .flydoc .grid strong { display: block; font-size: 10.5px; line-height: 1.3; color: #101d3d; margin-top: 2px; }
      .flydoc .status-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: auto; padding-top: 4px; }
      .flydoc .status b { font-size: 10px; }
      .flydoc .qr-col { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 7px; border-left: 1px dashed #c9d4ec; padding-left: 14px; }
      .flydoc .qr-col .qr { width: 118px; height: 118px; }
      .flydoc .qr-col .seat { font-size: 15px; font-weight: 800; color: #0b1736; letter-spacing: 0.4px; }
      .flydoc .qr-col small { font-size: 6.5px; letter-spacing: 0.9px; text-transform: uppercase; color: #7b88a1; text-align: center; }
      .flydoc .bar .bar-note { font-size: 9px; }
    </style>
    <div class="head">
      <div class="head-top">
        <span class="brand"><img class="brand-logo" src="${esc(brandMark())}" style="width:18px;height:18px" /><span class="word">Flyero<span class="dot">.</span></span></span>
        <span class="head-right"><span class="badge">${esc(badge)}</span><span class="ref">REF ${esc(booking.booking_reference)}</span></span>
      </div>
    </div>
    <div class="rule"></div>
    <div class="body">
      <div class="col">
        <div class="route">
          <div class="port"><b>${esc(originCode)}</b><span>${esc(departureTime)} departs · ${esc(shortDate(booking.travel_date))}</span></div>
          <i class="flightpath"></i>
          <div class="port right"><b>${esc(destinationCode)}</b><span>${esc(arrivalTime)} arrives · ${esc(shortDate(landingDate))}</span></div>
        </div>
        <div class="name"><small>Passenger</small>${esc(booking.passenger_name)}</div>
        <div class="grid">${cells}</div>
        <div class="status-row">${statusChip("Confirmed", 15, "light")}<span class="soft" style="font-size:8px;letter-spacing:.9px">Boarding closes 30 min before departure</span></div>
      </div>
      <div class="qr-col">
        <img class="qr" src="${esc(qrDataUrl)}" />
        <small>Seat</small>
        <span class="seat">${esc(seat)}</span>
        <small>Scan at the gate</small>
      </div>
    </div>
    ${footerBar(9.5, 18, 40)}
  </div>`;
  }

  const infoCells = [
    ["Reference", booking.booking_reference],
    ["Travel date", longDate(booking.travel_date)],
    ["Airline", airline],
    ["Cabin", "Economy"],
    ["Seat", seat],
    ["Routing", stopoverLabel],
    ["Passenger type", "Adult"],
    ["Gender", gender],
    ["Total paid", `${Number(booking.total_amount).toLocaleString("en-US")} USD`],
  ];
  const cells = infoCells
    .map(
      ([label, value]) =>
        `<div><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`,
    )
    .join("");
  const terms = disclaimers
    .map((line) => `<li>${esc(line)}</li>`)
    .join("");

  return `<div class="flydoc" xmlns="http://www.w3.org/1999/xhtml">
    <style>
      ${baseCss}
      /* A4 paper: square corners, no card rounding. */
      .flydoc { width: ${ETICKET_WIDTH}px; height: ${ETICKET_HEIGHT}px; border-radius: 0; }
      .flydoc .head { display: block; position: relative; background-image: url('${esc(photo)}'); background-size: cover; background-position: center; color: #fff; padding: 26px 34px 24px; min-height: 214px; }
      .flydoc .head:before { content: ''; position: absolute; inset: 0; background: linear-gradient(112deg, rgba(6, 16, 44, 0.96) 20%, rgba(9, 26, 74, 0.9) 62%, rgba(12, 40, 110, 0.78)); }
      .flydoc .head > * { position: relative; }
      .flydoc .head-top { display: flex; align-items: center; justify-content: space-between; gap: 18px; }
      .flydoc .head .brand { font-size: 25px; display: inline-flex; align-items: center; gap: 10px; line-height: 1; }
      .flydoc .head-right { display: flex; align-items: center; gap: 14px; }
      .flydoc .head .badge { font-size: 10.5px; padding: 8px 18px; }
      .flydoc .head .ref { font-size: 15px; font-weight: 800; letter-spacing: 1.8px; color: #ffffff; white-space: nowrap; line-height: 1; display: inline-flex; align-items: center; }
      .flydoc .head-title { display: flex; align-items: center; gap: 20px; margin-top: 26px; }
      .flydoc .head h1 { margin: 0; font-size: 54px; line-height: 1; font-weight: 800; letter-spacing: -1.4px; text-transform: uppercase; }
      .flydoc .head p { margin: 14px 0 0; font-size: 12.5px; letter-spacing: 0.5px; color: #cfd9f2; }
      .flydoc .rule { height: 8px; }
      .flydoc .sheet { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; position: relative; }
      .flydoc .sheet:before { content: ''; position: absolute; inset: 0; background-image: url('${esc(boardingPhoto)}'); background-size: cover; background-position: center 42%; opacity: .3; }
      .flydoc .sheet:after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(250, 251, 255, .68) 0%, rgba(240, 245, 253, .86) 100%); }
      .flydoc .sheet > * { position: relative; z-index: 1; }
      .flydoc .body { flex: 1 1 auto; display: flex; flex-direction: column; justify-content: flex-start; gap: 22px; padding: 22px 34px 10px; }
      .flydoc .top-row { display: grid; grid-template-columns: 1fr 226px; gap: 30px; align-items: start; }
      .flydoc .route { border: 1px solid #e2e8f5; background: rgba(255, 255, 255, .78); padding: 22px 24px; }
      .flydoc .route .ports { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 14px; }
      .flydoc .route .port b { display: block; font-size: 26px; font-weight: 800; color: #0b1736; line-height: 1; letter-spacing: -0.6px; }
      .flydoc .route .port span { display: block; font-size: 11px; color: #6b7a95; margin-top: 3px; }
      .flydoc .route .port.right { text-align: right; }
      .flydoc .route .flightpath { display: block; border-top: 1px solid #c9d4ec; position: relative; }
      .flydoc .route .flightpath:after { content: ''; position: absolute; right: 0; top: -5px; border-left: 10px solid #ff3b3b; border-top: 5px solid transparent; border-bottom: 5px solid transparent; }
      .flydoc .route .times { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 14px; }
      .flydoc .route .time.right { text-align: right; }
      .flydoc .route .times small { display: block; font-size: 8.5px; letter-spacing: 1.3px; text-transform: uppercase; color: #7b88a1; }
      .flydoc .route .times b { display: block; font-size: 30px; font-weight: 800; color: #0b1736; line-height: 1.1; margin-top: 3px; }
      .flydoc .route .times span { display: block; font-size: 10px; letter-spacing: 0.6px; color: #4d5b75; margin-top: 2px; }
      .flydoc .route .meta { display: flex; justify-content: space-between; margin-top: 14px; padding-top: 12px; border-top: 1px solid #eef2fa; font-size: 10px; letter-spacing: 1.1px; text-transform: uppercase; color: #5b6a86; }
      .flydoc .qr-col { display: flex; flex-direction: column; align-items: center; gap: 10px; }
      .flydoc .qr-col .qr { width: 218px; height: 218px; }
      .flydoc .qr-col small { font-size: 8px; letter-spacing: 1px; text-transform: uppercase; color: #7b88a1; text-align: center; }
      .flydoc .passenger { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 12px 0 10px; background: none; color: #101d3d; border-bottom: 1px solid #e2e8f5; }
      .flydoc .passenger small { display: block; font-size: 8.5px; letter-spacing: 1.6px; text-transform: uppercase; color: #6b7a95; }
      .flydoc .passenger .name { display: block; margin-top: 4px; font-size: 31px; font-weight: 800; letter-spacing: -0.5px; color: #0b1736; line-height: 1.15; }
      .flydoc .status b { font-size: 13px; }
      .flydoc .passenger .status { align-items: center; }
      .flydoc .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px 20px; margin-top: 2px; }
      .flydoc .grid div { border-bottom: 1px solid rgba(226, 232, 245, .95); padding-bottom: 8px; }
      .flydoc .grid small { display: block; font-size: 8px; letter-spacing: 1.2px; text-transform: uppercase; color: #6b7a95; }
      .flydoc .grid strong { display: block; font-size: 13.5px; line-height: 1.4; color: #101d3d; margin-top: 3px; }
      .flydoc .terms { flex: none; margin: 14px 34px 16px; border-top: 1px solid #e2e8f5; padding-top: 12px; text-align: justify; }
      .flydoc .terms h2 { margin: 0 0 10px; font-size: 11px; font-weight: 800; letter-spacing: 1.7px; text-transform: uppercase; color: #0b1736; }
      .flydoc .terms ul { margin: 0; padding-left: 16px; list-style: disc outside; }
      .flydoc .terms li::marker { color: #8a97ae; }
      .flydoc .terms li { font-size: 9.4px; line-height: 1.32; color: #4d5b75; margin-bottom: 5px; text-align: justify; }
      .flydoc .bar .bar-note { font-size: 11px; }
    </style>
    <div class="head">
      <div class="head-top">
        <span class="brand"><img class="brand-logo" src="${esc(brandMark())}" style="width:24px;height:24px" /><span class="word">Flyero<span class="dot">.</span></span></span>
        <span class="head-right"><span class="badge">${esc(badge)}</span><span class="ref">REF ${esc(booking.booking_reference)}</span></span>
      </div>
      <div class="head-title"><h1>${esc(title)}</h1></div>
      <p>Issued by Flyero &middot; Electronic document ${esc(booking.booking_reference)}</p>
    </div>
    <div class="rule"></div>
    <div class="sheet">
    <div class="body">
      <div class="top-row">
        <div class="route">
          <div class="ports">
            <div class="port"><b>${esc(originCode)}</b><span>${esc(origin)}</span></div>
            <i class="flightpath"></i>
            <div class="port right"><b>${esc(destinationCode)}</b><span>${esc(destination)}</span></div>
          </div>
          <div class="times">
            <div class="time"><small>Departure</small><b>${esc(departureTime)}</b><span>${esc(compactDate(booking.travel_date))}</span></div>
            <div class="time right"><small>Arrival</small><b>${esc(arrivalTime)}</b><span>${esc(compactDate(landingDate))}</span></div>
          </div>
          <div class="meta"><span>Flight time ${esc(booking.flights?.duration ?? "--")}</span><span>${esc(stopsCell)}</span></div>
        </div>
        <div class="qr-col">
          <img class="qr" src="${esc(qrDataUrl)}" />
          <small>Scan to verify</small>
        </div>
      </div>
      <div class="passenger">
        <div><small>Passenger</small><span class="name">${esc(booking.passenger_name)}</span></div>
        ${statusChip("Confirmed", 20, "light")}
      </div>
      <div class="grid">${cells}</div>
    </div>
    <div class="terms"><h2>Conditions of carriage and disclaimers</h2><ul>${terms}</ul></div>
    </div>
    ${footerBar(11, 22, 54)}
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
    sharedLayer.style.cssText = `position: fixed; left: -10000px; top: 0; width: ${ETICKET_WIDTH}px;`;
    document.body.appendChild(sharedLayer);
  }
  return sharedLayer;
}

export function renderDocument(
  booking: Booking,
  kind: DocumentKind,
): Promise<string> {
  return serialise(() => renderDocumentNow(booking, kind));
}

async function renderDocumentNow(
  booking: Booking,
  kind: DocumentKind,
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
  try {
    await document.fonts.ready;
    const canvas = await html2canvas(node, {
      scale: 2.4,
      // A transparent backdrop lets the rounded boarding-pass stock keep its corners.
      backgroundColor: kind === "boarding" ? undefined : "#ffffff",
      useCORS: true,
      logging: false,
    });
    return canvas.toDataURL("image/png");
  } finally {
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
  const dataUrl = await renderDocument(booking, kind);
  const isBoarding = kind === "boarding";
  const width = isBoarding ? BOARDING_WIDTH : ETICKET_WIDTH;
  const height = isBoarding ? BOARDING_HEIGHT : ETICKET_HEIGHT;
  const pdf = new jsPDF({
    unit: "px",
    format: [width, height],
    orientation: isBoarding ? "landscape" : "portrait",
    hotfixes: ["px_scaling"],
  });
  pdf.addImage(dataUrl, "PNG", 0, 0, width, height);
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
