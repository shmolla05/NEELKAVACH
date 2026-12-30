import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Cpu,
  Map as MapIcon,
  OctagonAlert,
  PauseCircle,
  Radio,
} from 'lucide-react';
import { useControl } from '../../context/ControlContext';
import { LinkHealth } from '../../types/inspection';

function HeaderLinkCell({
  label,
  value,
  health,
  icon: Icon,
}: {
  label: string;
  value: string;
  health: LinkHealth;
  icon: typeof Cpu;
}) {
  const toneClass =
    health === 'connected'
      ? 'text-emerald-400'
      : health === 'degraded'
      ? 'text-amber-300'
      : 'text-red-400';

  return (
    <div className="flex items-center gap-2 px-3 border-l border-white/12 h-8 shrink-0">
      <Icon className={`h-3.5 w-3.5 shrink-0 ${toneClass}`} strokeWidth={2} aria-hidden="true" />
      <div className="flex flex-col leading-none">
        <span className="text-[10px] text-slate-300/85 uppercase tracking-[0.06em] font-medium">
          {label}
        </span>
        <span className={`text-[11.5px] font-semibold mt-0.5 whitespace-nowrap ${toneClass}`}>
          {value}
        </span>
      </div>
    </div>
  );
}

export function CockpitHeader() {
  const { activeSession, rover, currentTime, setActivePage } = useControl();

  const dateStr = currentTime.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = currentTime.toLocaleTimeString('en-GB', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const inspectionStatus = rover.eStopActive
    ? { label: 'E-STOP HALTED', icon: OctagonAlert, cls: 'text-red-400' }
    : rover.sessionStatus === 'paused'
    ? { label: 'PAUSED', icon: PauseCircle, cls: 'text-amber-300' }
    : { label: 'INSPECTION ACTIVE', icon: CheckCircle2, cls: 'text-[#4FD9CF]' };

  const InspectionIcon = inspectionStatus.icon;

  return (
    <header className="h-[54px] bg-[#172B45] text-white border-b border-[#102035] px-4 flex items-center justify-between gap-3 shrink-0 select-none shadow-[0_2px_6px_rgba(16,32,53,0.16)]">
      {/* Left: Brand Logo + Session + Inspection Status */}
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <svg viewBox="0 0 28 28" className="h-8 w-8 shrink-0" aria-hidden="true">
            <rect width="28" height="28" rx="7" fill="#00A99D" />
            <circle cx="14" cy="14" r="8" fill="none" stroke="#FFFFFF" strokeWidth="2.1" />
            <circle cx="14" cy="14" r="3" fill="#FFFFFF" />
            <line x1="14" y1="6" x2="14" y2="9" stroke="#FFFFFF" strokeWidth="1.6" />
            <line x1="14" y1="19" x2="14" y2="22" stroke="#FFFFFF" strokeWidth="1.6" />
            <line x1="6" y1="14" x2="9" y2="14" stroke="#FFFFFF" strokeWidth="1.6" />
            <line x1="19" y1="14" x2="22" y2="14" stroke="#FFFFFF" strokeWidth="1.6" />
          </svg>
          <div className="leading-tight">
            <div className="text-[15px] font-bold tracking-[0.07em] text-white">
              NEELKAVACH
            </div>
            <div className="text-[10.5px] text-slate-300/85 font-medium whitespace-nowrap">
              In-Pipe Inspection Station ·{' '}
              <span className="tabular-data text-slate-200">{activeSession.code}</span>
            </div>
          </div>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 pl-3.5 border-l border-white/15 h-8 whitespace-nowrap transition-colors duration-150">
          <InspectionIcon
            className={`h-4 w-4 shrink-0 ${inspectionStatus.cls}`}
            strokeWidth={2}
            aria-hidden="true"
          />
          <span
            className={`text-[11.5px] font-semibold tracking-[0.04em] ${inspectionStatus.cls}`}
          >
            {inspectionStatus.label}
          </span>
        </div>
      </div>

      {/* Right: Hardware Link Statuses + Simulated Label + Clock */}
      <div className="flex items-center gap-1 shrink-0">
        <HeaderLinkCell
          label="ESP32"
          value={rover.sensorsOnline.esp32 === 'connected' ? 'Linked (Sim)' : 'Offline'}
          health={rover.sensorsOnline.esp32}
          icon={Cpu}
        />
        <HeaderLinkCell
          label="RS485"
          value={
            rover.eStopActive
              ? 'Bus Locked'
              : rover.sensorsOnline.rs485 === 'connected'
              ? 'OK · 9600 bps'
              : 'Fault'
          }
          health={rover.eStopActive ? 'degraded' : rover.sensorsOnline.rs485}
          icon={Radio}
        />
        <HeaderLinkCell
          label="Camera"
          value={rover.cameraConnected ? `${rover.cameraFps} FPS (Demo)` : 'No Signal'}
          health={rover.cameraConnected ? 'connected' : 'offline'}
          icon={Camera}
        />

        {/* Clear Simulated Data Indicator */}
        <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 ml-2 rounded-[6px] bg-amber-400/15 border border-amber-300/35 text-amber-200 whitespace-nowrap shrink-0">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="text-[10.5px] font-semibold tracking-[0.05em]">
            SIMULATED DATA
          </span>
        </div>

        {/* Workspace Switch: Mapping Workspace */}
        <button
          type="button"
          onClick={() => setActivePage('pipeline-mapping')}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 ml-2 rounded-[6px] bg-[#00A99D] hover:bg-[#008F85] text-white text-[11.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150"
        >
          <MapIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>Mapping</span>
        </button>

        {/* Live Clock */}
        <div className="flex items-center gap-2 pl-3.5 ml-2 border-l border-white/15 h-8 text-xs whitespace-nowrap shrink-0">
          <Clock className="h-3.5 w-3.5 text-slate-300/85 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="text-slate-300/90 hidden 2xl:inline">{dateStr}</span>
          <span className="tabular-data text-[13.5px] font-semibold text-white tracking-[0.02em]">
            {timeStr}
          </span>
        </div>
      </div>
    </header>
  );
}
