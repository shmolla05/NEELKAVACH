export type PageId =
  | 'overview'
  | 'live-inspection'
  | 'rover-control'
  | 'pipeline-mapping'
  | 'sensor-monitoring'
  | 'inspection-reports'
  | 'settings';

export type DriveDirection = 'stopped' | 'forward' | 'reverse' | 'left' | 'right';

export type MotorState = 'idle' | 'active' | 'estop' | 'fault';

export type LinkHealth = 'connected' | 'degraded' | 'offline';

export type SessionStatus = 'active' | 'paused' | 'completed' | 'halted';

export type DefectSeverity = 'low' | 'moderate' | 'critical';

export type DefectCategory =
  | 'Crack'
  | 'Corrosion'
  | 'Sediment'
  | 'Joint Offset'
  | 'Seepage'
  | 'Obstruction';

export type JunctionDecision = 'undecided' | 'enter-branch' | 'continue-forward' | 'mark-later';

export type EventCategory = 'system' | 'drive' | 'camera' | 'safety' | 'mapping' | 'defect';

export type EventLevel = 'info' | 'warning' | 'critical';

export interface MotorStatus {
  leftState: MotorState;
  rightState: MotorState;
  leftRpm: number;
  rightRpm: number;
  leftCurrentA: number;
  rightCurrentA: number;
  driverTempC: number;
}

export interface ImuReading {
  pitchDeg: number;
  rollDeg: number;
  yawDeg: number;
  gyroX: number; // deg/s
  gyroY: number; // deg/s
  gyroZ: number; // deg/s
  accelX: number; // g
  accelY: number; // g
  accelZ: number; // g
}

export interface EncoderReading {
  leftTicks: number;
  rightTicks: number;
  wheelCircumferenceM: number;
  ticksPerRev: number;
  distanceM: number;
}

export interface TelemetrySample {
  timestamp: string;
  distanceM: number;
  speedMs: number;
  pitchDeg: number;
  rollDeg: number;
  gyroMag: number;
  accelZ: number;
  leftRpm: number;
  rightRpm: number;
  rssiDbm: number;
  packetLossPct: number;
  latencyMs: number;
}

export interface CameraFeedPreset {
  id: string;
  label: string;
  pipeSection: string;
  imageUrl: string;
  notes: string;
  distanceHintM: number;
}

export interface SnapshotRecord {
  id: string;
  sessionId: string;
  timestamp: string;
  distanceM: number;
  segmentId: string;
  label: string;
  imageUrl: string;
  source: 'demo-seed' | 'simulated-capture';
  notes: string;
}

export interface DefectRecord {
  id: string;
  sessionId: string;
  timestamp: string;
  distanceM: number;
  segmentId: string;
  clockPosition: string;
  category: DefectCategory;
  severity: DefectSeverity;
  confidencePct: number;
  summary: string;
  snapshotId?: string;
}

export interface PipeSegment {
  id: string;
  label: string;
  fromNodeId: string;
  toNodeId: string;
  lengthM: number;
  diameterMm: number;
  material: string;
  status: 'inspected' | 'active' | 'queued' | 'deferred';
  isBranch: boolean;
}

export interface PipeNode {
  id: string;
  label: string;
  kind: 'entry' | 'junction' | 'bend' | 'terminal';
  x: number; // Relative SVG schematic coordinate (NOT GPS)
  y: number;
  distanceFromEntryM: number;
  branchSegmentId?: string;
  continueSegmentId?: string;
  decision: JunctionDecision;
  flagged: boolean;
  note?: string;
}

export interface InspectionEvent {
  id: string;
  timestamp: string;
  category: EventCategory;
  level: EventLevel;
  message: string;
  distanceM: number;
  source: 'demo' | 'operator';
}

export interface InspectionSession {
  id: string;
  code: string;
  lineName: string;
  pipeMaterial: string;
  diameterMm: number;
  startedAt: string;
  endedAt?: string;
  operator: string;
  status: SessionStatus;
  totalDistanceM: number;
  defectCount: number;
  snapshotCount: number;
  notes: string;
}

export interface StationSettings {
  operatorName: string;
  operatorRole: string;
  cameraStreamUrl: string;
  cameraStreamMode: 'placeholder' | 'mjpeg-url';
  maxSafeSpeedMs: number;
  recordingFps: 15 | 24 | 30;
  dataModeLabel: 'demonstration';
  lowSignalWarningDbm: number;
  highTiltWarningDeg: number;
  autoSnapshotOnDefect: boolean;
  wheelDiameterMm: number;
}

export interface RoverState {
  connection: LinkHealth;
  sessionStatus: SessionStatus;
  direction: DriveDirection;
  targetSpeedMs: number;
  actualSpeedMs: number;
  distanceM: number;
  eStopActive: boolean;
  motor: MotorStatus;
  imu: ImuReading;
  encoder: EncoderReading;
  rssiDbm: number;
  packetLossPct: number;
  latencyMs: number;
  batteryPct: number;
  batteryVoltageV: number;
  cameraConnected: boolean;
  cameraFps: number;
  isRecording: boolean;
  recordingStartedAt: number | null;
  recordingDurationSec: number;
  activeSegmentId: string;
  activePresetId: string;
  sensorsOnline: {
    esp32: LinkHealth;
    rs485: LinkHealth;
    mpu6050: LinkHealth;
    wheelEncoders: LinkHealth;
    motorController: LinkHealth;
    frontCamera: LinkHealth;
    tetherLink: LinkHealth;
  };
}
