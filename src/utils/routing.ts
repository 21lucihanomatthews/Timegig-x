export interface RouteInfo {
  coordinates: [number, number][]; // [lat, lng] pairs for Leaflet Polyline
  distanceMeters: number;
  durationSeconds: number;
  nextInstruction: string;
  maneuverType?: string;
  maneuverModifier?: string;
}

export async function fetchNavigationRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  signal?: AbortSignal
): Promise<RouteInfo> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { signal });
    if (res.ok) {
      const data = await res.json();
      const route = data?.routes?.[0];
      const rawCoords: [number, number][] | undefined = route?.geometry?.coordinates;
      if (rawCoords && rawCoords.length >= 2) {
        const coordinates: [number, number][] = rawCoords.map(([lng, lat]) => [lat, lng]);
        const steps = route?.legs?.[0]?.steps ?? [];
        const firstStep = steps[0];
        const nextStep = steps[1] ?? firstStep;
        let nextInstruction = 'Proceed toward destination';
        let maneuverType: string | undefined;
        let maneuverModifier: string | undefined;
        if (nextStep?.maneuver) {
          maneuverType = nextStep.maneuver.type ? String(nextStep.maneuver.type) : undefined;
          maneuverModifier = nextStep.maneuver.modifier
            ? String(nextStep.maneuver.modifier)
            : undefined;
          const type = String(nextStep.maneuver.type || '').replace(/_/g, ' ');
          const modifier = nextStep.maneuver.modifier ? ` ${nextStep.maneuver.modifier}` : '';
          const road = nextStep.name ? ` onto ${nextStep.name}` : '';
          nextInstruction = `${type}${modifier}${road}`.trim();
          nextInstruction = nextInstruction.charAt(0).toUpperCase() + nextInstruction.slice(1);
        }

        return {
          coordinates,
          distanceMeters: Number(route.distance ?? 0),
          durationSeconds: Number(route.duration ?? 0),
          nextInstruction,
          maneuverType,
          maneuverModifier,
        };
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
  }

  // Fallback straight-line route if OSRM is unreachable
  const R = 6371000;
  const dLat = ((toLat - fromLat) * Math.PI) / 180;
  const dLng = ((toLng - fromLng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((fromLat * Math.PI) / 180) *
      Math.cos((toLat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const distanceMeters = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return {
    coordinates: [
      [fromLat, fromLng],
      [toLat, toLng],
    ],
    distanceMeters,
    durationSeconds: Math.round(distanceMeters / 11),
    nextInstruction: 'Head toward destination',
    maneuverType: 'continue',
    maneuverModifier: 'straight',
  };
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export interface RoadArrowPoint {
  lat: number;
  lng: number;
  bearingDeg: number;
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeSegmentBearingDeg(
  p1: [number, number],
  p2: [number, number]
): number {
  const dy = p2[0] - p1[0];
  const avgLatRad = (((p1[0] + p2[0]) / 2) * Math.PI) / 180;
  const dx = (p2[1] - p1[1]) * Math.cos(avgLatRad);
  if (Math.abs(dy) < 1e-10 && Math.abs(dx) < 1e-10) return 0;
  return (Math.atan2(dx, dy) * 180) / Math.PI;
}

export function sampleRouteArrowPoints(
  coordinates: [number, number][]
): RoadArrowPoint[] {
  if (!coordinates || coordinates.length < 2) return [];

  const segLengths: number[] = [];
  const cumLengths: number[] = [0];
  let totalMeters = 0;

  for (let i = 0; i < coordinates.length - 1; i++) {
    const [lat1, lng1] = coordinates[i];
    const [lat2, lng2] = coordinates[i + 1];
    const len = haversineDistanceMeters(lat1, lng1, lat2, lng2);
    segLengths.push(len);
    totalMeters += len;
    cumLengths.push(totalMeters);
  }

  if (totalMeters < 8) return [];

  const targetCount =
    totalMeters < 45
      ? 2
      : totalMeters < 180
      ? 4
      : Math.min(12, Math.max(5, Math.round(totalMeters / 120)));

  const startMargin = Math.min(totalMeters * 0.12, 35);
  const endMargin = Math.min(totalMeters * 0.12, 35);
  const span = Math.max(1, totalMeters - startMargin - endMargin);

  const targets: number[] = [];
  if (targetCount <= 1) {
    targets.push(totalMeters / 2);
  } else {
    for (let k = 0; k < targetCount; k++) {
      const frac = k / (targetCount - 1);
      targets.push(startMargin + span * frac);
    }
  }

  const points: RoadArrowPoint[] = [];
  let segIdx = 0;
  for (const targetDist of targets) {
    while (segIdx < segLengths.length - 1 && cumLengths[segIdx + 1] < targetDist) {
      segIdx += 1;
    }
    if (segLengths[segIdx] > 0.01) {
      const t = Math.max(
        0,
        Math.min(1, (targetDist - cumLengths[segIdx]) / segLengths[segIdx])
      );
      const p1 = coordinates[segIdx];
      const p2 = coordinates[segIdx + 1];
      points.push({
        lat: p1[0] + (p2[0] - p1[0]) * t,
        lng: p1[1] + (p2[1] - p1[1]) * t,
        bearingDeg: computeSegmentBearingDeg(p1, p2),
      });
    }
  }

  return points;
}

