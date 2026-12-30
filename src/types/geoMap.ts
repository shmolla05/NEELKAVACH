import { DefectCategory, DefectSeverity } from './inspection';

/**
 * Geographic coordinate model for the NEELKAVACH Mapping Workspace.
 * Kept strictly separate from the non-GPS SVG schematic types (PipeNode / PipeSegment)
 * in `src/types/inspection.ts`.
 */
export interface GeoPoint {
  lat: number;
  lng: number;
}

export type MapToolMode =
  | 'select'
  | 'entry'
  | 'draw-route'
  | 'add-junction'
  | 'add-branch'
  | 'add-defect';

export type GeoMarkerKind = 'junction' | 'branch' | 'defect';

export interface GeoEntryPoint {
  id: string;
  label: string;
  point: GeoPoint;
  note?: string;
  placedAt: string;
}

export interface GeoRouteSegment {
  id: string;
  label: string;
  kind: 'main' | 'branch';
  points: GeoPoint[];
  parentRouteId?: string;
  diameterMm?: number;
  material?: string;
  note?: string;
  createdAt: string;
}

export interface GeoMarker {
  id: string;
  kind: GeoMarkerKind;
  label: string;
  point: GeoPoint;
  severity?: DefectSeverity;
  category?: DefectCategory;
  note?: string;
  createdAt: string;
}

export interface GeoPipelineMap {
  schema: 'neelkavach-geo-map-v1';
  id: string;
  name: string;
  description?: string;
  center: GeoPoint;
  zoom: number;
  entryPoint: GeoEntryPoint | null;
  routes: GeoRouteSegment[];
  markers: GeoMarker[];
  createdAt: string;
  updatedAt: string;
}
