import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GEO_MAP_SCHEMA,
  KOLKATA_CENTER,
  calculatePolylineLengthMeters,
  calculateTotalRoutesLengthMeters,
  createEmptyGeoMap,
  createEntryPoint,
  createGeoMarker,
  createRouteSegment,
  formatCoord,
  formatLengthMeters,
  findNearestPointOnRoutes,
  haversineDistanceMeters,
  parseGeoMapJson,
  serializeGeoMap,
} from './geoMap';
import {
  addDraftVertex,
  commitDraftRoute,
  createInitialEditorState,
  deleteRouteById,
  placeEntryPoint,
  placeMarkerOrBranch,
  switchMapTool,
  undoDraftVertex,
} from './geoMapState';
import {
  ACTIVE_EDITOR_STORAGE_KEY,
  ACTIVE_MAP_ID_STORAGE_KEY,
  SAVED_MAPS_STORAGE_KEY,
  StorageLike,
  clearActiveEditorState,
  loadActiveGeoMapId,
  loadSavedGeoMaps,
  resolveInitialWorkspaceState,
  saveActiveEditorState,
  saveGeoMap,
} from './geoMapStorage';

function createMemoryStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

test('haversineDistanceMeters computes accurate distance and zero for identical points', () => {
  assert.equal(haversineDistanceMeters(KOLKATA_CENTER, KOLKATA_CENTER), 0);

  // Roughly 100m north of Kolkata center (~0.0009 deg latitude)
  const north = { lat: KOLKATA_CENTER.lat + 0.001, lng: KOLKATA_CENTER.lng };
  const dist = haversineDistanceMeters(KOLKATA_CENTER, north);
  assert.ok(dist > 109 && dist < 113, `Expected ~111 m, got ${dist}`);
});

test('polyline and total route length helpers handle empty, single, and draft points', () => {
  assert.equal(calculatePolylineLengthMeters([]), 0);
  assert.equal(calculatePolylineLengthMeters([KOLKATA_CENTER]), 0);

  const p1 = { lat: 22.5726, lng: 88.3639 };
  const p2 = { lat: 22.5736, lng: 88.3639 };
  const p3 = { lat: 22.5736, lng: 88.3649 };

  const route = createRouteSegment([p1, p2], 0, 'main');
  const draft = [p2, p3];
  const segLen = calculatePolylineLengthMeters([p1, p2]);
  const draftLen = calculatePolylineLengthMeters(draft);
  const total = calculateTotalRoutesLengthMeters([route], draft);

  assert.ok(segLen > 105 && segLen < 115);
  assert.ok(draftLen > 98 && draftLen < 108);
  assert.ok(Math.abs(total - (segLen + draftLen)) < 0.05);
});

test('formatters output readable metres and coordinates', () => {
  assert.equal(formatLengthMeters(0), '0.0 m');
  assert.equal(formatLengthMeters(142.44), '142.4 m');
  assert.equal(formatLengthMeters(1234.56), '1,234.6 m');
  assert.equal(formatCoord(KOLKATA_CENTER), '22.57260, 88.36390');
});

test('factory helpers initialize Kolkata map, entry point, routes, and typed markers', () => {
  const empty = createEmptyGeoMap('Sector 5 Main');
  assert.equal(empty.schema, GEO_MAP_SCHEMA);
  assert.equal(empty.name, 'Sector 5 Main');
  assert.deepEqual(empty.center, KOLKATA_CENTER);
  assert.equal(empty.entryPoint, null);
  assert.deepEqual(empty.routes, []);
  assert.deepEqual(empty.markers, []);

  const entry = createEntryPoint(KOLKATA_CENTER);
  assert.equal(entry.label, 'Entry Point E-01');
  assert.deepEqual(entry.point, KOLKATA_CENTER);

  const j1 = createGeoMarker('junction', KOLKATA_CENTER, []);
  const b1 = createGeoMarker('branch', KOLKATA_CENTER, [j1]);
  const d1 = createGeoMarker('defect', KOLKATA_CENTER, [j1, b1], {
    severity: 'critical',
    category: 'Crack',
  });

  assert.equal(j1.label, 'J-01');
  assert.equal(j1.severity, undefined);
  assert.equal(b1.label, 'B-01');
  assert.equal(d1.label, 'D-01');
  assert.equal(d1.severity, 'critical');
  assert.equal(d1.category, 'Crack');
});

