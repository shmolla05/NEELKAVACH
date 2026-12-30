import { useControl } from '../../context/ControlContext';

export function TelemetryStrip() {
  const { rover, settings } = useControl();

  const motorStateLabel = rover.eStopActive
    ? 'E-STOP LOCK'
    : rover.motor.leftState === 'active'
    ? 'ACTIVE'
    : 'IDLE';

  const motorToneClass = rover.eStopActive
    ? 'text-[#DC2626]'
    : rover.motor.leftState === 'active'
    ? 'text-[#00A99D]'
    : 'text-[#16A34A]';

  const linkWeak = rover.rssiDbm < settings.lowSignalWarningDbm;
  const horizonOffsetY = Math.max(-10, Math.min(10, rover.imu.pitchDeg * 0.9));
  const horizonRotateDeg = Math.max(-28, Math.min(28, -rover.imu.rollDeg));

  return (
    <footer
      aria-label="Live telemetry summary strip"
      className="h-[88px] bg-white border border-[#CFD8E3] rounded-[10px] shadow-[0_2px_8px_rgba(23,43,69,0.06)] grid grid-cols-6 divide-x divide-[#E3E9F0] overflow-hidden"
    >
      {/* 1. Distance Travelled */}
      <div className="px-4 py-2.5 flex flex-col justify-between min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5A6B82] truncate">
            Distance Travelled
          </span>
          <span className="text-[10.5px] tabular-data font-semibold text-[#008F85] whitespace-nowrap">
            {rover.activeSegmentId}
          </span>
        </div>
        <div className="flex items-baseline gap-1.5 tabular-data">
          <span className="text-[22px] font-semibold text-[#172B45] leading-none">
            {rover.distanceM.toFixed(2)}
          </span>
          <span className="text-[11px] text-[#5A6B82]">/ 96.0 m</span>
        </div>
        <div className="h-1.5 bg-[#E3E9F0] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#00A99D] rounded-full transition-all duration-150"
            style={{ width: `${Math.min(100, (rover.distanceM / 96) * 100)}%` }}
          />
        </div>
      </div>

      {/* 2. Rover Speed */}
      <div className="px-4 py-2.5 flex flex-col justify-between min-w-0">
        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5A6B82] truncate">
          Rover Speed
        </span>
        <div className="flex items-baseline gap-1.5 tabular-data">
          <span className="text-[22px] font-semibold text-[#172B45] leading-none">
            {rover.actualSpeedMs.toFixed(2)}
          </span>
          <span className="text-[11.5px] text-[#5A6B82]">m/s</span>
        </div>
        <div className="text-[11px] text-[#5A6B82] tabular-data truncate">
          Target {rover.targetSpeedMs.toFixed(2)} m/s ·{' '}
          <span className="capitalize font-semibold font-sans text-[#172B45]">
            {rover.eStopActive ? 'Halted' : rover.direction}
          </span>
        </div>
      </div>

      {/* 3. Motor Status */}
      <div className="px-4 py-2.5 flex flex-col justify-between min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5A6B82] truncate">
            Motor Status
          </span>
          <span className={`text-[10.5px] font-bold tracking-[0.03em] whitespace-nowrap ${motorToneClass}`}>
            {motorStateLabel}
          </span>
        </div>
        <div className="flex items-baseline justify-between text-[12.5px] tabular-data font-semibold text-[#172B45]">
          <span>L: {rover.motor.leftRpm.toFixed(0)} RPM</span>
          <span>R: {rover.motor.rightRpm.toFixed(0)} RPM</span>
        </div>
        <div className="text-[11px] text-[#5A6B82] tabular-data truncate">
          {rover.motor.leftCurrentA.toFixed(2)}A / {rover.motor.rightCurrentA.toFixed(2)}A ·{' '}
          {rover.motor.driverTempC.toFixed(1)} °C
        </div>
      </div>

      {/* 4. MPU6050 Orientation */}
      <div className="px-4 py-2.5 flex items-center gap-3 min-w-0">
        <svg
          viewBox="0 0 44 44"
          className="h-11 w-11 shrink-0"
          role="img"
          aria-label={`MPU6050 pitch ${rover.imu.pitchDeg} roll ${rover.imu.rollDeg}`}
        >
          <defs>
            <clipPath id="nk-strip-horizon">
              <circle cx="22" cy="22" r="19" />
            </clipPath>
          </defs>
          <circle cx="22" cy="22" r="21" fill="#172B45" />
          <g clipPath="url(#nk-strip-horizon)">
            <g transform={`rotate(${horizonRotateDeg} 22 22) translate(0 ${horizonOffsetY})`}>
              <rect x="-10" y="-10" width="64" height="32" fill="#E5F6F5" />
              <rect x="-10" y="22" width="64" height="32" fill="#2A4362" />
              <line x1="-10" y1="22" x2="54" y2="22" stroke="#00A99D" strokeWidth="2.2" />
            </g>
          </g>
          <line x1="12" y1="22" x2="18" y2="22" stroke="#DC2626" strokeWidth="1.9" />
          <line x1="26" y1="22" x2="32" y2="22" stroke="#DC2626" strokeWidth="1.9" />
        </svg>

        <div className="flex flex-col justify-between h-full min-w-0 flex-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5A6B82] truncate">
            MPU6050 IMU
          </span>
          <div className="text-[12.5px] tabular-data font-semibold text-[#172B45] leading-tight whitespace-nowrap">
            P {rover.imu.pitchDeg.toFixed(1)}° · R {rover.imu.rollDeg.toFixed(1)}°
          </div>
          <div className="text-[11px] tabular-data text-[#5A6B82] whitespace-nowrap">
            Yaw {rover.imu.yawDeg.toFixed(1)}° · Gz {rover.imu.gyroZ.toFixed(1)}°/s
          </div>
        </div>
      </div>

      {/* 5. Encoder Readings */}
      <div className="px-4 py-2.5 flex flex-col justify-between min-w-0">
        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5A6B82] truncate">
          Encoder Readings
        </span>
        <div className="flex items-baseline justify-between text-[12.5px] tabular-data font-semibold text-[#172B45]">
          <span>L: {rover.encoder.leftTicks.toLocaleString()}</span>
          <span>R: {rover.encoder.rightTicks.toLocaleString()}</span>
        </div>
        <div className="text-[11px] text-[#5A6B82] tabular-data truncate">
          {rover.encoder.ticksPerRev} ticks/rev · Ø
          {((rover.encoder.wheelCircumferenceM / Math.PI) * 1000).toFixed(0)} mm
        </div>
      </div>

      {/* 6. Communication Status */}
      <div className="px-4 py-2.5 flex flex-col justify-between min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5A6B82] truncate">
            Communication
          </span>
          <span
            className={`text-[10.5px] font-bold tracking-[0.03em] whitespace-nowrap ${
              linkWeak ? 'text-[#D97706]' : 'text-[#16A34A]'
            }`}
          >
            {linkWeak ? 'WEAK LINK' : 'LINK OK'}
          </span>
        </div>
        <div className="flex items-baseline justify-between text-[12.5px] tabular-data font-semibold text-[#172B45]">
          <span>{rover.rssiDbm} dBm</span>
          <span>{rover.latencyMs} ms</span>
        </div>
        <div className="text-[11px] text-[#5A6B82] tabular-data truncate">
          Loss {rover.packetLossPct.toFixed(1)}% · Batt {rover.batteryPct.toFixed(0)}% (
          {rover.batteryVoltageV.toFixed(1)}V)
        </div>
      </div>
    </footer>
  );
}
