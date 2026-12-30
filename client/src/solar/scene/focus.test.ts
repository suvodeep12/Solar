import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from '../simulation/uiStore.ts';
import { introReveal, labelOpacity, sunScaleFor } from './focus.ts';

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

describe('sunScaleFor', () => {
  it('keeps full size in the overview and when the Sun is the subject', () => {
    expect(sunScaleFor(2, null, false)).toBe(1);
    expect(sunScaleFor(2, 'sun', false)).toBe(1);
  });

  it('shrinks seen from a planet and during the opening', () => {
    expect(sunScaleFor(2, 'earth', false)).toBeLessThan(0.4);
    expect(sunScaleFor(2, null, true)).toBeLessThan(0.4);
    expect(sunScaleFor(20, null, true)).toBe(1);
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
