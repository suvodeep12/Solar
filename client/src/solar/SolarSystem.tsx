import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import { InfoPanel } from './hud/InfoPanel.tsx';
import { TimeControls } from './hud/TimeControls.tsx';
import { WelcomeOverlay } from './hud/WelcomeOverlay.tsx';
import { useKeyboardShortcuts } from './hud/useKeyboardShortcuts.ts';
import { SolarSystemScene } from './scene/SolarSystemScene.tsx';
import { useUiStore } from './simulation/uiStore.ts';

export function SolarSystem() {
  useKeyboardShortcuts();
  // One-way step down when the frame rate stays low: no MSAA, one render pixel
  // per CSS pixel (never fewer, that looks blurry).
  const [slow, setSlow] = useState(false);
  return (
    <div className="fixed inset-0">
      <Canvas
        camera={{ position: [-14.4, 7.2, 21.6], fov: 50, near: 0.1, far: 600 }}
        dpr={slow ? 1 : [1, 1.5]}
        gl={{ antialias: false }} // the composer does its own MSAA
        onPointerMissed={() => useUiStore.getState().select(null)}
      >
        <SolarSystemScene slow={slow} onSlow={() => setSlow(true)} />
      </Canvas>

      <InfoPanel />
      <TimeControls />

      <WelcomeOverlay />
    </div>
  );
}
