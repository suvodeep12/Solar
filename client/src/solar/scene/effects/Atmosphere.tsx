import * as THREE from 'three';
import { useMemo } from 'react';
import atmosphereFrag from '../../shaders/atmosphere.frag.glsl?raw';
import atmosphereVert from '../../shaders/atmosphere.vert.glsl?raw';

export interface AtmosphereProps {
  /** World-unit radius of the body the shell wraps */
  radius: number;
  color: string;
  /** Color of the air along the day/night line */
  duskColor: string;
  intensity: number;
  /** How fast the air thins with height, in body radii */
  height: number;
}

/** Sunlit air around a planet: bright on the day edge, colored at dusk, dark at night. */
export function Atmosphere({ radius, color, duskColor, intensity, height }: AtmosphereProps) {
  const shell = 1 + height * 6;
  const uniforms = useMemo(
    () => ({
      uDayColor: { value: new THREE.Color(color) },
      uDuskColor: { value: new THREE.Color(duskColor) },
      uIntensity: { value: intensity },
      uHeight: { value: height },
      uShell: { value: shell },
    }),
    [color, duskColor, intensity, height, shell],
  );

  return (
    <mesh scale={radius * shell} renderOrder={2} raycast={() => null}>
      <sphereGeometry args={[1, 96, 64]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={atmosphereVert}
        fragmentShader={atmosphereFrag}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}
