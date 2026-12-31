import QRCode from "qrcode";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useState } from "react";
import type { Booking } from "@/App";
import { Download, FileText, Printer } from "lucide-react";

type DocumentKind = "eticket" | "boarding";

const fallbackPhoto =
  "https://images.pexels.com/photos/460672/pexels-photo-460672.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";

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

export const verifyUrl = (reference: string) => {
  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "https://flyero.trustonline.workers.dev";
  return `${origin}/verify?ref=${encodeURIComponent(reference)}`;
};

const ETICKET_WIDTH = 794;
const ETICKET_HEIGHT = 1123;
const BOARDING_WIDTH = 640;
const BOARDING_HEIGHT = 380;

const arrivalNotice =
  "Arrive at the airport at least 2 hours before departure for international flights and 45 minutes before check-in closes.";

const disclaimers = [
  "This document is issued by Flyero as a simulated booking record. Scan the code on this page to confirm the ticket is authentic and to view the live itinerary for this booking.",
  "The named passenger must present a valid passport or national identity document at check-in. Names on the ticket cannot be transferred to another traveller.",
  "Fares are quoted per passenger in United States dollars and include the base fare and applicable taxes shown at the time of booking. Optional bags, seat selection, priority boarding and travel insurance are itemised separately on the receipt.",
  "Carriage is subject to the Flyero Conditions of Carriage and the operating airline's own terms. Schedules, aircraft type and routings may change for operational, weather or safety reasons.",
  "Baggage allowances are set by the operating airline. Excess, oversized or prohibited items are chargeable at the airport. Cabin baggage must fit the overhead locker dimensions.",
  "Refunds and changes follow the Fare Rules for the booked cabin. Taxes and government charges may be refundable even when the fare is not.",
  "Flyero is not liable for missed connections caused by late arrival at the airport, security delays, or failure to hold the required travel documents.",
];

