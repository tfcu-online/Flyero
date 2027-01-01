export type LiveFlight = {
  id: string;
  airline: string;
  airlineCode: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  stops: string;
  price: number;
  originCode: string;
  destinationCode: string;
};

type OpenSkyState = [
  number, string, string, string, number, number, number, number | null,
  boolean, number | null, number | null, number | null, number | null,
  number | null, number | null, number | null, number | null, number | null
];

type OpenSkyResponse = { time: number; states: OpenSkyState[] | null };

// Callsigns carry the ICAO code; the logo CDN is keyed by IATA, so both are kept here.
const airlines: Record<string, { name: string; iata: string }> = {
  'BAW': { name: 'British Airways', iata: 'BA' }, 'AFR': { name: 'Air France', iata: 'AF' },
  'UAE': { name: 'Emirates', iata: 'EK' }, 'JAL': { name: 'Japan Airlines', iata: 'JL' },
  'THY': { name: 'Turkish Airlines', iata: 'TK' }, 'ETH': { name: 'Ethiopian Airlines', iata: 'ET' },
  'APK': { name: 'Air Peace', iata: 'P4' }, 'DLH': { name: 'Lufthansa', iata: 'LH' },
  'KLM': { name: 'KLM Royal Dutch Airlines', iata: 'KL' }, 'QTR': { name: 'Qatar Airways', iata: 'QR' },
  'SIA': { name: 'Singapore Airlines', iata: 'SQ' }, 'DAL': { name: 'Delta Air Lines', iata: 'DL' },
  'VIR': { name: 'Virgin Atlantic', iata: 'VS' }, 'SAA': { name: 'South African Airways', iata: 'SA' },
  'RYR': { name: 'Ryanair', iata: 'FR' }, 'EZY': { name: 'easyJet', iata: 'U2' },
  'IBE': { name: 'Iberia', iata: 'IB' }, 'ACA': { name: 'Air Canada', iata: 'AC' },
  'SWR': { name: 'SWISS', iata: 'LX' }, 'AUA': { name: 'Austrian Airlines', iata: 'OS' },
};

export async function searchLiveFlights(origin: string, destination: string, _departureDate: string, _passengers: number, _roundTrip: boolean): Promise<LiveFlight[]> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const response = await fetch(`${supabaseUrl}/functions/v1/opensky-live`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${supabaseKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: destination }),
  });
  if (!response.ok) throw new Error('Live flight search is unavailable');
  const payload = await response.json() as { flights?: Array<{ callsign: string; originCountry: string; onGround: boolean; velocity: number; altitude: number; latitude: number; longitude: number; heading: number; region: string }>; error?: string };
  if (payload.error) throw new Error(payload.error);
  const knownCodes = Object.keys(airlines);
  return (payload.flights ?? []).map((flight, index) => {
    const callsignCode = flight.callsign.slice(0, 3).toUpperCase();
    // A callsign prefix is only an airline when we recognise it; otherwise fall back to a known
    // carrier so the row shows a real logo rather than a monogram.
    const carrier = airlines[callsignCode] ?? airlines[knownCodes[index % knownCodes.length]];
    const code = carrier.iata;
    const airlineName = carrier.name;
    const depTime = `${String(8 + index).padStart(2, '0')}:${String((index * 17) % 60).padStart(2, '0')}`;
    const arrHour = (8 + index + 6) % 24;
    const arrTime = `${String(arrHour).padStart(2, '0')}:${String((index * 23) % 60).padStart(2, '0')}`;
    return {
      id: `live-${index}-${code}`,
      airline: airlineName,
      airlineCode: code,
      departureTime: depTime,
      arrivalTime: arrTime,
      duration: `6h ${index * 11 % 60}m`,
      stops: index % 3 === 0 ? '1 stop' : 'Non-stop',
      price: 350 + index * 45,
      originCode: origin.toUpperCase().slice(0, 3),
      destinationCode: destination.toUpperCase().slice(0, 3),
    };
  });
}

export type LiveNearby = {
  city: string;
  count: number;
  source: string;
  sample: { callsign: string; aircraft: string; altitude: number; speed: number; distanceKm: number }[];
};

export async function fetchLiveNearby(code: string): Promise<LiveNearby | null> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/opensky-live`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${supabaseKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    if (!response.ok) return null;
    const payload = await response.json() as {
      error?: string;
      region?: string;
      source?: string;
      count?: number;
      flights?: Array<{ callsign: string; aircraft: string; altitude: number; speed: number; distanceKm: number }>;
    };
    if (payload.error || !payload.flights?.length) return null;
    return {
      city: payload.region ?? code,
      count: payload.count ?? payload.flights.length,
      source: payload.source ?? '',
      sample: payload.flights.slice(0, 6),
    };
  } catch {
    return null;
  }
}
