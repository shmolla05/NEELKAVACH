import {
  GeoEntryPoint,
  GeoMarker,
  GeoMarkerKind,
  GeoPipelineMap,
  GeoPoint,
  GeoRouteSegment,
} from '../types/geoMap';
import { DefectCategory, DefectSeverity } from '../types/inspection';

export const GEO_MAP_SCHEMA = 'neelkavach-geo-map-v1' as const;

export const KOLKATA_CENTER: GeoPoint = {
  lat: 22.5726,
  lng: 88.3639,
};

export const DEFAULT_MAP_ZOOM = 15;

const EARTH_RADIUS_M = 6_371_000;

export function isValidGeoPoint(value: unknown): value is GeoPoint {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  const { lat, lng } = candidate;
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function roundCoord(value: number): number {
  return Number(value.toFixed(6));
}

export function normalizeGeoPoint(point: GeoPoint): GeoPoint {
  return {
    lat: roundCoord(point.lat),
    lng: roundCoord(point.lng),
  };
}

/** Great-circle distance in metres between two WGS84 coordinates (Haversine formula). */
export function haversineDistanceMeters(a: GeoPoint, b: GeoPoint): number {
  if (a.lat === b.lat && a.lng === b.lng) return 0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return EARTH_RADIUS_M * c;
}

export function calculatePolylineLengthMeters(points: GeoPoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineDistanceMeters(points[i - 1], points[i]);
  }
  return Number(total.toFixed(2));
}

export interface NearestRoutePoint {
  routeId: string;
  point: GeoPoint;
  distanceM: number;
}

/**
 * Projects a geographic point onto the nearest segment of existing pipeline routes
 * using a local equirectangular tangent plane approximation (accurate at city scale).
 */
export function findNearestPointOnRoutes(
  target: GeoPoint,
  routes: GeoRouteSegment[],
): NearestRoutePoint | null {
  if (routes.length === 0) return null;

  const latScale = (Math.PI / 180) * EARTH_RADIUS_M;
  const lngScale = latScale * Math.cos((target.lat * Math.PI) / 180);

  let best: NearestRoutePoint | null = null;

  for (const route of routes) {
    if (route.points.length === 0) continue;
    if (route.points.length === 1) {
      const p = normalizeGeoPoint(route.points[0]);
      const d = haversineDistanceMeters(target, p);
      if (!best || d < best.distanceM) {
        best = { routeId: route.id, point: p, distanceM: Number(d.toFixed(2)) };
      }
      continue;
    }

    for (let i = 0; i < route.points.length - 1; i++) {
      const a = route.points[i];
      const b = route.points[i + 1];

      const ax = (a.lng - target.lng) * lngScale;
      const ay = (a.lat - target.lat) * latScale;
      const bx = (b.lng - target.lng) * lngScale;
      const by = (b.lat - target.lat) * latScale;

      const abx = bx - ax;
      const aby = by - ay;
      const abLenSq = abx * abx + aby * aby;
      const t =
        abLenSq > 0 ? Math.max(0, Math.min(1, -(ax * abx + ay * aby) / abLenSq)) : 0;

      const projected = normalizeGeoPoint({
        lat: a.lat + (b.lat - a.lat) * t,
        lng: a.lng + (b.lng - a.lng) * t,
      });
      const dist = haversineDistanceMeters(target, projected);

      if (!best || dist < best.distanceM) {
        best = {
          routeId: route.id,
          point: projected,
          distanceM: Number(dist.toFixed(2)),
        };
      }
    }
  }

  return best;
}

export function calculateTotalRoutesLengthMeters(
  routes: GeoRouteSegment[],
  draftPoints: GeoPoint[] = [],
): number {
  const saved = routes.reduce(
    (sum, route) => sum + calculatePolylineLengthMeters(route.points),
    0,
  );
  const draft = calculatePolylineLengthMeters(draftPoints);
  return Number((saved + draft).toFixed(2));
}

export function formatLengthMeters(meters: number): string {
  const safe = Number.isFinite(meters) && meters >= 0 ? meters : 0;
  if (safe >= 1000) {
    return `${safe.toLocaleString('en-US', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} m`;
  }
  return `${safe.toFixed(1)} m`;
}

export function formatCoord(point: GeoPoint, decimals = 5): string {
  return `${point.lat.toFixed(decimals)}, ${point.lng.toFixed(decimals)}`;
}

