// Live aircraft feed for the destination airport.
// Sources are community ADS-B aggregators that need no API key:
// airplanes.live, adsb.lol and adsb.one, tried in order.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

type Airport = { city: string; lat: number; lon: number };

const airports: Record<string, Airport> = {
  AMS: { city: "Amsterdam", lat: 52.3105, lon: 4.7683 },
  BCN: { city: "Barcelona", lat: 41.2974, lon: 2.0833 },
  BKK: { city: "Bangkok", lat: 13.69, lon: 100.7501 },
  CDG: { city: "Paris", lat: 49.0097, lon: 2.5479 },
  CPH: { city: "Copenhagen", lat: 55.618, lon: 12.6508 },
  CPT: { city: "Cape Town", lat: -33.9715, lon: 18.6021 },
  DXB: { city: "Dubai", lat: 25.2532, lon: 55.3657 },
  FCO: { city: "Rome", lat: 41.8003, lon: 12.2389 },
  FRA: { city: "Frankfurt", lat: 50.0379, lon: 8.5622 },
  HKG: { city: "Hong Kong", lat: 22.308, lon: 113.9185 },
  HND: { city: "Tokyo", lat: 35.5494, lon: 139.7798 },
  NRT: { city: "Tokyo", lat: 35.772, lon: 140.3929 },
  JFK: { city: "New York", lat: 40.6413, lon: -73.7781 },
  EWR: { city: "New York", lat: 40.6895, lon: -74.1745 },
  JIB: { city: "Djibouti", lat: 11.5473, lon: 43.1595 },
  LAX: { city: "Los Angeles", lat: 33.9416, lon: -118.4085 },
  LHR: { city: "London", lat: 51.47, lon: -0.4543 },
  LGW: { city: "London", lat: 51.1537, lon: -0.1821 },
  MAD: { city: "Madrid", lat: 40.4983, lon: -3.5676 },
  MEX: { city: "Mexico City", lat: 19.4361, lon: -99.0719 },
  ORD: { city: "Chicago", lat: 41.9742, lon: -87.9073 },
  SEA: { city: "Seattle", lat: 47.4502, lon: -122.3088 },
  SFO: { city: "San Francisco", lat: 37.6213, lon: -122.379 },
  SIN: { city: "Singapore", lat: 1.3644, lon: 103.9915 },
  YYZ: { city: "Toronto", lat: 43.6777, lon: -79.6248 },
  LOS: { city: "Lagos", lat: 6.5774, lon: 3.3212 },
  ABV: { city: "Abuja", lat: 9.0068, lon: 7.2632 },
  PHC: { city: "Port Harcourt", lat: 5.0155, lon: 6.9496 },
  KAN: { city: "Kano", lat: 12.0476, lon: 8.5246 },
  ACC: { city: "Accra", lat: 5.6052, lon: -0.1668 },
  ABJ: { city: "Abidjan", lat: 5.2614, lon: -3.9262 },
  DAR: { city: "Dar es Salaam", lat: -6.8781, lon: 39.2026 },
  NBO: { city: "Nairobi", lat: -1.3192, lon: 36.9278 },
  ADD: { city: "Addis Ababa", lat: 8.9779, lon: 38.7993 },
  JNB: { city: "Johannesburg", lat: -26.1367, lon: 28.2411 },
  CAI: { city: "Cairo", lat: 30.1219, lon: 31.4056 },
  CMN: { city: "Casablanca", lat: 33.3675, lon: -7.59 },
  DKR: { city: "Dakar", lat: 14.7397, lon: -17.4902 },
  KGL: { city: "Kigali", lat: -1.9686, lon: 30.1395 },
  EBB: { city: "Entebbe", lat: 0.0424, lon: 32.4435 },
  HRE: { city: "Harare", lat: -17.9318, lon: 31.0928 },
  LUN: { city: "Lusaka", lat: -15.3308, lon: 28.4526 },
  GBE: { city: "Gaborone", lat: -24.5552, lon: 25.9182 },
  WDH: { city: "Windhoek", lat: -22.4799, lon: 17.4709 },
  MPM: { city: "Maputo", lat: -25.9208, lon: 32.5726 },
  MRU: { city: "Mauritius", lat: -20.43, lon: 57.6836 },
  FIH: { city: "Kinshasa", lat: -4.3857, lon: 15.4446 },
  LAD: { city: "Luanda", lat: -8.8583, lon: 13.2312 },
  DLA: { city: "Douala", lat: 4.0061, lon: 9.7195 },
  COO: { city: "Cotonou", lat: 6.3572, lon: 2.3844 },
  LFW: { city: "Lome", lat: 6.1656, lon: 1.2544 },
  OUA: { city: "Ouagadougou", lat: 12.3532, lon: -1.5124 },
  BKO: { city: "Bamako", lat: 12.5335, lon: -7.9499 },
  FNA: { city: "Freetown", lat: 8.6164, lon: -13.1955 },
  BJL: { city: "Banjul", lat: 13.338, lon: -16.6522 },
  TUN: { city: "Tunis", lat: 36.851, lon: 10.2272 },
  ALG: { city: "Algiers", lat: 36.691, lon: 3.2154 },
  DOH: { city: "Doha", lat: 25.2731, lon: 51.6081 },
  DEL: { city: "Delhi", lat: 28.5562, lon: 77.1 },
  BOM: { city: "Mumbai", lat: 19.0896, lon: 72.8656 },
  IST: { city: "Istanbul", lat: 41.2753, lon: 28.7519 },
  TLV: { city: "Tel Aviv", lat: 32.0114, lon: 34.8867 },
  RUH: { city: "Riyadh", lat: 24.9576, lon: 46.6988 },
  JED: { city: "Jeddah", lat: 21.6796, lon: 39.1565 },
  MCT: { city: "Muscat", lat: 23.5933, lon: 58.2844 },
  KHI: { city: "Karachi", lat: 24.9065, lon: 67.1608 },
  DAC: { city: "Dhaka", lat: 23.8433, lon: 90.3978 },
  CMB: { city: "Colombo", lat: 7.1808, lon: 79.8841 },
  KUL: { city: "Kuala Lumpur", lat: 2.7456, lon: 101.7099 },
  CGK: { city: "Jakarta", lat: -6.1256, lon: 106.6559 },
  MNL: { city: "Manila", lat: 14.5086, lon: 121.0198 },
  TPE: { city: "Taipei", lat: 25.0777, lon: 121.2328 },
  ICN: { city: "Seoul", lat: 37.4602, lon: 126.4407 },
  PVG: { city: "Shanghai", lat: 31.1443, lon: 121.8083 },
  PEK: { city: "Beijing", lat: 40.0799, lon: 116.6031 },
  CAN: { city: "Guangzhou", lat: 23.3924, lon: 113.2988 },
  SYD: { city: "Sydney", lat: -33.9399, lon: 151.1753 },
  MEL: { city: "Melbourne", lat: -37.669, lon: 144.841 },
  AKL: { city: "Auckland", lat: -37.0082, lon: 174.785 },
  IAH: { city: "Houston", lat: 29.9902, lon: -95.3368 },
  MIA: { city: "Miami", lat: 25.7959, lon: -80.287 },
  ATL: { city: "Atlanta", lat: 33.6407, lon: -84.4277 },
  BOS: { city: "Boston", lat: 42.3656, lon: -71.0096 },
  YVR: { city: "Vancouver", lat: 49.1967, lon: -123.1815 },
  MUC: { city: "Munich", lat: 48.3538, lon: 11.7861 },
  ZRH: { city: "Zurich", lat: 47.4647, lon: 8.5492 },
  LIS: { city: "Lisbon", lat: 38.7742, lon: -9.1342 },
  ATH: { city: "Athens", lat: 37.9364, lon: 23.9445 },
  VIE: { city: "Vienna", lat: 48.1103, lon: 16.5697 },
  DUB: { city: "Dublin", lat: 53.4213, lon: -6.2701 },
  MAN: { city: "Manchester", lat: 53.3537, lon: -2.275 },
  BER: { city: "Berlin", lat: 52.3667, lon: 13.5033 },
  OSL: { city: "Oslo", lat: 60.1976, lon: 11.1004 },
  ARN: { city: "Stockholm", lat: 59.6519, lon: 17.9186 },
  HEL: { city: "Helsinki", lat: 60.3172, lon: 24.9633 },
  WAW: { city: "Warsaw", lat: 52.1657, lon: 20.9671 },
  BRU: { city: "Brussels", lat: 50.9014, lon: 4.4844 },
  GVA: { city: "Geneva", lat: 46.2381, lon: 6.1089 },
  NCE: { city: "Nice", lat: 43.6584, lon: 7.2159 },
  OPO: { city: "Porto", lat: 41.2481, lon: -8.6814 },
  GRU: { city: "Sao Paulo", lat: -23.4356, lon: -46.4731 },
  EZE: { city: "Buenos Aires", lat: -34.8222, lon: -58.5358 },
  SCL: { city: "Santiago", lat: -33.393, lon: -70.7858 },
  LIM: { city: "Lima", lat: -12.0219, lon: -77.1143 },
  BOG: { city: "Bogota", lat: 4.7016, lon: -74.1469 },
  PTY: { city: "Panama City", lat: 9.0714, lon: -79.3835 },
  CUN: { city: "Cancun", lat: 21.0365, lon: -86.8771 },
};

