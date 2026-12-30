import { describe, expect, it } from 'vitest';
import { moveSpots, powers, SPOTS, spots } from './activeSpots.ts';

describe('moveSpots', () => {
  it('only moves an eruption while it is dark, so nothing jumps on screen', () => {
    moveSpots(0);
    let moves = 0;
    let brightestMove = 0;
    for (let seconds = 0; seconds < 120; seconds += 1 / 60) {
      const before = spots.map((s) => s.clone());
      const heat = powers.map((p) => p.x);
      moveSpots(seconds);
      for (let i = 0; i < SPOTS; i++) {
        if (before[i].equals(spots[i])) continue;
        moves++;
        brightestMove = Math.max(brightestMove, heat[i], powers[i].x);
      }
    }
    expect(moves).toBeGreaterThan(SPOTS * 3);
    expect(brightestMove).toBeLessThan(0.02);
  });

  it('heats up for seconds before it bursts and sends out its wave', () => {
    const heatingSince = powers.map(() => NaN);
    const buildUps: number[] = [];
    for (let seconds = 0; seconds < 120; seconds += 1 / 30) {
      moveSpots(seconds);
      powers.forEach(({ x: heat, y: wave }, i) => {
        if (wave === 0 && heat < 0.02) heatingSince[i] = seconds;
        if (wave === 0 || Number.isNaN(heatingSince[i])) return;
        buildUps.push(seconds - heatingSince[i]);
        heatingSince[i] = NaN;
      });
    }
    expect(buildUps.length).toBeGreaterThan(SPOTS * 3);
    expect(Math.min(...buildUps)).toBeGreaterThan(3);
  });

  it('reaches every part of the Sun and never leaves it fully quiet', () => {
    const octants = new Set<string>();
    for (let seconds = 0; seconds < 600; seconds += 0.5) {
      moveSpots(seconds);
      expect(Math.max(...powers.map((p) => p.x))).toBeGreaterThan(0.2);
      for (const { x, y, z } of spots) octants.add([x > 0, y > 0, z > 0].join());
    }
    expect(octants.size).toBe(8);
  });
});
