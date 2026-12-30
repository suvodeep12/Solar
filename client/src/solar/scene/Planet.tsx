import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { BodySpec } from '../bodies/jpl.ts';
import { bodyById, moonId } from '../bodies/jpl.ts';
import type { SceneMoonSpec } from '../bodies/display.ts';
import { sceneBody, sunRadiusScene } from '../bodies/display.ts';
import {
  AU_UNIT,
  bodyPositionAt,
  moonPositionAt,
  visibleSpinStep,
} from '../simulation/orbitMath.ts';
import { tiltAngleRad, tiltedPosition } from '../simulation/axialTilt.ts';
import { useTimeStore } from '../simulation/timeStore.ts';
import { useUiStore } from '../simulation/uiStore.ts';
import { useBodyTexture, useNasaTexture } from '../textures/nasa.ts';
import { Atmosphere, type AtmosphereProps } from './effects/Atmosphere.tsx';
import { EarthMaterial } from './EarthMaterial.tsx';
import { RingMaterial, SurfaceMaterial, type Ring } from './PlanetMaterials.tsx';
import { applyLabelOpacity, introReveal, labelOpacity } from './focus.ts';

const TAU = Math.PI * 2;

/** Turns India and the Middle East to the night side for the opening shot. */
const EARTH_START_SPIN = -1.3;

/** Scratch vector for world-position reads inside useFrame (no per-frame alloc) */
const WORLD_POS = new THREE.Vector3();
/** Eclipse/transit scratch vectors (module-level — the render loop never allocates). */
const SUN_DIR = new THREE.Vector3();
const MOON_DIR = new THREE.Vector3();
const SPOT_POS = new THREE.Vector3();
const SPOT_FACING = new THREE.Vector3(0, 0, 1);

/** Air per body: Earth clear and blue, Venus thick, Mars dusty with its real blue dusk. */
const ATMOSPHERES: Record<string, Omit<AtmosphereProps, 'radius'>> = {
  earth: { color: '#3f8cff', duskColor: '#ffa866', intensity: 0.95, height: 0.012 },
  venus: { color: '#ffe0b0', duskColor: '#ff9a4a', intensity: 0.7, height: 0.014 },
  mars: { color: '#d9a07a', duskColor: '#7fa8d8', intensity: 0.4, height: 0.012 },
  jupiter: { color: '#e8c9a4', duskColor: '#c98a5a', intensity: 0.22, height: 0.006 },
  saturn: { color: '#f2d9a2', duskColor: '#c99a5c', intensity: 0.28, height: 0.007 },
  uranus: { color: '#b4f0f2', duskColor: '#6fb6d6', intensity: 0.4, height: 0.009 },
  neptune: { color: '#8fb8ff', duskColor: '#4f7fe0', intensity: 0.45, height: 0.009 },
  pluto: { color: '#7fb0f0', duskColor: '#5f8fe0', intensity: 0.22, height: 0.012 }, // real blue haze
};

/** Saturn's ice is slightly tan, Uranus's rings are gray. */
const RING_TINTS: Record<string, string> = { saturn: '#fff0dc', uranus: '#c9d6de' };

