export interface GeocodeResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    osm_id?: number;
    name?: string;
    housenumber?: string;
    street?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

function formatPhotonDisplayName(props: PhotonFeature['properties']): string {
  if (!props) return '';
  const streetPart =
    props.housenumber && props.street
      ? `${props.housenumber} ${props.street}`
      : props.street || '';
  const parts = [
    props.name,
    streetPart,
    props.district,
    props.city,
    props.county,
    props.state,
    props.country,
  ].filter((part): part is string => Boolean(part && part.trim()));

  return Array.from(new Set(parts)).join(', ');
}

export async function searchLocations(
  query: string,
  limit = 5,
  signal?: AbortSignal
): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  // 1. Try Photon (OSM-based, designed for fast typeahead autocomplete)
  try {
    const res = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=${limit}`,
      { signal }
    );
    if (res.ok) {
      const data = (await res.json()) as { features?: PhotonFeature[] };
      const features = data?.features ?? [];
      const mapped = features
        .map((f, idx): GeocodeResult | null => {
          const coords = f.geometry?.coordinates;
          if (!coords || coords.length < 2) return null;
          const displayName = formatPhotonDisplayName(f.properties);
          if (!displayName) return null;
          return {
            place_id: f.properties?.osm_id ?? Date.now() + idx,
            display_name: displayName,
            lat: String(coords[1]),
            lon: String(coords[0]),
          };
        })
        .filter((item): item is GeocodeResult => item !== null);

      if (mapped.length > 0) {
        return mapped;
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    // Fall through to Nominatim
  }

  // 2. Fallback to Nominatim
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(trimmed)}&limit=${limit}`,
      { signal }
    );
    if (res.ok) {
      const data = (await res.json()) as GeocodeResult[];
      return Array.isArray(data) ? data : [];
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
  }

  return [];
}

interface PhotonCountryFeature {
  properties?: {
    countrycode?: string;
    country?: string;
  };
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  const fallback = `${lat.toFixed(5)}°, ${lng.toFixed(5)}°`;

  try {
    const res = await fetch(
      `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`
    );
    if (res.ok) {
      const data = (await res.json()) as { features?: PhotonFeature[] };
      const first = data?.features?.[0];
      const formatted = formatPhotonDisplayName(first?.properties);
      if (formatted) return formatted.slice(0, 200);
    }
  } catch {
    // Fall through to Nominatim
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
    );
    if (res.ok) {
      const data = (await res.json()) as { display_name?: string };
      if (data?.display_name) {
        return String(data.display_name).slice(0, 200);
      }
    }
  } catch {
    // Return coordinate fallback
  }

  return fallback;
}

export async function reverseGeocodeCountryCode(
  lat: number,
  lng: number
): Promise<{ countryCode: string; countryName: string } | null> {
  try {
    const res = await fetch(
      `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`
    );
    if (res.ok) {
      const data = (await res.json()) as { features?: PhotonCountryFeature[] };
      const props = data?.features?.[0]?.properties;
      const code = props?.countrycode?.trim().toUpperCase();
      if (code && /^[A-Z]{2}$/.test(code)) {
        return {
          countryCode: code,
          countryName: props?.country?.trim() || code,
        };
      }
    }
  } catch {
    // Fall through to Nominatim
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&zoom=3&lat=${lat}&lon=${lng}`
    );
    if (res.ok) {
      const data = (await res.json()) as {
        address?: { country_code?: string; country?: string };
      };
      const code = data?.address?.country_code?.trim().toUpperCase();
      if (code && /^[A-Z]{2}$/.test(code)) {
        return {
          countryCode: code,
          countryName: data?.address?.country?.trim() || code,
        };
      }
    }
  } catch {
    // Ignore reverse geocode failures
  }

  return null;
}
