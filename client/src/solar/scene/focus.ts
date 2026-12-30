import * as THREE from 'three';
import { bodyById, moonById } from '../bodies/jpl.ts';
import { sunRadiusScene } from '../bodies/display.ts';
import { AU_UNIT } from '../simulation/orbitMath.ts';
import { useUiStore } from '../simulation/uiStore.ts';

/** Largest apparent Sun radius (radius / distance) while a planet is the subject. */
const SUN_APPARENT_RADIUS = 0.06;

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

/** The Sun is drawn oversized; shrink it when seen from a planet so it reads as distant. */
export function sunScaleFor(cameraToSun: number, selectedId: string | null, intro: boolean) {
  if (!intro && !isCloseUp(selectedId)) return 1;
  return Math.min(1, (cameraToSun * SUN_APPARENT_RADIUS) / sunRadiusScene());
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
    const system = selectedId === null ? null : (moonById(selectedId)?.parent.id ?? selectedId);
    return system === parentId ? fade : 0;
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
