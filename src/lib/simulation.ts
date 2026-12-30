import {
  DriveDirection,
  JunctionDecision,
  PipeNode,
  PipeSegment,
  RoverState,
  TelemetrySample,
} from '../types/inspection';

export const MAX_PIPELINE_DISTANCE_M = 96.0;

export function clampSpeed(speedMs: number, maxSafeSpeedMs: number): number {
  const safeMax = Math.max(0.05, Math.min(1.0, maxSafeSpeedMs));
  return Number(Math.min(safeMax, Math.max(0, speedMs)).toFixed(2));
}

export function speedToWheelRpm(speedMs: number, wheelCircumferenceM: number): number {
  if (wheelCircumferenceM <= 0) return 0;
  return Number(((speedMs / wheelCircumferenceM) * 60).toFixed(1));
}

export function computeMotorTargets(
  direction: DriveDirection,
  targetSpeedMs: number,
  wheelCircumferenceM: number,
  eStopActive: boolean,
): { leftRpm: number; rightRpm: number; linearSpeedMs: number } {
  if (eStopActive || direction === 'stopped' || targetSpeedMs <= 0) {
    return { leftRpm: 0, rightRpm: 0, linearSpeedMs: 0 };
  }

  const baseRpm = speedToWheelRpm(targetSpeedMs, wheelCircumferenceM);

  switch (direction) {
    case 'forward':
      return { leftRpm: baseRpm, rightRpm: baseRpm, linearSpeedMs: targetSpeedMs };
    case 'reverse':
      return { leftRpm: -baseRpm, rightRpm: -baseRpm, linearSpeedMs: -targetSpeedMs };
    case 'left':
      return {
        leftRpm: Number((-baseRpm * 0.55).toFixed(1)),
        rightRpm: Number((baseRpm * 0.55).toFixed(1)),
        linearSpeedMs: 0,
      };
    case 'right':
      return {
        leftRpm: Number((baseRpm * 0.55).toFixed(1)),
        rightRpm: Number((-baseRpm * 0.55).toFixed(1)),
        linearSpeedMs: 0,
      };
  }
}

export function applyEmergencyStop(state: RoverState): RoverState {
  return {
    ...state,
    eStopActive: true,
    sessionStatus: 'halted',
    direction: 'stopped',
    actualSpeedMs: 0,
    motor: {
      ...state.motor,
      leftState: 'estop',
      rightState: 'estop',
      leftRpm: 0,
      rightRpm: 0,
      leftCurrentA: 0,
      rightCurrentA: 0,
    },
  };
}

export function resetEmergencyStop(state: RoverState): RoverState {
  return {
    ...state,
    eStopActive: false,
    sessionStatus: 'active',
    direction: 'stopped',
    actualSpeedMs: 0,
    motor: {
      ...state.motor,
      leftState: 'idle',
      rightState: 'idle',
      leftRpm: 0,
      rightRpm: 0,
      leftCurrentA: 0.18,
      rightCurrentA: 0.17,
    },
  };
}

