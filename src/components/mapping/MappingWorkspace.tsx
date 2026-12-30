import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useControl } from '../../context/ControlContext';
import {
  calculatePolylineLengthMeters,
  calculateTotalRoutesLengthMeters,
  createEmptyGeoMap,
  parseGeoMapJson,
  serializeGeoMap,
} from '../../lib/geoMap';
import {
  addDraftVertex,
  cancelDraftRoute,
  commitDraftRoute,
  createInitialEditorState,
  deleteRouteById,
  MappingEditorState,
  placeEntryPoint,
  placeMarkerOrBranch,
  switchMapTool,
  undoDraftVertex,
} from '../../lib/geoMapState';
import {
  deleteSavedGeoMap,
  resolveInitialWorkspaceState,
  sanitizeFilename,
  saveActiveEditorState,
  saveGeoMap,
} from '../../lib/geoMapStorage';
import { triggerFileDownload } from '../../lib/reports';
import {
  GeoEntryPoint,
  GeoMarker,
  GeoPipelineMap,
  GeoPoint,
  GeoRouteSegment,
  MapToolMode,
} from '../../types/geoMap';
import { DefectSeverity } from '../../types/inspection';
import { MappingHeader } from './MappingHeader';
import { MappingInspector } from './MappingInspector';
import { MappingToolbar } from './MappingToolbar';
import { FlyToTarget, PipelineGeoCanvas } from './PipelineGeoCanvas';
import { SavedMapsModal } from './SavedMapsModal';