const cityToCode: Record<string, string> = Object.entries(airports).reduce((map, [code, airport]) => {
  map[airport.city.toUpperCase()] = code;
  return map;
}, {} as Record<string, string>);

const resolveAirport = (input: string): Airport | null => {
  const text = input.trim().toUpperCase();
  if (!text) return null;
  if (airports[text]) return airports[text];
  if (cityToCode[text]) return airports[cityToCode[text]];
  const partial = Object.keys(cityToCode).find((city) => city.startsWith(text) || text.startsWith(city));
  return partial ? airports[cityToCode[partial]] : null;
};

const distanceKm = (aLat: number, aLon: number, bLat: number, bLon: number) => {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
};

type RawAircraft = {
  flight?: string;
  t?: string;
  alt_baro?: number | string;
  gs?: number;
  track?: number;
  lat?: number;
  lon?: number;
  hex?: string;
  r?: string;
  dst?: number;
};

const sources = [
  { name: "adsb.lol", url: (lat: number, lon: number) => `https://api.adsb.lol/v2/point/${lat}/${lon}/100` },
  { name: "adsb.fi", url: (lat: number, lon: number) => `https://opendata.adsb.fi/api/v2/${lat}/${lon}/100` },
  { name: "adsb.fi-alt", url: (lat: number, lon: number) => `https://opendata.adsb.fi/api/v2/point/${lat}/${lon}/100` },

];

