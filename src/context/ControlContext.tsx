import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  CAMERA_PRESETS,
  INITIAL_DEFECTS,
  INITIAL_EVENTS,
  INITIAL_NODES,
  INITIAL_ROVER_STATE,
  INITIAL_SEGMENTS,
  INITIAL_SESSIONS,
  INITIAL_SETTINGS,
  INITIAL_SNAPSHOTS,
  INITIAL_TELEMETRY_HISTORY,
} from '../data/demoData';
import {
  applyEmergencyStop,
  applyJunctionDecision,
  buildTelemetrySample,
  clampSpeed,
  resetEmergencyStop,
  stepRoverSimulation,
} from '../lib/simulation';
import {
  DefectRecord,
  DriveDirection,
  EventCategory,
  EventLevel,
  InspectionEvent,
  InspectionSession,
  JunctionDecision,
  PageId,
  PipeNode,
  PipeSegment,
  RoverState,
  SnapshotRecord,
  StationSettings,
  TelemetrySample,
} from '../types/inspection';

interface ControlContextValue {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  rover: RoverState;
  settings: StationSettings;
  updateSettings: (patch: Partial<StationSettings>) => void;
  activeSession: InspectionSession;
  sessions: InspectionSession[];
  defects: DefectRecord[];
  snapshots: SnapshotRecord[];
  events: InspectionEvent[];
  nodes: PipeNode[];
  segments: PipeSegment[];
  telemetryHistory: TelemetrySample[];
  currentTime: Date;
  // Rover controls
  setDirection: (dir: DriveDirection) => void;
  setTargetSpeed: (speedMs: number) => void;
  triggerEmergencyStop: () => void;
  clearEmergencyStop: () => void;
  toggleSessionPause: () => void;
  // Camera controls
  setActivePreset: (presetId: string) => void;
  captureSnapshot: (customLabel?: string) => SnapshotRecord;
  toggleRecording: () => void;
  // Mapping controls
  decideJunction: (nodeId: string, decision: JunctionDecision, note?: string) => void;
  flagNewJunction: (label: string, note: string) => void;
  // Defects
  addDefectMarker: (defect: Omit<DefectRecord, 'id' | 'sessionId' | 'timestamp'>) => void;
  // Demo reset
  resetDemoState: () => void;
}

const SETTINGS_STORAGE_KEY = 'neelkavach_settings_v1';

function loadPersistedSettings(): StationSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return INITIAL_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<StationSettings>;
    return { ...INITIAL_SETTINGS, ...parsed };
  } catch {
    return INITIAL_SETTINGS;
  }
}

const ControlContext = createContext<ControlContextValue | null>(null);