function buildDocumentHtml(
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

  // Shared reset: every document renders upright, non-italic text on a single baseline grid.
  const baseCss = `
    .flydoc, .flydoc * { font-style: normal; font-synthesis: none; box-sizing: border-box; }
    .flydoc { display: flex; flex-direction: column; overflow: hidden; background: #ffffff; color: #101d3d; font-family: "Helvetica Neue", Arial, Helvetica, sans-serif; }
    .flydoc .brand { font-weight: 800; letter-spacing: -0.4px; }
    .flydoc .brand span { color: #ff3b3b; }
    .flydoc .qr { display: block; border: 0; border-radius: 0; box-shadow: none; padding: 0; background: #fff; }
    .flydoc .bar { background: #f4b400; color: #101d3d; display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 0 24px; }
    .flydoc .bar .bar-brand { font-weight: 800; font-size: 13px; line-height: 1; letter-spacing: -0.3px; }
    .flydoc .bar .bar-brand span { color: #b3261e; }
    .flydoc .bar .bar-note { flex: 1; text-align: center; font-size: 8.5px; line-height: 1; letter-spacing: 0.3px; }
    .flydoc .bar .bar-mark { font-size: 13px; line-height: 1; font-weight: 700; }
  `;

  if (isBoarding) {
    const cells = [
      ["Passenger", booking.passenger_name],
      ["Date", longDate(booking.travel_date)],
      ["Flight", booking.booking_reference],
      ["Airline", airline],
      ["Seat", seat],
      ["Group", `Group ${booking.boarding_group ?? "--"}`],
      ["Departure", departureTime],
      ["Gate closes", "30 min before"],
    ]
      .map(
        ([label, value]) =>
          `<div><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`,
      )
      .join("");
    return `<div class="flydoc" xmlns="http://www.w3.org/1999/xhtml">
    <style>
      ${baseCss}
      .flydoc { width: ${BOARDING_WIDTH}px; height: ${BOARDING_HEIGHT}px; }
      .flydoc .head { display: flex; align-items: center; justify-content: space-between; padding: 12px 22px; background: #0b1736; color: #fff; }
      .flydoc .head .brand { font-size: 17px; }
      .flydoc .head .tag { font-size: 8px; font-weight: 700; letter-spacing: 1.6px; text-transform: uppercase; color: #0b1736; background: #f4b400; padding: 4px 9px; }
      .flydoc .body { flex: 1; display: grid; grid-template-columns: 1fr 156px; gap: 16px; padding: 14px 22px; position: relative; }
      .flydoc .col { position: relative; display: flex; flex-direction: column; gap: 10px; }
      .flydoc .route { display: flex; align-items: center; gap: 10px; padding-bottom: 4px; }
      .flydoc .route b { font-size: 20px; font-weight: 800; color: #0b1736; line-height: 1; }
      .flydoc .route i { flex: 1; border-top: 1px solid #c9d4ec; position: relative; }
      .flydoc .route i:after { content: ''; position: absolute; right: 0; top: -4px; border-left: 7px solid #ff3b3b; border-top: 3.5px solid transparent; border-bottom: 3.5px solid transparent; }
      .flydoc .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; }
      .flydoc .grid small { display: block; font-size: 6.5px; letter-spacing: 1.1px; text-transform: uppercase; color: #7b88a1; }
      .flydoc .grid strong { display: block; font-size: 9px; line-height: 1.35; color: #101d3d; margin-top: 1px; }
      .flydoc .qr-col { display: flex; align-items: center; justify-content: center; }
      .flydoc .qr-col .qr { width: 132px; height: 132px; }
      .flydoc .bar { height: 34px; }
    </style>
    <div class="head"><span class="brand">Flyero<span>.</span></span><span class="tag">${esc(title)}</span></div>
    <div class="body">
      <div class="col">
        <div class="route"><b>${esc(originCode)}</b><i /><b>${esc(destinationCode)}</b></div>
        <div class="grid">${cells}</div>
      </div>
      <div class="qr-col"><img class="qr" src="${esc(qrDataUrl)}" /></div>
    </div>
    <div class="bar"><span class="bar-brand">Flyero<span>.</span></span><span class="bar-note">${esc(arrivalNotice)}</span><span class="bar-mark">&#10148;</span></div>
  </div>`;
  }

  const infoCells = [
    ["Passenger", booking.passenger_name],
    ["Reference", booking.booking_reference],
    ["Travel date", longDate(booking.travel_date)],
    ["Departure", departureTime],
    ["Arrival", arrivalTime],
    ["From", `${originCode} - ${origin}`],
    ["To", `${destinationCode} - ${destination}`],
    ["Airline", airline],
    ["Seat", seat],
    ["Routing", stopoverLabel],
    ["Total paid", `${Number(booking.total_amount).toLocaleString("en-US")} USD`],
    ["Status", "Confirmed and paid"],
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
      .flydoc { width: ${ETICKET_WIDTH}px; height: ${ETICKET_HEIGHT}px; }
      .flydoc .head { display: block; position: relative; background-image: url('${esc(photo)}'); background-size: cover; background-position: center; color: #fff; padding: 26px 34px 22px; }
      .flydoc .head:before { content: ''; position: absolute; inset: 0; background: linear-gradient(112deg, rgba(6, 16, 44, 0.96) 20%, rgba(9, 26, 74, 0.88) 62%, rgba(12, 40, 110, 0.72)); }
      .flydoc .head > * { position: relative; }
      .flydoc .head-top { display: flex; align-items: center; justify-content: space-between; }
      .flydoc .head .brand { font-size: 20px; }
      .flydoc .head .tag { font-size: 8px; font-weight: 700; letter-spacing: 1.8px; text-transform: uppercase; color: #0b1736; background: #f4b400; padding: 5px 11px; }
      .flydoc .head h1 { margin: 26px 0 0; font-size: 34px; font-weight: 800; letter-spacing: -0.8px; text-transform: uppercase; }
      .flydoc .head p { margin: 6px 0 0; font-size: 10px; letter-spacing: 0.6px; color: #cfd9f2; }
      .flydoc .strip { display: flex; align-items: center; justify-content: space-between; background: #0b1736; color: #cfd9f2; padding: 10px 34px; font-size: 9px; letter-spacing: 1.4px; text-transform: uppercase; }
      .flydoc .strip b { color: #f4b400; letter-spacing: 1.4px; }
      .flydoc .body { flex: 1; display: grid; grid-template-columns: 1fr 226px; gap: 26px; padding: 26px 34px 20px; }
      .flydoc .main { display: flex; flex-direction: column; justify-content: center; gap: 22px; }
      .flydoc .route { border: 1px solid #e2e8f5; padding: 20px 22px; }
      .flydoc .route .times { display: flex; align-items: flex-start; gap: 18px; }
      .flydoc .route .times small { display: block; font-size: 7.5px; letter-spacing: 1.3px; text-transform: uppercase; color: #7b88a1; }
      .flydoc .route .times b { display: block; font-size: 24px; font-weight: 800; color: #0b1736; line-height: 1.1; margin-top: 2px; }
      .flydoc .route .times span { display: block; font-size: 10px; color: #45536e; margin-top: 3px; }
      .flydoc .route .times i { flex: 1; border-top: 1px solid #c9d4ec; margin-top: 26px; position: relative; }
      .flydoc .route .times i:after { content: ''; position: absolute; right: 0; top: -5px; border-left: 9px solid #ff3b3b; border-top: 4.5px solid transparent; border-bottom: 4.5px solid transparent; }
      .flydoc .route .meta { display: flex; justify-content: space-between; margin-top: 14px; padding-top: 12px; border-top: 1px solid #eef2fa; font-size: 8.5px; letter-spacing: 1.1px; text-transform: uppercase; color: #5b6a86; }
      .flydoc .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 18px; }
      .flydoc .grid div { border-bottom: 1px solid #eef2fa; padding-bottom: 8px; }
      .flydoc .grid small { display: block; font-size: 7px; letter-spacing: 1.2px; text-transform: uppercase; color: #7b88a1; }
      .flydoc .grid strong { display: block; font-size: 11px; line-height: 1.4; color: #101d3d; margin-top: 3px; }
      .flydoc .qr-col { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 10px; }
      .flydoc .qr-col .qr { width: 200px; height: 200px; }
      .flydoc .terms { margin: 0 34px 18px; border-top: 1px solid #e2e8f5; padding-top: 14px; }
      .flydoc .terms h2 { margin: 0 0 8px; font-size: 9px; font-weight: 800; letter-spacing: 1.6px; text-transform: uppercase; color: #0b1736; }
      .flydoc .terms ul { margin: 0; padding-left: 14px; }
      .flydoc .terms li { font-size: 8px; line-height: 1.65; color: #5b6a86; margin-bottom: 5px; }
      .flydoc .bar { height: 44px; }
    </style>
    <div class="head">
      <div class="head-top"><span class="brand">Flyero<span>.</span></span><span class="tag">Verified ${esc(title)}</span></div>
      <h1>${esc(title)}</h1>
      <p>Reference ${esc(booking.booking_reference)} &middot; Issued by Flyero &middot; Electronic document</p>
    </div>
    <div class="strip"><span>Electronic ticket &middot; Economy</span><b>REF ${esc(booking.booking_reference)}</b></div>
    <div class="body">
      <div class="main">
        <div class="route">
          <div class="times">
            <div><small>Departure</small><b>${esc(departureTime)}</b><span>${esc(originCode)} - ${esc(origin)}</span></div>
            <i />
            <div style="text-align: right"><small>Arrival</small><b>${esc(arrivalTime)}</b><span>${esc(destinationCode)} - ${esc(destination)}</span></div>
          </div>
          <div class="meta"><span>${esc(longDate(booking.travel_date))}</span><span>${esc(stopoverCities.length ? `Via ${stopoverLabel}` : "Non-stop")}</span></div>
        </div>
        <div class="grid">${cells}</div>
      </div>
      <div class="qr-col">
        <img class="qr" src="${esc(qrDataUrl)}" />
      </div>
    </div>
    <div class="terms"><h2>Conditions of carriage and disclaimers</h2><ul>${terms}</ul></div>
    <div class="bar"><span class="bar-brand">Flyero<span>.</span></span><span class="bar-note">${esc(arrivalNotice)}</span><span class="bar-mark">&#10148;</span></div>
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
      backgroundColor: "#ffffff",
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
