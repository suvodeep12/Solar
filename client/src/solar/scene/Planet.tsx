import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { BodySpec } from '../bodies/jpl.ts';
import { moonId } from '../bodies/jpl.ts';
import type { SceneMoonSpec } from '../bodies/display.ts';
import { sceneBody } from '../bodies/display.ts';
import {
  AU_UNIT,
  bodyPositionAt,
  moonPositionAt,
  visibleSpinStep,
} from '../simulation/orbitMath.ts';
import { tiltAngleRad, tiltedPosition } from '../simulation/axialTilt.ts';
import { useTimeStore } from '../simulation/timeStore.ts';
import { useUiStore } from '../simulation/uiStore.ts';
import { useBodyTexture, useMoonTexture, useNasaTexture } from '../textures/nasa.ts';
import { Atmosphere, type AtmosphereProps } from './effects/Atmosphere.tsx';
import { EarthMaterial } from './EarthMaterial.tsx';
import { RingMaterial, SurfaceMaterial, type Ring } from './PlanetMaterials.tsx';
import { applyLabelOpacity, introReveal, isBehind, labelOpacity, visitedSystem } from './focus.ts';

const TAU = Math.PI * 2;

/** Turns India and the Middle East to the night side for the opening shot. */
const EARTH_START_SPIN = -1.3;

/** Scratch vector for world-position reads inside useFrame (no per-frame alloc) */
const WORLD_POS = new THREE.Vector3();
const PLANET_POS = new THREE.Vector3();

/** Air per planet or moon: Earth clear and blue, Venus thick, Mars dusty with its real blue dusk. */
const ATMOSPHERES: Record<string, Omit<AtmosphereProps, 'radius'>> = {
  earth: { color: '#3f8cff', duskColor: '#ffa866', intensity: 0.95, height: 0.012 },
  venus: { color: '#ffe0b0', duskColor: '#ff9a4a', intensity: 0.7, height: 0.014 },
  mars: { color: '#d9a07a', duskColor: '#7fa8d8', intensity: 0.4, height: 0.012 },
  jupiter: { color: '#e8c9a4', duskColor: '#c98a5a', intensity: 0.22, height: 0.006 },
  saturn: { color: '#f2d9a2', duskColor: '#c99a5c', intensity: 0.28, height: 0.007 },
  saturn_titan: { color: '#e8a050', duskColor: '#d87838', intensity: 0.7, height: 0.03 },
  uranus: { color: '#b4f0f2', duskColor: '#6fb6d6', intensity: 0.4, height: 0.009 },
  neptune: { color: '#8fb8ff', duskColor: '#4f7fe0', intensity: 0.45, height: 0.009 },
  pluto: { color: '#7fb0f0', duskColor: '#5f8fe0', intensity: 0.22, height: 0.012 }, // real blue haze
};

/** Saturn's ice is slightly tan, Uranus's rings are gray. */
const RING_TINTS: Record<string, string> = { saturn: '#fff0dc', uranus: '#c9d6de' };

