import * as THREE from 'three';
import { bodyById, moonById } from '../bodies/jpl.ts';
import { AU_UNIT } from '../simulation/orbitMath.ts';
import { useUiStore } from '../simulation/uiStore.ts';

/** Camera distance where the Sun reaches full size; just inside the overview's 14.5. */
const FULL_SUN_DISTANCE = 14;

/** 0 beside Earth, 1 once the opening shot has pulled back to the whole system. */
export function introReveal(cameraToSun: number): number {
  return useUiStore.getState().intro === 'done'
    ? 1
    : THREE.MathUtils.smoothstep(cameraToSun, 4, 12);
}

/** True when the camera frames one planet or moon, so the rest should recede. */
export function isCloseUp(selectedId: string | null): boolean {
  return selectedId !== null && selectedId !== 'sun';
}

/** The planet whose system is being visited: the selection itself, or a selected moon's planet. */
export function visitedSystem(selectedId: string | null): string | null {
  return selectedId === null ? null : (moonById(selectedId)?.parent.id ?? selectedId);
}

/** Below 1, `power` lets the Sun grow only slower than the camera backs away, so it
 *  never swells on screen. */
function sunScaleAt(distance: number, power: number): number {
  return Math.min(1, Math.pow(distance / FULL_SUN_DISTANCE, power));
}

/**
 * The Sun is drawn oversized, so it shrinks for a visit to a planet. Its size changes
 * on the flight there and back, never while the user zooms.
 */
export function sunScaleFor(
  current: number,
  cameraToSun: number,
  selectedId: string | null,
  intro: boolean,
): number {
  if (selectedId === 'sun') return 1;
  const body = bodyById(visitedSystem(selectedId) ?? '');
  const visiting = !intro && body && body.kind !== 'star';
  const byCamera = sunScaleAt(cameraToSun, visiting ? 0.5 : 0.78);
  if (intro) return byCamera;
  // The camera lands on the sunlit side, nearer the Sun than the planet is: 0.7 makes
  // sure the flight there reaches the goal, leaving nothing to grow on a zoom.
  const goal = visiting ? sunScaleAt(body.distanceAu * AU_UNIT * 0.7, 0.5) : 1;
  return THREE.MathUtils.clamp(byCamera, Math.min(current, goal), Math.max(current, goal));
}

const _sight = new THREE.Line3();
const _nearest = new THREE.Vector3();

/** True when a planet of `radius` blocks the line from the camera to a moon. */
export function isBehind(
  moon: THREE.Vector3,
  camera: THREE.Vector3,
  planet: THREE.Vector3,
  radius: number,
): boolean {
  _sight.set(moon, camera).closestPointToPoint(planet, true, _nearest);
  return _nearest.distanceTo(planet) < radius;
}

/** Label strength: never on the subject itself, and moons only around their own planet. */
export function labelOpacity(
  id: string,
  parentId: string | null,
  selectedId: string | null,
  distance: number,
): number {
  if (id === selectedId) return 0;
  const fade = Math.min(1, Math.max(0, (48 - distance) / 36));
  if (parentId !== null) {
    return visitedSystem(selectedId) === parentId ? fade : 0;
  }
  if (isCloseUp(selectedId)) return fade * 0.5;
  // Overview: names mark the far planets, which are only a pixel wide. Inner
  // names go once their orbits shrink into the Sun, or they would pile up.
  const body = bodyById(id);
  if (!body || body.kind === 'star') return 1;
  return THREE.MathUtils.smoothstep((body.distanceAu * AU_UNIT) / distance, 0.02, 0.045);
}

/** Write a label's opacity; fully faded labels leave layout entirely. */
export function applyLabelOpacity(label: HTMLElement, opacity: number) {
  label.style.display = opacity > 0.01 ? '' : 'none';
  label.style.opacity = String(opacity);
}

/** Ease a material toward an opacity and hide the object once it is gone. */
export function fadeTo(
  object: THREE.Object3D,
  material: THREE.Material,
  opacity: number,
  dt: number,
) {
  material.opacity = THREE.MathUtils.damp(material.opacity, opacity, 4, dt);
  object.visible = material.opacity > 0.004;
}