test('serializeGeoMap and parseGeoMapJson round-trip cleanly and reject malformed data', () => {
  const map = createEmptyGeoMap('Kolkata Trunk A');
  map.entryPoint = createEntryPoint(KOLKATA_CENTER, 'VC-01');
  const mainRoute = createRouteSegment(
    [KOLKATA_CENTER, { lat: 22.5735, lng: 88.3645 }],
    0,
    'main',
    'Trunk Mainline',
  );
  map.routes.push(mainRoute);
  map.routes.push(
    createRouteSegment(
      [{ lat: 22.573, lng: 88.3642 }, { lat: 22.573, lng: 88.3652 }],
      1,
      'branch',
      'Branch B-01',
      mainRoute.id,
    ),
  );
  map.markers.push(
    createGeoMarker('junction', { lat: 22.573, lng: 88.3642 }, []),
    createGeoMarker('branch', { lat: 22.5732, lng: 88.3643 }, []),
    createGeoMarker('defect', { lat: 22.5734, lng: 88.3644 }, [], {
      severity: 'high' as never,
      category: 'Corrosion',
    }),
  );

  const raw = serializeGeoMap(map);
  const res = parseGeoMapJson(raw);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.map.name, 'Kolkata Trunk A');
    assert.equal(res.map.entryPoint?.label, 'VC-01');
    assert.equal(res.map.routes.length, 2);
    assert.equal(res.map.routes[1].parentRouteId, mainRoute.id);
    assert.equal(res.map.markers.length, 3);
    // Invalid severity gracefully falls back to moderate
    assert.equal(res.map.markers[2].severity, 'moderate');
    assert.equal(res.map.markers[2].category, 'Corrosion');
  }

  assert.equal(parseGeoMapJson('not json').ok, false);
  assert.equal(parseGeoMapJson(JSON.stringify({ schema: 'wrong', name: 'X' })).ok, false);
  assert.equal(
    parseGeoMapJson(
      JSON.stringify({
        schema: GEO_MAP_SCHEMA,
        name: 'Bad Coords',
        routes: [{ points: [{ lat: 999, lng: 88 }] }],
        markers: [],
      }),
    ).ok,
    false,
  );
});

test('switching tools auto-saves drawn routes and preserves 1-point drafts without loss', () => {
  let state = createInitialEditorState(createEmptyGeoMap('Persistence Test'));
  state = placeEntryPoint(state, { lat: 22.5726, lng: 88.3639 }).state;
  state = switchMapTool(state, 'draw-route').state;
  state = addDraftVertex(state, { lat: 22.5726, lng: 88.3639 });
  state = addDraftVertex(state, { lat: 22.5736, lng: 88.3639 });

  // Switching directly to add-branch WITHOUT clicking Finish Route must preserve the drawn route
  const afterBranchSwitch = switchMapTool(state, 'add-branch').state;
  assert.equal(afterBranchSwitch.toolMode, 'add-branch');
  assert.equal(afterBranchSwitch.map.routes.length, 1);
  assert.equal(afterBranchSwitch.draftPoints.length, 0);
  assert.equal(state.map.routes.length, 0); // original state not mutated

  // Cycling across every tool mode preserves entry point and routes
  let cycled = afterBranchSwitch;
  for (const mode of ['add-junction', 'add-defect', 'entry', 'select', 'draw-route'] as const) {
    cycled = switchMapTool(cycled, mode).state;
    assert.equal(cycled.map.routes.length, 1);
    assert.ok(cycled.map.entryPoint !== null);
  }

  // A 1-point draft must survive tool switching intact
  let singlePt = addDraftVertex(cycled, { lat: 22.574, lng: 88.364 });
  singlePt = switchMapTool(singlePt, 'select').state;
  assert.equal(singlePt.draftPoints.length, 1);
  assert.equal(singlePt.map.routes.length, 1);
});

