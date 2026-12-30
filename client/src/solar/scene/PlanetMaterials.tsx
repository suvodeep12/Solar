import * as THREE from 'three';
import { useMemo } from 'react';
import moonShadows from '../shaders/moonShadows.glsl?raw';
import planetFrag from '../shaders/planet.frag.glsl?raw';
import planetVert from '../shaders/planet.vert.glsl?raw';
import ringFrag from '../shaders/ring.frag.glsl?raw';
import ringVert from '../shaders/ring.vert.glsl?raw';
import { noMoons } from './noMoons.ts';

interface Surface {
  /** Brightness multiplier for the photo */
  gain: number;
  /** Terrain height in planet radii; leave out for cloud tops */
  relief?: number;
  /** 1 keeps the photo's color, 0 is gray */
  saturation?: number;
  /** 0..1 darkening toward the edge of the disc */
  limb?: number;
  /** 0..1 color lost near the day/night line; Saturn's yellow turns olive there without it */
  duskGray?: number;
  /** Color of the light left in full shadow; none if absent */
  shadowGlow?: string;
}

const DEFAULT_SURFACE: Surface = { gain: 1.2, relief: 0.004 };

const SURFACES: Record<string, Surface> = {
  mercury: { gain: 1.5, relief: 0.006 },
  venus: { gain: 1.1, limb: 0.5 },
  earth_moon: { gain: 1.2, relief: 0.004, shadowGlow: '#c8552a' }, // copper in a lunar eclipse
  mars: { gain: 1.4, relief: 0.004, saturation: 0.75 },
  jupiter: { gain: 1.15, limb: 0.6 },
  saturn: { gain: 1.25, limb: 0.6, duskGray: 1 },
  uranus: { gain: 1.15, limb: 0.7 },
  // Voyager's famous deep blue was contrast-stretched; Neptune is really paler.
  neptune: { gain: 1.7, limb: 0.7, saturation: 0.6 },
};

/** Ring edges in planet radii plus opacity; both materials must agree on it. */
export interface Ring {
  map: THREE.Texture;
  inner: number;
  outer: number;
  opacity: number;
}

const ringVector = (ring: Ring | null) =>
  ring ? new THREE.Vector3(ring.inner, ring.outer, ring.opacity) : new THREE.Vector3();

/** Sunlit surface of every moon and every planet but Earth, with the shadows that rings, moons
 *  or (on a moon) its planet cast on it. */
export function SurfaceMaterial({
  id,
  map,
  ring = null,
}: {
  id: string;
  map: THREE.Texture;
  ring?: Ring | null;
}) {
  const uniforms = useMemo(() => {
    const surface = SURFACES[id] ?? DEFAULT_SURFACE;
    return {
      uMap: { value: map },
      uGain: { value: surface.gain },
      uSaturation: { value: surface.saturation ?? 1 },
      uRelief: { value: surface.relief ?? 0 },
      uLimb: { value: surface.limb ?? 0 },
      uDuskGray: { value: surface.duskGray ?? 0 },
      uShadowGlow: { value: new THREE.Color(surface.shadowGlow ?? '#000') },
      uMoons: { value: noMoons() },
      uRingMap: { value: ring?.map ?? null },
      uRing: { value: ringVector(ring) },
    };
  }, [id, map, ring]);

  // The key rebuilds the material when a photo replaces its placeholder.
  return (
    <shaderMaterial
      key={`${map.uuid}${ring?.map.uuid ?? ''}`}
      uniforms={uniforms}
      vertexShader={planetVert}
      fragmentShader={`${moonShadows}\n${planetFrag}`}
    />
  );
}

/** Rings lit by the Sun, with the planet's shadow across them. */
export function RingMaterial({ ring, radius, tint }: { ring: Ring; radius: number; tint: string }) {
  const uniforms = useMemo(
    () => ({
      uRingMap: { value: ring.map },
      uRing: { value: ringVector(ring) },
      uRadius: { value: radius },
      uTint: { value: new THREE.Color(tint).multiplyScalar(1.7) },
    }),
    [ring, radius, tint],
  );

  return (
    <shaderMaterial
      key={ring.map.uuid}
      uniforms={uniforms}
      vertexShader={ringVert}
      fragmentShader={ringFrag}
      transparent
      side={THREE.DoubleSide}
      depthWrite={false}
    />
  );
}
