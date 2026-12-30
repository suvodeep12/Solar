import * as THREE from 'three';
import type { BodySpec } from '../bodies/jpl.ts';
import { sceneBody } from '../bodies/display.ts';
import { moonPositionAt } from '../simulation/orbitMath.ts';
import { tiltAxis, tiltedPosition } from '../simulation/axialTilt.ts';
import { isBehind } from './focus.ts';

/** Sine of the camera's height above a ring plane. */
const RING_VIEW_HEIGHT = 0.34;
/** Half the height of the picture at distance 1 (50 degree view). */
const HALF_VIEW = Math.tan((25 * Math.PI) / 180);
/** Changes to the sun angle worth trying to get a moon in the picture, best looking first. */
const ANGLE_STEPS = [0, 0.2, -0.2, 0.4, -0.4];

/** Direction from a body to a camera that sees it lit from the side. `side` is 1 or -1. */
function sideLitDirection(
  body: THREE.Vector3,
  side: number,
  sunAngle: number,
  ringedTiltDeg?: number,
): THREE.Vector3 {
  const sun = body.clone().negate().normalize();
  const across = new THREE.Vector3(0, 1, 0).cross(sun).normalize();
  const direction = sun
    .clone()
    .multiplyScalar(Math.cos(sunAngle))
    .addScaledVector(across, side * Math.sin(sunAngle));
  direction.setY(direction.y + 0.22).normalize();
  if (ringedTiltDeg !== undefined) {
    // Look down on the sunlit face of the rings instead of along their edge.
    const axis = tiltAxis(ringedTiltDeg);
    const pole = new THREE.Vector3(axis.x, axis.y, axis.z);
    const height = pole.dot(sun) < 0 ? -RING_VIEW_HEIGHT : RING_VIEW_HEIGHT;
    direction.addScaledVector(pole, height - direction.dot(pole)).normalize();
  }
  return direction;
}

function moonPositions(planet: BodySpec, moonDays: number): THREE.Vector3[] {
  return sceneBody(planet).moons.map((moon) => {
    const at = tiltedPosition(
      moonPositionAt(moon, moon.sceneDistance, moonDays),
      planet.axialTiltDeg,
    );
    return new THREE.Vector3(at.x, at.y, at.z);
  });
}

const _center = new THREE.Vector3();

/** True when one of the planet's moons is casting its shadow on it. */
export function hasMoonShadow(planet: BodySpec, moonDays: number, body: THREE.Vector3): boolean {
  const { radiusScene } = sceneBody(planet);
  return moonPositions(planet, moonDays).some((pos) =>
    isBehind(pos, pos.clone().add(body), _center, radiusScene),
  );
}

/** True when a camera `distance` away in direction `toCamera` has one of the planet's moons in view. */
export function showsMoon(
  planet: BodySpec,
  moonDays: number,
  toCamera: THREE.Vector3,
  distance: number,
  aspect: number,
): boolean {
  const { radiusScene } = sceneBody(planet);
  const right = new THREE.Vector3(0, 1, 0).cross(toCamera).normalize();
  const up = toCamera.clone().cross(right);
  const camera = toCamera.clone().multiplyScalar(distance);
  return moonPositions(planet, moonDays).some((pos) => {
    const halfHeight = (distance - pos.dot(toCamera)) * HALF_VIEW;
    const x = pos.dot(right) / (halfHeight * aspect);
    return (
      halfHeight > 0 &&
      x > -0.9 &&
      x < 0.5 && // further right is under the info panel
      Math.abs(pos.dot(up)) < halfHeight * 0.8 &&
      // Clear of the planet's edge, where a small moon is easy to miss.
      !isBehind(pos, camera, _center, radiusScene * 1.25)
    );
  });
}

/**
 * Direction from a body to where a visit should end: lit from the side, near
 * where the camera already is. A planet's moons are usually out of the picture,
 * so try the other side and nearby angles until one is in view. A moon's shadow
 * on the planet is as good, and the usual angle shows it best.
 */
export function landingDirection(
  body: THREE.Vector3,
  camera: THREE.Vector3,
  sunAngle: number,
  distance: number,
  aspect: number,
  planet: BodySpec | null,
  moonDays: number,
): THREE.Vector3 {
  const ringedTilt = planet?.ring ? planet.axialTiltDeg : undefined;
  // Positive when the camera is on the side that `side = 1` lands on.
  const near = camera.z * body.x - camera.x * body.z < 0 ? -1 : 1;
  const nearest = sideLitDirection(body, near, sunAngle, ringedTilt);
  if (!planet || hasMoonShadow(planet, moonDays, body)) return nearest;
  for (const step of ANGLE_STEPS) {
    for (const side of [near, -near]) {
      const direction = sideLitDirection(body, side, sunAngle + step, ringedTilt);
      if (showsMoon(planet, moonDays, direction, distance, aspect)) return direction;
    }
  }
  return nearest;
}
