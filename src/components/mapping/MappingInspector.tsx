import { useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  GitBranch,
  MapPin,
  Route,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  calculatePolylineLengthMeters,
  formatCoord,
  formatLengthMeters,
} from '../../lib/geoMap';
import {
  GeoEntryPoint,
  GeoMarker,
  GeoMarkerKind,
  GeoPoint,
  GeoRouteSegment,
} from '../../types/geoMap';
import { DefectCategory, DefectSeverity } from '../../types/inspection';

interface MappingInspectorProps {
  entryPoint: GeoEntryPoint | null;
  routes: GeoRouteSegment[];
  markers: GeoMarker[];
  totalLengthM: number;
  selectedItemId: string | null;
  onSelectItem: (id: string | null) => void;
  onFlyTo: (point: GeoPoint) => void;
  onUpdateEntry: (patch: Partial<Pick<GeoEntryPoint, 'label' | 'note'>>) => void;
  onDeleteEntry: () => void;
  onUpdateRoute: (id: string, patch: Partial<Pick<GeoRouteSegment, 'label' | 'note'>>) => void;
  onDeleteRoute: (id: string) => void;
  onUpdateMarker: (
    id: string,
    patch: Partial<Pick<GeoMarker, 'label' | 'note' | 'severity' | 'category'>>,
  ) => void;
  onDeleteMarker: (id: string) => void;
}

const DEFECT_CATEGORIES: DefectCategory[] = [
  'Crack',
  'Corrosion',
  'Sediment',
  'Joint Offset',
  'Seepage',
  'Obstruction',
];

