import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PLANETS } from '../bodies/jpl.ts';
import { sceneBody } from '../bodies/display.ts';
import { AU_UNIT, bodyPositionAt } from '../simulation/orbitMath.ts';
import { MOMENTS } from '../simulation/presets.ts';
import { hasMoonShadow, landingDirection, showsMoon } from './landing.ts';

const ASPECT = 16 / 9;

function visit(id: string, day: number, moonDays: number, side: 1 | -1, sunAngle = 1) {
  const planet = PLANETS.find((p) => p.id === id)!;
  const at = bodyPositionAt(planet, day);
  const pos = new Vector3(at.x, at.y, at.z).multiplyScalar(AU_UNIT);
  const across = new Vector3(0, 1, 0).cross(pos.clone().negate()).normalize();
  const camera = pos.clone().addScaledVector(across, side * 5);
  const distance = sceneBody(planet).radiusScene * 3.7;
  const direction = landingDirection(pos, camera, sunAngle, distance, ASPECT, planet, moonDays);
  return { planet, pos, across, distance, direction };
}

describe('landingDirection', () => {
  it('has a moon or its shadow in view on most visits to Jupiter', () => {
    let seen = 0;
    for (let i = 0; i < 100; i++) {
      const moonDays = i * 7.3;
      const side = i % 2 ? 1 : -1;
      const { planet, pos, direction, distance } = visit('jupiter', i * 43, moonDays, side, 0.6);
      const moon = showsMoon(planet, moonDays, direction, distance, ASPECT);
      if (moon || hasMoonShadow(planet, moonDays, pos)) seen++;
    }
    expect(seen).toBeGreaterThan(85);
  });

  it('stays on the side the camera comes from when there is no moon to show', () => {
    for (const side of [1, -1] as const) {
      const { across, direction } = visit('mars', 100, 0, side);
      expect(Math.sign(direction.dot(across))).toBe(side);
    }
  });

  it('always lands on the sunlit half', () => {
    for (let i = 0; i < 50; i++) {
      const { pos, direction } = visit('earth', i * 9, i * 1.7, 1);
      expect(direction.dot(pos.clone().negate().normalize())).toBeGreaterThan(0);
    }
  });

  it('keeps the usual angle for the Io transit, so its shadow stays off the edge', () => {
    const { days } = MOMENTS.find((m) => m.id === 'io-transit')!;
    const { pos, direction } = visit('jupiter', days, days, 1, 0.6);
    const sun = pos.clone().negate().normalize();
    expect(direction.angleTo(sun)).toBeLessThan(0.7);
  });
});
