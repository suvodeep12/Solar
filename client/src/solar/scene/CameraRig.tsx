import { OrbitControls } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useEffect, useRef } from 'react';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { bodyById, moonById, PLANETS } from '../bodies/jpl.ts';
import { sceneBody, sceneMoonSpec, sunRadiusScene } from '../bodies/display.ts';
import { AU_UNIT, bodyPositionAt, moonPositionAt } from '../simulation/orbitMath.ts';
import { tiltedPosition } from '../simulation/axialTilt.ts';
import { useTimeStore, type TimeState } from '../simulation/timeStore.ts';
import { useUiStore, type ViewId } from '../simulation/uiStore.ts';
import { INTRO_SECONDS, introPose, turnToward } from './introShot.ts';
import { landingDirection } from './landing.ts';
import { GALACTIC_CENTER_DIR, GALACTIC_NORMAL } from './sky/galactic.ts';

const FLY_DURATION = 2;
/** Looks past Jupiter and the Sun to the Milky Way. */
const OVERVIEW_POSITION = new THREE.Vector3(13, 3.4, 5.5);
const OVERVIEW_DIST = OVERVIEW_POSITION.length();
/** Camera distance in body radii: the disc fills ~60% of the screen height. */
const CLOSE_UP_RADII = 3.7;
/** Ringed planets need room for the rings; moons keep some sky around them. */
const RINGED_RADII = 5.6;
const MOON_RADII = 6;
/** Closer than this, the near plane (0.02) would cut into the smallest moons. */
const MIN_VIEW_DISTANCE = 0.033;
/** Where the sun sits in a close-up: this far round from the camera, so the
 *  day/night line crosses the disc. */
const SUN_SIDE_ANGLE = 1;
const SUN_ANGLES: Record<string, number> = {
  jupiter: 0.6, // more from the front, so its moons' shadows stay off the edge
  saturn: 1.35, // more from the side, so its own shadow falls across the rings in view
};
/** How far from the sun a pan may go: past the planets, but the camera (140 more) stays inside the sky. */
const MAX_PAN = 170;

const EARTH_RADIUS = sceneBody(PLANETS.find((p) => p.id === 'earth')!).radiusScene;

/** Absolute camera-pose presets ("photo mode") — fly toward the galactic band,
 *  ending just inside the 3D star volume so the traversal feel is obvious. */
const VIEW_POSES: Record<ViewId, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  'galactic-band': {
    pos: GALACTIC_CENTER_DIR.clone().multiplyScalar(120).addScaledVector(GALACTIC_NORMAL, 10),
    target: GALACTIC_CENTER_DIR.clone().multiplyScalar(60),
  },
};

interface Fly {
  fromDist: number;
  toDist: number;
  /** Unit vectors from the body to the camera at takeoff and landing */
  fromDir: THREE.Vector3;
  toDir: THREE.Vector3;
  /** Wall-clock seconds when the fly started */
  t0: number;
}

interface ViewFly {
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  t0: number;
}

type TargetKind = 'star' | 'planet' | 'moon';

