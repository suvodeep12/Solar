import { useEffect } from 'react';
import { useUiStore } from '../simulation/uiStore.ts';
import { useNasaTexture } from '../textures/nasa.ts';

/** Start anyway if Earth's photos are this slow; stand-in textures cover for them. */
const LOAD_TIMEOUT_MS = 8_000;

/**
 * Title and skip handling for the opening shot (the camera work is in
 * CameraRig). Black until Earth's photos are ready; any click, key or scroll
 * skips. pointer-events-none so that first input also reaches the scene.
 */
export function Intro() {
  const intro = useUiStore((s) => s.intro);
  const setIntro = useUiStore((s) => s.setIntro);
  const day = useNasaTexture('earth', true);
  const night = useNasaTexture('earth_night', true);
  const clouds = useNasaTexture('earth_clouds', true);
  const ready = Boolean(day && night && clouds);

  useEffect(() => {
    if (intro !== 'loading') return;
    const timer = window.setTimeout(() => setIntro('playing'), ready ? 0 : LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [intro, ready, setIntro]);

  useEffect(() => {
    if (intro === 'done') return;
    const skip = () => setIntro('done');
    const events = ['pointerdown', 'keydown', 'wheel'] as const;
    events.forEach((name) => window.addEventListener(name, skip));
    return () => events.forEach((name) => window.removeEventListener(name, skip));
  }, [intro, setIntro]);

  return (
    <div className="intro" data-state={intro}>
      <div className="intro-title">
        <h1>Solar System</h1>
        <p>Drag to look around. Select a planet to visit it.</p>
      </div>
    </div>
  );
}
