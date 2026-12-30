import { CSSProperties, useEffect } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
  OctagonAlert,
  RotateCcw,
  Square,
} from 'lucide-react';
import { useControl } from '../../context/ControlContext';
import { DriveDirection } from '../../types/inspection';

export function RoverControlPanel() {
  const {
    rover,
    settings,
    setDirection,
    setTargetSpeed,
    triggerEmergencyStop,
    clearEmergencyStop,
  } = useControl();

  // Keyboard shortcuts (Arrow/WASD + Space stop) for operator speed without hijacking inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (rover.eStopActive) return;

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          setDirection('forward');
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          setDirection('reverse');
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          setDirection('left');
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          setDirection('right');
          break;
        case ' ':
          e.preventDefault();
          setDirection('stopped');
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rover.eStopActive, setDirection]);

  const sliderPct = Math.max(
    0,
    Math.min(
      100,
      ((rover.targetSpeedMs - 0.05) / Math.max(0.01, settings.maxSafeSpeedMs - 0.05)) * 100,
    ),
  );

  const btnClass = (dir: DriveDirection) => {
    const active = rover.direction === dir && !rover.eStopActive;
    return `flex flex-col items-center justify-center gap-0.5 h-[52px] rounded-[8px] border text-[11px] font-semibold tracking-[0.03em] transition-all duration-150 cursor-pointer active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100 ${
      active
        ? 'bg-[#00A99D] border-[#00A99D] text-white shadow-[0_2px_6px_rgba(0,169,157,0.28)]'
        : 'bg-[#F7F9FB] border-[#CFD8E3] text-[#172B45] hover:bg-white hover:border-[#00A99D]/60 hover:text-[#008F85]'
    }`;
  };

  return (
    <section
      aria-label="Rover drive controls"
      className="bg-white border border-[#CFD8E3] rounded-[10px] overflow-hidden shadow-[0_2px_8px_rgba(23,43,69,0.06)] shrink-0"
    >
      {/* Navy SCADA Panel Header */}
      <div className="h-10 px-4 bg-[#172B45] text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Gamepad2 className="h-4 w-4 text-[#00A99D] shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="text-[12px] font-semibold tracking-[0.05em] uppercase whitespace-nowrap">
            Rover Drive Control
          </span>
        </div>
        <span className="text-[10.5px] font-medium text-amber-300 whitespace-nowrap">
          Simulated · WASD/Arrows
        </span>
      </div>

      <div className="p-3.5 space-y-3">
        {/* Drive Pad + Emergency Stop Side by Side */}
        <div className="grid grid-cols-12 gap-3.5 items-stretch">
          {/* Directional 3x3 Pad */}
          <div className="col-span-7 grid grid-cols-3 gap-2">
            <div />
            <button
              type="button"
              onClick={() => setDirection('forward')}
              disabled={rover.eStopActive}
              className={btnClass('forward')}
              aria-label="Forward"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2.2} />
              <span>FWD</span>
            </button>
            <div />

            <button
              type="button"
              onClick={() => setDirection('left')}
              disabled={rover.eStopActive}
              className={btnClass('left')}
              aria-label="Left"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2.2} />
              <span>LEFT</span>
            </button>
            <button
              type="button"
              onClick={() => setDirection('stopped')}
              disabled={rover.eStopActive}
              aria-label="Stop"
              className={`flex flex-col items-center justify-center gap-0.5 h-[52px] rounded-[8px] border text-[11px] font-semibold tracking-[0.03em] transition-all duration-150 cursor-pointer active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed ${
                rover.direction === 'stopped' && !rover.eStopActive
                  ? 'bg-[#172B45] border-[#172B45] text-white shadow-[0_2px_6px_rgba(23,43,69,0.22)]'
                  : 'bg-[#EEF2F6] border-[#CFD8E3] text-[#172B45] hover:bg-[#E2E8F0]'
              }`}
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>STOP</span>
            </button>
            <button
              type="button"
              onClick={() => setDirection('right')}
              disabled={rover.eStopActive}
              className={btnClass('right')}
              aria-label="Right"
            >
              <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
              <span>RIGHT</span>
            </button>

            <div />
            <button
              type="button"
              onClick={() => setDirection('reverse')}
              disabled={rover.eStopActive}
              className={btnClass('reverse')}
              aria-label="Reverse"
            >
              <ArrowDown className="h-4 w-4" strokeWidth={2.2} />
              <span>REV</span>
            </button>
            <div />
          </div>

          {/* Dedicated Emergency Stop Column */}
          <div className="col-span-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={triggerEmergencyStop}
              disabled={rover.eStopActive}
              className={`w-full rounded-[8px] bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.985] disabled:bg-[#991B1B] text-white border border-[#991B1B] shadow-[0_2px_6px_rgba(220,38,38,0.24)] flex flex-col items-center justify-center gap-1 px-2 text-center cursor-pointer disabled:cursor-default disabled:active:scale-100 transition-all duration-150 ${
                rover.eStopActive ? 'flex-1 min-h-[104px]' : 'flex-1 min-h-[120px]'
              }`}
            >
              <OctagonAlert className="h-7 w-7" strokeWidth={2.1} aria-hidden="true" />
              <span className="text-[12.5px] font-bold tracking-[0.06em] leading-tight">
                EMERGENCY
                <br />
                STOP
              </span>
              <span className="text-[10px] text-red-100 leading-tight font-medium">
                {rover.eStopActive ? 'INTERLOCKED' : 'Locks motors'}
              </span>
            </button>

            {rover.eStopActive && (
              <button
                type="button"
                onClick={clearEmergencyStop}
                className="w-full py-1.5 px-2.5 text-[11px] font-semibold rounded-[8px] bg-[#FEF2F2] border border-[#DC2626] text-[#991B1B] hover:bg-[#FEE2E2] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors duration-150"
              >
                <RotateCcw className="h-3 w-3" />
                Reset E-Stop
              </button>
            )}
          </div>
        </div>

        {/* Precision Speed Slider */}
        <div className="pt-2.5 border-t border-[#E3E9F0] space-y-2">
          <div className="flex items-center justify-between text-[12px]">
            <label htmlFor="cockpit-speed-slider" className="font-semibold text-[#172B45]">
              Target Speed
            </label>
            <div className="flex items-center gap-2.5 tabular-data">
              <span className="text-[#5A6B82] text-[11px] font-sans">
                Cmd:{' '}
                <strong className="text-[#172B45] capitalize font-semibold">
                  {rover.eStopActive ? 'E-Stop' : rover.direction}
                </strong>
              </span>
              <span className="text-[#008F85] font-semibold text-[13px]">
                {rover.targetSpeedMs.toFixed(2)} m/s
              </span>
            </div>
          </div>
          <input
            id="cockpit-speed-slider"
            type="range"
            min={0.05}
            max={settings.maxSafeSpeedMs}
            step={0.01}
            value={rover.targetSpeedMs}
            disabled={rover.eStopActive}
            onChange={(e) => setTargetSpeed(Number(e.target.value))}
            style={{ '--nk-slider-pct': `${sliderPct}%` } as CSSProperties}
            className="w-full nk-slider"
          />
          <div className="flex items-center justify-between text-[10.5px] text-[#5A6B82] tabular-data">
            <span>0.05 m/s</span>
            <span>
              M1: {rover.motor.leftRpm.toFixed(0)} RPM · M2: {rover.motor.rightRpm.toFixed(0)} RPM
            </span>
            <span>Max {settings.maxSafeSpeedMs.toFixed(2)} m/s</span>
          </div>
        </div>
      </div>
    </section>
  );
}
