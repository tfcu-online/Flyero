// Mileage programme maths. Every flight has a distance in miles, and a completed
// booking earns a flat bonus, so a traveller can see exactly what a route costs.

export const MILEAGE_PER_BOOKING = 500;

// Coordinates are shared with the live-flight edge function so both agree on a route.
const AIRPORTS: Record<string, [number, number]> = {
  AMS: [52.3105, 4.7683],
  BCN: [41.2974, 2.0833],
  BKK: [13.69, 100.7501],
  CDG: [49.0097, 2.5479],
  CPH: [55.618, 12.6508],
  CPT: [-33.9715, 18.6021],
  DXB: [25.2532, 55.3657],
  FCO: [41.8003, 12.2389],
  FRA: [50.0379, 8.5622],
  HKG: [22.308, 113.9185],
  HND: [35.5494, 139.7798],
  NRT: [35.772, 140.3929],
  JFK: [40.6413, -73.7781],
  EWR: [40.6895, -74.1745],
  JIB: [11.5473, 43.1595],
  LAX: [33.9416, -118.4085],
  LHR: [51.47, -0.4543],
  LGW: [51.1537, -0.1821],
  MAD: [40.4983, -3.5676],
  MEX: [19.4361, -99.0719],
  ORD: [41.9742, -87.9073],
  SEA: [47.4502, -122.3088],
  SFO: [37.6213, -122.379],
  SIN: [1.3644, 103.9915],
  YYZ: [43.6777, -79.6248],
  LOS: [6.5774, 3.3212],
  ABV: [9.0068, 7.2632],
  PHC: [5.0155, 6.9496],
  KAN: [12.0476, 8.5246],
  ACC: [5.6052, -0.1668],
  ABJ: [5.2614, -3.9262],
  DAR: [-6.8781, 39.2026],
  NBO: [-1.3192, 36.9278],
  ADD: [8.9779, 38.7993],
  JNB: [-26.1367, 28.2411],
  CAI: [30.1219, 31.4056],
  CMN: [33.3675, -7.59],
  DKR: [14.7397, -17.4902],
  KGL: [-1.9686, 30.1395],
  EBB: [0.0424, 32.4435],
  HRE: [-17.9318, 31.0928],
  LUN: [-15.3308, 28.4526],
  GBE: [-24.5552, 25.9182],
  WDH: [-22.4799, 17.4709],
  MPM: [-25.9208, 32.5726],
  MRU: [-20.43, 57.6836],
  FIH: [-4.3857, 15.4446],
  LAD: [-8.8583, 13.2312],
  DLA: [4.0061, 9.7195],
  COO: [6.3572, 2.3844],
  LFW: [6.1656, 1.2544],
  OUA: [12.3532, -1.5124],
  BKO: [12.5335, -7.9499],
  FNA: [8.6164, -13.1955],
  BJL: [13.338, -16.6522],
  TUN: [36.851, 10.2272],
  ALG: [36.691, 3.2154],
  DOH: [25.2731, 51.6081],
  DEL: [28.5562, 77.1],
  BOM: [19.0896, 72.8656],
  IST: [41.2753, 28.7519],
  TLV: [32.0114, 34.8867],
  RUH: [24.9576, 46.6988],
  JED: [21.6796, 39.1565],
  MCT: [23.5933, 58.2844],
  KHI: [24.9065, 67.1608],
  DAC: [23.8433, 90.3978],
  CMB: [7.1808, 79.8841],
  KUL: [2.7456, 101.7099],
  CGK: [-6.1256, 106.6559],
  MNL: [14.5086, 121.0198],
  TPE: [25.0777, 121.2328],
  ICN: [37.4602, 126.4407],
  PVG: [31.1443, 121.8083],
  PEK: [40.0799, 116.6031],
  CAN: [23.3924, 113.2988],
  SYD: [-33.9399, 151.1753],
  MEL: [-37.669, 144.841],
  AKL: [-37.0082, 174.785],
  IAH: [29.9902, -95.3368],
  MIA: [25.7959, -80.287],
  ATL: [33.6407, -84.4277],
  BOS: [42.3656, -71.0096],
  YVR: [49.1967, -123.1815],
  MUC: [48.3538, 11.7861],
  ZRH: [47.4647, 8.5492],
  LIS: [38.7742, -9.1342],
  ATH: [37.9364, 23.9445],
  VIE: [48.1103, 16.5697],
  DUB: [53.4213, -6.2701],
  MAN: [53.3537, -2.275],
  BER: [52.3667, 13.5033],
  OSL: [60.1976, 11.1004],
  ARN: [59.6519, 17.9186],
  HEL: [60.3172, 24.9633],
  WAW: [52.1657, 20.9671],
  BRU: [50.9014, 4.4844],
  GVA: [46.2381, 6.1089],
  NCE: [43.6584, 7.2159],
  OPO: [41.2481, -8.6814],
  GRU: [-23.4356, -46.4731],
  EZE: [-34.8222, -58.5358],
  SCL: [-33.393, -70.7858],
  LIM: [-12.0219, -77.1143],
  BOG: [4.7016, -74.1469],
  PTY: [9.0714, -79.3835],
  CUN: [21.0365, -86.8771]
};

const EARTH_RADIUS_MILES = 3958.8;
const rad = (value: number) => (value * Math.PI) / 180;

/** Great-circle distance in statute miles, or null when a code is unknown. */
export function distanceMiles(from?: string | null, to?: string | null): number | null {
  const a = AIRPORTS[(from ?? '').toUpperCase()];
  const b = AIRPORTS[(to ?? '').toUpperCase()];
  if (!a || !b) return null;
  const dLat = rad(b[0] - a[0]);
  const dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(h)));
}

/** Mileage a route costs, falling back to the published block time when a code is unknown. */
export function routeMileage(from?: string | null, to?: string | null, duration?: string | null): number {
  const measured = distanceMiles(from, to);
  if (measured) return measured;
  const hours = Number((duration ?? '').match(/(\d+)h/)?.[1] ?? 0);
  return hours ? Math.round(hours * 500) : 0;
}

export const formatMiles = (value: number) => `${Math.round(value).toLocaleString('en-US')} mi`;

export const milesLabel = (value: number) => `${Math.round(value).toLocaleString('en-US')} mileage`;
