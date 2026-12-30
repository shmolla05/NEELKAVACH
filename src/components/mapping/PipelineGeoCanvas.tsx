import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  calculatePolylineLengthMeters,
  formatCoord,
  formatLengthMeters,
} from '../../lib/geoMap';
import {
  GeoEntryPoint,
  GeoMarker,
  GeoPoint,
  GeoRouteSegment,
  MapToolMode,
} from '../../types/geoMap';

export interface FlyToTarget {
  point: GeoPoint;
  zoom?: number;
  nonce: number;
}

interface PipelineGeoCanvasProps {
  center: GeoPoint;
  zoom: number;
  toolMode: MapToolMode;
  entryPoint: GeoEntryPoint | null;
  routes: GeoRouteSegment[];
  markers: GeoMarker[];
  draftPoints: GeoPoint[];
  draftKind: 'main' | 'branch';
  selectedItemId: string | null;
  flyToTarget: FlyToTarget | null;
  onMapClick: (point: GeoPoint) => void;
  onSelectItem: (id: string | null) => void;
  onViewChange: (center: GeoPoint, zoom: number) => void;
}

function createEntryIcon(isSelected: boolean): L.DivIcon {
  const ring = isSelected ? 'box-shadow:0 0 0 5px rgba(0,169,157,0.32);' : 'box-shadow:0 2px 6px rgba(23,43,69,0.35);';
  return L.divIcon({
    className: 'nk-geo-div-icon',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#172B45;border:3px solid #00A99D;color:#FFFFFF;font-family:JetBrains Mono,monospace;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;${ring}">E</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function createJunctionIcon(isSelected: boolean): L.DivIcon {
  const ring = isSelected ? 'box-shadow:0 0 0 5px rgba(0,169,157,0.30);' : 'box-shadow:0 1px 4px rgba(23,43,69,0.30);';
  return L.divIcon({
    className: 'nk-geo-div-icon',
    html: `<div style="width:22px;height:22px;border-radius:9999px;background:#FFFFFF;border:3.5px solid #172B45;display:flex;align-items:center;justify-content:center;${ring}"><span style="width:6px;height:6px;border-radius:9999px;background:#00A99D;"></span></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -11],
  });
}

function createBranchIcon(isSelected: boolean): L.DivIcon {
  const ring = isSelected ? 'box-shadow:0 0 0 5px rgba(0,169,157,0.32);' : 'box-shadow:0 1px 4px rgba(23,43,69,0.28);';
  return L.divIcon({
    className: 'nk-geo-div-icon',
    html: `<div style="width:20px;height:20px;transform:rotate(45deg);border-radius:4px;background:#00A99D;border:2.5px solid #FFFFFF;display:flex;align-items:center;justify-content:center;${ring}"><span style="width:5px;height:5px;border-radius:9999px;background:#FFFFFF;"></span></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -12],
  });
}

function createDefectIcon(severity: GeoMarker['severity'], isSelected: boolean): L.DivIcon {
  const fill =
    severity === 'critical' ? '#DC2626' : severity === 'moderate' ? '#D97706' : '#64748B';
  const stroke = isSelected ? '#172B45' : '#FFFFFF';
  return L.divIcon({
    className: 'nk-geo-div-icon',
    html: `<svg width="24" height="24" viewBox="0 0 24 24" style="filter:drop-shadow(0 2px 3px rgba(16,32,53,0.35));"><polygon points="12,2 22,20 2,20" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/><rect x="11" y="8" width="2" height="6" rx="1" fill="#FFFFFF"/><circle cx="12" cy="17" r="1.2" fill="#FFFFFF"/></svg>`,
    iconSize: [24, 24],
    iconAnchor: [12, 18],
    popupAnchor: [0, -16],
  });
}

function createVertexIcon(index: number): L.DivIcon {
  return L.divIcon({
    className: 'nk-geo-div-icon',
    html: `<div style="width:12px;height:12px;border-radius:9999px;background:${
      index === 0 ? '#16A34A' : '#00A99D'
    };border:2px solid #FFFFFF;box-shadow:0 1px 3px rgba(16,32,53,0.4);"></div>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  });
}

function MapInteractionBridge({
  toolMode,
  onMapClick,
  onCursorMove,
  onViewChange,
}: {
  toolMode: MapToolMode;
  onMapClick: (point: GeoPoint) => void;
  onCursorMove: (point: GeoPoint | null) => void;
  onViewChange: (center: GeoPoint, zoom: number) => void;
}) {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const isSelect = toolMode === 'select';
    container.style.cursor = isSelect ? '' : 'crosshair';
    container.classList.toggle('nk-geo-drawing', !isSelect);
    if (!isSelect) {
      map.closePopup();
    }
    return () => {
      container.style.cursor = '';
      container.classList.remove('nk-geo-drawing');
    };
  }, [map, toolMode]);

  useMapEvents({
    click(e) {
      if (toolMode !== 'select') {
        onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    },
    mousemove(e) {
      onCursorMove({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
    mouseout() {
      onCursorMove(null);
    },
    moveend() {
      const c = map.getCenter();
      onViewChange({ lat: c.lat, lng: c.lng }, map.getZoom());
    },
  });

  return null;
}

function FlyToController({ target }: { target: FlyToTarget | null }) {
  const map = useMap();

  useEffect(() => {
    if (!target) return;
    const nextZoom = Math.max(map.getZoom(), target.zoom ?? 17);
    map.flyTo([target.point.lat, target.point.lng], nextZoom, { duration: 0.45 });
  }, [map, target]);

  return null;
}

const TOOL_HINTS: Record<MapToolMode, string> = {
  select: 'Drag to pan, scroll to zoom, or click a marker/route to inspect details.',
  entry: 'Click on the map to place or relocate the pipeline entry point.',
  'draw-route': 'Click to add route vertices. Use Undo or Finish Route when done (Enter / Esc).',
  'add-junction': 'Click on the map to place a pipeline junction marker.',
  'add-branch': 'Click near the map to add a branch segment connected to the nearest pipeline, or click on a route to extend one.',
  'add-defect': 'Click on the map to mark a detected defect location.',
};

export function PipelineGeoCanvas({
  center,
  zoom,
  toolMode,
  entryPoint,
  routes,
  markers,
  draftPoints,
  draftKind,
  selectedItemId,
  flyToTarget,
  onMapClick,
  onSelectItem,
  onViewChange,
}: PipelineGeoCanvasProps) {
  const [cursorPoint, setCursorPoint] = useState<GeoPoint | null>(null);

  const entryIcon = useMemo(
    () => createEntryIcon(selectedItemId === entryPoint?.id),
    [selectedItemId, entryPoint?.id],
  );

  return (
    <div className="relative flex-1 min-w-0 min-h-0 bg-[#E6ECF2]" data-testid="geo-map-stage">
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        className="w-full h-full z-0"
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        <MapInteractionBridge
          toolMode={toolMode}
          onMapClick={onMapClick}
          onCursorMove={setCursorPoint}
          onViewChange={onViewChange}
        />
        <FlyToController target={flyToTarget} />

        {/* Saved Pipeline Route Segments */}
        {routes.map((route) => {
          const isSelected = selectedItemId === route.id;
          const lengthM = calculatePolylineLengthMeters(route.points);
          const color = route.kind === 'branch' ? '#00A99D' : '#172B45';
          return (
            <Polyline
              key={route.id}
              positions={route.points.map((p) => [p.lat, p.lng])}
              pathOptions={{
                color: isSelected ? '#008F85' : color,
                weight: isSelected ? 7 : route.kind === 'branch' ? 4 : 5,
                opacity: 0.92,
                dashArray: route.kind === 'branch' ? '9 6' : undefined,
              }}
              eventHandlers={{
                click: () => {
                  if (toolMode === 'select') onSelectItem(route.id);
                },
              }}
            >
              <Tooltip sticky direction="top" opacity={0.95}>
                <span className="font-semibold">{route.label}</span> · {formatLengthMeters(lengthM)}
              </Tooltip>
              <Popup>
                <div className="text-[12px] leading-snug min-w-[160px]">
                  <div className="font-bold text-[#172B45]">{route.label}</div>
                  <div className="text-[#5A6B82] capitalize mt-0.5">{route.kind} pipeline</div>
                  <div className="font-mono text-[11px] text-[#008F85] font-semibold mt-1">
                    {formatLengthMeters(lengthM)} · {route.points.length} vertices
                  </div>
                  {route.note && <div className="text-[#172B45] mt-1">{route.note}</div>}
                </div>
              </Popup>
            </Polyline>
          );
        })}

        {/* Active Draft Route Polyline + Vertex Pins */}
        {draftPoints.length > 0 && (
          <>
            {draftPoints.length >= 2 && (
              <Polyline
                positions={draftPoints.map((p) => [p.lat, p.lng])}
                pathOptions={{
                  color: draftKind === 'branch' ? '#00A99D' : '#0284C7',
                  weight: 4,
                  dashArray: '6 6',
                  opacity: 0.95,
                }}
              />
            )}
            {draftPoints.map((pt, idx) => (
              <Marker
                key={`draft-pt-${idx}-${pt.lat}-${pt.lng}`}
                position={[pt.lat, pt.lng]}
                icon={createVertexIcon(idx)}
                interactive={false}
              />
            ))}
          </>
        )}

        {/* Entry Point Marker */}
        {entryPoint && (
          <Marker
            position={[entryPoint.point.lat, entryPoint.point.lng]}
            icon={entryIcon}
            eventHandlers={{
              click: () => {
                if (toolMode === 'select') onSelectItem(entryPoint.id);
              },
            }}
          >
            <Tooltip direction="top" offset={[0, -10]} opacity={0.95}>
              {entryPoint.label}
            </Tooltip>
            <Popup>
              <div className="text-[12px] leading-snug min-w-[165px]">
                <div className="font-bold text-[#172B45]">{entryPoint.label}</div>
                <div className="text-[#008F85] font-semibold text-[11px] mt-0.5">
                  Pipeline Entry Point
                </div>
                <div className="font-mono text-[11px] text-[#5A6B82] mt-1">
                  {formatCoord(entryPoint.point)}
                </div>
                {entryPoint.note && <div className="text-[#172B45] mt-1">{entryPoint.note}</div>}
              </div>
            </Popup>
          </Marker>
        )}

        {/* Junction, Branch, and Defect Markers */}
        {markers.map((marker) => {
          const isSelected = selectedItemId === marker.id;
          const icon =
            marker.kind === 'junction'
              ? createJunctionIcon(isSelected)
              : marker.kind === 'branch'
              ? createBranchIcon(isSelected)
              : createDefectIcon(marker.severity, isSelected);

          return (
            <Marker
              key={marker.id}
              position={[marker.point.lat, marker.point.lng]}
              icon={icon}
              eventHandlers={{
                click: () => {
                  if (toolMode === 'select') onSelectItem(marker.id);
                },
              }}
            >
              <Tooltip direction="top" offset={[0, -10]} opacity={0.95}>
                {marker.label}
                {marker.kind === 'defect' && marker.severity ? ` (${marker.severity})` : ''}
              </Tooltip>
              <Popup>
                <div className="text-[12px] leading-snug min-w-[165px]">
                  <div className="font-bold text-[#172B45]">{marker.label}</div>
                  <div className="text-[#5A6B82] capitalize text-[11px] mt-0.5">
                    {marker.kind}
                    {marker.kind === 'defect' && marker.severity ? ` · ${marker.severity}` : ''}
                    {marker.kind === 'defect' && marker.category ? ` · ${marker.category}` : ''}
                  </div>
                  <div className="font-mono text-[11px] text-[#5A6B82] mt-1">
                    {formatCoord(marker.point)}
                  </div>
                  {marker.note && <div className="text-[#172B45] mt-1">{marker.note}</div>}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Subtle Floating Tool Hint & Live Cursor Coordinates */}
      <div className="pointer-events-none absolute left-3 bottom-3 z-[400] max-w-[calc(100%-1.5rem)] flex flex-wrap items-center gap-2">
        <div className="px-2.5 py-1.5 rounded-[7px] bg-[#172B45]/92 text-white text-[11px] font-medium shadow-md backdrop-blur-xs">
          {TOOL_HINTS[toolMode]}
        </div>
        {cursorPoint && (
          <div className="px-2.5 py-1.5 rounded-[7px] bg-white/95 border border-[#CFD8E3] text-[#172B45] text-[11px] tabular-data font-medium shadow-sm">
            {formatCoord(cursorPoint)}
          </div>
        )}
      </div>

      {/* Compact Legend */}
      <div className="pointer-events-none absolute right-3 bottom-9 z-[400] hidden md:flex items-center gap-3 px-2.5 py-1.5 rounded-[7px] bg-white/95 border border-[#CFD8E3] text-[10.5px] font-medium text-[#172B45] shadow-sm">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#172B45] border-2 border-[#00A99D]" />
          Entry
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-white border-2 border-[#172B45]" />
          Junction
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rotate-45 bg-[#00A99D]" />
          Branch
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[9px] border-b-[#DC2626]" />
          Defect
        </span>
      </div>
    </div>
  );
}
