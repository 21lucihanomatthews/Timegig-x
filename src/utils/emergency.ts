import { haversineDistanceMeters } from './routing';

export interface EmergencyHotline {
  id: string;
  label: string;
  number: string;
  category: 'general' | 'police' | 'medical' | 'fire';
}

export interface NearbyEmergencyPlace {
  id: string;
  name: string;
  category: 'police' | 'hospital' | 'fire_station';
  distanceMeters: number;
  phone?: string;
  address?: string;
  lat: number;
  lng: number;
}

const COUNTRY_EMERGENCY_MAP: Record<string, EmergencyHotline[]> = {
  US: [
    { id: 'us-all', label: 'Emergency (Police / Medical / Fire)', number: '911', category: 'general' },
  ],
  CA: [
    { id: 'ca-all', label: 'Emergency (Police / Medical / Fire)', number: '911', category: 'general' },
  ],
  GB: [
    { id: 'gb-999', label: 'Emergency Services', number: '999', category: 'general' },
    { id: 'gb-112', label: 'EU / Mobile Emergency', number: '112', category: 'general' },
    { id: 'gb-101', label: 'Non-Emergency Police', number: '101', category: 'police' },
  ],
  IE: [
    { id: 'ie-999', label: 'Emergency Services', number: '999', category: 'general' },
    { id: 'ie-112', label: 'EU Emergency', number: '112', category: 'general' },
  ],
  ZA: [
    { id: 'za-police', label: 'Police (SAPS)', number: '10111', category: 'police' },
    { id: 'za-med', label: 'Ambulance / Fire', number: '10177', category: 'medical' },
    { id: 'za-mob', label: 'Mobile Emergency', number: '112', category: 'general' },
  ],
  NG: [
    { id: 'ng-112', label: 'National Emergency', number: '112', category: 'general' },
    { id: 'ng-767', label: 'Lagos / Regional Emergency', number: '767', category: 'general' },
  ],
  KE: [
    { id: 'ke-999', label: 'Police / Emergency', number: '999', category: 'police' },
    { id: 'ke-112', label: 'National Emergency', number: '112', category: 'general' },
  ],
  GH: [
    { id: 'gh-police', label: 'Police', number: '191', category: 'police' },
    { id: 'gh-med', label: 'Ambulance', number: '193', category: 'medical' },
    { id: 'gh-fire', label: 'Fire Service', number: '192', category: 'fire' },
  ],
  AU: [
    { id: 'au-000', label: 'Emergency Services', number: '000', category: 'general' },
    { id: 'au-112', label: 'Mobile Emergency', number: '112', category: 'general' },
  ],
  NZ: [
    { id: 'nz-111', label: 'Emergency Services', number: '111', category: 'general' },
  ],
  IN: [
    { id: 'in-112', label: 'National Emergency', number: '112', category: 'general' },
    { id: 'in-100', label: 'Police', number: '100', category: 'police' },
    { id: 'in-108', label: 'Ambulance', number: '108', category: 'medical' },
    { id: 'in-101', label: 'Fire', number: '101', category: 'fire' },
  ],
  PK: [
    { id: 'pk-15', label: 'Police', number: '15', category: 'police' },
    { id: 'pk-1122', label: 'Rescue / Ambulance', number: '1122', category: 'medical' },
    { id: 'pk-16', label: 'Fire', number: '16', category: 'fire' },
  ],
  PH: [
    { id: 'ph-911', label: 'National Emergency', number: '911', category: 'general' },
  ],
  SG: [
    { id: 'sg-police', label: 'Police', number: '999', category: 'police' },
    { id: 'sg-med', label: 'Ambulance / Fire', number: '995', category: 'medical' },
  ],
  MY: [
    { id: 'my-999', label: 'Emergency Services', number: '999', category: 'general' },
  ],
  ID: [
    { id: 'id-112', label: 'National Emergency', number: '112', category: 'general' },
    { id: 'id-110', label: 'Police', number: '110', category: 'police' },
    { id: 'id-118', label: 'Ambulance', number: '118', category: 'medical' },
  ],
  TH: [
    { id: 'th-191', label: 'Police', number: '191', category: 'police' },
    { id: 'th-1669', label: 'Medical Emergency', number: '1669', category: 'medical' },
    { id: 'th-199', label: 'Fire', number: '199', category: 'fire' },
  ],
  JP: [
    { id: 'jp-110', label: 'Police', number: '110', category: 'police' },
    { id: 'jp-119', label: 'Ambulance / Fire', number: '119', category: 'medical' },
  ],
  KR: [
    { id: 'kr-112', label: 'Police', number: '112', category: 'police' },
    { id: 'kr-119', label: 'Ambulance / Fire', number: '119', category: 'medical' },
  ],
  CN: [
    { id: 'cn-110', label: 'Police', number: '110', category: 'police' },
    { id: 'cn-120', label: 'Ambulance', number: '120', category: 'medical' },
    { id: 'cn-119', label: 'Fire', number: '119', category: 'fire' },
  ],
  HK: [
    { id: 'hk-999', label: 'Emergency Services', number: '999', category: 'general' },
  ],
  AE: [
    { id: 'ae-999', label: 'Police', number: '999', category: 'police' },
    { id: 'ae-998', label: 'Ambulance', number: '998', category: 'medical' },
    { id: 'ae-997', label: 'Fire', number: '997', category: 'fire' },
  ],
  SA: [
    { id: 'sa-911', label: 'Unified Emergency', number: '911', category: 'general' },
    { id: 'sa-999', label: 'Police', number: '999', category: 'police' },
    { id: 'sa-997', label: 'Ambulance', number: '997', category: 'medical' },
  ],
  BR: [
    { id: 'br-190', label: 'Police', number: '190', category: 'police' },
    { id: 'br-192', label: 'Ambulance', number: '192', category: 'medical' },
    { id: 'br-193', label: 'Fire', number: '193', category: 'fire' },
  ],
  MX: [
    { id: 'mx-911', label: 'Emergency Services', number: '911', category: 'general' },
  ],
  AR: [
    { id: 'ar-911', label: 'Emergency Services', number: '911', category: 'general' },
    { id: 'ar-107', label: 'Medical Emergency', number: '107', category: 'medical' },
  ],
  DE: [
    { id: 'de-110', label: 'Police', number: '110', category: 'police' },
    { id: 'de-112', label: 'Fire / Ambulance', number: '112', category: 'medical' },
  ],
  FR: [
    { id: 'fr-112', label: 'EU Emergency', number: '112', category: 'general' },
    { id: 'fr-17', label: 'Police', number: '17', category: 'police' },
    { id: 'fr-15', label: 'Ambulance (SAMU)', number: '15', category: 'medical' },
    { id: 'fr-18', label: 'Fire', number: '18', category: 'fire' },
  ],
  ES: [
    { id: 'es-112', label: 'Emergency Services', number: '112', category: 'general' },
    { id: 'es-091', label: 'National Police', number: '091', category: 'police' },
  ],
  IT: [
    { id: 'it-112', label: 'Emergency Services', number: '112', category: 'general' },
    { id: 'it-118', label: 'Ambulance', number: '118', category: 'medical' },
  ],
  NL: [
    { id: 'nl-112', label: 'Emergency Services', number: '112', category: 'general' },
  ],
  PT: [
    { id: 'pt-112', label: 'Emergency Services', number: '112', category: 'general' },
  ],
  CH: [
    { id: 'ch-117', label: 'Police', number: '117', category: 'police' },
    { id: 'ch-144', label: 'Ambulance', number: '144', category: 'medical' },
    { id: 'ch-118', label: 'Fire', number: '118', category: 'fire' },
  ],
  TR: [
    { id: 'tr-112', label: 'Emergency Services', number: '112', category: 'general' },
  ],
};

