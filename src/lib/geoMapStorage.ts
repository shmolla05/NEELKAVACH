import { GeoPipelineMap, GeoPoint, MapToolMode } from '../types/geoMap';
import {
  createEmptyGeoMap,
  isValidGeoPoint,
  normalizeGeoPoint,
  parseGeoMapJson,
  serializeGeoMap,
} from './geoMap';
import { createInitialEditorState, MappingEditorState } from './geoMapState';

export const SAVED_MAPS_STORAGE_KEY = 'neelkavach_geo_maps_v1';
export const ACTIVE_MAP_ID_STORAGE_KEY = 'neelkavach_active_geo_map_id_v1';
export const ACTIVE_EDITOR_STORAGE_KEY = 'neelkavach_active_geo_editor_v1';
export const ACTIVE_EDITOR_SCHEMA = 'neelkavach-geo-editor-v1' as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const VALID_TOOL_MODES = new Set<MapToolMode>([
  'select',
  'entry',
  'draw-route',
  'add-junction',
  'add-branch',
  'add-defect',
]);

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore environments where accessing localStorage throws
  }
  return null;
}

function resolveStorage(storage?: StorageLike): StorageLike | null {
  return storage ?? getDefaultStorage();
}

export function loadSavedGeoMaps(storage?: StorageLike): GeoPipelineMap[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(SAVED_MAPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validMaps: GeoPipelineMap[] = [];
    for (const item of parsed) {
      const res = parseGeoMapJson(JSON.stringify(item));
      if (res.ok) {
        validMaps.push(res.map);
      }
    }
    return validMaps.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export function saveGeoMap(map: GeoPipelineMap, storage?: StorageLike): GeoPipelineMap[] {
  const store = resolveStorage(storage);
  const updated: GeoPipelineMap = {
    ...map,
    updatedAt: new Date().toISOString(),
  };
  const existing = loadSavedGeoMaps(storage);
  const next = [updated, ...existing.filter((m) => m.id !== updated.id)].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  if (store) {
    try {
      const serializedNext = next.map((m) =>
        m.id === updated.id ? JSON.parse(serializeGeoMap(updated)) : m,
      );
      store.setItem(SAVED_MAPS_STORAGE_KEY, JSON.stringify(serializedNext));
      store.setItem(ACTIVE_MAP_ID_STORAGE_KEY, updated.id);
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function deleteSavedGeoMap(mapId: string, storage?: StorageLike): GeoPipelineMap[] {
  const store = resolveStorage(storage);
  const next = loadSavedGeoMaps(storage).filter((m) => m.id !== mapId);
  if (store) {
    try {
      store.setItem(SAVED_MAPS_STORAGE_KEY, JSON.stringify(next));
      if (store.getItem(ACTIVE_MAP_ID_STORAGE_KEY) === mapId) {
        store.removeItem(ACTIVE_MAP_ID_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function loadActiveGeoMapId(storage?: StorageLike): string | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  try {
    return store.getItem(ACTIVE_MAP_ID_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveGeoMapId(mapId: string, storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store || !mapId) return;
  try {
    store.setItem(ACTIVE_MAP_ID_STORAGE_KEY, mapId);
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Persists the active working editor snapshot (including unsaved map edits and active route drafts)
 * separately from explicitly saved maps, so switching workspaces or refreshing never loses work
 * and never overwrites entries in `SAVED_MAPS_STORAGE_KEY`.
 */
export function saveActiveEditorState(state: MappingEditorState, storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    const payload = {
      schema: ACTIVE_EDITOR_SCHEMA,
      map: state.map,
      toolMode: state.toolMode,
      draftPoints: state.draftPoints,
      draftKind: state.draftKind,
      draftParentRouteId: state.draftParentRouteId,
      selectedItemId: state.selectedItemId,
      isDirty: state.isDirty,
    };
    store.setItem(ACTIVE_EDITOR_STORAGE_KEY, JSON.stringify(payload));
    store.setItem(ACTIVE_MAP_ID_STORAGE_KEY, state.map.id);
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveEditorState(storage?: StorageLike): MappingEditorState | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(ACTIVE_EDITOR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || parsed.schema !== ACTIVE_EDITOR_SCHEMA) {
      return null;
    }

    const mapRes = parseGeoMapJson(JSON.stringify(parsed.map));
    if (!mapRes.ok) {
      return null;
    }

    const toolMode =
      typeof parsed.toolMode === 'string' && VALID_TOOL_MODES.has(parsed.toolMode as MapToolMode)
        ? (parsed.toolMode as MapToolMode)
        : 'select';

    const draftPoints: GeoPoint[] = Array.isArray(parsed.draftPoints)
      ? parsed.draftPoints.filter(isValidGeoPoint).map(normalizeGeoPoint)
      : [];

    const draftKind: 'main' | 'branch' = parsed.draftKind === 'branch' ? 'branch' : 'main';
    const draftParentRouteId =
      typeof parsed.draftParentRouteId === 'string' && parsed.draftParentRouteId.trim()
        ? parsed.draftParentRouteId
        : undefined;
    const selectedItemId =
      typeof parsed.selectedItemId === 'string' && parsed.selectedItemId.trim()
        ? parsed.selectedItemId
        : null;
    const isDirty = typeof parsed.isDirty === 'boolean' ? parsed.isDirty : false;

    return {
      map: mapRes.map,
      toolMode,
      draftPoints,
      draftKind,
      draftParentRouteId,
      selectedItemId,
      isDirty,
    };
  } catch {
    return null;
  }
}

export function clearActiveEditorState(storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.removeItem(ACTIVE_EDITOR_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Restores the Mapping Workspace state independently of component mount lifecycle:
 * 1. Active editor snapshot (preserves unsaved changes, drafts, tool mode, and map metadata).
 * 2. Explicitly saved map matching `ACTIVE_MAP_ID_STORAGE_KEY`.
 * 3. Most recently updated saved map if any exist.
 * 4. A fresh blank Kolkata map when no prior state exists.
 */
export function resolveInitialWorkspaceState(storage?: StorageLike): {
  editor: MappingEditorState;
  savedMaps: GeoPipelineMap[];
} {
  const savedMaps = loadSavedGeoMaps(storage);
  const activeEditor = loadActiveEditorState(storage);
  if (activeEditor) {
    return { editor: activeEditor, savedMaps };
  }

  const activeId = loadActiveGeoMapId(storage);
  const match = activeId ? savedMaps.find((m) => m.id === activeId) : undefined;
  if (match) {
    return { editor: createInitialEditorState(match), savedMaps };
  }

  if (savedMaps.length > 0) {
    return { editor: createInitialEditorState(savedMaps[0]), savedMaps };
  }

  return {
    editor: createInitialEditorState(createEmptyGeoMap('Kolkata Pipeline Map')),
    savedMaps: [],
  };
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'neelkavach-pipeline-map';
}