test('adding junctions, branches, and defects preserves existing routes and connects branches', () => {
  let state = createInitialEditorState(createEmptyGeoMap('Branch Test'));
  state = placeEntryPoint(state, { lat: 22.5726, lng: 88.3639 }).state;
  state = switchMapTool(state, 'draw-route').state;
  state = addDraftVertex(state, { lat: 22.5726, lng: 88.3639 });
  state = addDraftVertex(state, { lat: 22.5746, lng: 88.3639 });
  state = commitDraftRoute(state).state;

  const mainRouteId = state.map.routes[0].id;
  const originalMainSnapshot = JSON.stringify(state.map.routes[0]);

  // Nearest-point projection hits the vertical main line directly east of click
  const branchClick = { lat: 22.5736, lng: 88.3648 };
  const nearest = findNearestPointOnRoutes(branchClick, state.map.routes);
  assert.ok(nearest !== null);
  assert.equal(nearest.routeId, mainRouteId);
  assert.ok(Math.abs(nearest.point.lat - 22.5736) < 0.0001);
  assert.ok(Math.abs(nearest.point.lng - 88.3639) < 0.0001);

  // Add junction
  state = placeMarkerOrBranch(state, 'junction', { lat: 22.5731, lng: 88.3639 }).state;
  assert.equal(state.map.routes.length, 1);
  assert.equal(state.map.markers.length, 1);

  // Add branch off-route -> creates a separate connected branch segment AND branch marker
  state = placeMarkerOrBranch(state, 'branch', branchClick).state;
  assert.equal(state.map.routes.length, 2);
  assert.equal(state.map.routes[1].kind, 'branch');
  assert.equal(state.map.routes[1].parentRouteId, mainRouteId);
  assert.equal(state.map.routes[1].points.length, 2);
  assert.deepEqual(state.map.routes[1].points[0], nearest.point);
  assert.deepEqual(state.map.routes[1].points[1], branchClick);
  assert.equal(state.map.markers.length, 2);
  assert.equal(JSON.stringify(state.map.routes[0]), originalMainSnapshot);

  // Add branch directly on route -> anchors a branch draft ready to extend
  const onLineBranch = placeMarkerOrBranch(state, 'branch', { lat: 22.5741, lng: 88.3639 }).state;
  assert.equal(onLineBranch.toolMode, 'draw-route');
  assert.equal(onLineBranch.draftKind, 'branch');
  assert.equal(onLineBranch.draftParentRouteId, mainRouteId);
  assert.equal(onLineBranch.draftPoints.length, 1);
  assert.equal(onLineBranch.map.routes.length, 2);
  const extended = commitDraftRoute(
    addDraftVertex(onLineBranch, { lat: 22.5741, lng: 88.3649 }),
  ).state;
  assert.equal(extended.map.routes.length, 3);
  assert.equal(extended.map.routes[2].kind, 'branch');
  assert.equal(extended.map.routes[2].parentRouteId, mainRouteId);

  // Add defect -> preserves all 3 routes and existing markers
  const withDefect = placeMarkerOrBranch(
    extended,
    'defect',
    { lat: 22.5733, lng: 88.3639 },
    { severity: 'critical', category: 'Crack' },
  ).state;
  assert.equal(withDefect.map.routes.length, 3);
  assert.equal(withDefect.map.markers.length, 4);
  assert.equal(JSON.stringify(withDefect.map.routes[0]), originalMainSnapshot);

  // Round-trip save/load preserves everything
  const loaded = parseGeoMapJson(serializeGeoMap(withDefect.map));
  assert.equal(loaded.ok, true);
  if (loaded.ok) {
    assert.equal(loaded.map.routes.length, 3);
    assert.equal(loaded.map.markers.length, 4);
    assert.equal(loaded.map.routes[1].parentRouteId, mainRouteId);
    assert.equal(loaded.map.routes[2].parentRouteId, mainRouteId);
  }
});

test('only explicit undo or delete removes route vertices or routes', () => {
  let state = createInitialEditorState(createEmptyGeoMap('Delete Test'));
  state = addDraftVertex(state, { lat: 22.5726, lng: 88.3639 });
  state = addDraftVertex(state, { lat: 22.5736, lng: 88.3639 });
  state = addDraftVertex(state, { lat: 22.5746, lng: 88.3639 });

  // Explicit Undo removes only the last draft vertex
  state = undoDraftVertex(state);
  assert.equal(state.draftPoints.length, 2);

  state = commitDraftRoute(state).state;
  const routeId = state.map.routes[0].id;
  assert.equal(state.map.routes.length, 1);

  // Explicit Delete removes only the specified route
  state = deleteRouteById(state, routeId);
  assert.equal(state.map.routes.length, 0);
  assert.equal(state.selectedItemId, null);
});

