import { useState } from 'react';
import { FolderOpen, Plus, Save, Trash2, X } from 'lucide-react';
import { calculateTotalRoutesLengthMeters, formatLengthMeters } from '../../lib/geoMap';
import { GeoPipelineMap } from '../../types/geoMap';

interface SavedMapsModalProps {
  isOpen: boolean;
  activeMapId: string;
  activeMapName: string;
  savedMaps: GeoPipelineMap[];
  onClose: () => void;
  onCreateNew: (name: string) => void;
  onSaveCurrentAs: (name: string) => void;
  onLoadMap: (map: GeoPipelineMap) => void;
  onDeleteMap: (mapId: string) => void;
}

export function SavedMapsModal({
  isOpen,
  activeMapId,
  activeMapName,
  savedMaps,
  onClose,
  onCreateNew,
  onSaveCurrentAs,
  onLoadMap,
  onDeleteMap,
}: SavedMapsModalProps) {
  const [newName, setNewName] = useState('');

  if (!isOpen) return null;

  const trimmed = newName.trim();

  return (
    <div
      className="fixed inset-0 z-[1000] bg-[#102035]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-maps-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white border border-[#CFD8E3] rounded-[12px] shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        {/* Navy Modal Header */}
        <div className="h-12 px-4 bg-[#172B45] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-[#00A99D]" strokeWidth={2} aria-hidden="true" />
            <h2 id="saved-maps-modal-title" className="text-[13px] font-semibold tracking-[0.04em] uppercase">
              Saved Pipeline Maps
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved maps dialog"
            className="p-1.5 rounded-[6px] text-slate-300 hover:bg-white/12 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Create / Save As Bar */}
        <div className="p-4 bg-[#F7F9FB] border-b border-[#DCE3EC] space-y-2.5 shrink-0">
          <label htmlFor="saved-map-new-name" className="block text-[11px] font-semibold uppercase tracking-[0.05em] text-[#5A6B82]">
            Create Blank or Save Copy
          </label>
          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <input
              id="saved-map-new-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={activeMapName || 'e.g. Salt Lake DN300 Feeder'}
              className="flex-1 min-w-0 h-9 px-3 rounded-[7px] border border-[#CFD8E3] bg-white text-[12.5px] text-[#172B45] outline-none focus:border-[#00A99D]"
            />
            <button
              type="button"
              onClick={() => {
                onSaveCurrentAs(trimmed || activeMapName);
                setNewName('');
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[7px] bg-[#00A99D] hover:bg-[#008F85] text-white text-[12px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Save Copy
            </button>
            <button
              type="button"
              onClick={() => {
                onCreateNew(trimmed || 'Untitled Kolkata Pipeline Map');
                setNewName('');
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[7px] bg-[#172B45] hover:bg-[#213B5E] text-white text-[12px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Blank
            </button>
          </div>
        </div>

        {/* Saved Maps List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2">
          {savedMaps.length === 0 ? (
            <div className="py-8 text-center text-[12.5px] text-[#5A6B82]">
              No maps saved in this browser yet. Click <strong className="text-[#172B45]">Save</strong> in the top bar or <strong className="text-[#172B45]">Save Copy</strong> above.
            </div>
          ) : (
            savedMaps.map((map) => {
              const isCurrent = map.id === activeMapId;
              const lengthM = calculateTotalRoutesLengthMeters(map.routes);
              const updatedStr = new Date(map.updatedAt).toLocaleString('en-GB', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={map.id}
                  className={`p-3 rounded-[9px] border flex items-center justify-between gap-3 ${
                    isCurrent
                      ? 'border-[#00A99D] bg-[#E5F6F5]/40'
                      : 'border-[#DCE3EC] bg-white hover:bg-[#F7F9FB]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-[#172B45] truncate">
                        {map.name}
                      </span>
                      {isCurrent && (
                        <span className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#008F85]">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#5A6B82] tabular-data mt-0.5">
                      {map.routes.length} routes · {map.markers.length} markers ·{' '}
                      {formatLengthMeters(lengthM)} · {updatedStr}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadMap(map)}
                      className="h-8 px-3 rounded-[7px] border border-[#CFD8E3] bg-white hover:bg-[#172B45] hover:border-[#172B45] hover:text-white text-[#172B45] text-[11.5px] font-semibold cursor-pointer transition-colors"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMap(map.id)}
                      aria-label={`Delete saved map ${map.name}`}
                      className="p-2 rounded-[7px] text-[#5A6B82] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