export function ControlProvider({ children }: { children: React.ReactNode }) {
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [settings, setSettings] = useState<StationSettings>(() => loadPersistedSettings());
  const [rover, setRover] = useState<RoverState>(INITIAL_ROVER_STATE);
  const [sessions, setSessions] = useState<InspectionSession[]>(INITIAL_SESSIONS);
  const [defects, setDefects] = useState<DefectRecord[]>(INITIAL_DEFECTS);
  const [snapshots, setSnapshots] = useState<SnapshotRecord[]>(INITIAL_SNAPSHOTS);
  const [events, setEvents] = useState<InspectionEvent[]>(INITIAL_EVENTS);
  const [nodes, setNodes] = useState<PipeNode[]>(INITIAL_NODES);
  const [segments, setSegments] = useState<PipeSegment[]>(INITIAL_SEGMENTS);
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetrySample[]>(
    INITIAL_TELEMETRY_HISTORY,
  );
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  const tickRef = useRef(0);
  const roverRef = useRef(rover);
  roverRef.current = rover;

  const activeSession = useMemo(() => {
    const current = sessions[0];
    const sesDefects = defects.filter((d) => d.sessionId === current.id).length;
    const sesSnaps = snapshots.filter((s) => s.sessionId === current.id).length;
    return {
      ...current,
      status: rover.sessionStatus,
      totalDistanceM: rover.distanceM,
      defectCount: sesDefects,
      snapshotCount: sesSnaps,
    };
  }, [sessions, defects, snapshots, rover.sessionStatus, rover.distanceM]);

  const appendEvent = useCallback(
    (category: EventCategory, level: EventLevel, message: string, source: 'demo' | 'operator' = 'operator') => {
      const entry: InspectionEvent = {
        id: `EVT-${Date.now().toString().slice(-5)}-${Math.floor(Math.random() * 90 + 10)}`,
        timestamp: new Date().toISOString(),
        category,
        level,
        message,
        distanceM: roverRef.current.distanceM,
        source,
      };
      setEvents((prev) => [entry, ...prev].slice(0, 60));
    },
    [],
  );

  // Smooth, restrained 1Hz telemetry & simulation tick (no unnecessary 60fps jitter)
  useEffect(() => {
    const timer = window.setInterval(() => {
      tickRef.current += 1;
      const now = new Date();
      setCurrentTime(now);

      setRover((prev) => {
        const next = stepRoverSimulation(prev, 1.0, tickRef.current);
        if (tickRef.current % 2 === 0 || next.direction !== 'stopped') {
          const sample = buildTelemetrySample(next, now.toISOString());
          setTelemetryHistory((hist) => [...hist.slice(-29), sample]);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<StationSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        try {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
      if (patch.wheelDiameterMm !== undefined) {
        const circ = Number(((Math.PI * patch.wheelDiameterMm) / 1000).toFixed(4));
        setRover((prev) => ({
          ...prev,
          encoder: { ...prev.encoder, wheelCircumferenceM: circ },
        }));
      }
      if (patch.recordingFps !== undefined) {
        setRover((prev) => ({ ...prev, cameraFps: patch.recordingFps! }));
      }
      if (patch.maxSafeSpeedMs !== undefined) {
        setRover((prev) => ({
          ...prev,
          targetSpeedMs: clampSpeed(prev.targetSpeedMs, patch.maxSafeSpeedMs!),
        }));
      }
      appendEvent('system', 'info', 'Station settings updated (demonstration mode).');
    },
    [appendEvent],
  );

  const setDirection = useCallback(
    (dir: DriveDirection) => {
      setRover((prev) => {
        if (prev.eStopActive) return prev;
        return {
          ...prev,
          direction: dir,
          sessionStatus: dir === 'stopped' ? prev.sessionStatus : 'active',
        };
      });
      if (!roverRef.current.eStopActive) {
        const labels: Record<DriveDirection, string> = {
          forward: 'Simulated drive command: Forward.',
          reverse: 'Simulated drive command: Reverse.',
          left: 'Simulated steering command: Left pivot.',
          right: 'Simulated steering command: Right pivot.',
          stopped: 'Simulated drive command: Stop.',
        };
        appendEvent('drive', 'info', labels[dir]);
      }
    },
    [appendEvent],
  );

  const setTargetSpeed = useCallback(
    (speedMs: number) => {
      const clamped = clampSpeed(speedMs, settings.maxSafeSpeedMs);
      setRover((prev) => ({ ...prev, targetSpeedMs: clamped }));
    },
    [settings.maxSafeSpeedMs],
  );

  const triggerEmergencyStop = useCallback(() => {
    setRover((prev) => applyEmergencyStop(prev));
    appendEvent(
      'safety',
      'critical',
      'Emergency Stop engaged by operator. Simulated motors locked and disarmed.',
    );
  }, [appendEvent]);

  const clearEmergencyStop = useCallback(() => {
    setRover((prev) => resetEmergencyStop(prev));
    appendEvent('safety', 'info', 'Emergency Stop reset. Rover returned to idle standby.');
  }, [appendEvent]);

  const toggleSessionPause = useCallback(() => {
    setRover((prev) => {
      if (prev.eStopActive) return prev;
      const nextStatus = prev.sessionStatus === 'paused' ? 'active' : 'paused';
      return {
        ...prev,
        sessionStatus: nextStatus,
        direction: nextStatus === 'paused' ? 'stopped' : prev.direction,
      };
    });
    const willPause = roverRef.current.sessionStatus !== 'paused';
    appendEvent(
      'system',
      'info',
      willPause ? 'Inspection session paused by operator.' : 'Inspection session resumed.',
    );
  }, [appendEvent]);

  const setActivePreset = useCallback(
    (presetId: string) => {
      setRover((prev) => ({ ...prev, activePresetId: presetId }));
      const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
      if (preset) {
        appendEvent('camera', 'info', `Switched placeholder camera feed to "${preset.label}".`);
      }
    },
    [appendEvent],
  );

  const captureSnapshot = useCallback(
    (customLabel?: string): SnapshotRecord => {
      const current = roverRef.current;
      const preset =
        CAMERA_PRESETS.find((p) => p.id === current.activePresetId) ?? CAMERA_PRESETS[0];
      const nextNum = snapshots.length + 1;
      const record: SnapshotRecord = {
        id: `SNP-${String(nextNum).padStart(3, '0')}`,
        sessionId: sessions[0].id,
        timestamp: new Date().toISOString(),
        distanceM: current.distanceM,
        segmentId: current.activeSegmentId,
        label: customLabel || `${preset.label} — Manual capture`,
        imageUrl: preset.imageUrl,
        source: 'simulated-capture',
        notes: `Captured from demonstration view at ${current.distanceM.toFixed(1)} m.`,
      };
      setSnapshots((prev) => [record, ...prev]);
      appendEvent(
        'camera',
        'info',
        `Captured snapshot ${record.id} at ${record.distanceM.toFixed(1)} m (${record.segmentId}).`,
      );
      return record;
    },
    [snapshots.length, sessions, appendEvent],
  );

  const toggleRecording = useCallback(() => {
    const starting = !roverRef.current.isRecording;
    setRover((prev) => ({
      ...prev,
      isRecording: starting,
      recordingStartedAt: starting ? Date.now() : null,
      recordingDurationSec: starting ? 0 : prev.recordingDurationSec,
    }));
    appendEvent(
      'camera',
      'info',
      starting
        ? 'Started simulated video recording.'
        : `Stopped simulated recording (duration saved to session log).`,
    );
  }, [appendEvent]);

  const decideJunction = useCallback(
    (nodeId: string, decision: JunctionDecision, note?: string) => {
      setNodes((prevNodes) => {
        const res = applyJunctionDecision(prevNodes, segments, nodeId, decision, note);
        setSegments(res.segments);
        return res.nodes;
      });
      const labels: Record<JunctionDecision, string> = {
        'enter-branch': 'Enter branch',
        'continue-forward': 'Continue forward',
        'mark-later': 'Mark for later',
        undecided: 'Undecided',
      };
      appendEvent(
        'mapping',
        decision === 'mark-later' ? 'warning' : 'info',
        `Junction ${nodeId} marked as "${labels[decision]}".`,
      );
    },
    [segments, appendEvent],
  );

  const flagNewJunction = useCallback(
    (label: string, note: string) => {
      const dist = roverRef.current.distanceM;
      const existing = nodes.find((n) => n.id === 'J-02');
      if (existing && Math.abs(existing.distanceFromEntryM - dist) < 8) {
        decideJunction('J-02', 'mark-later', note || existing.note);
        return;
      }
      const nextIdx = nodes.filter((n) => n.kind === 'junction').length + 1;
      const id = `J-0${nextIdx}`;
      const mainX = Math.min(860, Math.max(120, Math.round(80 + (dist / 96) * 810)));
      const newNode: PipeNode = {
        id,
        label: label.trim() || id,
        kind: 'junction',
        x: mainX,
        y: 230,
        distanceFromEntryM: dist,
        decision: 'undecided',
        flagged: true,
        note: note.trim() || 'Operator-marked possible junction from current rover position.',
      };
      setNodes((prev) => [...prev, newNode]);
      appendEvent('mapping', 'warning', `Operator flagged possible junction ${newNode.label} at ${dist.toFixed(1)} m.`);
    },
    [nodes, decideJunction, appendEvent],
  );

  const addDefectMarker = useCallback(
    (defect: Omit<DefectRecord, 'id' | 'sessionId' | 'timestamp'>) => {
      const newDefect: DefectRecord = {
        ...defect,
        id: `DEF-${107 + defects.length}`,
        sessionId: sessions[0].id,
        timestamp: new Date().toISOString(),
      };
      setDefects((prev) => [newDefect, ...prev]);
      appendEvent(
        'defect',
        defect.severity === 'critical' ? 'critical' : defect.severity === 'moderate' ? 'warning' : 'info',
        `Logged ${defect.severity} ${defect.category.toLowerCase()} (${newDefect.id}) at ${defect.distanceM.toFixed(1)} m.`,
      );
    },
    [defects.length, sessions, appendEvent],
  );

  const resetDemoState = useCallback(() => {
    setRover(INITIAL_ROVER_STATE);
    setSessions(INITIAL_SESSIONS);
    setDefects(INITIAL_DEFECTS);
    setSnapshots(INITIAL_SNAPSHOTS);
    setEvents(INITIAL_EVENTS);
    setNodes(INITIAL_NODES);
    setSegments(INITIAL_SEGMENTS);
    setTelemetryHistory(INITIAL_TELEMETRY_HISTORY);
    setSettings(INITIAL_SETTINGS);
    try {
      localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const value = useMemo<ControlContextValue>(
    () => ({
      activePage,
      setActivePage,
      rover,
      settings,
      updateSettings,
      activeSession,
      sessions,
      defects,
      snapshots,
      events,
      nodes,
      segments,
      telemetryHistory,
      currentTime,
      setDirection,
      setTargetSpeed,
      triggerEmergencyStop,
      clearEmergencyStop,
      toggleSessionPause,
      setActivePreset,
      captureSnapshot,
      toggleRecording,
      decideJunction,
      flagNewJunction,
      addDefectMarker,
      resetDemoState,
    }),
    [
      activePage,
      rover,
      settings,
      updateSettings,
      activeSession,
      sessions,
      defects,
      snapshots,
      events,
      nodes,
      segments,
      telemetryHistory,
      currentTime,
      setDirection,
      setTargetSpeed,
      triggerEmergencyStop,
      clearEmergencyStop,
      toggleSessionPause,
      setActivePreset,
      captureSnapshot,
      toggleRecording,
      decideJunction,
      flagNewJunction,
      addDefectMarker,
      resetDemoState,
    ],
  );

  return <ControlContext.Provider value={value}>{children}</ControlContext.Provider>;
}

export function useControl() {
  const ctx = useContext(ControlContext);
  if (!ctx) throw new Error('useControl must be used inside ControlProvider');
  return ctx;
}
