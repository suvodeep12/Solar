import { describe, expect, it } from 'vitest';
import { DWARF_PLANETS, PLANETS } from '../bodies/jpl.ts';
import { sceneBody, sunRadiusScene } from '../bodies/display.ts';

describe('display scaling', () => {
  it('keeps the Sun larger than every body', () => {
    const sun = sunRadiusScene();
    for (const spec of [...PLANETS, ...DWARF_PLANETS]) {
      expect(sceneBody(spec).radiusScene).toBeLessThan(sun);
    }
  });

  it('orders gas giants above rocky worlds', () => {
    const byId = (id: string) => sceneBody(PLANETS.find((p) => p.id === id)!);
    expect(byId('jupiter').radiusScene).toBeGreaterThan(byId('earth').radiusScene);
    expect(byId('jupiter').radiusScene).toBeGreaterThan(byId('mercury').radiusScene);
  });

  it('scales distance linearly with AU', () => {
    const earth = sceneBody(PLANETS.find((p) => p.id === 'earth')!);
    const saturn = sceneBody(PLANETS.find((p) => p.id === 'saturn')!);
    expect(saturn.distanceScene).toBeCloseTo(earth.distanceScene * 9.537, 3);
  });

  it('keeps every radius above the visibility floor', () => {
    for (const spec of [...PLANETS, ...DWARF_PLANETS]) {
      expect(sceneBody(spec).radiusScene).toBeGreaterThanOrEqual(0.06);
    }
  });

  it('keeps Saturn ring edges sane and outside the planet', () => {
    const saturn = sceneBody(PLANETS.find((p) => p.id === 'saturn')!);
    expect(saturn.ringInnerScene).toBeDefined();
    expect(saturn.ringOuterScene).toBeDefined();
    expect(saturn.ringInnerScene!).toBeGreaterThan(saturn.radiusScene);
    expect(saturn.ringOuterScene!).toBeGreaterThan(saturn.ringInnerScene!);
  });

  it('keeps every moon outside its planet and rings, and clear of the next planet', () => {
    for (const spec of [...PLANETS, ...DWARF_PLANETS]) {
      const { moons, radiusScene, ringOuterScene, distanceScene } = sceneBody(spec);
      for (const moon of moons) {
        const reach = moon.sceneDistance + moon.sceneRadius;
        expect(moon.sceneDistance - moon.sceneRadius).toBeGreaterThan(
          ringOuterScene ?? radiusScene,
        );
        for (const other of [...PLANETS, ...DWARF_PLANETS]) {
          if (other === spec) continue;
          expect(reach).toBeLessThan(Math.abs(sceneBody(other).distanceScene - distanceScene));
        }
      }
    }
  });

  it('keeps moons in their real order of distance and size', () => {
    const jupiter = sceneBody(PLANETS.find((p) => p.id === 'jupiter')!);
    const names = (by: 'sceneDistance' | 'sceneRadius') =>
      [...jupiter.moons].sort((a, b) => a[by] - b[by]).map((m) => m.name);
    expect(names('sceneDistance')).toEqual(['Io', 'Europa', 'Ganymede', 'Callisto']);
    expect(names('sceneRadius')).toEqual(['Europa', 'Io', 'Callisto', 'Ganymede']);
  });
});