export function stepRoverSimulation(
  state: RoverState,
  dtSec: number,
  tickSeed: number,
): RoverState {
  const safeDt = Math.max(0.05, Math.min(2, dtSec));
  const wave = Math.sin(tickSeed * 0.7);
  const cosWave = Math.cos(tickSeed * 0.55);

  const recordingDurationSec = state.isRecording
    ? state.recordingDurationSec + safeDt
    : state.recordingDurationSec;

  const rssiDbm = Math.round(Math.max(-92, Math.min(-42, -55 - state.distanceM * 0.08 + wave * 3)));
  const packetLossPct = Number(Math.max(0, 0.35 + Math.abs(cosWave) * 0.35).toFixed(1));
  const latencyMs = Math.round(32 + state.distanceM * 0.12 + Math.abs(wave) * 6);

  if (state.eStopActive) {
    return {
      ...state,
      recordingDurationSec,
      rssiDbm,
      packetLossPct,
      latencyMs,
      imu: {
        ...state.imu,
        gyroX: Number((wave * 0.05).toFixed(2)),
        gyroY: Number((cosWave * 0.04).toFixed(2)),
        gyroZ: 0,
      },
    };
  }

  const { leftRpm, rightRpm, linearSpeedMs } = computeMotorTargets(
    state.direction,
    state.targetSpeedMs,
    state.encoder.wheelCircumferenceM,
    state.eStopActive,
  );

  const nextDistance = Number(
    Math.min(MAX_PIPELINE_DISTANCE_M, Math.max(0, state.distanceM + linearSpeedMs * safeDt)).toFixed(2),
  );

  const leftDeltaTicks = Math.round(
    (leftRpm / 60) * safeDt * state.encoder.ticksPerRev,
  );
  const rightDeltaTicks = Math.round(
    (rightRpm / 60) * safeDt * state.encoder.ticksPerRev,
  );

  const isMoving =
    (state.direction === 'forward' ||
      state.direction === 'reverse' ||
      state.direction === 'left' ||
      state.direction === 'right') &&
    (leftRpm !== 0 || rightRpm !== 0);
  const motorState = isMoving ? 'active' : 'idle';
  const loadScale = isMoving ? 0.8 + state.targetSpeedMs * 3.1 : 0;

  const nextPitch = isMoving
    ? Number((1.4 + wave * 1.9).toFixed(1))
    : Number((1.4 + wave * 0.15).toFixed(1));
  const nextRoll = isMoving
    ? Number((-0.7 + cosWave * 1.5).toFixed(1))
    : Number((-0.8 + cosWave * 0.1).toFixed(1));
  const yawRate =
    isMoving && state.direction === 'left'
      ? -14.5
      : isMoving && state.direction === 'right'
      ? 14.5
      : wave * 0.25;
  const nextYaw = Number(((state.imu.yawDeg + yawRate * safeDt + 360) % 360).toFixed(1));

  const nextSegmentId =
    nextDistance < 24 ? 'SEG-A1' : nextDistance < 48 ? 'SEG-A2' : nextDistance < 74 ? 'SEG-A3' : 'SEG-A4';

  const drainPct = isMoving ? 0.008 * safeDt : 0.001 * safeDt;
  const batteryPct = Number(Math.max(12, state.batteryPct - drainPct).toFixed(2));
  const batteryVoltageV = Number((21.0 + (batteryPct / 100) * 3.2).toFixed(2));

  return {
    ...state,
    actualSpeedMs: Number(Math.abs(linearSpeedMs).toFixed(2)),
    distanceM: nextDistance,
    activeSegmentId: nextSegmentId,
    recordingDurationSec,
    rssiDbm,
    packetLossPct,
    latencyMs,
    batteryPct,
    batteryVoltageV,
    motor: {
      leftState: motorState,
      rightState: motorState,
      leftRpm,
      rightRpm,
      leftCurrentA: isMoving ? Number((0.45 + loadScale + Math.abs(wave) * 0.12).toFixed(2)) : 0.18,
      rightCurrentA: isMoving ? Number((0.43 + loadScale + Math.abs(cosWave) * 0.12).toFixed(2)) : 0.17,
      driverTempC: Number(Math.min(68, 34.0 + (isMoving ? 3.8 + state.targetSpeedMs * 8 : 0.2) + wave * 0.3).toFixed(1)),
    },
    imu: {
      pitchDeg: nextPitch,
      rollDeg: nextRoll,
      yawDeg: nextYaw,
      gyroX: isMoving ? Number((wave * 2.4).toFixed(2)) : Number((wave * 0.08).toFixed(2)),
      gyroY: isMoving ? Number((cosWave * 2.1).toFixed(2)) : Number((cosWave * 0.06).toFixed(2)),
      gyroZ: Number(yawRate.toFixed(2)),
      accelX: isMoving ? Number((0.04 + wave * 0.06).toFixed(2)) : 0.02,
      accelY: isMoving ? Number((-0.02 + cosWave * 0.05).toFixed(2)) : -0.01,
      accelZ: isMoving ? Number((0.98 + wave * 0.04).toFixed(2)) : 0.99,
    },
    encoder: {
      ...state.encoder,
      leftTicks: Math.max(0, state.encoder.leftTicks + leftDeltaTicks),
      rightTicks: Math.max(0, state.encoder.rightTicks + rightDeltaTicks),
      distanceM: nextDistance,
    },
  };
}