function Moon({
  parent,
  moon,
  planetRadius,
}: {
  parent: BodySpec;
  moon: SceneMoonSpec;
  planetRadius: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const visited = useUiStore((s) => visitedSystem(s.selectedId) === parent.id);
  const texture = useMoonTexture(moon.name.toLowerCase(), visited);
  const id = moonId(parent.id, moon.name);
  const atmosphere = ATMOSPHERES[id];

  useFrame(({ camera, size }) => {
    const { moonDays } = useTimeStore.getState();
    const pos = moonPositionAt(moon, moon.sceneDistance, moonDays);
    groupRef.current?.position.set(pos.x, pos.y, pos.z);
    const at = tiltedPosition(pos, parent.axialTiltDeg);
    if (meshRef.current) {
      // Tidally locked: spin with the orbit, backwards for retrograde moons. The half turn
      // points the middle of the map (longitude 0) at the planet.
      meshRef.current.rotation.y =
        Math.PI + ((moon.retrograde ? -1 : 1) * moonDays * TAU) / moon.periodDays;
      // The planet is the one thing that can put a moon in shadow.
      const r = moon.sceneRadius;
      const { uMoons } = (meshRef.current.material as THREE.ShaderMaterial).uniforms;
      uMoons.value[0].set(-at.x / r, -at.y / r, -at.z / r, planetRadius / r);
    }

    const label = labelRef.current;
    if (label) {
      groupRef.current?.getWorldPosition(WORLD_POS);
      PLANET_POS.set(WORLD_POS.x - at.x, WORLD_POS.y - at.y, WORLD_POS.z - at.z);
      const d = camera.position.distanceTo(WORLD_POS);
      const selected = useUiStore.getState().selectedId;
      const hidden = isBehind(WORLD_POS, camera.position, PLANET_POS, planetRadius);
      applyLabelOpacity(
        label,
        hidden
          ? 0
          : labelOpacity(id, parent.id, selected, d) * introReveal(camera.position.length()),
      );
      // Below the moon, not on it: its radius on screen (50 degree view) plus a gap.
      const below = (moon.sceneRadius / d) * size.height * 1.07 + 14;
      label.style.transform = `translateY(${below}px)`;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh
        ref={meshRef}
        name={id}
        onClick={(e) => {
          e.stopPropagation();
          useUiStore.getState().select(id);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          useUiStore.getState().select(id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <sphereGeometry args={[moon.sceneRadius, 64, 48]} />
        <SurfaceMaterial id={id} map={texture} />
      </mesh>
      {atmosphere && <Atmosphere radius={moon.sceneRadius} {...atmosphere} />}
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          useUiStore.getState().select(id);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          useUiStore.getState().select(id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <sphereGeometry args={[moon.sceneRadius * 3, 16, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Html center zIndexRange={[40, 0]} className="pointer-events-none">
        <div
          ref={labelRef}
          onClick={(e) => {
            e.stopPropagation();
            useUiStore.getState().select(id);
          }}
          className="pointer-events-auto cursor-pointer select-none text-xs text-white/60 transition-colors hover:text-white [text-shadow:0_0_6px_rgba(0,0,0,0.9)]"
        >
          {moon.name}
        </div>
      </Html>
    </group>
  );
}

export const Planet = memo(function Planet({ spec }: { spec: BodySpec }) {
  const scene = sceneBody(spec);
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const lastDays = useRef(0);
  const labelRef = useRef<HTMLDivElement>(null);
  const textureMode = useUiStore((s) => s.textureMode);
  const visited = useUiStore((s) => visitedSystem(s.selectedId) === spec.id);
  const texture = useBodyTexture(spec.id);
  const ringMap = useBodyTexture(spec.ring?.texture ?? 'saturn_ring');
  const cloudMap = useBodyTexture('earth_clouds');
  const nightTexture = useNasaTexture('earth_night', textureMode === 'nasa' && spec.id === 'earth');
  const atmosphere = ATMOSPHERES[spec.id];
  const tiltRad = tiltAngleRad(spec.axialTiltDeg);

  const ring = useMemo<Ring | null>(
    () =>
      spec.ring
        ? {
            map: ringMap,
            inner: spec.ring.innerKm / spec.radiusKm,
            outer: spec.ring.outerKm / spec.radiusKm,
            opacity: spec.ring.opacity ?? 1,
          }
        : null,
    [spec, ringMap],
  );

  useFrame(({ camera }, dt) => {
    const { days, moonDays } = useTimeStore.getState();
    const pos = bodyPositionAt(spec, days);
    const group = groupRef.current;
    if (group) {
      group.position.set(pos.x * AU_UNIT, pos.y * AU_UNIT, pos.z * AU_UNIT);
      // abs: retrograde bodies are already flipped by their > 90° axial tilt.
      const turn = ((days - lastDays.current) * 24 * TAU) / Math.abs(spec.rotationPeriodHours);
      lastDays.current = days;
      if (meshRef.current) {
        meshRef.current.rotation.y += visibleSpinStep(turn, dt);
        const { uMoons } = (meshRef.current.material as THREE.ShaderMaterial).uniforms;
        scene.moons.forEach((moon, i) => {
          const at = tiltedPosition(
            moonPositionAt(moon, moon.sceneDistance / scene.radiusScene, moonDays),
            spec.axialTiltDeg,
          );
          uMoons.value[i].set(at.x, at.y, at.z, moon.sceneRadius / scene.radiusScene);
        });
      }
      const label = labelRef.current;
      if (label) {
        const d = camera.position.distanceTo(group.position);
        const selected = useUiStore.getState().selectedId;
        applyLabelOpacity(
          label,
          labelOpacity(spec.id, null, selected, d) * introReveal(camera.position.length()),
        );
      }
    }
  });

  return (
    <group ref={groupRef}>
      {/* A bigger target for clicks from afar. Up close it would cover the moons. */}
      {!visited && (
        <mesh
          onClick={(e) => {
            e.stopPropagation();
            useUiStore.getState().select(spec.id);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            useUiStore.getState().select(spec.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <sphereGeometry args={[Math.max(0.3, scene.radiusScene * 2), 16, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* Tilted body frame: the rotation axis, clouds, rings, and moon
          orbits all share the body's equatorial plane. */}
      <group rotation-z={tiltRad}>
        <mesh
          ref={meshRef}
          rotation-y={spec.id === 'earth' ? EARTH_START_SPIN : 0}
          onClick={(e) => {
            e.stopPropagation();
            useUiStore.getState().select(spec.id);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            useUiStore.getState().select(spec.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <sphereGeometry args={[scene.radiusScene, 128, 96]} />
          {spec.id === 'earth' ? (
            <EarthMaterial day={texture} night={nightTexture} clouds={cloudMap} />
          ) : (
            <SurfaceMaterial id={spec.id} map={texture} ring={ring} />
          )}
        </mesh>

        {atmosphere && <Atmosphere radius={scene.radiusScene} {...atmosphere} />}

        {ring && scene.ringInnerScene !== undefined && (
          // After the air (2), or its glow shows through the rings.
          <mesh rotation-x={-Math.PI / 2} renderOrder={3}>
            <ringGeometry args={[scene.ringInnerScene, scene.ringOuterScene, 256]} />
            <RingMaterial ring={ring} radius={scene.radiusScene} tint={RING_TINTS[spec.id]} />
          </mesh>
        )}

        {scene.moons.map((m) => (
          <Moon key={m.name} parent={spec} moon={m} planetRadius={scene.radiusScene} />
        ))}
      </group>

      <Html center zIndexRange={[40, 0]} className="pointer-events-none">
        <div
          ref={labelRef}
          onClick={(e) => {
            e.stopPropagation();
            useUiStore.getState().select(spec.id);
          }}
          className="pointer-events-auto cursor-pointer select-none text-xs text-white/80 transition-colors hover:text-white [text-shadow:0_0_6px_rgba(0,0,0,0.9)]"
        >
          {spec.name}
        </div>
      </Html>
    </group>
  );
});
