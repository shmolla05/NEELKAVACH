import { DriveDirection, LinkHealth, RoverState } from '../types/inspection';

/**
 * Hardware integration boundary for NEELKAVACH.
 * Swap `createSimulatedAdapter()` with a WebSocket/REST implementation
 * pointing to your Python backend (FastAPI / Flask) when the ESP32 rover,
 * RS485 bus, and USB camera feed are connected.
 */

export type DataSourceMode = 'simulated' | 'hardware';

export interface BackendConfig {
  mode: DataSourceMode;
  apiBaseUrl: string; // e.g. "http://localhost:8000"
  wsTelemetryUrl: string; // e.g. "ws://localhost:8000/ws/telemetry"
  cameraStreamUrl: string; // e.g. "http://localhost:8000/video_feed" (USB camera MJPEG)
}

export const DEFAULT_BACKEND_CONFIG: BackendConfig = {
  mode: 'simulated',
  apiBaseUrl: '',
  wsTelemetryUrl: '',
  cameraStreamUrl: '',
};

export interface DriveCommandPayload {
  direction: DriveDirection;
  targetSpeedMs: number;
  timestampIso: string;
}

export interface HardwareTelemetryFrame {
  esp32: LinkHealth;
  rs485: LinkHealth;
  camera: LinkHealth;
  distanceM: number;
  speedMs: number;
  pitchDeg: number;
  rollDeg: number;
  yawDeg: number;
  leftEncoderTicks: number;
  rightEncoderTicks: number;
  leftRpm: number;
  rightRpm: number;
  leftCurrentA: number;
  rightCurrentA: number;
  rssiDbm: number;
  latencyMs: number;
  packetLossPct: number;
}

export interface HardwareAdapter {
  readonly mode: DataSourceMode;
  sendDriveCommand: (payload: DriveCommandPayload) => Promise<void>;
  sendEmergencyStop: () => Promise<void>;
  resetEmergencyStop: () => Promise<void>;
  resolveCameraStreamUrl: (fallbackPlaceholderUrl: string) => string;
}

export function createSimulatedAdapter(): HardwareAdapter {
  return {
    mode: 'simulated',
    async sendDriveCommand() {
      // No-op in demonstration mode — local simulation state handles kinematics.
    },
    async sendEmergencyStop() {
      // No-op in demonstration mode — local interlock state latches immediately.
    },
    async resetEmergencyStop() {
      // No-op in demonstration mode.
    },
    resolveCameraStreamUrl(fallbackPlaceholderUrl: string) {
      return fallbackPlaceholderUrl;
    },
  };
}

export function extractTelemetryFrame(rover: RoverState): HardwareTelemetryFrame {
  return {
    esp32: rover.sensorsOnline.esp32,
    rs485: rover.sensorsOnline.rs485,
    camera: rover.cameraConnected ? 'connected' : 'offline',
    distanceM: rover.distanceM,
    speedMs: rover.actualSpeedMs,
    pitchDeg: rover.imu.pitchDeg,
    rollDeg: rover.imu.rollDeg,
    yawDeg: rover.imu.yawDeg,
    leftEncoderTicks: rover.encoder.leftTicks,
    rightEncoderTicks: rover.encoder.rightTicks,
    leftRpm: rover.motor.leftRpm,
    rightRpm: rover.motor.rightRpm,
    leftCurrentA: rover.motor.leftCurrentA,
    rightCurrentA: rover.motor.rightCurrentA,
    rssiDbm: rover.rssiDbm,
    latencyMs: rover.latencyMs,
    packetLossPct: rover.packetLossPct,
  };
}