export function MappingInspector({
  entryPoint,
  routes,
  markers,
  totalLengthM,
  selectedItemId,
  onSelectItem,
  onFlyTo,
  onUpdateEntry,
  onDeleteEntry,
  onUpdateRoute,
  onDeleteRoute,
  onUpdateMarker,
  onDeleteMarker,
}: MappingInspectorProps) {
  const [markerFilter, setMarkerFilter] = useState<'all' | GeoMarkerKind>('all');

  const filteredMarkers =
    markerFilter === 'all' ? markers : markers.filter((m) => m.kind === markerFilter);

  const junctionCount = markers.filter((m) => m.kind === 'junction').length;
  const branchCount = markers.filter((m) => m.kind === 'branch').length;
  const defectCount = markers.filter((m) => m.kind === 'defect').length;

  const hasAnyFeature = Boolean(entryPoint || routes.length > 0 || markers.length > 0);

  return (
    <aside
      aria-label="Map features inspector"
      className="w-[320px] shrink-0 h-full min-h-0 bg-white border-l border-[#CFD8E3] flex flex-col overflow-hidden"
    >
      {/* Compact Summary Strip */}
      <div className="px-3.5 py-2.5 bg-[#F7F9FB] border-b border-[#DCE3EC] grid grid-cols-3 gap-2 shrink-0 text-center">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#5A6B82]">
            Length
          </div>
          <div className="text-[13px] font-semibold text-[#172B45] tabular-data mt-0.5">
            {formatLengthMeters(totalLengthM)}
          </div>
        </div>
        <div className="border-x border-[#DCE3EC]">
          <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#5A6B82]">
            Routes
          </div>
          <div className="text-[13px] font-semibold text-[#172B45] tabular-data mt-0.5">
            {routes.length}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#5A6B82]">
            Markers
          </div>
          <div className="text-[13px] font-semibold text-[#172B45] tabular-data mt-0.5">
            {markers.length}
          </div>
        </div>
      </div>

      {/* Scrollable Inspector Content */}
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#E3E9F0]">
        {!hasAnyFeature && (
          <div className="p-4 text-[12px] text-[#5A6B82] leading-relaxed">
            <p className="font-semibold text-[#172B45] mb-1">Start mapping your pipeline</p>
            <p>
              Use the toolbar above to place an <strong className="text-[#172B45]">Entry Point</strong>,
              draw pipeline routes on OpenStreetMap, and add junction, branch, or defect markers.
            </p>
          </div>
        )}

        {/* Entry Point Section */}
        <section className="p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6B82] flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#00A99D]" strokeWidth={2} aria-hidden="true" />
              Entry Point
            </h2>
            {entryPoint && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectItem(entryPoint.id);
                    onFlyTo(entryPoint.point);
                  }}
                  aria-label={`Locate ${entryPoint.label}`}
                  className="p-1 rounded-[5px] text-[#5A6B82] hover:bg-[#EDF1F5] hover:text-[#172B45] cursor-pointer"
                >
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onDeleteEntry}
                  aria-label={`Delete ${entryPoint.label}`}
                  className="p-1 rounded-[5px] text-[#5A6B82] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {entryPoint ? (
            <div
              className={`p-2.5 rounded-[8px] border space-y-1.5 transition-colors ${
                selectedItemId === entryPoint.id
                  ? 'border-[#00A99D] bg-[#E5F6F5]/45'
                  : 'border-[#DCE3EC] bg-[#F9FBFC]'
              }`}
            >
              <input
                type="text"
                value={entryPoint.label}
                aria-label="Entry point label"
                onChange={(e) => onUpdateEntry({ label: e.target.value })}
                className="w-full h-7 px-2 rounded-[5px] border border-[#CFD8E3] bg-white text-[12px] font-semibold text-[#172B45] outline-none focus:border-[#00A99D]"
              />
              <div className="text-[10.5px] font-mono text-[#5A6B82]">
                {formatCoord(entryPoint.point)}
              </div>
              <input
                type="text"
                value={entryPoint.note ?? ''}
                aria-label="Entry point note"
                placeholder="Add access or manhole note..."
                onChange={(e) => onUpdateEntry({ note: e.target.value })}
                className="w-full h-7 px-2 rounded-[5px] border border-[#DCE3EC] bg-white text-[11px] text-[#172B45] placeholder:text-[#94A3B8] outline-none focus:border-[#00A99D]"
              />
            </div>
          ) : (
            <div className="text-[11.5px] text-[#5A6B82]">Not placed yet.</div>
          )}
        </section>

        {/* Routes Section */}
        <section className="p-3.5 space-y-2">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6B82] flex items-center gap-1.5">
            <Route className="h-3.5 w-3.5 text-[#172B45]" strokeWidth={2} aria-hidden="true" />
            Routes ({routes.length})
          </h2>

          {routes.length === 0 ? (
            <div className="text-[11.5px] text-[#5A6B82]">No routes drawn yet.</div>
          ) : (
            <div className="space-y-2">
              {routes.map((route) => {
                const len = calculatePolylineLengthMeters(route.points);
                const isSelected = selectedItemId === route.id;
                return (
                  <div
                    key={route.id}
                    className={`p-2.5 rounded-[8px] border space-y-1.5 transition-colors ${
                      isSelected
                        ? 'border-[#00A99D] bg-[#E5F6F5]/45'
                        : 'border-[#DCE3EC] bg-[#F9FBFC]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={route.label}
                        aria-label={`Route label for ${route.label}`}
                        onChange={(e) => onUpdateRoute(route.id, { label: e.target.value })}
                        className="flex-1 min-w-0 h-7 px-2 rounded-[5px] border border-[#CFD8E3] bg-white text-[12px] font-semibold text-[#172B45] outline-none focus:border-[#00A99D]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onSelectItem(route.id);
                          if (route.points[0]) onFlyTo(route.points[0]);
                        }}
                        aria-label={`Locate ${route.label}`}
                        className="p-1 rounded-[5px] text-[#5A6B82] hover:bg-[#EDF1F5] hover:text-[#172B45] cursor-pointer shrink-0"
                      >
                        <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoute(route.id)}
                        aria-label={`Delete ${route.label}`}
                        className="p-1 rounded-[5px] text-[#5A6B82] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#5A6B82] tabular-data">
                      <span className="capitalize font-sans font-medium text-[#172B45]">
                        {route.kind} · {route.points.length} pts
                      </span>
                      <span className="font-semibold text-[#008F85]">{formatLengthMeters(len)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Markers Section */}
        <section className="p-3.5 space-y-2.5">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6B82] flex items-center gap-1.5">
            <Share2 className="h-3.5 w-3.5 text-[#172B45]" strokeWidth={2} aria-hidden="true" />
            Markers ({markers.length})
          </h2>

          {/* Filter Underline Tabs */}
          <div className="flex items-center border-b border-[#E3E9F0] text-[11px] font-semibold">
            {(
              [
                { id: 'all', label: `All (${markers.length})` },
                { id: 'junction', label: `J (${junctionCount})` },
                { id: 'branch', label: `B (${branchCount})` },
                { id: 'defect', label: `D (${defectCount})` },
              ] as const
            ).map((tab) => {
              const active = markerFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMarkerFilter(tab.id)}
                  className={`px-2 py-1.5 -mb-px border-b-2 cursor-pointer whitespace-nowrap transition-colors ${
                    active
                      ? 'border-[#00A99D] text-[#172B45]'
                      : 'border-transparent text-[#5A6B82] hover:text-[#172B45]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {filteredMarkers.length === 0 ? (
            <div className="text-[11.5px] text-[#5A6B82]">No markers in this filter.</div>
          ) : (
            <div className="space-y-2">
              {filteredMarkers.map((marker) => {
                const isSelected = selectedItemId === marker.id;
                const Icon =
                  marker.kind === 'junction'
                    ? Share2
                    : marker.kind === 'branch'
                    ? GitBranch
                    : AlertTriangle;
                const iconColor =
                  marker.kind === 'defect'
                    ? marker.severity === 'critical'
                      ? 'text-[#DC2626]'
                      : marker.severity === 'moderate'
                      ? 'text-[#D97706]'
                      : 'text-[#64748B]'
                    : marker.kind === 'branch'
                    ? 'text-[#00A99D]'
                    : 'text-[#172B45]';

                return (
                  <div
                    key={marker.id}
                    className={`p-2.5 rounded-[8px] border space-y-1.5 transition-colors ${
                      isSelected
                        ? 'border-[#00A99D] bg-[#E5F6F5]/45'
                        : 'border-[#DCE3EC] bg-[#F9FBFC]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${iconColor}`} strokeWidth={2} aria-hidden="true" />
                      <input
                        type="text"
                        value={marker.label}
                        aria-label={`Marker label for ${marker.label}`}
                        onChange={(e) => onUpdateMarker(marker.id, { label: e.target.value })}
                        className="flex-1 min-w-0 h-7 px-2 rounded-[5px] border border-[#CFD8E3] bg-white text-[12px] font-semibold text-[#172B45] outline-none focus:border-[#00A99D]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onSelectItem(marker.id);
                          onFlyTo(marker.point);
                        }}
                        aria-label={`Locate ${marker.label}`}
                        className="p-1 rounded-[5px] text-[#5A6B82] hover:bg-[#EDF1F5] hover:text-[#172B45] cursor-pointer shrink-0"
                      >
                        <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMarker(marker.id)}
                        aria-label={`Delete ${marker.label}`}
                        className="p-1 rounded-[5px] text-[#5A6B82] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {marker.kind === 'defect' && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label={`Severity for ${marker.label}`}
                          value={marker.severity ?? 'moderate'}
                          onChange={(e) =>
                            onUpdateMarker(marker.id, {
                              severity: e.target.value as DefectSeverity,
                            })
                          }
                          className="h-6 px-1.5 rounded-[5px] border border-[#CFD8E3] bg-white text-[11px] font-medium text-[#172B45] outline-none"
                        >
                          <option value="low">Low</option>
                          <option value="moderate">Moderate</option>
                          <option value="critical">Critical</option>
                        </select>
                        <select
                          aria-label={`Category for ${marker.label}`}
                          value={marker.category ?? 'Crack'}
                          onChange={(e) =>
                            onUpdateMarker(marker.id, {
                              category: e.target.value as DefectCategory,
                            })
                          }
                          className="h-6 px-1.5 rounded-[5px] border border-[#CFD8E3] bg-white text-[11px] font-medium text-[#172B45] outline-none"
                        >
                          {DEFECT_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="text-[10.5px] font-mono text-[#5A6B82]">
                      {formatCoord(marker.point)}
                    </div>

                    <input
                      type="text"
                      value={marker.note ?? ''}
                      aria-label={`Note for ${marker.label}`}
                      placeholder="Add note..."
                      onChange={(e) => onUpdateMarker(marker.id, { note: e.target.value })}
                      className="w-full h-6 px-2 rounded-[5px] border border-[#DCE3EC] bg-white text-[11px] text-[#172B45] placeholder:text-[#94A3B8] outline-none focus:border-[#00A99D]"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
