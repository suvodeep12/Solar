import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { bodyById } from '../bodies/jpl.ts';
import earthFrag from '../shaders/earth.frag.glsl?raw';
import moonShadows from '../shaders/moonShadows.glsl?raw';
import planetVert from '../shaders/planet.vert.glsl?raw';
import { useTimeStore } from '../simulation/timeStore.ts';
import { noMoons } from './noMoons.ts';

/** Clouds drift 3% faster than the ground. */
const CLOUD_DRIFT = 0.03;
const TURNS_PER_DAY = 24 / (bodyById('earth')?.rotationPeriodHours ?? 24);
/** Same ceiling idea as the planet spin: fast time must not smear the clouds. */
const MAX_DRIFT_PER_SECOND = 0.0008;

interface EarthMaterialProps {
  day: THREE.Texture;
  night: THREE.Texture | undefined;
  clouds: THREE.Texture;
}

/** Earth's surface: day and night sides, ocean glint, clouds and their shadows. */
export function EarthMaterial({ day, night, clouds }: EarthMaterialProps) {
  const ref = useRef<THREE.ShaderMaterial>(null);
  const lastDays = useRef<number | null>(null);
  const uniforms = useMemo(
    () => ({
      uDay: { value: day },
      uNight: { value: night ?? null },
      uClouds: { value: clouds },
      uNightOn: { value: night ? 1 : 0 },
      uCloudShift: { value: 0 },
      uMoons: { value: noMoons() },
    }),
    [day, night, clouds],
  );

  useFrame((_, dt) => {
    const days = useTimeStore.getState().days;
    const drift = (days - (lastDays.current ?? days)) * TURNS_PER_DAY * CLOUD_DRIFT;
    lastDays.current = days;
    const max = MAX_DRIFT_PER_SECOND * dt;
    if (ref.current) {
      ref.current.uniforms.uCloudShift.value -= THREE.MathUtils.clamp(drift, -max, max);
    }
  });

  // The key rebuilds the material when a photo replaces its placeholder.
  return (
    <shaderMaterial
      key={`${day.uuid}${night?.uuid ?? ''}${clouds.uuid}`}
      ref={ref}
      uniforms={uniforms}
      vertexShader={planetVert}
      fragmentShader={`${moonShadows}\n${earthFrag}`}
    />
  );
}
