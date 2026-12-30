import { describe, expect, it } from 'vitest';
import {
  bodyPositionAt,
  dateFromDays,
  eccentricAnomaly,
  eclipticPosition,
  meanAnomalyAt,
  moonPositionAt,
  orbitalPlanePosition,
  orbitPoints,
  visibleSpinStep,
  type Vec3,
} from './orbitMath.ts';
import { HALLEY } from '../bodies/comets.ts';
import { DWARF_PLANETS, PLANETS } from '../bodies/jpl.ts';
import { EARTH, MOON } from './orbitMath.fixtures.ts';

const TAU = Math.PI * 2;

/** Positive when a → b runs counterclockwise seen from the north (+y). */
const turn = (a: Vec3, b: Vec3) => a.z * b.x - a.x * b.z;

describe('eccentricAnomaly', () => {
  it('returns the mean anomaly unchanged for circular orbits', () => {
    expect(eccentricAnomaly(0, 0)).toBeCloseTo(0, 9);
    expect(eccentricAnomaly(Math.PI, 0)).toBeCloseTo(Math.PI, 9);
    expect(eccentricAnomaly(TAU * 0.3, 0)).toBeCloseTo(TAU * 0.3, 9);
  });

  it('solves the Kepler equation for eccentric orbits', () => {
    for (const e of [0.1, 0.5, 0.9]) {
      for (const m of [0.1, 1.2, 3.0, 5.0]) {
        const eAnom = eccentricAnomaly(m, e);
        expect(eAnom - e * Math.sin(eAnom)).toBeCloseTo(m, 6);
      }
    }
  });

  it('handles the perihelion singularity (M = 0)', () => {
    expect(eccentricAnomaly(0, 0.9)).toBeCloseTo(0, 6);
  });
});

describe('meanAnomalyAt', () => {
  it('wraps periods and is zero at epoch and full periods', () => {
    expect(meanAnomalyAt(365.25, 0)).toBeCloseTo(0, 9);
    expect(meanAnomalyAt(365.25, 365.25)).toBeCloseTo(0, 9);
    expect(meanAnomalyAt(365.25, 730.5)).toBeCloseTo(0, 9);
  });

  it('reaches a quarter orbit at a quarter period', () => {
    expect(meanAnomalyAt(365.25, 365.25 / 4)).toBeCloseTo(Math.PI / 2, 9);
  });

  it('accepts negative time (pre-epoch)', () => {
    expect(meanAnomalyAt(365.25, -365.25 / 4) + Math.PI / 2).toBeCloseTo(0, 9);
  });
});

describe('orbitalPlanePosition', () => {
  it('places a circular orbit on the x axis at perihelion', () => {
    const p = orbitalPlanePosition(1, 0, 0);
    expect(p.x).toBeCloseTo(1, 9);
    expect(p.z).toBeCloseTo(0, 9);
    expect(p.y).toBe(0);
  });

  it('keeps a circular orbit at constant radius', () => {
    const p = orbitalPlanePosition(1, 0, Math.PI / 2);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(1, 9);
  });

  it('satisfies r = a(1 - e cos E)', () => {
    const a = 39.48;
    const e = 0.2488;
    const m = 2.0;
    const eAnom = eccentricAnomaly(m, e);
    const p = orbitalPlanePosition(a, e, m);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(a * (1 - e * Math.cos(eAnom)), 6);
  });
});

describe('eclipticPosition', () => {
  it('crosses the ecliptic at the ascending node and peaks a quarter orbit later', () => {
    const node = 60;
    const atNode = eclipticPosition(1, 0, 30, node, (node * Math.PI) / 180);
    expect(atNode.x).toBeCloseTo(Math.cos((node * Math.PI) / 180), 9);
    expect(atNode.y).toBeCloseTo(0, 9);
    expect(atNode.z).toBeCloseTo(-Math.sin((node * Math.PI) / 180), 9);

    const top = eclipticPosition(1, 0, 30, node, ((node + 90) * Math.PI) / 180);
    expect(top.y).toBeCloseTo(0.5, 9);
    expect(Math.hypot(top.x, top.y, top.z)).toBeCloseTo(1, 9);
  });
});

describe('Halley', () => {
  it('passes perihelion ~17° north of the ecliptic and aphelion south of it', () => {
    const peri = bodyPositionAt(HALLEY, -HALLEY.epochDays!);
    const latitude = Math.asin(peri.y / Math.hypot(peri.x, peri.y, peri.z));
    expect((latitude * 180) / Math.PI).toBeCloseTo(16.5, 0);
    expect(bodyPositionAt(HALLEY, HALLEY.periodDays / 2 - HALLEY.epochDays!).y).toBeLessThan(0);
  });
});

