import { useState } from 'react';
import { Camera, Circle, Flag, Square, Video } from 'lucide-react';
import { CAMERA_PRESETS } from '../../data/demoData';
import { useControl } from '../../context/ControlContext';
import { formatDuration } from '../../lib/simulation';
import { SafeImage } from '../shared/SafeImage';

export function CameraPanel() {
  const {
    rover,
    snapshots,
    currentTime,
    setActivePreset,
    captureSnapshot,
    toggleRecording,
    addDefectMarker,
  } = useControl();

  const [notice, setNotice] = useState<string | null>(null);

  const activePreset =
    CAMERA_PRESETS.find((p) => p.id === rover.activePresetId) ?? CAMERA_PRESETS[0];

  const timestampOverlay = `${currentTime.toISOString().slice(0, 10)} ${currentTime
    .toISOString()
    .slice(11, 19)} UTC`;

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const handleSnapshot = () => {
    const snap = captureSnapshot();
    flashNotice(`Snapshot ${snap.id} saved (${snap.distanceM.toFixed(1)} m)`);
  };

  const handleMarkDefect = () => {
    addDefectMarker({
      distanceM: rover.distanceM,
      segmentId: rover.activeSegmentId,
      clockPosition: '12:00',
      category: 'Crack',
      severity: 'moderate',
      confidencePct: 100,
      summary: `Operator marker logged from camera view (${activePreset.label}).`,
    });
    captureSnapshot(`Defect marker — ${activePreset.label}`);
    flashNotice(`Defect marked on map at ${rover.distanceM.toFixed(1)} m`);
  };

  return (
    <section
      aria-label="Live camera preview"
      className="h-full min-h-0 flex flex-col bg-white border border-[#CFD8E3] rounded-[10px] overflow-hidden shadow-[0_2px_8px_rgba(23,43,69,0.07)]"
    >
      {/* Compact Navy Panel Header */}
      <div className="h-10 px-4 bg-[#172B45] text-white flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Video className="h-4 w-4 text-[#00A99D] shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="text-[12px] font-semibold tracking-[0.05em] uppercase whitespace-nowrap">
            Live Camera Feed
          </span>
          <span className="text-white/25" aria-hidden="true">|</span>
          <span className="text-[11.5px] text-slate-300 truncate">
            {activePreset.pipeSection}
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] tabular-data shrink-0">
          <span className="text-slate-300/90">USB CAM-01 · Placeholder</span>
          <span
            className={
              rover.isRecording
                ? 'text-red-400 font-semibold'
                : 'text-slate-300/80'
            }
          >
            {rover.isRecording ? `REC ${formatDuration(rover.recordingDurationSec)}` : 'STBY'}
          </span>
        </div>
      </div>

      {/* Dominant 16:9 Video Area (Primary Visual Focal Point) */}
      <div className="flex-1 min-h-0 bg-[#0B1524] flex items-center justify-center relative overflow-hidden">
        <div className="w-full h-full relative" data-testid="cockpit-camera-stage">
          <SafeImage
            src={activePreset.imageUrl}
            alt={`Simulated pipeline interior feed: ${activePreset.label}`}
            className="w-full h-full object-cover"
            fallbackLabel="Camera feed unavailable — check Python stream endpoint"
          />

          {/* Crisp optical alignment reticle */}
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            aria-hidden="true"
          >
            <div className="relative w-28 h-28">
              <div className="absolute inset-0 border border-white/25 rounded-full" />
              <div className="absolute inset-3 border border-[#00A99D]/20 rounded-full" />
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/15" />
              <div className="absolute top-1/2 left-0 right-0 h-px bg-white/15" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#00A99D]" />
            </div>
          </div>

          {/* Top Scrim Overlay */}
          <div className="absolute inset-x-0 top-0 px-4 py-3 bg-gradient-to-b from-[#0B1524]/85 via-[#0B1524]/35 to-transparent flex items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-2.5 text-[12px] tabular-data">
              <span className="font-semibold tracking-[0.04em]">CAM-01</span>
              <span className="text-white/40" aria-hidden="true">·</span>
              <span className="text-amber-300 font-medium">DEMO FEED</span>
              <span className="text-white/40" aria-hidden="true">·</span>
              <span className="text-slate-100">{rover.cameraFps} FPS</span>
            </div>

            {rover.isRecording ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#DC2626] text-white text-[11px] font-semibold tabular-data tracking-[0.04em] shadow-sm">
                <Circle className="h-2.5 w-2.5 fill-white text-white" aria-hidden="true" />
                <span>REC {formatDuration(rover.recordingDurationSec)}</span>
              </div>
            ) : (
              <div className="text-[11px] text-slate-200 font-medium tabular-data tracking-[0.05em]">
                STANDBY
              </div>
            )}
          </div>

          {/* Bottom Scrim Overlay: Timestamp + Distance + Orientation */}
          <div className="absolute inset-x-0 bottom-0 px-4 py-3.5 bg-gradient-to-t from-[#0B1524]/90 via-[#0B1524]/45 to-transparent flex items-end justify-between gap-4 text-white">
            <div className="tabular-data leading-tight">
              <div className="text-[11.5px] text-slate-300">{timestampOverlay}</div>
              <div className="text-[12.5px] font-medium text-white mt-0.5 font-sans">
                {activePreset.label} ·{' '}
                <span className="tabular-data text-[#4FD9CF]">{rover.activeSegmentId}</span>
              </div>
            </div>

            <div className="flex items-end gap-6 tabular-data">
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-[0.06em] text-slate-300 font-sans">
                  Tilt (P/R)
                </div>
                <div className="text-[14.5px] font-medium text-white leading-tight mt-0.5">
                  {rover.imu.pitchDeg.toFixed(1)}° / {rover.imu.rollDeg.toFixed(1)}°
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-[0.06em] text-slate-300 font-sans">
                  Distance
                </div>
                <div className="text-[26px] font-semibold text-[#4FD9CF] leading-none mt-0.5">
                  {rover.distanceM.toFixed(2)} m
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Camera Action & Placeholder Feed Switcher Bar */}
      <div className="px-3.5 py-2.5 bg-[#F7F9FB] border-t border-[#DCE3EC] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSnapshot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-[8px] bg-[#00A99D] text-white hover:bg-[#008F85] active:scale-[0.99] transition-all duration-150 whitespace-nowrap cursor-pointer shadow-[0_1px_2px_rgba(0,169,157,0.22)]"
          >
            <Camera className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Snapshot</span>
            <span className="tabular-data opacity-90">({snapshots.length})</span>
          </button>

          <button
            type="button"
            onClick={toggleRecording}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-[8px] border transition-all duration-150 whitespace-nowrap cursor-pointer ${
              rover.isRecording
                ? 'bg-[#FEF2F2] border-[#DC2626] text-[#DC2626] hover:bg-[#FEE2E2]'
                : 'bg-white border-[#CFD8E3] text-[#172B45] hover:bg-[#EDF1F5] hover:border-[#B6C3D2]'
            }`}
          >
            {rover.isRecording ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                Stop Rec
              </>
            ) : (
              <>
                <Video className="h-3.5 w-3.5" strokeWidth={2} />
                Record
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleMarkDefect}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-[8px] border border-[#CFD8E3] bg-white text-[#172B45] hover:bg-[#EDF1F5] hover:border-[#B6C3D2] transition-all duration-150 whitespace-nowrap cursor-pointer"
          >
            <Flag className="h-3.5 w-3.5 text-[#D97706]" strokeWidth={2} />
            Mark Defect
          </button>

          {notice && (
            <span className="text-[11.5px] font-medium text-[#008F85] whitespace-nowrap ml-1.5">
              {notice}
            </span>
          )}
        </div>

        {/* Demo placeholder selector */}
        <div
          className="flex items-center gap-1 p-0.5 bg-[#E6ECF2] rounded-[8px]"
          role="group"
          aria-label="Placeholder camera views"
        >
          {CAMERA_PRESETS.map((preset, idx) => {
            const selected = preset.id === rover.activePresetId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setActivePreset(preset.id)}
                title={preset.label}
                className={`px-2.5 py-1 text-[11px] font-semibold tabular-data rounded-[6px] cursor-pointer whitespace-nowrap transition-all duration-150 ${
                  selected
                    ? 'bg-[#172B45] text-white shadow-xs'
                    : 'text-[#5A6B82] hover:text-[#172B45]'
                }`}
              >
                V{idx + 1}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