/** Module-level scratch — the render loop must never allocate. */
const _pos = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _zero = new THREE.Vector3();
const _north = new THREE.Vector3(0, 1, 0);
const _aim = new THREE.Vector3();
const _dir = new THREE.Vector3();

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** World position (written into `out`) + viewing distance for any selectable
 *  target (star, planet/dwarf, or moon — moons live in the parent's tilted frame). */
function resolveTarget(
  id: string,
  { days, moonDays }: Pick<TimeState, 'days' | 'moonDays'>,
  out: THREE.Vector3,
): { pos: THREE.Vector3; dist: number; kind: TargetKind } | null {
  const body = bodyById(id);
  if (body) {
    if (body.kind === 'star') {
      out.set(0, 0, 0);
      return { pos: out, dist: sunRadiusScene() * CLOSE_UP_RADII, kind: 'star' };
    }
    const scene = sceneBody(body);
    const p = bodyPositionAt(body, days);
    out.set(p.x * AU_UNIT, p.y * AU_UNIT, p.z * AU_UNIT);
    return {
      pos: out,
      dist: scene.radiusScene * (body.ring ? RINGED_RADII : CLOSE_UP_RADII),
      kind: 'planet',
    };
  }
  const ref = moonById(id);
  if (!ref) return null;
  const moonScene = sceneMoonSpec(ref.moon, ref.parent);
  const planetP = bodyPositionAt(ref.parent, days);
  const local = moonPositionAt(ref.moon, moonScene.sceneDistance, moonDays);
  const offset = tiltedPosition(local, ref.parent.axialTiltDeg);
  out.set(
    planetP.x * AU_UNIT + offset.x,
    planetP.y * AU_UNIT + offset.y,
    planetP.z * AU_UNIT + offset.z,
  );
  return { pos: out, dist: moonScene.sceneRadius * MOON_RADII, kind: 'moon' };
}

export function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const selectedId = useUiStore((s) => s.selectedId);
  const focusTick = useUiStore((s) => s.focusTick);
  const viewId = useUiStore((s) => s.viewId);
  const viewTick = useUiStore((s) => s.viewTick);
  const intro = useUiStore((s) => s.intro);
  const focus = useRef({
    pos: new THREE.Vector3(0, 0, 0),
    targetDist: OVERVIEW_DIST,
    fly: null as Fly | null,
  });
  /** An absolute camera-pose flight (VIEW presets). While active it owns
   *  both camera.position and controls.target; any selection or gesture
   *  cancels it. */
  const viewFly = useRef<ViewFly | null>(null);
  const introTime = useRef(0);
  /** False with reduced motion: the camera already starts at the overview. */
  const hasOpening = useRef(intro !== 'done');
  /** Last frame's position of the followed planet or moon. */
  const prevBody = useRef({ v: new THREE.Vector3(), active: false });
  /** Fly from the current view to a pose around the sun. */
  const flyToPose = (toPos: THREE.Vector3, toTarget: THREE.Vector3) => {
    const controls = controlsRef.current;
    if (!controls) return;
    focus.current.fly = null;
    viewFly.current = {
      fromPos: controls.object.position.clone(),
      toPos,
      fromTarget: controls.target.clone(),
      toTarget,
      t0: performance.now() / 1000,
    };
  };

  // Declared before the selection effect: a key that skips the opening and
  // selects a planet at once must end on the planet.
  useEffect(() => {
    // Also when skipped while loading, before introTime starts to run.
    if (intro === 'done' && hasOpening.current && introTime.current < INTRO_SECONDS) {
      flyToPose(OVERVIEW_POSITION, _zero);
    }
  }, [intro]);

  useEffect(() => {
    const f = focus.current;
    if (selectedId === null) {
      f.pos.set(0, 0, 0);
      f.targetDist = OVERVIEW_DIST;
      f.fly = null;
      const from = controlsRef.current?.object.position;
      // Tick 0 is the first render; a skipped opening is already flying home.
      if (focusTick > 0 && from && !viewFly.current) {
        // Back out on the camera's own side of the sun, so the path never crosses it.
        const home = new THREE.Vector3(from.x, 0, from.z).normalize();
        home.setY(OVERVIEW_POSITION.y / Math.hypot(OVERVIEW_POSITION.x, OVERVIEW_POSITION.z));
        flyToPose(home.setLength(OVERVIEW_DIST), _zero);
      }
      return;
    }
    // A selection is fresh intent: cancel any view flight.
    viewFly.current = null;
    const target = resolveTarget(selectedId, useTimeStore.getState(), _pos);
    if (!target) return;
    f.pos.copy(target.pos);
    f.targetDist = target.dist;
    const camera = controlsRef.current?.object;
    if (!camera) return;
    const fromPos = camera.position;
    const fromDir = fromPos.clone().sub(f.pos);
    const fromDist = Math.max(fromDir.length(), 1e-3);
    fromDir.normalize();
    const body = bodyById(selectedId);
    const planet = body && body.kind !== 'star' ? body : null;
    const sunAngle = SUN_ANGLES[selectedId] ?? SUN_SIDE_ANGLE;
    // Narrow windows are limited by width, so step back to keep the disc in frame.
    const aspect = camera instanceof THREE.PerspectiveCamera ? camera.aspect : 1;
    const toDist = f.targetDist / Math.min(1, aspect);
    const { moonDays } = useTimeStore.getState();
    f.fly = {
      fromDist,
      toDist,
      fromDir,
      toDir:
        target.kind === 'star'
          ? fromDir
          : landingDirection(f.pos, fromPos, sunAngle, toDist, aspect, planet, moonDays),
      t0: performance.now() / 1000,
    };
  }, [selectedId, focusTick]);

  useEffect(() => {
    const pose = viewId ? VIEW_POSES[viewId] : null;
    if (!pose) return;
    // A view is fresh intent: it replaces any body fly.
    flyToPose(pose.pos, pose.target);
  }, [viewId, viewTick]);

  useFrame(({ camera }, dt) => {
    const f = focus.current;
    const controls = controlsRef.current;

    const state = useUiStore.getState().intro;
    if (state !== 'done') {
      // Clamped so a slow first frame cannot skip part of the shot.
      if (state === 'playing') introTime.current += Math.min(dt, 0.05);
      resolveTarget('earth', useTimeStore.getState(), _pos);
      introPose(
        introTime.current,
        _pos,
        EARTH_RADIUS,
        OVERVIEW_POSITION,
        camera.position,
        _aim,
        camera.up,
      );
      controls?.target.copy(_aim);
      camera.lookAt(_aim);
      if (introTime.current >= INTRO_SECONDS) useUiStore.getState().setIntro('done');
      return;
    }

    // A VIEW flight owns both camera.position and controls.target outright —
    // skip the follow entirely so nothing re-aims at the selected body.
    const vf = viewFly.current;
    if (vf) {
      const elapsed = performance.now() / 1000 - vf.t0;
      const t = Math.min(1, elapsed / FLY_DURATION);
      const ease = easeInOut(t);
      camera.position.lerpVectors(vf.fromPos, vf.toPos, ease);
      controls?.target.lerpVectors(vf.fromTarget, vf.toTarget, ease);
      turnToward(camera.up, _north, ease); // a skipped opening is still tilted
      controls?.update();
      if (t >= 1) {
        viewFly.current = null;
        useUiStore.getState().setView(null);
      }
      return;
    }

    const target =
      selectedId !== null ? resolveTarget(selectedId, useTimeStore.getState(), _pos) : null;
    if (target) f.pos.copy(target.pos);
    if (f.fly) turnToward(camera.up, _north, 1 - Math.exp(-dt * 4));

    // Planets and moons leave a close-up within seconds: move the camera and its
    // pivot by the body's own displacement. OrbitControls keeps everything else,
    // so the user's pan, zoom and angle all stay as they left them.
    if (target && target.kind !== 'star' && !f.fly && prevBody.current.active) {
      _delta.copy(f.pos).sub(prevBody.current.v);
      if (_delta.lengthSq() > 1e-14) {
        camera.position.add(_delta);
        controls?.target.add(_delta);
      }
    }
    prevBody.current.active = target !== null && target.kind !== 'star';
    if (prevBody.current.active) {
      prevBody.current.v.copy(f.pos);
    }

    if (controls) {
      if (f.fly) {
        const elapsed = performance.now() / 1000 - f.fly.t0;
        const t = Math.min(1, elapsed / FLY_DURATION);
        const ease = easeInOut(t);
        // Geometric: the body grows steadily instead of rushing up at the end.
        const dist = f.fly.fromDist * Math.pow(f.fly.toDist / f.fly.fromDist, ease);
        turnToward(_dir.copy(f.fly.fromDir), f.fly.toDir, ease);
        camera.position.copy(f.pos).addScaledVector(_dir, dist);
        controls.target.copy(f.pos);
        if (t >= 1) f.fly = null;
      }
      // Clamp only the free overview; a followed body may sit further out.
      if (!target && controls.target.length() > MAX_PAN) {
        _delta.copy(controls.target).setLength(MAX_PAN).sub(controls.target);
        controls.target.add(_delta);
        camera.position.add(_delta);
      }
      controls.update();
    }
  });

  // Close enough to fill the screen, never inside the body.
  const subject = selectedId
    ? resolveTarget(selectedId, { days: 0, moonDays: 0 }, new THREE.Vector3())
    : null;
  const minDistance = subject ? Math.max(subject.dist * 0.4, MIN_VIEW_DISTANCE) : 1.2;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.12}
      minDistance={minDistance}
      maxDistance={140}
      onStart={() => {
        focus.current.fly = null;
        viewFly.current = null;
        useUiStore.getState().setView(null);
      }}
    />
  );
}