describe('orbit direction', () => {
  it('is counterclockwise from the north for every planet, clockwise for Halley', () => {
    for (const body of [...PLANETS, ...DWARF_PLANETS]) {
      expect(turn(bodyPositionAt(body, 0), bodyPositionAt(body, 1)), body.id).toBeGreaterThan(0);
    }
    expect(turn(bodyPositionAt(HALLEY, 0), bodyPositionAt(HALLEY, 1))).toBeLessThan(0);
  });

  it('keeps every spin that turns backwards on a > 90° tilt', () => {
    for (const body of [...PLANETS, ...DWARF_PLANETS]) {
      expect(body.axialTiltDeg > 90, body.id).toBe(body.rotationPeriodHours < 0);
    }
  });
});

describe('bodyPositionAt', () => {
  it('puts Earth at perihelion (~0.98 AU) at epoch', () => {
    const p = bodyPositionAt(EARTH, 0);
    expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(1 - 0.0167, 2);
  });

  it('returns to the start after one period', () => {
    const p0 = bodyPositionAt(EARTH, 0);
    const p1 = bodyPositionAt(EARTH, EARTH.periodDays);
    expect(p0.x).toBeCloseTo(p1.x, 6);
    expect(p0.y).toBeCloseTo(p1.y, 6);
    expect(p0.z).toBeCloseTo(p1.z, 6);
  });

  it('keeps inclined orbits above the ecliptic somewhere', () => {
    const p = bodyPositionAt(EARTH, EARTH.periodDays / 4);
    const r = Math.hypot(p.x, p.y, p.z);
    expect(r).toBeGreaterThan(0.5);
    expect(r).toBeLessThan(1.5);
  });

  it('applies the epochDays mean-anomaly phase offset', () => {
    const phased = { ...EARTH, eccentricity: 0, epochDays: EARTH.periodDays / 4 };
    const p = bodyPositionAt(phased, 0);
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.z).toBeCloseTo(-1, 6);
    expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(1, 6);
  });

  it('keeps a phased orbit period-synchronized', () => {
    const phased = { ...EARTH, epochDays: EARTH.periodDays / 4 };
    const p0 = bodyPositionAt(phased, 0);
    const p1 = bodyPositionAt(phased, phased.periodDays);
    expect(p0.x).toBeCloseTo(p1.x, 6);
    expect(p0.z).toBeCloseTo(p1.z, 6);
  });
});

describe('moonPositionAt', () => {
  it('orbits at the given radius', () => {
    const radius = 0.0124 * MOON.distancePlanetRadii;
    const p = moonPositionAt(MOON, radius, 0);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(radius, 6);
  });

  it('counter-orbits for retrograde moons', () => {
    const retrograde = { ...MOON, retrograde: true };
    const radius = 0.0124 * MOON.distancePlanetRadii;
    const p0 = moonPositionAt(retrograde, radius, 0);
    const p1 = moonPositionAt(retrograde, radius, retrograde.periodDays / 4);
    expect(turn(p0, p1)).toBeLessThan(0);
    expect(turn(moonPositionAt(MOON, radius, 0), moonPositionAt(MOON, radius, 1))).toBeGreaterThan(
      0,
    );
  });
});

describe('orbitPoints', () => {
  it('produces count * 3 finite scene-space points', () => {
    const points = orbitPoints(1, 0.0167, 0, 0, 256);
    expect(points.length).toBe(256 * 3);
    for (const v of points) {
      expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('scales to scene units (2 world units per AU)', () => {
    const points = orbitPoints(1, 0, 0, 0, 256);
    expect(Math.hypot(points[0], points[1], points[2])).toBeCloseTo(2, 6);
  });

  it('starts at perihelion', () => {
    const points = orbitPoints(5.203, 0.0489, 0, 0, 256);
    const start = Math.hypot(points[0], points[1], points[2]);
    const aphelion = 5.203 * (1 + 0.0489) * 2;
    const perihelion = 5.203 * (1 - 0.0489) * 2;
    expect(Math.abs(start - perihelion)).toBeLessThan(Math.abs(start - aphelion));
  });
});

describe('dateFromDays', () => {
  it('starts at the J2000 epoch', () => {
    expect(dateFromDays(0)).toBe('2000-01-01T12:00:00.000Z');
  });

  it('advances one day per day', () => {
    expect(dateFromDays(1)).toBe('2000-01-02T12:00:00.000Z');
    // 2000 is a leap year: 365 days later is Dec 31, 366 is Jan 1 2001
    expect(dateFromDays(365)).toBe('2000-12-31T12:00:00.000Z');
    expect(dateFromDays(366)).toBe('2001-01-01T12:00:00.000Z');
  });
});

describe('visibleSpinStep', () => {
  const dt = 1 / 60;

  it('is nearly exact at real-time pace', () => {
    const turn = (2 * Math.PI * dt) / 86_400;
    expect(visibleSpinStep(turn, dt) / turn).toBeCloseTo(1, 2);
  });

  it('caps fast time and keeps direction', () => {
    expect(visibleSpinStep(100, dt)).toBeLessThanOrEqual(0.05 * dt);
    expect(visibleSpinStep(-100, dt)).toBeCloseTo(-visibleSpinStep(100, dt));
    expect(visibleSpinStep(1, 0)).toBe(0);
  });
});
