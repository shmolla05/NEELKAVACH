import { useRef } from 'react';
import {
  ArrowLeft,
  Download,
  FolderOpen,
  Map as MapIcon,
  Save,
  Upload,
} from 'lucide-react';

interface MappingHeaderProps {
  mapName: string;
  isDirty: boolean;
  savedCount: number;
  onBackToCockpit: () => void;
  onRenameMap: (name: string) => void;
  onSaveMap: () => void;
  onOpenSavedMaps: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
}

export function MappingHeader({
  mapName,
  isDirty,
  savedCount,
  onBackToCockpit,
  onRenameMap,
  onSaveMap,
  onOpenSavedMaps,
  onExportJson,
  onImportJsonFile,
}: MappingHeaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <header className="h-[54px] bg-[#172B45] text-white border-b border-[#102035] px-3.5 flex items-center justify-between gap-3 shrink-0 shadow-[0_2px_6px_rgba(16,32,53,0.16)]">
      {/* Left: Back navigation + Brand + Active Map Name */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onBackToCockpit}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] bg-white/10 hover:bg-white/18 border border-white/15 text-[11.5px] font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150"
          aria-label="Back to inspection cockpit"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
          <span>Cockpit</span>
        </button>

        <div className="flex items-center gap-2 border-l border-white/15 pl-3 shrink-0">
          <div className="h-7 w-7 rounded-[6px] bg-[#00A99D] flex items-center justify-center shrink-0">
            <MapIcon className="h-4 w-4 text-white" strokeWidth={2} aria-hidden="true" />
          </div>
          <div className="leading-tight hidden sm:block">
            <div className="text-[13px] font-bold tracking-[0.06em] text-white">
              MAPPING WORKSPACE
            </div>
            <div className="text-[10px] text-slate-300/85 font-medium whitespace-nowrap">
              NEELKAVACH · Geographic (OSM)
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 min-w-0 max-w-xs md:max-w-sm flex-1 ml-1">
          <label htmlFor="geo-map-name-input" className="sr-only">
            Pipeline map name
          </label>
          <input
            id="geo-map-name-input"
            type="text"
            value={mapName}
            onChange={(e) => onRenameMap(e.target.value)}
            placeholder="Map name"
            className="w-full h-8 px-2.5 rounded-[6px] bg-[#102035] border border-white/15 focus:border-[#00A99D] text-[12.5px] font-medium text-white placeholder:text-slate-400 outline-none transition-colors"
          />
          {isDirty && (
            <span
              className="text-[10.5px] font-semibold text-amber-300 whitespace-nowrap shrink-0"
              title="Unsaved changes"
            >
              Unsaved
            </span>
          )}
        </div>
      </div>

      {/* Right: Persistence & Export/Import Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onSaveMap}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[7px] bg-[#00A99D] hover:bg-[#008F85] text-white text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors duration-150"
        >
          <Save className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          <span>Save</span>
        </button>

        <button
          type="button"
          onClick={onOpenSavedMaps}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] bg-white/10 hover:bg-white/18 border border-white/15 text-white text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors duration-150"
        >
          <FolderOpen className="h-3.5 w-3.5 text-[#4FD9CF]" strokeWidth={2} aria-hidden="true" />
          <span>Maps</span>
          <span className="tabular-data text-[10.5px] text-slate-300">({savedCount})</span>
        </button>

        <button
          type="button"
          onClick={onExportJson}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] bg-white/8 hover:bg-white/16 border border-white/12 text-slate-100 text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-150"
          aria-label="Export map as JSON"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          <span className="hidden lg:inline">Export JSON</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportJsonFile(file);
            }
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] bg-white/8 hover:bg-white/16 border border-white/12 text-slate-100 text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-150"
          aria-label="Import map from JSON"
        >
          <Upload className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          <span className="hidden lg:inline">Import</span>
        </button>
      </div>
    </header>
  );
}
