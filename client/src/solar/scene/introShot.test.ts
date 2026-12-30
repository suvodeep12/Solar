import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { INTRO_SECONDS, introPose, SUNRISE_SECONDS } from './introShot.ts';

const EARTH = new THREE.Vector3(1.97, 0, 0.1);
const RADIUS = 0.06;
const OVERVIEW = new THREE.Vector3(13, 3.4, 5.5);

function poseAt(seconds: number) {
  const position = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const up = new THREE.Vector3();
  introPose(seconds, EARTH, RADIUS, OVERVIEW, position, aim, up);
  return { position, aim, up };
}

/** Angle between the sun and Earth's edge; negative while Earth hides the sun. */
function sunAboveEdge(position: THREE.Vector3): number {
  const toEarth = EARTH.clone().sub(position);
  const toSun = position.clone().negate();
  return toSun.angleTo(toEarth) - Math.asin(RADIUS / toEarth.length());
}

describe('introPose', () => {
  it('starts with the sun behind Earth and brings it into view', () => {
    expect(sunAboveEdge(poseAt(0).position)).toBeLessThan(-0.1);
    expect(sunAboveEdge(poseAt(SUNRISE_SECONDS).position)).toBeGreaterThan(0.08);
  });

  it('ends exactly at the overview, facing the sun', () => {
    const { position, aim, up } = poseAt(INTRO_SECONDS);
    expect(up.y).toBeCloseTo(1);
    expect(position.distanceTo(OVERVIEW)).toBeLessThan(1e-6);
    expect(aim.length()).toBeLessThan(1e-6);
  });

  it('never enters Earth or the sun', () => {
    for (let t = 0; t <= INTRO_SECONDS; t += 0.05) {
      const { position } = poseAt(t);
      expect(position.distanceTo(EARTH)).toBeGreaterThan(RADIUS * 1.5);
      expect(position.length()).toBeGreaterThan(1);
    }
  });
});
