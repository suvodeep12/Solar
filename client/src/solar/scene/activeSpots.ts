import * as THREE from 'three';

/** How many places can be active at once; most of them are building up or cooling. */
export const SPOTS = 14;

/** Uniforms for the Sun's surface shader, updated in place by `moveSpots`. */
export const spots = Array.from({ length: SPOTS }, () => new THREE.Vector4());
export const powers = Array.from({ length: SPOTS }, () => new THREE.Vector2());

const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Move every eruption to where it is at this moment. Over 14 to 26 seconds a
 * random place heats up, bursts, sends out a wave and cools; the next one
 * starts elsewhere.
 * `spots`: xyz = direction from the Sun's center, w = size.
 * `powers`: x = heat, y = how far the wave has traveled, both 0..1.
 */
export function moveSpots(seconds: number) {
  for (let i = 0; i < SPOTS; i++) {
    const clock = seconds / (14 + 12 * hash(i + 0.5)) + hash(i + 0.7) * 50;
    const life = clock - Math.floor(clock);
    const seed = i * 31.7 + Math.floor(clock) * 3.13;
    // Even over the whole sphere: height along the axis and longitude are both uniform.
    const y = hash(seed + 0.1) * 2 - 1;
    const longitude = hash(seed + 0.2) * Math.PI * 2;
    const ring = Math.sqrt(1 - y * y);
    // Bigger ones take over the disc.
    const size = 0.18 + 0.22 * hash(seed + 0.3);
    spots[i].set(Math.cos(longitude) * ring, y, Math.sin(longitude) * ring, size);
    // The heat creeps up first, then surges.
    const release = 0.35 + 0.1 * hash(seed + 0.4);
    const surge = THREE.MathUtils.smoothstep(life, release, release + 0.12);
    const heat = 0.6 * Math.min(life / release, 1) ** 1.4 + 0.4 * surge;
    const cooling = THREE.MathUtils.smoothstep(life, 0.62, 0.98);
    const wave = THREE.MathUtils.clamp((life - release - 0.04) / 0.4, 0, 1);
    powers[i].set(heat * (1 - cooling), wave);
  }
}
