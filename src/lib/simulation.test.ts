import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_NODES,
  INITIAL_ROVER_STATE,
  INITIAL_SEGMENTS,
  INITIAL_SESSIONS,
  INITIAL_DEFECTS,
  INITIAL_SNAPSHOTS,
} from '../data/demoData';
import {
  applyEmergencyStop,
  applyJunctionDecision,
  clampSpeed,
  computeMotorTargets,
  formatDuration,
  getRoverSchematicPosition,
  resetEmergencyStop,
  stepRoverSimulation,
} from './simulation';
import { formatDefectsCsv, formatSessionJson, formatSummaryText } from './reports';

test('clampSpeed restricts speed within safe station bounds', () => {
  assert.equal(clampSpeed(0.8, 0.45), 0.45);
  assert.equal(clampSpeed(-0.2, 0.45), 0);
  assert.equal(clampSpeed(0.236, 0.45), 0.24);
});

test('computeMotorTargets produces differential RPMs for turning and stops on e-stop', () => {
  const fwd = computeMotorTargets('forward', 0.2, 0.3456, false);
  assert.ok(fwd.leftRpm > 0 && fwd.rightRpm === fwd.leftRpm);
  assert.equal(fwd.linearSpeedMs, 0.2);

  const left = computeMotorTargets('left', 0.2, 0.3456, false);
  assert.ok(left.leftRpm < 0 && left.rightRpm > 0);
  assert.equal(left.linearSpeedMs, 0);

  const estop = computeMotorTargets('forward', 0.2, 0.3456, true);
  assert.equal(estop.leftRpm, 0);
  assert.equal(estop.rightRpm, 0);
  assert.equal(estop.linearSpeedMs, 0);
});

test('emergency stop immediately zeroes motors and prevents movement until reset', () => {
  const moving = {
    ...INITIAL_ROVER_STATE,
    direction: 'forward' as const,
    targetSpeedMs: 0.3,
  };
  const stopped = applyEmergencyStop(moving);
  assert.equal(stopped.eStopActive, true);
  assert.equal(stopped.direction, 'stopped');
  assert.equal(stopped.motor.leftState, 'estop');
  assert.equal(stopped.motor.rightState, 'estop');
  assert.equal(stopped.actualSpeedMs, 0);

  const afterTick = stepRoverSimulation(stopped, 1.0, 5);
  assert.equal(afterTick.distanceM, stopped.distanceM);
  assert.equal(afterTick.motor.leftRpm, 0);

  const recovered = resetEmergencyStop(afterTick);
  assert.equal(recovered.eStopActive, false);
  assert.equal(recovered.motor.leftState, 'idle');
  assert.equal(recovered.sessionStatus, 'active');
});

test('stepRoverSimulation advances distance and encoder ticks while moving forward', () => {
  const moving = {
    ...INITIAL_ROVER_STATE,
    direction: 'forward' as const,
    targetSpeedMs: 0.25,
    distanceM: 40.0,
  };
  const next = stepRoverSimulation(moving, 1.0, 2);
  assert.equal(next.distanceM, 40.25);
  assert.ok(next.encoder.leftTicks > moving.encoder.leftTicks);
  assert.ok(next.encoder.rightTicks > moving.encoder.rightTicks);
  assert.equal(next.motor.leftState, 'active');
});

test('applyJunctionDecision updates node decision and downstream segment status', () => {
  const res = applyJunctionDecision(
    INITIAL_NODES,
    INITIAL_SEGMENTS,
    'J-02',
    'enter-branch',
    'Inspecting lateral service branch first.',
  );
  const j2 = res.nodes.find((n) => n.id === 'J-02');
  const branch = res.segments.find((s) => s.id === 'SEG-B2');
  assert.equal(j2?.decision, 'enter-branch');
  assert.equal(j2?.flagged, false);
  assert.equal(branch?.status, 'active');

  const deferred = applyJunctionDecision(res.nodes, res.segments, 'J-02', 'mark-later');
  assert.equal(deferred.nodes.find((n) => n.id === 'J-02')?.flagged, true);
  assert.equal(deferred.segments.find((s) => s.id === 'SEG-B2')?.status, 'deferred');
});

test('getRoverSchematicPosition interpolates linearly along main pipe', () => {
  const mid = getRoverSchematicPosition(12.0, INITIAL_NODES);
  // N-00 (x=80, d=0) to J-01 (x=270, d=24) -> midpoint x=175
  assert.equal(mid.x, 175);
  assert.equal(mid.y, 230);
});

test('formatDuration produces mm:ss and hh:mm:ss', () => {
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(3661), '01:01:01');
});

test('report exporters mark demonstration data and escape fields properly', () => {
  const session = INITIAL_SESSIONS[0];
  const defects = INITIAL_DEFECTS.filter((d) => d.sessionId === session.id);
  const snaps = INITIAL_SNAPSHOTS.filter((s) => s.sessionId === session.id);

  const csv = formatDefectsCsv(session, defects);
  assert.ok(csv.includes('Simulated Demonstration'));
  assert.ok(csv.includes('DEF-105'));

  const json = JSON.parse(formatSessionJson(session, defects, snaps));
  assert.equal(json.dataClassification, 'SIMULATED_DEMONSTRATION_DATA');
  assert.equal(json.defects.length, defects.length);

  const txt = formatSummaryText(session, defects, snaps);
  assert.ok(txt.includes('NEELKAVACH PIPELINE INSPECTION REPORT'));
  assert.ok(txt.includes('Simulated Demonstration Data'));
});