// adsb.lol allows roughly one request a second, so short-lived results are reused.
const cache = new Map<string, { at: number; payload: unknown }>();
const TTL_MS = 120_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const json = (payload: unknown) =>
    new Response(JSON.stringify(payload), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const body = await req.json().catch(() => ({}));
    const raw = String(body.code ?? body.destination ?? body.city ?? "");
    const airport = resolveAirport(raw);

    if (!airport) {
      return json({ error: `No live feed for ${raw || "that airport"}`, flights: [] });
    }

    const cacheKey = `${airport.lat},${airport.lon}`;
    const hit = cache.get(cacheKey);
    if (hit && Date.now() - hit.at < TTL_MS) return json(hit.payload);

    const aeroKey = Deno.env.get("AERODATABOX_KEY");
    if (aeroKey && body.schedules !== false) {
      try {
        const url = `https://aerodatabox.p.rapidapi.com/flights/airports/iata/${raw.toUpperCase().slice(0, 3)}` +
          `?offsetMinutes=-120&durationMinutes=720&withLeg=true&direction=Both&withCancelled=false`;
        const response = await fetch(url, {
          headers: {
            "X-RapidAPI-Key": aeroKey,
            "X-RapidAPI-Host": "aerodatabox.p.rapidapi.com",
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(12000),
        });
        if (response.ok) {
          const data = (await response.json()) as {
            departures?: Array<{ number?: string; airline?: { name?: string }; aircraft?: { model?: string }; departure?: { scheduledTime?: { utc?: string } }; arrival?: { airport?: { iata?: string } } }>;
          };
          const rows = (data.departures ?? []).slice(0, 24).map((row) => ({
            callsign: row.number ?? "",
            aircraft: row.aircraft?.model ?? "",
            registration: row.airline?.name ?? "",
            onGround: false,
            altitude: 0,
            speed: 0,
            heading: 0,
            latitude: airport.lat,
            longitude: airport.lon,
            distanceKm: 0,
            region: airport.city,
            destination: row.arrival?.airport?.iata ?? "",
            scheduled: row.departure?.scheduledTime?.utc ?? "",
          }));
          if (rows.length) {
            const result = { region: airport.city, airport: raw.toUpperCase(), source: "aerodatabox", count: rows.length, flights: rows };
            cache.set(cacheKey, { at: Date.now(), payload: result });
            return json(result);
          }
        }
      } catch {
        // fall through to the ADS-B feeds
      }
    }

    const attempts: string[] = [];
    for (const source of sources) {
      try {
        const request = () => fetch(source.url(airport.lat, airport.lon), {
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; Flyero/1.0; +https://flyero.trustonline.workers.dev)",
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(9000),
        });
        let response = await request();
        if (response.status === 429 || response.status === 503) {
          await sleep(1200);
          response = await request();
        }
        if (!response.ok) {
          attempts.push(`${source.name}:${response.status}`);
          continue;
        }
        const payload = (await response.json()) as { ac?: RawAircraft[] };
        const aircraft = (payload.ac ?? []).filter((item) => item.lat && item.lon);
        if (aircraft.length === 0) {
          attempts.push(`${source.name}:empty`);
          continue;
        }

        const flights = aircraft
          .map((item) => {
            const onGround = item.alt_baro === "ground";
            const altitude = typeof item.alt_baro === "number" ? Math.round(item.alt_baro) : 0;
            return {
              callsign: String(item.flight ?? "").trim() || String(item.r ?? item.hex ?? "Unknown").trim(),
              aircraft: item.t ?? "",
              registration: item.r ?? item.hex ?? "",
              onGround,
              altitude,
              speed: Math.round(Number(item.gs ?? 0) * 1.852),
              heading: Math.round(Number(item.track ?? 0)),
              latitude: Number(item.lat),
              longitude: Number(item.lon),
              distanceKm: item.dst
                ? Math.round(Number(item.dst) * 1.852)
                : distanceKm(airport.lat, airport.lon, Number(item.lat), Number(item.lon)),
              region: airport.city,
            };
          })
          .sort((a, b) => a.distanceKm - b.distanceKm)
          .slice(0, 24);

        const result = { region: airport.city, airport: raw.toUpperCase(), source: source.name, count: flights.length, flights };
        cache.set(cacheKey, { at: Date.now(), payload: result });
        return json(result);
      } catch (error) {
        attempts.push(`${source.name}:${error instanceof Error ? error.message.slice(0, 40) : "failed"}`);
        continue;
      }
    }

    try {
      const bbox = `lamin=${(airport.lat - 0.9).toFixed(3)}&lomin=${(airport.lon - 1.4).toFixed(3)}&lamax=${(airport.lat + 0.9).toFixed(3)}&lomax=${(airport.lon + 1.4).toFixed(3)}`;
      const response = await fetch(`https://opensky-network.org/api/states/all?${bbox}`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(12000),
      });
      if (response.ok) {
        const data = (await response.json()) as { states?: Array<Array<unknown>> | null };
        const flights = (data.states ?? [])
          .filter((state) => state[5] && state[6] && String(state[1] ?? "").trim())
          .slice(0, 24)
          .map((state) => ({
            callsign: String(state[1] ?? "").trim(),
            aircraft: String(state[8] ? "" : ""),
            registration: String(state[0] ?? ""),
            onGround: Boolean(state[8]),
            altitude: Math.round(Number(state[13] ?? state[7] ?? 0)),
            speed: Math.round(Number(state[9] ?? 0) * 3.6),
            heading: Math.round(Number(state[10] ?? 0)),
            latitude: Number(state[6]),
            longitude: Number(state[5]),
            distanceKm: distanceKm(airport.lat, airport.lon, Number(state[6]), Number(state[5])),
            region: airport.city,
          }))
          .sort((a, b) => a.distanceKm - b.distanceKm);
        if (flights.length) {
          const result = { region: airport.city, airport: raw.toUpperCase(), source: "opensky", count: flights.length, flights };
          cache.set(cacheKey, { at: Date.now(), payload: result });
          return json(result);
        }
      } else {
        attempts.push(`opensky:${response.status}`);
      }
    } catch (error) {
      attempts.push(`opensky:${error instanceof Error ? error.message.slice(0, 30) : "failed"}`);
    }

    return json({ error: "Live tracking is busy right now", region: airport.city, attempts, flights: [] });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Live tracking request failed", flights: [] });
  }
});
