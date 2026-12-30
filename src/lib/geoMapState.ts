import {
  GeoMarkerKind,
  GeoPipelineMap,
  GeoPoint,
  MapToolMode,
} from '../types/geoMap';
import { DefectCategory, DefectSeverity } from '../types/inspection';
import {
  createEntryPoint,
  createGeoMarker,
  createRouteSegment,
  findNearestPointOnRoutes,
  normalizeGeoPoint,
} from './geoMap';

/** When clicking Branch within this distance of an existing route, start drawing a branch anchored on it. */
export const BRANCH_SNAP_THRESHOLD_M = 15;

export interface MappingEditorState {
  map: GeoPipelineMap;
  toolMode: MapToolMode;
  draftPoints: GeoPoint[];
  draftKind: 'main' | 'branch';
  draftParentRouteId?: string;
  selectedItemId: string | null;
  isDirty: boolean;
}

export interface MappingTransitionResult {
  state: MappingEditorState;
  notice?: { text: string; tone: 'info' | 'error' };
}

export function createInitialEditorState(map: GeoPipelineMap): MappingEditorState {
  return {
    map,
    toolMode: 'select',
    draftPoints: [],
    draftKind: 'main',
    draftParentRouteId: undefined,
    selectedItemId: null,
    isDirty: false,
  };
}

/**
 * Commits an active route draft (>= 2 points) immutably into `map.routes`.
 * Never modifies or removes previously saved routes, markers, or entry point.
 */
export function commitDraftRoute(state: MappingEditorState): MappingTransitionResult {
  if (state.draftPoints.length < 2) {
    return {
      state,
      notice: { text: 'Add at least 2 points to finish a route segment.', tone: 'error' },
    };
  }

  const newRoute = createRouteSegment(
    state.draftPoints,
    state.map.routes.length,
    state.draftKind,
    undefined,
    state.draftParentRouteId,
  );

  return {
    state: {
      ...state,
      map: {
        ...state.map,
        routes: [...state.map.routes, newRoute],
        updatedAt: new Date().toISOString(),
      },
      draftPoints: [],
      draftParentRouteId: undefined,
      selectedItemId: newRoute.id,
      isDirty: true,
    },
    notice: { text: `Saved ${newRoute.kind} route "${newRoute.label}".`, tone: 'info' },
  };
}

/**
 * Switches mapping tools WITHOUT discarding drawn routes.
 * - If leaving `draw-route` with >= 2 uncommitted vertices, auto-commits them into `map.routes`
 *   so the route stays permanently visible across every subsequent tool action.
 * - If only 1 draft vertex exists, preserves it intact until explicitly undone or cancelled.
 */
export function switchMapTool(
  state: MappingEditorState,
  nextTool: MapToolMode,
): MappingTransitionResult {
  if (state.toolMode === nextTool) {
    return { state };
  }

  if (state.toolMode === 'draw-route' && nextTool !== 'draw-route' && state.draftPoints.length >= 2) {
    const committed = commitDraftRoute(state);
    return {
      state: {
        ...committed.state,
        toolMode: nextTool,
      },
      notice: committed.notice
        ? {
            text: `Auto-saved route "${
              committed.state.map.routes[committed.state.map.routes.length - 1].label
            }" before switching tools.`,
            tone: 'info',
          }
        : undefined,
    };
  }

  if (state.toolMode === 'draw-route' && nextTool !== 'draw-route' && state.draftPoints.length === 1) {
    return {
      state: {
        ...state,
        toolMode: nextTool,
      },
      notice: {
        text: 'Single draft vertex kept. Return to Draw Route to continue or Undo.',
        tone: 'info',
      },
    };
  }

  return {
    state: {
      ...state,
      toolMode: nextTool,
    },
  };
}

export function addDraftVertex(
  state: MappingEditorState,
  point: GeoPoint,
): MappingEditorState {
  return {
    ...state,
    draftPoints: [...state.draftPoints, normalizeGeoPoint(point)],
  };
}

export function undoDraftVertex(state: MappingEditorState): MappingEditorState {
  if (state.draftPoints.length === 0) return state;
  const nextDraft = state.draftPoints.slice(0, -1);
  return {
    ...state,
    draftPoints: nextDraft,
    draftParentRouteId: nextDraft.length === 0 ? undefined : state.draftParentRouteId,
  };
}

