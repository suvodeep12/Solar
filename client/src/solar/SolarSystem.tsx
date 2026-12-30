import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import { InfoPanel } from './hud/InfoPanel.tsx';
import { Intro } from './hud/Intro.tsx';
import { TimeControls } from './hud/TimeControls.tsx';
import { useKeyboardShortcuts } from './hud/useKeyboardShortcuts.ts';
import { SolarSystemScene } from './scene/SolarSystemScene.tsx';
import { useUiStore } from './simulation/uiStore.ts';

export function SolarSystem() {
  useKeyboardShortcuts();
  // One-way step down when the frame rate stays low: no MSAA, one render pixel
  // per CSS pixel (never fewer, that looks blurry).
  const intro = useUiStore((s) => s.intro);
  const [slow, setSlow] = useState(false);
  return (
    <div className="fixed inset-0">
      <Canvas
        camera={{ position: [13, 3.4, 5.5], fov: 50, near: 0.02, far: 600 }}
        dpr={slow ? 1 : [1, 1.5]}
        gl={{ antialias: false }} // the composer does its own MSAA
        onPointerMissed={() => {
          // Only leaves a body: in the overview it would undo the user's pan.
          const ui = useUiStore.getState();
          if (ui.selectedId !== null) ui.select(null);
        }}
      >
        <SolarSystemScene slow={slow} onSlow={() => setSlow(true)} />
      </Canvas>

      <div className="hud" inert={intro !== 'done'}>
        <InfoPanel />
        <TimeControls />
      </div>
      <Intro />
    </div>
  );
}
