import { create } from 'zustand';
import { dateFromDays } from './orbitMath.ts';

export type TimeMode = 'paused' | 'simulated' | 'realtime';

export interface TimeState {
  /** Simulated days elapsed since J2000 epoch */
  days: number;
  /** The moons' own clock: follows `days` but never runs faster than MAX_MOON_SPEED.
   *  Set it together with `days` when jumping to a date. */
  moonDays: number;
  /** Days of sim time per wall-clock second (used in 'simulated' mode) */
  speed: number;
  mode: TimeMode;
  setSpeed: (speed: number) => void;
  setMode: (mode: TimeMode) => void;
  pause: () => void;
  resume: () => void;
  togglePaused: () => void;
  reset: () => void;
  /** Advance the simulation; called by the animation loop with dt in seconds */
  tick: (dtSeconds: number) => void;
}

const DEFAULT_SPEED = 1;
/** Days per second. Io takes 12 s per orbit here; at the default speed it took 1.8. */
const MAX_MOON_SPEED = 0.15;
/** One sim day per real second, the default "live-ish" pace */
const REALTIME_DAYS_PER_SECOND = 1 / 86_400;

export const useTimeStore = create<TimeState>((set, get) => ({
  days: 0,
  moonDays: 0,
  speed: DEFAULT_SPEED,
  mode: 'simulated',
  setSpeed: (speed) => set({ speed, mode: speed === 0 ? 'paused' : 'simulated' }),
  setMode: (mode) => set({ mode }),
  pause: () => set({ mode: 'paused' }),
  resume: () => set({ mode: 'simulated' }),
  togglePaused: () => {
    const { mode } = get();
    set({ mode: mode === 'paused' ? 'simulated' : 'paused' });
  },
  reset: () => set({ days: 0, moonDays: 0 }),
  tick: (dtSeconds) => {
    const { mode, speed, days, moonDays } = get();
    if (mode === 'paused' || dtSeconds <= 0) return;
    const daysPerSecond = mode === 'realtime' ? REALTIME_DAYS_PER_SECOND : speed;
    set({
      days: days + dtSeconds * daysPerSecond,
      moonDays: moonDays + dtSeconds * Math.min(daysPerSecond, MAX_MOON_SPEED),
    });
  },
}));

export const simDate = (days: number): string => dateFromDays(days);
