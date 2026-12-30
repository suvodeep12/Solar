import { useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'solar:welcome-seen';
const FADE_MS = 500;

/**
 * One-time first-load control overlay: fades out on the first pointerdown or
 * keydown (any key), remembered per browser via localStorage so returning
 * visitors are not nagged. pointer-events-none so the very first click also
 * reaches the canvas underneath.
 */
export function WelcomeOverlay() {
  const [state, setState] = useState<'shown' | 'fading' | 'hidden'>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === null ? 'shown' : 'hidden';
    } catch {
      return 'shown';
    }
  });
  const dismissed = useRef(false);

  useEffect(() => {
    if (state === 'hidden') return;
    const dismiss = () => {
      if (dismissed.current) return;
      dismissed.current = true;
      setState('fading');
      window.setTimeout(() => {
        try {
          localStorage.setItem(STORAGE_KEY, '1');
        } catch {
          // private mode / storage blocked — still hide for this session
        }
        setState('hidden');
      }, FADE_MS);
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('keydown', dismiss);
    };
    window.addEventListener('pointerdown', dismiss);
    window.addEventListener('keydown', dismiss);
    return () => {
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('keydown', dismiss);
    };
  }, [state]);

  if (state === 'hidden') return null;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/75 transition-opacity duration-500 ${
        state === 'fading' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="mx-6 max-w-sm text-center text-balance">
        <h1 className="text-3xl font-semibold text-white">Solar System</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-200">
          Real JPL orbits. Drag to look around, zoom in, and select a planet to visit it.
        </p>
        <p className="mt-6 text-sm text-slate-400">Click anywhere or press any key</p>
      </div>
    </div>
  );
}