test('leaving Mapping and reopening restores the exact active map with main routes, branches, junctions, and defects', () => {
  const storage = createMemoryStorage();

  // Simulate drawing a complete unsaved map containing entry, main route, connected branch, junction, and defect
  let state = resolveInitialWorkspaceState(storage).editor;
  state = { ...state, map: { ...state.map, name: 'Ward 42 Survey', description: 'Trunk inspection' }, isDirty: true };
  state = placeEntryPoint(state, { lat: 22.5726, lng: 88.3639 }).state;
  state = switchMapTool(state, 'draw-route').state;
  state = addDraftVertex(state, { lat: 22.5726, lng: 88.3639 });
  state = addDraftVertex(state, { lat: 22.5746, lng: 88.3639 });
  state = commitDraftRoute(state).state;
  const mainRouteId = state.map.routes[0].id;
  const originalMapId = state.map.id;

  state = placeMarkerOrBranch(state, 'junction', { lat: 22.5732, lng: 88.3639 }).state;
  state = placeMarkerOrBranch(state, 'branch', { lat: 22.5736, lng: 88.3649 }).state;
  state = placeMarkerOrBranch(
    state,
    'defect',
    { lat: 22.5741, lng: 88.3639 },
    { severity: 'critical', category: 'Corrosion', note: 'Heavy pitting' },
  ).state;

  const expectedTotalLength = calculateTotalRoutesLengthMeters(state.map.routes);

  // Persist active editor state on every edit / leaving Mapping (without clicking Save)
  saveActiveEditorState(state, storage);

  // Saved maps list must NOT be written automatically
  assert.equal(storage.getItem(SAVED_MAPS_STORAGE_KEY), null);
  assert.equal(loadActiveGeoMapId(storage), originalMapId);

  // Simulate unmounting MappingWorkspace, switching to Cockpit, and remounting MappingWorkspace
  const reopened = resolveInitialWorkspaceState(storage);
  assert.equal(reopened.editor.map.id, originalMapId);
  assert.equal(reopened.editor.map.name, 'Ward 42 Survey');
  assert.equal(reopened.editor.map.description, 'Trunk inspection');
  assert.equal(reopened.editor.isDirty, true);
  assert.ok(reopened.editor.map.entryPoint !== null);
  assert.deepEqual(reopened.editor.map.entryPoint?.point, { lat: 22.5726, lng: 88.3639 });
  assert.equal(reopened.editor.map.routes.length, 2);
  assert.equal(reopened.editor.map.routes[0].kind, 'main');
  assert.equal(reopened.editor.map.routes[1].kind, 'branch');
  assert.equal(reopened.editor.map.routes[1].parentRouteId, mainRouteId);
  assert.equal(reopened.editor.map.markers.length, 3);
  assert.equal(
    reopened.editor.map.markers.filter((m) => m.kind === 'junction').length,
    1,
  );
  assert.equal(
    reopened.editor.map.markers.filter((m) => m.kind === 'branch').length,
    1,
  );
  const restoredDefect = reopened.editor.map.markers.find((m) => m.kind === 'defect');
  assert.equal(restoredDefect?.severity, 'critical');
  assert.equal(restoredDefect?.category, 'Corrosion');
  assert.equal(restoredDefect?.note, 'Heavy pitting');
  assert.equal(
    calculateTotalRoutesLengthMeters(reopened.editor.map.routes),
    expectedTotalLength,
  );
});

