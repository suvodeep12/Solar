import * as THREE from 'three';
import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { orbitPoints } from '../simulation/orbitMath.ts';
import { useUiStore } from '../simulation/uiStore.ts';
import type { BodySpec } from '../bodies/jpl.ts';
import { fadeTo, introReveal, isCloseUp } from './focus.ts';

export const OrbitLine = memo(function OrbitLine({ spec }: { spec: BodySpec }) {
  const lineRef = useRef<THREE.LineLoop>(null);
  const materialRef = useRef<THREE.LineBasicMaterial>(null);
  const geometry = useMemo(() => {
    const positions = orbitPoints(
      spec.distanceAu,
      spec.eccentricity,
      spec.inclinationDeg,
      spec.ascendingNodeDeg,
    );
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [spec]);

  useFrame(({ camera }, dt) => {
    if (!lineRef.current || !materialRef.current) return;
    const selected = useUiStore.getState().selectedId;
    // A body's own orbit would cut straight through its close-up.
    const strength = selected === spec.id ? 0 : isCloseUp(selected) ? 0.1 : 0.32;
    fadeTo(
      lineRef.current,
      materialRef.current,
      strength * introReveal(camera.position.length()),
      dt,
    );
  });

  return (
    <lineLoop ref={lineRef} geometry={geometry}>
      <lineBasicMaterial
        ref={materialRef}
        color="#5b6b8c"
        transparent
        opacity={0}
        depthWrite={false}
      />
    </lineLoop>
  );
});