const EU_COMMON_CODES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'GR',
  'HU', 'IS', 'LV', 'LT', 'LU', 'MT', 'NO', 'PL', 'RO', 'SK',
  'SI', 'SE',
]);

export function getEmergencyHotlinesForCountry(countryCode: string): EmergencyHotline[] {
  const upper = countryCode.trim().toUpperCase();
  if (COUNTRY_EMERGENCY_MAP[upper]) {
    return COUNTRY_EMERGENCY_MAP[upper];
  }
  if (EU_COMMON_CODES.has(upper)) {
    return [
      { id: `${upper}-112`, label: 'European Emergency Number', number: '112', category: 'general' },
    ];
  }
  return [
    { id: 'intl-112', label: 'International Mobile Emergency', number: '112', category: 'general' },
    { id: 'intl-911', label: 'Regional Emergency', number: '911', category: 'general' },
  ];
}

interface OverpassElement {
  id: number;
  type: 'node' | 'way' | 'relation';
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export async function fetchNearbyEmergencyServices(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<NearbyEmergencyPlace[]> {
  const query = `[out:json][timeout:6];(node["amenity"~"^(police|hospital|fire_station)$"](around:5500,${lat},${lng});way["amenity"~"^(police|hospital|fire_station)$"](around:5500,${lat},${lng}););out center 24;`;
  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: `data=${encodeURIComponent(query)}`,
      signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { elements?: OverpassElement[] };
    const elements = Array.isArray(data?.elements) ? data.elements : [];

    const places: NearbyEmergencyPlace[] = [];
    const seenKeys = new Set<string>();

    for (const el of elements) {
      const elLat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
      const elLng = typeof el.lon === 'number' ? el.lon : el.center?.lon;
      if (typeof elLat !== 'number' || typeof elLng !== 'number') continue;

      const tags = el.tags ?? {};
      const amenity = tags.amenity;
      if (amenity !== 'police' && amenity !== 'hospital' && amenity !== 'fire_station') {
        continue;
      }

      const name = tags.name?.trim();
      if (!name) continue;

      const dedupeKey = `${amenity}:${name.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const phone =
        tags['contact:phone']?.trim() ||
        tags.phone?.trim() ||
        tags['emergency:phone']?.trim() ||
        undefined;
      const addressParts = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'] || tags['addr:city']].filter(Boolean);
      const address = addressParts.length > 0 ? addressParts.join(' ') : undefined;

      places.push({
        id: `${el.type}-${el.id}`,
        name,
        category: amenity,
        distanceMeters: haversineDistanceMeters(lat, lng, elLat, elLng),
        phone,
        address,
        lat: elLat,
        lng: elLng,
      });
    }

    places.sort((a, b) => {
      const aHasPhone = a.phone ? 0 : 1;
      const bHasPhone = b.phone ? 0 : 1;
      if (aHasPhone !== bHasPhone) return aHasPhone - bHasPhone;
      return a.distanceMeters - b.distanceMeters;
    });

    return places.slice(0, 6);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return [];
  }
}
