import { useState } from 'react';
import { ArrowRight, Clock, GitBranch, Map as MapIcon } from 'lucide-react';
import { useControl } from '../../context/ControlContext';
import { getRoverSchematicPosition } from '../../lib/simulation';
import { JunctionDecision } from '../../types/inspection';

export function CompactPipelineMap() {
  const { nodes, segments, defects, rover, activeSession, decideJunction } = useControl();
  const [selectedJunctionId, setSelectedJunctionId] = useState<string>('J-02');

  const roverPos = getRoverSchematicPosition(rover.distanceM, nodes);
  const sessionDefects = defects.filter((d) => d.sessionId === activeSession.id);
  const selectedNode = nodes.find((n) => n.id === selectedJunctionId && n.kind === 'junction');

  const getSegmentStroke = (status: string, isBranch: boolean) => {
    if (status === 'inspected') return '#172B45';
    if (status === 'active') return '#00A99D';
    if (status === 'deferred') return '#D97706';
    return isBranch ? '#94A3B8' : '#64748B';
  };

  const applyChoice = (decision: JunctionDecision) => {
    if (!selectedNode) return;
    decideJunction(selectedNode.id, decision);
  };

  return (
    <section
      aria-label="Relative pipeline map"
      className="flex-1 min-h-0 flex flex-col bg-white border border-[#CFD8E3] rounded-[10px] overflow-hidden shadow-[0_2px_8px_rgba(23,43,69,0.06)]"
    >
      {/* Navy SCADA Panel Header */}
      <div className="h-10 px-4 bg-[#172B45] text-white flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <MapIcon className="h-4 w-4 text-[#00A99D] shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="text-[12px] font-semibold tracking-[0.05em] uppercase whitespace-nowrap">
            Relative Pipeline Map
          </span>
        </div>
        <span className="text-[10.5px] text-slate-300 tabular-data whitespace-nowrap">
          {rover.activeSegmentId} · Non-GPS
        </span>
      </div>

      {/* Relative SVG Schematic */}
      <div className="flex-1 min-h-0 bg-[#F9FBFC] px-2.5 py-1.5 flex items-center justify-center overflow-hidden">
        <svg
          viewBox="25 32 910 365"
          className="w-full h-full max-h-full block"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="Relative schematic map showing rover position, pipe path, junctions, and defect markers"
        >
          <defs>
            <pattern id="nk-mini-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#E6ECF2" strokeWidth="1" />
            </pattern>
          </defs>
          <rect x="25" y="32" width="910" height="365" fill="url(#nk-mini-grid)" />

          {/* Pipe segments */}
          {segments.map((seg) => {
            const from = nodes.find((n) => n.id === seg.fromNodeId);
            const to = nodes.find((n) => n.id === seg.toNodeId);
            if (!from || !to) return null;
            const yShift = -22;
            const x1 = from.x;
            const y1 = from.y + yShift;
            const x2 = to.x;
            const y2 = to.y + yShift;
            const stroke = getSegmentStroke(seg.status, seg.isBranch);
            const midX = (x1 + x2) / 2;
            const midY = (y1 + y2) / 2;
            const isVertical = x1 === x2;

            return (
              <g key={seg.id}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={stroke}
                  strokeWidth={seg.isBranch ? 8 : 12}
                  strokeLinecap="round"
                  strokeDasharray={
                    seg.status === 'queued' || seg.status === 'deferred' ? '12 7' : undefined
                  }
                />
                <text
                  x={isVertical ? midX + 16 : midX}
                  y={isVertical ? midY + 4 : midY + 30}
                  textAnchor={isVertical ? 'start' : 'middle'}
                  className="fill-[#5A6B82] text-[15.5px] font-medium"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {seg.id}
                </text>
              </g>
            );
          })}

          {/* Defect markers (staggered across 3 heights when clustered within 9 m) */}
          {(() => {
            const sorted = [...sessionDefects].sort((a, b) => a.distanceM - b.distanceM);
            let tier = 0;
            return sorted.map((defect, idx) => {
              const prev = idx > 0 ? sorted[idx - 1] : null;
              if (prev && defect.distanceM - prev.distanceM < 9) {
                tier = (tier + 1) % 3;
              } else {
                tier = 0;
              }
              const pos = getRoverSchematicPosition(defect.distanceM, nodes);
              const lift = tier === 0 ? 52 : tier === 1 ? 88 : 124;
              const stemEnd = lift - 28;
              const fill =
                defect.severity === 'critical'
                  ? '#DC2626'
                  : defect.severity === 'moderate'
                  ? '#D97706'
                  : '#64748B';
              return (
                <g key={defect.id} transform={`translate(${pos.x}, ${pos.y - lift})`}>
                  <line x1="0" y1="8" x2="0" y2={stemEnd} stroke={fill} strokeWidth="2.2" />
                  <polygon points="0,-10 9,9 -9,9" fill={fill} stroke="#FFFFFF" strokeWidth="1.6" />
                  <text
                    x="0"
                    y="-15"
                    textAnchor="middle"
                    className="fill-[#172B45] text-[14px] font-bold"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {defect.id.replace('DEF-', 'D')}
                  </text>
                </g>
              );
            });
          })()}

          {/* Nodes & junctions */}
          {nodes.map((node) => {
            const isJunction = node.kind === 'junction';
            const isSelected = isJunction && node.id === selectedJunctionId;
            const y = node.y - 22;
            const isTop = node.y < 140;
            const isBottom = node.y > 300;
            const fill = isSelected
              ? '#00A99D'
              : node.decision === 'mark-later'
              ? '#D97706'
              : node.decision === 'undecided' && isJunction
              ? '#FFFFFF'
              : '#172B45';
            const stroke = isSelected
              ? '#008F85'
              : node.decision === 'mark-later'
              ? '#B45309'
              : '#172B45';

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${y})`}
                onClick={() => isJunction && setSelectedJunctionId(node.id)}
                style={{ cursor: isJunction ? 'pointer' : 'default' }}
              >
                {isSelected && <circle r={24} fill="#00A99D" fillOpacity={0.18} />}
                <circle r={isJunction ? 14 : 10} fill={fill} stroke={stroke} strokeWidth={3} />
                {isJunction && node.flagged && !isSelected && <circle r={5} fill="#DC2626" />}
                <text
                  x="0"
                  y={isTop ? -22 : isBottom ? 34 : 46}
                  textAnchor="middle"
                  className="fill-[#172B45] text-[16px] font-bold"
                >
                  {node.label}
                </text>
              </g>
            );
          })}

          {/* Current rover marker */}
          <g transform={`translate(${roverPos.x}, ${roverPos.y - 22})`}>
            <rect
              x="-16"
              y="-10"
              width="32"
              height="20"
              rx="4"
              fill="#00A99D"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            <polygon points="15,-7 24,0 15,7" fill="#00A99D" stroke="#FFFFFF" strokeWidth="1.5" />
          </g>
        </svg>
      </div>

      {/* Compact Junction Decision Strip + Legend */}
      <div className="px-3.5 py-2.5 bg-[#F7F9FB] border-t border-[#DCE3EC] flex flex-wrap items-center justify-between gap-2 shrink-0 text-[11px]">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-[#172B45] tabular-data mr-0.5">
            {selectedNode ? `${selectedNode.label}:` : 'Junction:'}
          </span>
          <button
            type="button"
            onClick={() => applyChoice('enter-branch')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[7px] border font-semibold cursor-pointer whitespace-nowrap transition-all duration-150 ${
              selectedNode?.decision === 'enter-branch'
                ? 'bg-[#00A99D] border-[#00A99D] text-white'
                : 'bg-white border-[#CFD8E3] text-[#172B45] hover:bg-[#EDF1F5]'
            }`}
          >
            <GitBranch className="h-3 w-3" />
            Branch
          </button>
          <button
            type="button"
            onClick={() => applyChoice('continue-forward')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[7px] border font-semibold cursor-pointer whitespace-nowrap transition-all duration-150 ${
              selectedNode?.decision === 'continue-forward'
                ? 'bg-[#172B45] border-[#172B45] text-white'
                : 'bg-white border-[#CFD8E3] text-[#172B45] hover:bg-[#EDF1F5]'
            }`}
          >
            <ArrowRight className="h-3 w-3" />
            Forward
          </button>
          <button
            type="button"
            onClick={() => applyChoice('mark-later')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[7px] border font-semibold cursor-pointer whitespace-nowrap transition-all duration-150 ${
              selectedNode?.decision === 'mark-later'
                ? 'bg-[#D97706] border-[#D97706] text-white'
                : 'bg-white border-[#CFD8E3] text-[#172B45] hover:bg-[#EDF1F5]'
            }`}
          >
            <Clock className="h-3 w-3" />
            Later
          </button>
        </div>

        <div className="flex items-center gap-3 text-[10.5px] text-[#5A6B82] tabular-data whitespace-nowrap">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 bg-[#00A99D] rounded-[2px]" aria-hidden="true" />
            Rover
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[7px] border-b-[#DC2626]" aria-hidden="true" />
            {sessionDefects.length} Defects
          </span>
        </div>
      </div>
    </section>
  );
}
