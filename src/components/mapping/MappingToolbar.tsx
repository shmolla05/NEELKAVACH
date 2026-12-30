import {
  AlertTriangle,
  Check,
  GitBranch,
  MapPin,
  MousePointer2,
  Route,
  Share2,
  Undo2,
  X,
} from 'lucide-react';
import { formatLengthMeters } from '../../lib/geoMap';
import { MapToolMode } from '../../types/geoMap';
import { DefectSeverity } from '../../types/inspection';

interface MappingToolbarProps {
  toolMode: MapToolMode;
  onSelectTool: (mode: MapToolMode) => void;
  draftKind: 'main' | 'branch';
  onChangeDraftKind: (kind: 'main' | 'branch') => void;
  draftPointCount: number;
  draftLengthM: number;
  totalLengthM: number;
  defectSeverity: DefectSeverity;
  onChangeDefectSeverity: (severity: DefectSeverity) => void;
  onUndoVertex: () => void;
  onFinishRoute: () => void;
  onCancelDraft: () => void;
}

const TOOL_ITEMS: Array<{
  id: MapToolMode;
  label: string;
  icon: typeof MousePointer2;
  activeClass: string;
}> = [
  {
    id: 'select',
    label: 'Pan / Select',
    icon: MousePointer2,
    activeClass: 'bg-[#172B45] border-[#172B45] text-white',
  },
  {
    id: 'entry',
    label: 'Entry Point',
    icon: MapPin,
    activeClass: 'bg-[#00A99D] border-[#00A99D] text-white',
  },
  {
    id: 'draw-route',
    label: 'Draw Route',
    icon: Route,
    activeClass: 'bg-[#00A99D] border-[#00A99D] text-white',
  },
  {
    id: 'add-junction',
    label: 'Junction',
    icon: Share2,
    activeClass: 'bg-[#172B45] border-[#172B45] text-white',
  },
  {
    id: 'add-branch',
    label: 'Branch',
    icon: GitBranch,
    activeClass: 'bg-[#008F85] border-[#008F85] text-white',
  },
  {
    id: 'add-defect',
    label: 'Defect',
    icon: AlertTriangle,
    activeClass: 'bg-[#DC2626] border-[#DC2626] text-white',
  },
];

export function MappingToolbar({
  toolMode,
  onSelectTool,
  draftKind,
  onChangeDraftKind,
  draftPointCount,
  draftLengthM,
  totalLengthM,
  defectSeverity,
  onChangeDefectSeverity,
  onUndoVertex,
  onFinishRoute,
  onCancelDraft,
}: MappingToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Pipeline mapping tools"
      className="min-h-[48px] px-3.5 py-2 bg-white border-b border-[#CFD8E3] flex flex-wrap items-center justify-between gap-2.5 shrink-0"
    >
      {/* Left: Tool Mode Switcher */}
      <div className="flex flex-wrap items-center gap-1.5">
        {TOOL_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = toolMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTool(item.id)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] border text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-all duration-150 ${
                active
                  ? `${item.activeClass} shadow-xs`
                  : 'bg-[#F7F9FB] border-[#CFD8E3] text-[#172B45] hover:bg-white hover:border-[#00A99D]/60'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}

        {/* Contextual Drawing Controls */}
        {toolMode === 'draw-route' && (
          <div className="flex flex-wrap items-center gap-1.5 pl-2.5 ml-1 border-l border-[#DCE3EC]">
            <div className="flex items-center bg-[#EDF1F5] rounded-[6px] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => onChangeDraftKind('main')}
                className={`px-2 py-1 rounded-[5px] cursor-pointer transition-colors ${
                  draftKind === 'main'
                    ? 'bg-[#172B45] text-white'
                    : 'text-[#5A6B82] hover:text-[#172B45]'
                }`}
              >
                Main
              </button>
              <button
                type="button"
                onClick={() => onChangeDraftKind('branch')}
                className={`px-2 py-1 rounded-[5px] cursor-pointer transition-colors ${
                  draftKind === 'branch'
                    ? 'bg-[#00A99D] text-white'
                    : 'text-[#5A6B82] hover:text-[#172B45]'
                }`}
              >
                Branch
              </button>
            </div>

            <span className="text-[11px] text-[#5A6B82] tabular-data px-1 whitespace-nowrap">
              {draftPointCount} pts · {formatLengthMeters(draftLengthM)}
            </span>

            <button
              type="button"
              onClick={onUndoVertex}
              disabled={draftPointCount === 0}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[7px] border border-[#CFD8E3] bg-white hover:bg-[#F7F9FB] text-[#172B45] text-[11.5px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <Undo2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              <span>Undo</span>
            </button>

            <button
              type="button"
              onClick={onFinishRoute}
              disabled={draftPointCount < 2}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[7px] bg-[#16A34A] hover:bg-[#15803D] text-white text-[11.5px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
              <span>Finish Route</span>
            </button>

            {draftPointCount > 0 && (
              <button
                type="button"
                onClick={onCancelDraft}
                aria-label="Cancel active route draft"
                className="inline-flex items-center justify-center h-8 w-8 rounded-[7px] border border-[#CFD8E3] bg-white hover:bg-[#FEF2F2] hover:border-[#DC2626]/40 hover:text-[#DC2626] text-[#5A6B82] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Contextual Defect Severity Selector */}
        {toolMode === 'add-defect' && (
          <div className="flex items-center gap-1.5 pl-2.5 ml-1 border-l border-[#DCE3EC]">
            <label htmlFor="geo-defect-severity" className="text-[11px] font-semibold text-[#5A6B82]">
              Severity:
            </label>
            <select
              id="geo-defect-severity"
              value={defectSeverity}
              onChange={(e) => onChangeDefectSeverity(e.target.value as DefectSeverity)}
              className="h-8 pl-2.5 pr-3 rounded-[7px] border border-[#CFD8E3] bg-[#F7F9FB] text-[11.5px] font-semibold text-[#172B45] outline-none cursor-pointer"
            >
              <option value="low">Low</option>
              <option value="moderate">Moderate</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        )}
      </div>

      {/* Right: Total Pipeline Length Readout */}
      <div className="flex items-center gap-2 pl-3 border-l border-[#E3E9F0] shrink-0">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#5A6B82]">
          Total Length
        </span>
        <span
          className="text-[14px] font-semibold text-[#172B45] tabular-data"
          data-testid="geo-total-length"
        >
          {formatLengthMeters(totalLengthM)}
        </span>
      </div>
    </div>
  );
}