export function cancelDraftRoute(state: MappingEditorState): MappingTransitionResult {
  if (state.draftPoints.length === 0) return { state };
  return {
    state: {
      ...state,
      draftPoints: [],
      draftParentRouteId: undefined,
    },
    notice: { text: 'Route draft cleared.', tone: 'info' },
  };
}

export function placeEntryPoint(
  state: MappingEditorState,
  point: GeoPoint,
): MappingTransitionResult {
  const entry = createEntryPoint(
    point,
    state.map.entryPoint?.label || 'Entry Point E-01',
    state.map.entryPoint?.note || '',
  );

  return {
    state: {
      ...state,
      map: {
        ...state.map,
        entryPoint: entry,
        updatedAt: new Date().toISOString(),
      },
      selectedItemId: entry.id,
      isDirty: true,
    },
    notice: {
      text: `Entry point set at ${entry.point.lat.toFixed(5)}, ${entry.point.lng.toFixed(5)}.`,
      tone: 'info',
    },
  };
}

/**
 * Places a junction, branch, or defect marker while preserving all existing routes,
 * markers, and the entry point immutably.
 *
 * For `branch`:
 * - If existing pipeline routes exist, connects the branch at the nearest point on the pipeline.
 *   - Clicking > BRANCH_SNAP_THRESHOLD_M away immediately creates a separate `branch` route segment
 *     from that tie-in point to the clicked point.
 *   - Clicking directly on/near the pipeline (<= BRANCH_SNAP_THRESHOLD_M) places the branch marker
 *     and starts a new `branch` route draft anchored at that exact tie-in point.
 */
export function placeMarkerOrBranch(
  state: MappingEditorState,
  kind: GeoMarkerKind,
  point: GeoPoint,
  options?: {
    severity?: DefectSeverity;
    category?: DefectCategory;
    note?: string;
  },
): MappingTransitionResult {
  const normalizedClick = normalizeGeoPoint(point);

  if (kind === 'branch' && state.map.routes.length > 0) {
    const nearest = findNearestPointOnRoutes(normalizedClick, state.map.routes);
    if (nearest) {
      const marker = createGeoMarker('branch', nearest.point, state.map.markers, options);

      if (nearest.distanceM > BRANCH_SNAP_THRESHOLD_M) {
        const branchRoute = createRouteSegment(
          [nearest.point, normalizedClick],
          state.map.routes.length,
          'branch',
          `Branch ${marker.label}`,
          nearest.routeId,
        );

        return {
          state: {
            ...state,
            map: {
              ...state.map,
              routes: [...state.map.routes, branchRoute],
              markers: [...state.map.markers, marker],
              updatedAt: new Date().toISOString(),
            },
            selectedItemId: branchRoute.id,
            isDirty: true,
          },
          notice: {
            text: `Added connected branch "${branchRoute.label}" from existing pipeline.`,
            tone: 'info',
          },
        };
      }

      // Clicked directly on/near an existing route: anchor a new branch draft right there
      return {
        state: {
          ...state,
          toolMode: 'draw-route',
          draftKind: 'branch',
          draftPoints: [nearest.point],
          draftParentRouteId: nearest.routeId,
          map: {
            ...state.map,
            markers: [...state.map.markers, marker],
            updatedAt: new Date().toISOString(),
          },
          selectedItemId: marker.id,
          isDirty: true,
        },
        notice: {
          text: `Placed branch tie-in "${marker.label}". Click to extend the branch route.`,
          tone: 'info',
        },
      };
    }
  }

  const marker = createGeoMarker(kind, normalizedClick, state.map.markers, options);
  return {
    state: {
      ...state,
      map: {
        ...state.map,
        markers: [...state.map.markers, marker],
        updatedAt: new Date().toISOString(),
      },
      selectedItemId: marker.id,
      isDirty: true,
    },
    notice: { text: `Placed ${kind} marker "${marker.label}".`, tone: 'info' },
  };
}

export function deleteRouteById(
  state: MappingEditorState,
  routeId: string,
): MappingEditorState {
  return {
    ...state,
    map: {
      ...state.map,
      routes: state.map.routes.filter((r) => r.id !== routeId),
      updatedAt: new Date().toISOString(),
    },
    selectedItemId: state.selectedItemId === routeId ? null : state.selectedItemId,
    isDirty: true,
  };
}