test('switching workspaces with unsaved edits preserves active draft without overwriting previously saved map', () => {
  const storage = createMemoryStorage();

  // Save a baseline map explicitly
  let base = createInitialEditorState(createEmptyGeoMap('Baseline Kolkata Map'));
  base = placeEntryPoint(base, { lat: 22.5726, lng: 88.3639 }).state;
  base = switchMapTool(base, 'draw-route').state;
  base = addDraftVertex(base, { lat: 22.5726, lng: 88.3639 });
  base = addDraftVertex(base, { lat: 22.5736, lng: 88.3639 });
  base = commitDraftRoute(base).state;
  const savedList = saveGeoMap(base.map, storage);
  const savedSnapshotBefore = storage.getItem(SAVED_MAPS_STORAGE_KEY);
  const savedMap = savedList[0];

  // Make unsaved edits AND leave an active route draft in progress
  let dirty = createInitialEditorState(savedMap);
  dirty = { ...dirty, map: { ...dirty.map, name: 'Baseline Kolkata Map (Edited)' }, isDirty: true };
  dirty = placeMarkerOrBranch(dirty, 'defect', { lat: 22.573, lng: 88.3639 }).state;
  dirty = switchMapTool(dirty, 'draw-route').state;
  dirty = addDraftVertex(dirty, { lat: 22.5736, lng: 88.3639 });
  dirty = addDraftVertex(dirty, { lat: 22.5736, lng: 88.3649 });
  saveActiveEditorState(dirty, storage);

  // Saved maps storage MUST remain byte-for-byte untouched
  assert.equal(storage.getItem(SAVED_MAPS_STORAGE_KEY), savedSnapshotBefore);

  // Returning to Mapping restores unsaved edits, map ID, toolMode, and draft vertices
  const restored = resolveInitialWorkspaceState(storage);
  assert.equal(restored.editor.map.id, savedMap.id);
  assert.equal(restored.editor.map.name, 'Baseline Kolkata Map (Edited)');
  assert.equal(restored.editor.isDirty, true);
  assert.equal(restored.editor.map.markers.length, 1);
  assert.equal(restored.editor.toolMode, 'draw-route');
  assert.equal(restored.editor.draftPoints.length, 2);

  // Explicitly loading the saved version still exposes the unmodified original
  const savedReloaded = loadSavedGeoMaps(storage);
  assert.equal(savedReloaded.length, 1);
  assert.equal(savedReloaded[0].name, 'Baseline Kolkata Map');
  assert.equal(savedReloaded[0].markers.length, 0);
});

test('browser refresh restores last active map and initializes empty map only when none exist', () => {
  const emptyStorage = createMemoryStorage();

  // Case 1: Brand-new browser storage -> creates empty Kolkata map without persisting blank list
  const fresh = resolveInitialWorkspaceState(emptyStorage);
  assert.equal(fresh.savedMaps.length, 0);
  assert.equal(fresh.editor.map.name, 'Kolkata Pipeline Map');
  assert.equal(fresh.editor.map.routes.length, 0);
  assert.equal(fresh.editor.map.markers.length, 0);
  assert.equal(fresh.editor.map.entryPoint, null);
  assert.equal(emptyStorage.getItem(SAVED_MAPS_STORAGE_KEY), null);

  // Case 2: Saved map exists, editor snapshot cleared (e.g., fresh session) -> restores last active saved map
  const mapA = createEmptyGeoMap('Sector 1 Map');
  mapA.entryPoint = createEntryPoint({ lat: 22.5726, lng: 88.3639 });
  const mapB = createEmptyGeoMap('Sector 2 Map');
  mapB.routes.push(
    createRouteSegment(
      [{ lat: 22.5726, lng: 88.3639 }, { lat: 22.575, lng: 88.365 }],
      0,
      'main',
    ),
  );
  saveGeoMap(mapA, emptyStorage);
  saveGeoMap(mapB, emptyStorage);
  clearActiveEditorState(emptyStorage);

  const afterSavedRefresh = resolveInitialWorkspaceState(emptyStorage);
  assert.equal(afterSavedRefresh.editor.map.id, mapB.id);
  assert.equal(afterSavedRefresh.editor.map.name, 'Sector 2 Map');
  assert.equal(afterSavedRefresh.editor.map.routes.length, 1);
  assert.equal(afterSavedRefresh.editor.isDirty, false);

  // Case 3: Active ID removed but saved maps exist -> falls back to most recently updated saved map (never blank)
  emptyStorage.removeItem(ACTIVE_MAP_ID_STORAGE_KEY);
  const fallback = resolveInitialWorkspaceState(emptyStorage);
  assert.equal(fallback.editor.map.id, mapB.id);

  // Case 4: Corrupted active editor entry falls back cleanly to saved map
  emptyStorage.setItem(ACTIVE_EDITOR_STORAGE_KEY, '{corrupted json');
  const afterCorrupt = resolveInitialWorkspaceState(emptyStorage);
  assert.equal(afterCorrupt.editor.map.id, mapB.id);
});
