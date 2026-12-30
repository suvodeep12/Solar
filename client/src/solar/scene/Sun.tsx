import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { SUN } from '../bodies/jpl.ts';
import { sunRadiusScene } from '../bodies/display.ts';
import { visibleSpinStep } from '../simulation/orbitMath.ts';
import { useTimeStore } from '../simulation/timeStore.ts';
import { useUiStore } from '../simulation/uiStore.ts';
import coronaFrag from '../shaders/corona.frag.glsl?raw';
import coronaVert from '../shaders/corona.vert.glsl?raw';
import noise from '../shaders/noise.glsl?raw';
import sunFrag from '../shaders/sun.frag.glsl?raw';
import sunVert from '../shaders/sun.vert.glsl?raw';
import { moveSpots, powers, SPOTS, spots } from './activeSpots.ts';
import { applyLabelOpacity, introReveal, labelOpacity, sunScaleFor } from './focus.ts';

const TAU = Math.PI * 2;
const DEFINES = { SPOTS };

export function Sun() {
  const meshRef = useRef<THREE.Mesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const surfaceRef = useRef<THREE.ShaderMaterial>(null);
  const coronaRef = useRef<THREE.ShaderMaterial>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const lastDays = useRef(0);
  const surfaceUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uGlare: { value: 1 },
      uSpots: { value: spots },
      uPower: { value: powers },
    }),
    [],
  );
  const coronaUniforms = useMemo(() => ({ uTime: { value: 0 }, uGlare: { value: 1 } }), []);

  useFrame(({ camera, clock }, dt) => {
    const days = useTimeStore.getState().days;
    const { selectedId, intro } = useUiStore.getState();
    if (meshRef.current) {
      const turn = ((days - lastDays.current) * 24 * TAU) / SUN.rotationPeriodHours;
      meshRef.current.rotation.y += visibleSpinStep(turn, dt);
    }
    lastDays.current = days;
    const distance = camera.position.length();
    const group = groupRef.current;
    if (group) {
      const current = group.scale.x;
      const scale = sunScaleFor(current, distance, selectedId, intro !== 'done');
      // A speed limit, not damping: damping lags the camera, then swells once it stops.
      const step = 1.5 * dt;
      group.scale.setScalar(THREE.MathUtils.clamp(scale, current - step, current + step));
    }
    const glare = 1 - THREE.MathUtils.smoothstep(group?.scale.x ?? 1, 0.45, 1);
    for (const material of [surfaceRef.current, coronaRef.current]) {
      if (!material) continue;
      material.uniforms.uTime.value = clock.elapsedTime;
      material.uniforms.uGlare.value = glare;
    }
    moveSpots(clock.elapsedTime);
    if (labelRef.current) {
      applyLabelOpacity(
        labelRef.current,
        labelOpacity('sun', null, selectedId, distance) * introReveal(distance),
      );
    }
  });

  return (
    <group ref={groupRef}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          useUiStore.getState().select('sun');
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          useUiStore.getState().select('sun');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <sphereGeometry args={[Math.max(0.6, sunRadiusScene() * 1.5), 16, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <mesh
        ref={meshRef}
        onClick={(e) => {
          e.stopPropagation();
          useUiStore.getState().select('sun');
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          useUiStore.getState().select('sun');
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <sphereGeometry args={[sunRadiusScene(), 64, 48]} />
        <shaderMaterial
          ref={surfaceRef}
          uniforms={surfaceUniforms}
          vertexShader={sunVert}
          defines={DEFINES}
          fragmentShader={noise + sunFrag}
        />
      </mesh>
      <mesh scale={sunRadiusScene()} frustumCulled={false} raycast={() => null}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          ref={coronaRef}
          uniforms={coronaUniforms}
          vertexShader={coronaVert}
          fragmentShader={noise + coronaFrag}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <Html center zIndexRange={[40, 0]} className="pointer-events-none">
        <div
          ref={labelRef}
          onClick={(e) => {
            e.stopPropagation();
            useUiStore.getState().select('sun');
          }}
          className="pointer-events-auto cursor-pointer select-none text-xs text-white/90 transition-colors hover:text-white [text-shadow:0_0_8px_rgba(255,157,46,0.9)]"
        >
          Sun
        </div>
      </Html>
    </group>
  );
}
