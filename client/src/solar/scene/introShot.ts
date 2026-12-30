import * as THREE from 'three';

/** Seconds: the sun clears Earth's edge, then the camera pulls back. */
export const SUNRISE_SECONDS = 7;
export const PULLBACK_SECONDS = 6;
export const INTRO_SECONDS = SUNRISE_SECONDS + PULLBACK_SECONDS;

const DEG = Math.PI / 180;
/** Camera angle above Earth's anti-sun point; the sun clears the edge near 25°. */
const ANGLE_START = 13 * DEG;
const ANGLE_END = 33 * DEG;
/** Camera distance from Earth's center, in Earth radii. */
const DIST_START = 2.0;
const DIST_END = 2.3;
/** How far above Earth's edge the camera aims. */
const AIM_ABOVE_EDGE = 4 * DEG;
/** The camera climbs along the equator, where the city lights are; this much
 *  of the climb goes north, so the horizon runs slightly diagonal. */
const LEAN = 0.35;

const _sun = new THREE.Vector3();
const _up = new THREE.Vector3();
const _offset = new THREE.Vector3();
const _out = new THREE.Vector3();
const _look = new THREE.Vector3();
const _home = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _north = new THREE.Vector3(0, 1, 0);

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Rotate unit vector `from` toward unit vector `to` by fraction `t`, in place. */
export function turnToward(from: THREE.Vector3, to: THREE.Vector3, t: number): THREE.Vector3 {
  const angle = from.angleTo(to);
  _axis.crossVectors(from, to);
  if (_axis.lengthSq() < 1e-10) _axis.set(0, 1, 0); // parallel or opposite: any axis works
  return from.applyAxisAngle(_axis.normalize(), angle * t);
}

/**
 * The opening shot `seconds` in: writes the camera position and the point it
 * looks at. Starts behind Earth's night side and ends at `overview` facing the
 * sun (the origin). `outUp` keeps Earth's edge level, then settles upright.
 */
export function introPose(
  seconds: number,
  earth: THREE.Vector3,
  earthRadius: number,
  overview: THREE.Vector3,
  outPosition: THREE.Vector3,
  outAim: THREE.Vector3,
  outUp: THREE.Vector3,
) {
  const rise = THREE.MathUtils.smoothstep(seconds, 0, SUNRISE_SECONDS);
  const pull = easeInOut(
    THREE.MathUtils.clamp((seconds - SUNRISE_SECONDS) / PULLBACK_SECONDS, 0, 1),
  );

  _sun.copy(earth).negate().normalize();
  _up.set(0, 1, 0).cross(_sun).normalize();
  _up.y += LEAN;
  _up.addScaledVector(_sun, -_up.dot(_sun)).normalize();

  const angle = THREE.MathUtils.lerp(ANGLE_START, ANGLE_END, rise);
  const distance = THREE.MathUtils.lerp(DIST_START, DIST_END, rise);
  _offset.copy(_sun).multiplyScalar(-Math.cos(angle)).addScaledVector(_up, Math.sin(angle));

  // Aim just above Earth's edge, on the side where the sun comes up.
  const aim = Math.asin(1 / distance) + AIM_ABOVE_EDGE - angle;
  _look.copy(_sun).multiplyScalar(Math.cos(aim)).addScaledVector(_up, Math.sin(aim));

  _out.copy(overview).sub(earth);
  const overviewDistance = _out.length();
  turnToward(_offset, _out.normalize(), pull);
  // Geometric, not linear: a steady-feeling zoom across two orders of magnitude.
  const near = distance * earthRadius;
  outPosition.copy(earth).addScaledVector(_offset, near * Math.pow(overviewDistance / near, pull));

  _home.copy(outPosition).negate();
  const homeDistance = _home.length();
  turnToward(_look, _home.normalize(), pull);
  outAim.copy(outPosition).addScaledVector(_look, homeDistance);
  outUp.copy(_up);
  turnToward(outUp, _north, pull);
}
