import { useEffect, useRef, useState } from 'react';
import { simDate, useTimeStore } from '../simulation/timeStore.ts';
import { ExploreMenu } from './ExploreMenu.tsx';
import { KeyboardHints } from './KeyboardHints.tsx';
import { PlanetsMenu } from './PlanetsMenu.tsx';

const SPEEDS = [0.5, 1, 7, 30, 365] as const;

const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function TimeControls() {
  const mode = useTimeStore((s) => s.mode);
  const speed = useTimeStore((s) => s.speed);
  const setSpeed = useTimeStore((s) => s.setSpeed);
  const setMode = useTimeStore((s) => s.setMode);
  const togglePaused = useTimeStore((s) => s.togglePaused);
  // Whole seconds: the HUD shows nothing finer, so skip sub-second re-renders.
  const [date, setDate] = useState(() => simDate(0).slice(0, 19));
  const frameRef = useRef(0);

  useEffect(() => {
    const update = () => {
      setDate(simDate(useTimeStore.getState().days).slice(0, 19));
      frameRef.current = requestAnimationFrame(update);
    };
    frameRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frameRef.current);
  }, []);

  const paused = mode === 'paused';
  // Seconds only mean something when time runs at its real pace.
  const clock = date.slice(11, mode === 'realtime' ? 19 : 16);

  return (
    <section aria-label="Simulation controls" className="hud-surface hud-bar">
      <div className="hud-clock">
        <button
          className="hud-button hud-icon"
          onClick={togglePaused}
          aria-label={paused ? 'Play' : 'Pause'}
          title={paused ? 'Play (Space)' : 'Pause (Space)'}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
            {paused ? <path d="M4 2.5v11l9-5.5z" /> : <path d="M3.5 2.5h3v11h-3zm6 0h3v11h-3z" />}
          </svg>
        </button>
        <time dateTime={`${date}Z`} className="hud-date">
          {dayFormat.format(new Date(`${date}Z`))}
          <span className="hud-muted">
            {' '}
            {clock}
            <span className="hud-zone"> UTC</span>
          </span>
        </time>
      </div>

      <div role="group" aria-label="Simulation speed" className="hud-speeds">
        {SPEEDS.map((s, i) => (
          <button
            key={s}
            className="hud-button"
            aria-label={`${s} days per second`}
            aria-pressed={mode === 'simulated' && speed === s}
            title={`${s} days per second (${i + 1})`}
            onClick={() => setSpeed(s)}
          >
            {s}
          </button>
        ))}
        <span className="hud-muted" aria-hidden="true">
          days/s
        </span>
        <button
          className="hud-button"
          aria-pressed={mode === 'realtime'}
          onClick={() => setMode(mode === 'realtime' ? 'simulated' : 'realtime')}
          title="Real time (R)"
        >
          Real time
        </button>
      </div>

      <div className="hud-menus">
        <PlanetsMenu />
        <ExploreMenu />
        <KeyboardHints />
      </div>
    </section>
  );
}
