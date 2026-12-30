import { DefectRecord, InspectionSession, SnapshotRecord } from '../types/inspection';

function escapeCsvCell(value: string | number | undefined): string {
  const str = value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatDefectsCsv(
  session: InspectionSession,
  defects: DefectRecord[],
): string {
  const header = [
    'Session Code',
    'Data Mode',
    'Defect ID',
    'Timestamp (UTC)',
    'Distance (m)',
    'Segment',
    'Clock Position',
    'Category',
    'Severity',
    'Confidence (%)',
    'Summary',
  ].join(',');

  const rows = defects.map((d) =>
    [
      escapeCsvCell(session.code),
      'Simulated Demonstration',
      escapeCsvCell(d.id),
      escapeCsvCell(d.timestamp),
      escapeCsvCell(d.distanceM.toFixed(1)),
      escapeCsvCell(d.segmentId),
      escapeCsvCell(d.clockPosition),
      escapeCsvCell(d.category),
      escapeCsvCell(d.severity),
      escapeCsvCell(d.confidencePct),
      escapeCsvCell(d.summary),
    ].join(','),
  );

  return [header, ...rows].join('\n');
}

export function formatSessionJson(
  session: InspectionSession,
  defects: DefectRecord[],
  snapshots: SnapshotRecord[],
): string {
  return JSON.stringify(
    {
      schema: 'neelkavach-inspection-report-v1',
      dataClassification: 'SIMULATED_DEMONSTRATION_DATA',
      exportedAt: new Date().toISOString(),
      session,
      defects,
      snapshots: snapshots.map((s) => ({
        id: s.id,
        timestamp: s.timestamp,
        distanceM: s.distanceM,
        segmentId: s.segmentId,
        label: s.label,
        source: s.source,
        notes: s.notes,
      })),
    },
    null,
    2,
  );
}

export function formatSummaryText(
  session: InspectionSession,
  defects: DefectRecord[],
  snapshots: SnapshotRecord[],
): string {
  const criticalCount = defects.filter((d) => d.severity === 'critical').length;
  const moderateCount = defects.filter((d) => d.severity === 'moderate').length;
  const lowCount = defects.filter((d) => d.severity === 'low').length;

  const lines = [
    `NEELKAVACH PIPELINE INSPECTION REPORT`,
    `Notice: Simulated Demonstration Data (Non-Hardware Telemetry)`,
    `------------------------------------------------------------`,
    `Session Code : ${session.code}`,
    `Pipeline     : ${session.lineName}`,
    `Material     : ${session.pipeMaterial} (DN${session.diameterMm})`,
    `Operator     : ${session.operator}`,
    `Started      : ${session.startedAt}`,
    `Distance     : ${session.totalDistanceM.toFixed(1)} m`,
    `Defects      : ${defects.length} (Critical: ${criticalCount}, Moderate: ${moderateCount}, Low: ${lowCount})`,
    `Snapshots    : ${snapshots.length}`,
    ``,
    `RECORDED DEFECTS`,
    ...defects.map(
      (d) =>
        `  [${d.severity.toUpperCase()}] ${d.id} @ ${d.distanceM.toFixed(1)} m (${d.segmentId}, ${d.clockPosition}) - ${d.category}: ${d.summary}`,
    ),
    ``,
    `OPERATOR NOTES`,
    `  ${session.notes}`,
  ];
  return lines.join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