export function MappingWorkspace() {
  const { setActivePage } = useControl();

  const [initial] = useState(() => resolveInitialWorkspaceState());
  const [editor, setEditor] = useState<MappingEditorState>(initial.editor);
  const editorRef = useRef<MappingEditorState>(editor);
  editorRef.current = editor;
  const hasPersistedRef = useRef<boolean>(
    initial.savedMaps.length > 0 ||
      initial.editor.isDirty ||
      initial.editor.map.entryPoint !== null ||
      initial.editor.map.routes.length > 0 ||
      initial.editor.map.markers.length > 0 ||
      initial.editor.draftPoints.length > 0,
  );

  const [savedMaps, setSavedMaps] = useState<GeoPipelineMap[]>(initial.savedMaps);
  const [defectSeverity, setDefectSeverity] = useState<DefectSeverity>('moderate');
  const [flyToTarget, setFlyToTarget] = useState<FlyToTarget | null>(null);
  const [isSavedModalOpen, setIsSavedModalOpen] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  const showNotice = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setNotice({ text, tone });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  }, []);

  const persistActiveEditor = useCallback((state: MappingEditorState) => {
    hasPersistedRef.current = true;
    saveActiveEditorState(state);
  }, []);

  const commitEditor = useCallback(
    (next: MappingEditorState, nextNotice?: { text: string; tone: 'info' | 'error' }) => {
      editorRef.current = next;
      setEditor(next);
      persistActiveEditor(next);
      if (nextNotice) {
        showNotice(nextNotice.text, nextNotice.tone);
      }
    },
    [persistActiveEditor, showNotice],
  );

  // Flush the latest active editor state on tab refresh / page hide
  useEffect(() => {
    const flushIfActive = () => {
      const current = editorRef.current;
      if (
        hasPersistedRef.current ||
        current.isDirty ||
        current.map.entryPoint !== null ||
        current.map.routes.length > 0 ||
        current.map.markers.length > 0 ||
        current.draftPoints.length > 0
      ) {
        saveActiveEditorState(current);
      }
    };
    window.addEventListener('beforeunload', flushIfActive);
    window.addEventListener('pagehide', flushIfActive);
    return () => {
      window.removeEventListener('beforeunload', flushIfActive);
      window.removeEventListener('pagehide', flushIfActive);
    };
  }, []);

  const { map: activeMap, toolMode, draftPoints, draftKind, selectedItemId, isDirty } = editor;

  const draftLengthM = useMemo(() => calculatePolylineLengthMeters(draftPoints), [draftPoints]);
  const totalLengthM = useMemo(
    () => calculateTotalRoutesLengthMeters(activeMap.routes, draftPoints),
    [activeMap.routes, draftPoints],
  );

  const handleSelectTool = useCallback(
    (mode: MapToolMode) => {
      const res = switchMapTool(editorRef.current, mode);
      commitEditor(res.state, res.notice);
    },
    [commitEditor],
  );

  const handleFinishRoute = useCallback(() => {
    const res = commitDraftRoute(editorRef.current);
    commitEditor(res.state, res.notice);
  }, [commitEditor]);

  const handleUndoVertex = useCallback(() => {
    commitEditor(undoDraftVertex(editorRef.current));
  }, [commitEditor]);

  const handleCancelDraft = useCallback(() => {
    const res = cancelDraftRoute(editorRef.current);
    commitEditor(res.state, res.notice);
  }, [commitEditor]);

  // Mapping-only keyboard shortcuts (never hijack text inputs, never silently drop routes)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        if (isSavedModalOpen) {
          setIsSavedModalOpen(false);
        } else {
          handleSelectTool('select');
        }
      } else if (e.key === 'Enter' && editorRef.current.toolMode === 'draw-route' && editorRef.current.draftPoints.length >= 2) {
        e.preventDefault();
        handleFinishRoute();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'z' &&
        editorRef.current.toolMode === 'draw-route'
      ) {
        e.preventDefault();
        handleUndoVertex();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSavedModalOpen, handleSelectTool, handleFinishRoute, handleUndoVertex]);

  const handleMapClick = useCallback(
    (point: GeoPoint) => {
      const current = editorRef.current;

      if (current.toolMode === 'entry') {
        const res = placeEntryPoint(current, point);
        commitEditor(res.state, res.notice);
        return;
      }

      if (current.toolMode === 'draw-route') {
        commitEditor(addDraftVertex(current, point));
        return;
      }

      if (
        current.toolMode === 'add-junction' ||
        current.toolMode === 'add-branch' ||
        current.toolMode === 'add-defect'
      ) {
        const kind =
          current.toolMode === 'add-junction'
            ? 'junction'
            : current.toolMode === 'add-branch'
            ? 'branch'
            : 'defect';
        const res = placeMarkerOrBranch(current, kind, point, {
          severity: kind === 'defect' ? defectSeverity : undefined,
        });
        commitEditor(res.state, res.notice);
      }
    },
    [commitEditor, defectSeverity],
  );

  const handleFlyTo = useCallback((point: GeoPoint) => {
    setFlyToTarget({ point, zoom: 17, nonce: Date.now() });
  }, []);

  const handleViewChange = useCallback(
    (center: GeoPoint, zoom: number) => {
      const prev = editorRef.current;
      const nextCenter = {
        lat: Number(center.lat.toFixed(6)),
        lng: Number(center.lng.toFixed(6)),
      };
      if (
        prev.map.center.lat === nextCenter.lat &&
        prev.map.center.lng === nextCenter.lng &&
        prev.map.zoom === zoom
      ) {
        return;
      }
      const next: MappingEditorState = {
        ...prev,
        map: {
          ...prev.map,
          center: nextCenter,
          zoom,
        },
      };
      editorRef.current = next;
      setEditor(next);
      persistActiveEditor(next);
    },
    [persistActiveEditor],
  );

  const resolveMapForPersistence = useCallback(() => {
    const current = editorRef.current;
    if (current.draftPoints.length >= 2) {
      const committed = commitDraftRoute(current);
      commitEditor(committed.state);
      return committed.state.map;
    }
    return current.map;
  }, [commitEditor]);

  const handleSaveMap = useCallback(() => {
    const mapToSave = resolveMapForPersistence();
    const nextSaved = saveGeoMap(mapToSave);
    const savedCopy = nextSaved.find((m) => m.id === mapToSave.id) ?? mapToSave;
    setSavedMaps(nextSaved);
    commitEditor(
      {
        ...editorRef.current,
        map: savedCopy,
        isDirty: false,
      },
      { text: `Saved "${savedCopy.name}" to browser storage.`, tone: 'info' },
    );
  }, [resolveMapForPersistence, commitEditor]);

  const handleSaveCopy = useCallback(
    (name: string) => {
      const baseMap = resolveMapForPersistence();
      const copy: GeoPipelineMap = {
        ...baseMap,
        id: `MAP-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`,
        name: name.trim() || `${baseMap.name} Copy`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const nextSaved = saveGeoMap(copy);
      const savedCopy = nextSaved.find((m) => m.id === copy.id) ?? copy;
      setSavedMaps(nextSaved);
      commitEditor(
        {
          ...editorRef.current,
          map: savedCopy,
          isDirty: false,
        },
        { text: `Saved copy "${savedCopy.name}".`, tone: 'info' },
      );
    },
    [resolveMapForPersistence, commitEditor],
  );

  const handleCreateNew = useCallback(
    (name: string) => {
      const blank = createEmptyGeoMap(name);
      commitEditor(createInitialEditorState(blank), {
        text: `Created blank map "${blank.name}".`,
        tone: 'info',
      });
      setIsSavedModalOpen(false);
      handleFlyTo(blank.center);
    },
    [commitEditor, handleFlyTo],
  );

  const handleLoadMap = useCallback(
    (map: GeoPipelineMap) => {
      commitEditor(createInitialEditorState(map), {
        text: `Loaded map "${map.name}".`,
        tone: 'info',
      });
      setIsSavedModalOpen(false);
      setFlyToTarget({ point: map.center, zoom: map.zoom, nonce: Date.now() });
    },
    [commitEditor],
  );

  const handleDeleteSavedMap = useCallback(
    (mapId: string) => {
      const next = deleteSavedGeoMap(mapId);
      setSavedMaps(next);
      if (editorRef.current.map.id === mapId) {
        commitEditor({ ...editorRef.current, isDirty: true });
      }
      showNotice('Deleted saved map.');
    },
    [commitEditor, showNotice],
  );

  const handleExportJson = useCallback(() => {
    const mapToExport = resolveMapForPersistence();
    const json = serializeGeoMap(mapToExport);
    const filename = `${sanitizeFilename(mapToExport.name)}.json`;
    triggerFileDownload(json, filename, 'application/json');
    showNotice(`Exported ${filename}.`);
  }, [resolveMapForPersistence, showNotice]);

  const handleImportJsonFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const res = parseGeoMapJson(text);
        if (!res.ok) {
          showNotice(res.error, 'error');
          return;
        }
        commitEditor(
          {
            ...createInitialEditorState(res.map),
            isDirty: true,
          },
          {
            text: `Imported "${res.map.name}". Save to keep it in browser storage.`,
            tone: 'info',
          },
        );
        setFlyToTarget({ point: res.map.center, zoom: res.map.zoom, nonce: Date.now() });
      } catch {
        showNotice('Could not read the selected JSON file.', 'error');
      }
    },
    [commitEditor, showNotice],
  );

  const handleUpdateEntry = useCallback(
    (patch: Partial<Pick<GeoEntryPoint, 'label' | 'note'>>) => {
      const prev = editorRef.current;
      if (!prev.map.entryPoint) return;
      commitEditor({
        ...prev,
        map: {
          ...prev.map,
          entryPoint: { ...prev.map.entryPoint, ...patch },
        },
        isDirty: true,
      });
    },
    [commitEditor],
  );

  const handleDeleteEntry = useCallback(() => {
    const prev = editorRef.current;
    commitEditor({
      ...prev,
      map: { ...prev.map, entryPoint: null },
      selectedItemId: prev.selectedItemId === prev.map.entryPoint?.id ? null : prev.selectedItemId,
      isDirty: true,
    });
  }, [commitEditor]);

  const handleUpdateRoute = useCallback(
    (id: string, patch: Partial<Pick<GeoRouteSegment, 'label' | 'note'>>) => {
      const prev = editorRef.current;
      commitEditor({
        ...prev,
        map: {
          ...prev.map,
          routes: prev.map.routes.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        },
        isDirty: true,
      });
    },
    [commitEditor],
  );

  const handleDeleteRoute = useCallback(
    (id: string) => {
      commitEditor(deleteRouteById(editorRef.current, id));
    },
    [commitEditor],
  );

  const handleUpdateMarker = useCallback(
    (
      id: string,
      patch: Partial<Pick<GeoMarker, 'label' | 'note' | 'severity' | 'category'>>,
    ) => {
      const prev = editorRef.current;
      commitEditor({
        ...prev,
        map: {
          ...prev.map,
          markers: prev.map.markers.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        },
        isDirty: true,
      });
    },
    [commitEditor],
  );

  const handleDeleteMarker = useCallback(
    (id: string) => {
      const prev = editorRef.current;
      commitEditor({
        ...prev,
        map: {
          ...prev.map,
          markers: prev.map.markers.filter((m) => m.id !== id),
        },
        selectedItemId: prev.selectedItemId === id ? null : prev.selectedItemId,
        isDirty: true,
      });
    },
    [commitEditor],
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F1F4F7] text-[#172B45]">
      <MappingHeader
        mapName={activeMap.name}
        isDirty={isDirty}
        savedCount={savedMaps.length}
        onBackToCockpit={() => {
          const current = editorRef.current;
          if (
            hasPersistedRef.current ||
            current.isDirty ||
            current.map.entryPoint !== null ||
            current.map.routes.length > 0 ||
            current.map.markers.length > 0 ||
            current.draftPoints.length > 0
          ) {
            saveActiveEditorState(current);
          }
          setActivePage('overview');
        }}
        onRenameMap={(name) => {
          const prev = editorRef.current;
          commitEditor({
            ...prev,
            map: { ...prev.map, name },
            isDirty: true,
          });
        }}
        onSaveMap={handleSaveMap}
        onOpenSavedMaps={() => setIsSavedModalOpen(true)}
        onExportJson={handleExportJson}
        onImportJsonFile={handleImportJsonFile}
      />

      <MappingToolbar
        toolMode={toolMode}
        onSelectTool={handleSelectTool}
        draftKind={draftKind}
        onChangeDraftKind={(kind) => {
          commitEditor({ ...editorRef.current, draftKind: kind });
        }}
        draftPointCount={draftPoints.length}
        draftLengthM={draftLengthM}
        totalLengthM={totalLengthM}
        defectSeverity={defectSeverity}
        onChangeDefectSeverity={setDefectSeverity}
        onUndoVertex={handleUndoVertex}
        onFinishRoute={handleFinishRoute}
        onCancelDraft={handleCancelDraft}
      />

      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        <PipelineGeoCanvas
          center={activeMap.center}
          zoom={activeMap.zoom}
          toolMode={toolMode}
          entryPoint={activeMap.entryPoint}
          routes={activeMap.routes}
          markers={activeMap.markers}
          draftPoints={draftPoints}
          draftKind={draftKind}
          selectedItemId={selectedItemId}
          flyToTarget={flyToTarget}
          onMapClick={handleMapClick}
          onSelectItem={(id) => {
            commitEditor({ ...editorRef.current, selectedItemId: id });
          }}
          onViewChange={handleViewChange}
        />

        <MappingInspector
          entryPoint={activeMap.entryPoint}
          routes={activeMap.routes}
          markers={activeMap.markers}
          totalLengthM={totalLengthM}
          selectedItemId={selectedItemId}
          onSelectItem={(id) => {
            commitEditor({ ...editorRef.current, selectedItemId: id });
          }}
          onFlyTo={handleFlyTo}
          onUpdateEntry={handleUpdateEntry}
          onDeleteEntry={handleDeleteEntry}
          onUpdateRoute={handleUpdateRoute}
          onDeleteRoute={handleDeleteRoute}
          onUpdateMarker={handleUpdateMarker}
          onDeleteMarker={handleDeleteMarker}
        />

        {/* Non-blocking status toast */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[500] px-3.5 py-2 rounded-[8px] text-[12px] font-semibold shadow-lg border ${
              notice.tone === 'error'
                ? 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]'
                : 'bg-[#172B45] border-[#00A99D] text-white'
            }`}
          >
            {notice.text}
          </div>
        )}
      </div>

      <SavedMapsModal
        isOpen={isSavedModalOpen}
        activeMapId={activeMap.id}
        activeMapName={activeMap.name}
        savedMaps={savedMaps}
        onClose={() => setIsSavedModalOpen(false)}
        onCreateNew={handleCreateNew}
        onSaveCurrentAs={handleSaveCopy}
        onLoadMap={handleLoadMap}
        onDeleteMap={handleDeleteSavedMap}
      />
    </div>
  );
}