function generateId(prefix: string): string {
  const rand = Math.floor(Math.random() * 900 + 100);
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export function createEmptyGeoMap(name = 'Untitled Kolkata Pipeline Map'): GeoPipelineMap {
  const now = new Date().toISOString();
  return {
    schema: GEO_MAP_SCHEMA,
    id: generateId('MAP'),
    name: name.trim() || 'Untitled Kolkata Pipeline Map',
    description: '',
    center: { ...KOLKATA_CENTER },
    zoom: DEFAULT_MAP_ZOOM,
    entryPoint: null,
    routes: [],
    markers: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function createEntryPoint(
  point: GeoPoint,
  label = 'Entry Point E-01',
  note = '',
): GeoEntryPoint {
  return {
    id: generateId('ENT'),
    label: label.trim() || 'Entry Point E-01',
    point: normalizeGeoPoint(point),
    note: note.trim(),
    placedAt: new Date().toISOString(),
  };
}

export function createRouteSegment(
  points: GeoPoint[],
  existingCount: number,
  kind: 'main' | 'branch' = 'main',
  label?: string,
  parentRouteId?: string,
): GeoRouteSegment {
  const index = existingCount + 1;
  return {
    id: generateId('RTE'),
    label: label?.trim() || `${kind === 'branch' ? 'Branch' : 'Route'} R-${String(index).padStart(2, '0')}`,
    kind,
    points: points.map(normalizeGeoPoint),
    parentRouteId,
    note: '',
    createdAt: new Date().toISOString(),
  };
}

export function createGeoMarker(
  kind: GeoMarkerKind,
  point: GeoPoint,
  existingMarkers: GeoMarker[],
  options?: {
    label?: string;
    severity?: DefectSeverity;
    category?: DefectCategory;
    note?: string;
  },
): GeoMarker {
  const countOfKind = existingMarkers.filter((m) => m.kind === kind).length + 1;
  const prefix = kind === 'junction' ? 'J' : kind === 'branch' ? 'B' : 'D';
  const defaultLabel = `${prefix}-${String(countOfKind).padStart(2, '0')}`;

  return {
    id: generateId(kind === 'junction' ? 'JNC' : kind === 'branch' ? 'BRN' : 'DFM'),
    kind,
    label: options?.label?.trim() || defaultLabel,
    point: normalizeGeoPoint(point),
    severity: kind === 'defect' ? options?.severity ?? 'moderate' : undefined,
    category: kind === 'defect' ? options?.category ?? 'Crack' : undefined,
    note: options?.note?.trim() ?? '',
    createdAt: new Date().toISOString(),
  };
}

export function serializeGeoMap(map: GeoPipelineMap): string {
  return JSON.stringify(
    {
      ...map,
      schema: GEO_MAP_SCHEMA,
      updatedAt: new Date().toISOString(),
    },
    null,
    2,
  );
}

const VALID_MARKER_KINDS = new Set<GeoMarkerKind>(['junction', 'branch', 'defect']);
const VALID_SEVERITIES = new Set<DefectSeverity>(['low', 'moderate', 'critical']);
const VALID_CATEGORIES = new Set<DefectCategory>([
  'Crack',
  'Corrosion',
  'Sediment',
  'Joint Offset',
  'Seepage',
  'Obstruction',
]);

export function parseGeoMapJson(
  raw: string,
): { ok: true; map: GeoPipelineMap } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Please select a valid map export file.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Map file must contain a JSON object.' };
  }

  const data = parsed as Record<string, unknown>;
  if (data.schema !== GEO_MAP_SCHEMA) {
    return {
      ok: false,
      error: `Unsupported map schema. Expected "${GEO_MAP_SCHEMA}".`,
    };
  }

  const name = typeof data.name === 'string' && data.name.trim() ? data.name.trim() : null;
  if (!name) {
    return { ok: false, error: 'Map file is missing a valid "name" field.' };
  }

  const center = isValidGeoPoint(data.center) ? normalizeGeoPoint(data.center) : { ...KOLKATA_CENTER };
  const zoom =
    typeof data.zoom === 'number' && Number.isFinite(data.zoom) && data.zoom >= 1 && data.zoom <= 22
      ? Math.round(data.zoom)
      : DEFAULT_MAP_ZOOM;

  let entryPoint: GeoEntryPoint | null = null;
  if (data.entryPoint !== null && data.entryPoint !== undefined) {
    if (typeof data.entryPoint !== 'object') {
      return { ok: false, error: 'Invalid entryPoint object in map file.' };
    }
    const ep = data.entryPoint as Record<string, unknown>;
    if (!isValidGeoPoint(ep.point)) {
      return { ok: false, error: 'Entry point contains invalid latitude/longitude coordinates.' };
    }
    entryPoint = {
      id: typeof ep.id === 'string' && ep.id.trim() ? ep.id : generateId('ENT'),
      label: typeof ep.label === 'string' && ep.label.trim() ? ep.label.trim() : 'Entry Point E-01',
      point: normalizeGeoPoint(ep.point),
      note: typeof ep.note === 'string' ? ep.note : '',
      placedAt: typeof ep.placedAt === 'string' ? ep.placedAt : new Date().toISOString(),
    };
  }

  if (!Array.isArray(data.routes)) {
    return { ok: false, error: 'Map file is missing a valid "routes" array.' };
  }

  const routes: GeoRouteSegment[] = [];
  for (let i = 0; i < data.routes.length; i++) {
    const rawRoute = data.routes[i];
    if (!rawRoute || typeof rawRoute !== 'object') {
      return { ok: false, error: `Route at index ${i} is not an object.` };
    }
    const r = rawRoute as Record<string, unknown>;
    if (!Array.isArray(r.points) || !r.points.every(isValidGeoPoint)) {
      return { ok: false, error: `Route at index ${i} contains invalid coordinates.` };
    }
    routes.push({
      id: typeof r.id === 'string' && r.id.trim() ? r.id : generateId('RTE'),
      label:
        typeof r.label === 'string' && r.label.trim()
          ? r.label.trim()
          : `Route R-${String(i + 1).padStart(2, '0')}`,
      kind: r.kind === 'branch' ? 'branch' : 'main',
      points: (r.points as GeoPoint[]).map(normalizeGeoPoint),
      parentRouteId:
        typeof r.parentRouteId === 'string' && r.parentRouteId.trim()
          ? r.parentRouteId
          : undefined,
      diameterMm:
        typeof r.diameterMm === 'number' && Number.isFinite(r.diameterMm)
          ? r.diameterMm
          : undefined,
      material: typeof r.material === 'string' ? r.material : undefined,
      note: typeof r.note === 'string' ? r.note : '',
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
    });
  }

  if (!Array.isArray(data.markers)) {
    return { ok: false, error: 'Map file is missing a valid "markers" array.' };
  }

  const markers: GeoMarker[] = [];
  for (let i = 0; i < data.markers.length; i++) {
    const rawMarker = data.markers[i];
    if (!rawMarker || typeof rawMarker !== 'object') {
      return { ok: false, error: `Marker at index ${i} is not an object.` };
    }
    const m = rawMarker as Record<string, unknown>;
    if (typeof m.kind !== 'string' || !VALID_MARKER_KINDS.has(m.kind as GeoMarkerKind)) {
      return { ok: false, error: `Marker at index ${i} has an invalid kind.` };
    }
    if (!isValidGeoPoint(m.point)) {
      return { ok: false, error: `Marker at index ${i} has invalid latitude/longitude coordinates.` };
    }
    const kind = m.kind as GeoMarkerKind;
    markers.push({
      id: typeof m.id === 'string' && m.id.trim() ? m.id : generateId('MRK'),
      kind,
      label: typeof m.label === 'string' && m.label.trim() ? m.label.trim() : `${kind.toUpperCase()}-${i + 1}`,
      point: normalizeGeoPoint(m.point),
      severity:
        kind === 'defect' && typeof m.severity === 'string' && VALID_SEVERITIES.has(m.severity as DefectSeverity)
          ? (m.severity as DefectSeverity)
          : kind === 'defect'
          ? 'moderate'
          : undefined,
      category:
        kind === 'defect' && typeof m.category === 'string' && VALID_CATEGORIES.has(m.category as DefectCategory)
          ? (m.category as DefectCategory)
          : kind === 'defect'
          ? 'Crack'
          : undefined,
      note: typeof m.note === 'string' ? m.note : '',
      createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString(),
    });
  }

  const now = new Date().toISOString();
  return {
    ok: true,
    map: {
      schema: GEO_MAP_SCHEMA,
      id: typeof data.id === 'string' && data.id.trim() ? data.id : generateId('MAP'),
      name,
      description: typeof data.description === 'string' ? data.description : '',
      center,
      zoom,
      entryPoint,
      routes,
      markers,
      createdAt: typeof data.createdAt === 'string' ? data.createdAt : now,
      updatedAt:
        typeof data.updatedAt === 'string' && data.updatedAt.trim() ? data.updatedAt : now,
    },
  };
}