export function buildTelemetrySample(state: RoverState, isoTimestamp: string): TelemetrySample {
  const gyroMag = Math.sqrt(
    state.imu.gyroX ** 2 + state.imu.gyroY ** 2 + state.imu.gyroZ ** 2,
  );
  return {
    timestamp: isoTimestamp,
    distanceM: state.distanceM,
    speedMs: state.actualSpeedMs,
    pitchDeg: state.imu.pitchDeg,
    rollDeg: state.imu.rollDeg,
    gyroMag: Number(gyroMag.toFixed(2)),
    accelZ: state.imu.accelZ,
    leftRpm: state.motor.leftRpm,
    rightRpm: state.motor.rightRpm,
    rssiDbm: state.rssiDbm,
    packetLossPct: state.packetLossPct,
    latencyMs: state.latencyMs,
  };
}

export function applyJunctionDecision(
  nodes: PipeNode[],
  segments: PipeSegment[],
  nodeId: string,
  decision: JunctionDecision,
  note?: string,
): { nodes: PipeNode[]; segments: PipeSegment[] } {
  const target = nodes.find((n) => n.id === nodeId);
  if (!target) return { nodes, segments };

  const updatedNodes = nodes.map((node) =>
    node.id === nodeId
      ? {
          ...node,
          decision,
          flagged: decision === 'mark-later' || decision === 'undecided',
          note: note !== undefined ? note : node.note,
        }
      : node,
  );

  const updatedSegments = segments.map((seg) => {
    if (seg.id === target.branchSegmentId) {
      if (decision === 'enter-branch') return { ...seg, status: 'active' as const };
      if (decision === 'mark-later' || decision === 'continue-forward') {
        return { ...seg, status: 'deferred' as const };
      }
    }
    if (seg.id === target.continueSegmentId) {
      if (decision === 'continue-forward') return { ...seg, status: 'active' as const };
      if (decision === 'enter-branch') return { ...seg, status: 'queued' as const };
    }
    return seg;
  });

  return { nodes: updatedNodes, segments: updatedSegments };
}

export function getRoverSchematicPosition(
  distanceM: number,
  nodes: PipeNode[],
): { x: number; y: number } {
  const mainLine = nodes
    .filter((n) => n.kind === 'entry' || n.kind === 'junction' || n.id === 'N-04')
    .sort((a, b) => a.distanceFromEntryM - b.distanceFromEntryM);

  if (mainLine.length < 2) return { x: 80, y: 230 };
  if (distanceM <= mainLine[0].distanceFromEntryM) {
    return { x: mainLine[0].x, y: mainLine[0].y };
  }
  const last = mainLine[mainLine.length - 1];
  if (distanceM >= last.distanceFromEntryM) {
    return { x: last.x, y: last.y };
  }

  for (let i = 0; i < mainLine.length - 1; i++) {
    const a = mainLine[i];
    const b = mainLine[i + 1];
    if (distanceM >= a.distanceFromEntryM && distanceM <= b.distanceFromEntryM) {
      const span = b.distanceFromEntryM - a.distanceFromEntryM;
      const ratio = span > 0 ? (distanceM - a.distanceFromEntryM) / span : 0;
      return {
        x: Number((a.x + (b.x - a.x) * ratio).toFixed(1)),
        y: Number((a.y + (b.y - a.y) * ratio).toFixed(1)),
      };
    }
  }
  return { x: mainLine[0].x, y: mainLine[0].y };
}

export function formatDuration(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function formatClockTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().slice(11, 19);
}

export function formatShortDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const date = d.toISOString().slice(0, 10);
  const time = d.toISOString().slice(11, 16);
  return `${date} ${time} UTC`;
}