function Moon({
  parentId,
  moon,
  planetRadius,
}: {
  parentId: string;
  moon: SceneMoonSpec;
  planetRadius: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const spotRef = useRef<THREE.Mesh>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const texture = useBodyTexture('moon');
  const id = moonId(parentId, moon.name);
  const parent = bodyById(parentId);

  useFrame(({ camera }) => {
    const days = useTimeStore.getState().days;
    const pos = moonPositionAt(moon, moon.sceneDistance, days);
    groupRef.current?.position.set(pos.x, pos.y, pos.z);
    if (meshRef.current) {
      // Tidally locked: spin with the orbit, backwards for retrograde moons.
      meshRef.current.rotation.y = ((moon.retrograde ? -1 : 1) * days * TAU) / moon.periodDays;
    }

    // Eclipse / transit geometry, all in the parent's tilt frame (this
    // component lives inside the tilt group, so local == tilt-frame coords).
    const spot = spotRef.current;
    if (parent && parent.kind !== 'star' && spot) {
      // Sun direction in the tilt frame: the orbit is sun-centered, so the
      // sun sits at -bodyPositionAt(parent) from the planet.
      const sunP = bodyPositionAt(parent, days);
      SUN_DIR.set(-sunP.x, -sunP.y, -sunP.z);
      const planetDist = SUN_DIR.length() * AU_UNIT;
      SUN_DIR.normalize();
      const tilted = tiltedPosition(SUN_DIR, parent.axialTiltDeg);
      SUN_DIR.set(tilted.x, tilted.y, tilted.z);

      MOON_DIR.set(pos.x, pos.y, pos.z);
      MOON_DIR.normalize();
      const dot = MOON_DIR.dot(SUN_DIR);

      // Angular radii of the sun/moon/planet as seen from the parent: the
      // transit window is the moon blocking the sun's disc, the umbra window
      // the planet's shadow cone reaching the moon's orbit.
      const sunAng = Math.asin(sunRadiusScene() / planetDist);
      const moonAng = Math.asin(moon.sceneRadius / moon.sceneDistance);
      const planetAng = Math.asin(planetRadius / moon.sceneDistance);
      const umbraHalf = Math.max(0, sunAng - planetAng);

      // Transit: moon between planet and sun — its shadow spot on the day side.
      // The shadow also lands whenever the moon's offset is within the planet's disc.
      const transiting = dot > Math.cos(Math.max(sunAng + moonAng, planetAng));
      // Lunar eclipse: moon inside the planet's umbra (anti-sun side).
      const eclipsed = dot < -Math.cos(umbraHalf);

      const material = meshRef.current?.material as THREE.MeshStandardMaterial | undefined;
      if (material) {
        material.color.setScalar(eclipsed ? 0.2 : 1);
      }

      if (transiting) {
        SPOT_POS.copy(MOON_DIR).multiplyScalar(planetRadius * 1.002);
        spot.position.copy(SPOT_POS);
        spot.scale.setScalar(moon.sceneRadius); // a moon's shadow is about as wide as the moon
        // Lies flat on the surface, so it foreshortens toward the edge like a real shadow.
        spot.quaternion.setFromUnitVectors(SPOT_FACING, MOON_DIR);
        spot.visible = true;
      } else {
        spot.visible = false;
      }
    }
    const label = labelRef.current;
    if (label) {
      groupRef.current?.getWorldPosition(WORLD_POS);
      const d = camera.position.distanceTo(WORLD_POS);
      const selected = useUiStore.getState().selectedId;
      applyLabelOpacity(
        label,
        labelOpacity(id, parentId, selected, d) * introReveal(camera.position.length()),
      );
    }
  });

  return (
    <>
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
          <sphereGeometry args={[moon.sceneRadius, 32, 24]} />
          <meshStandardMaterial map={texture} roughness={1} />
        </mesh>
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
          <sphereGeometry args={[Math.max(0.15, moon.sceneRadius * 3), 16, 12]} />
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
      <mesh ref={spotRef} name={`${id}_spot`} visible={false} renderOrder={3}>
        <circleGeometry args={[1, 48]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.8} depthWrite={false} />
      </mesh>
    </>
  );
}

export const Planet = memo(function Planet({ spec }: { spec: BodySpec }) {
  const scene = sceneBody(spec);
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const lastDays = useRef(0);
  const labelRef = useRef<HTMLDivElement>(null);
  const textureMode = useUiStore((s) => s.textureMode);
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
    const days = useTimeStore.getState().days;
    const pos = bodyPositionAt(spec, days);
    const group = groupRef.current;
    if (group) {
      group.position.set(pos.x * AU_UNIT, pos.y * AU_UNIT, pos.z * AU_UNIT);
      // abs: retrograde bodies are already flipped by their > 90° axial tilt.
      const turn = ((days - lastDays.current) * 24 * TAU) / Math.abs(spec.rotationPeriodHours);
      lastDays.current = days;
      if (meshRef.current) {
        meshRef.current.rotation.y += visibleSpinStep(turn, dt);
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
          <mesh rotation-x={-Math.PI / 2}>
            <ringGeometry args={[scene.ringInnerScene, scene.ringOuterScene, 256]} />
            <RingMaterial ring={ring} radius={scene.radiusScene} tint={RING_TINTS[spec.id]} />
          </mesh>
        )}

        {scene.moons.map((m) => (
          <Moon key={m.name} parentId={spec.id} moon={m} planetRadius={scene.radiusScene} />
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
