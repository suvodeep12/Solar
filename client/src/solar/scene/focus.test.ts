import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from '../simulation/uiStore.ts';
import { Vector3 } from 'three';
import { introReveal, isBehind, labelOpacity, sunScaleFor } from './focus.ts';

beforeEach(() => useUiStore.setState({ intro: 'done' }));

describe('labelOpacity', () => {
  it('never covers the selected body', () => {
    expect(labelOpacity('earth', null, 'earth', 1)).toBe(0);
  });

  it('names the outer planets from anywhere in the overview', () => {
    expect(labelOpacity('neptune', null, null, 60)).toBe(1);
    expect(labelOpacity('eris', null, null, 140)).toBe(1);
    expect(labelOpacity('earth', null, null, 14)).toBe(1);
  });

  it('drops inner names once they would pile up on the Sun', () => {
    expect(labelOpacity('mercury', null, null, 140)).toBe(0);
    expect(labelOpacity('earth', null, null, 140)).toBe(0);
    expect(labelOpacity('sun', null, null, 140)).toBe(1);
  });

  it('shows moons only while their own system is the subject', () => {
    expect(labelOpacity('jupiter_io', 'jupiter', null, 1)).toBe(0);
    expect(labelOpacity('jupiter_io', 'jupiter', 'earth', 1)).toBe(0);
    expect(labelOpacity('jupiter_io', 'jupiter', 'jupiter', 1)).toBe(1);
    expect(labelOpacity('jupiter_io', 'jupiter', 'jupiter_europa', 1)).toBe(1);
  });
});

describe('isBehind', () => {
  const camera = new Vector3(0, 0, 10);
  const planet = new Vector3(0, 0, 0);

  it('hides a moon only when the planet is between it and the camera', () => {
    expect(isBehind(new Vector3(0, 0, -5), camera, planet, 1)).toBe(true);
    expect(isBehind(new Vector3(0, 0, 5), camera, planet, 1)).toBe(false);
    expect(isBehind(new Vector3(4, 0, -5), camera, planet, 1)).toBe(false);
  });
});

describe('sunScaleFor', () => {
  it('keeps full size in the overview and when the Sun is the subject', () => {
    expect(sunScaleFor(1, 2, null, false)).toBe(1);
    expect(sunScaleFor(0.3, 2, 'sun', false)).toBe(1);
  });

  it('shrinks seen from a planet and during the opening', () => {
    expect(sunScaleFor(1, 2, 'earth', false)).toBeLessThan(0.4);
    expect(sunScaleFor(1, 2, null, true)).toBeLessThan(0.4);
    expect(sunScaleFor(1, 20, null, true)).toBe(1);
  });

  it('never resizes on a zoom out, wherever the visit came from', () => {
    // Camera distances on arrival, as measured in the browser.
    const arrivals = { earth: 1.78, mars: 2.7, jupiter: 8.36, saturn: 17.2 };
    for (const [id, arrival] of Object.entries(arrivals)) {
      for (const before of [0.2, 1]) {
        const visit = sunScaleFor(before, arrival, id, false);
        for (const distance of [arrival, 20, 140]) {
          expect(sunScaleFor(visit, distance, id, false)).toBe(visit);
        }
      }
    }
    const visit = sunScaleFor(1, 1.78, 'earth', false);
    expect(sunScaleFor(visit, 40, 'earth_moon', false)).toBe(visit);
  });

  it('looks smaller at every step of the way back to the whole system', () => {
    let scale = sunScaleFor(1, 2, 'earth', false);
    let apparent = scale / 2;
    for (let distance = 2.25; distance <= 14.5; distance += 0.25) {
      scale = sunScaleFor(scale, distance, null, false);
      expect(scale / distance).toBeLessThan(apparent);
      apparent = scale / distance;
    }
    expect(scale).toBe(1);
  });
});

describe('introReveal', () => {
  it('hides the system beside Earth and shows it after the pull-back', () => {
    useUiStore.setState({ intro: 'playing' });
    expect(introReveal(2)).toBe(0);
    expect(introReveal(15)).toBe(1);
    useUiStore.setState({ intro: 'done' });
    expect(introReveal(2)).toBe(1);
  });
});
