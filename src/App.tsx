/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ControlProvider, useControl } from './context/ControlContext';
import { CockpitHeader } from './components/cockpit/CockpitHeader';
import { CameraPanel } from './components/cockpit/CameraPanel';
import { RoverControlPanel } from './components/cockpit/RoverControlPanel';
import { CompactPipelineMap } from './components/cockpit/CompactPipelineMap';
import { TelemetryStrip } from './components/cockpit/TelemetryStrip';
import { MappingWorkspace } from './components/mapping/MappingWorkspace';

function SingleScreenCockpit() {
  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F1F4F7] text-[#172B45]">
      {/* 1. Compact Navy Top Header */}
      <CockpitHeader />

      {/* 2. Main Split Operator Workspace (No Sidebar, No Scrolling) */}
      <main className="flex-1 min-h-0 px-3.5 pt-3.5 pb-2.5 grid grid-cols-12 gap-3.5 overflow-hidden">
        {/* Main Left Area (~63% width -> large 16:9 camera feed fills ~45-50% of screen) */}
        <div className="col-span-8 min-h-0 h-full">
          <CameraPanel />
        </div>

        {/* Main Right Area (~37% width -> Drive Controls + Small Pipeline Map) */}
        <div className="col-span-4 min-h-0 h-full flex flex-col gap-3.5 overflow-hidden">
          <RoverControlPanel />
          <CompactPipelineMap />
        </div>
      </main>

      {/* 3. Compact 6-Cell Bottom Telemetry Strip */}
      <div className="px-3.5 pb-3.5 shrink-0">
        <TelemetryStrip />
      </div>
    </div>
  );
}

function WorkspaceRouter() {
  const { activePage } = useControl();
  if (activePage === 'pipeline-mapping') {
    return <MappingWorkspace />;
  }
  return <SingleScreenCockpit />;
}

export default function App() {
  return (
    <ControlProvider>
      <WorkspaceRouter />
    </ControlProvider>
  );
}
