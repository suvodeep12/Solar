import { useQuery } from '@tanstack/react-query';
import * as THREE from 'three';
import { useUiStore } from '../simulation/uiStore.ts';
import { getMaxAnisotropy } from './anisotropy.ts';
import { proceduralTexture } from './procedural.ts';
import sun from '../../assets/textures/2k_sun.jpg';
import mercury from '../../assets/textures/2k_mercury.jpg';
import venus from '../../assets/textures/2k_venus_atmosphere.jpg';
import earth from '../../assets/textures/2k_earth_daymap.jpg';
import mars from '../../assets/textures/2k_mars.jpg';
import jupiter from '../../assets/textures/2k_jupiter.jpg';
import saturn from '../../assets/textures/2k_saturn.jpg';
import uranus from '../../assets/textures/2k_uranus.jpg';
import neptune from '../../assets/textures/2k_neptune.jpg';
import moon from '../../assets/textures/2k_moon.jpg';
import saturnRing from '../../assets/textures/saturn_ring_alpha.png';
import earthClouds from '../../assets/textures/2k_earth_clouds.jpg';
import earthNight from '../../assets/textures/2k_earth_nightmap.jpg';

/**
 * Vendored texture maps — served same-origin, no CORS. Planet spheres: Solar
 * System Scope 2k photos (CC BY 4.0). Saturn rings: Grant Hutchison's 4k
 * Celestia ring map (public domain), since solarsystemscope.com blocks the
 * ring file. Bodies without a photo (pluto, ceres, small moons) fall back to
 * procedural textures.
 */
const TEXTURE_URLS: Record<string, string> = {
  sun,
  mercury,
  venus,
  earth,
  mars,
  jupiter,
  saturn,
  uranus,
  neptune,
  moon,
  saturn_ring: saturnRing,
  earth_clouds: earthClouds,
  earth_night: earthNight,
};

export async function fetchNasaTexture(id: string): Promise<THREE.Texture> {
  const url = TEXTURE_URLS[id];
  if (!url) throw new Error(`no NASA texture for ${id}`);
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(
      url,
      (texture) => {
        if (id === 'earth_clouds') {
          resolve(cloudAlphaTexture(texture.image));
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = getMaxAnisotropy();
        if (id === 'earth_night') texture.wrapS = THREE.RepeatWrapping; // read half a turn over
        resolve(texture);
      },
      undefined,
      reject,
    );
  });
}

/**
 * Cloud coverage alpha for a pixel of the vendored clouds photo, in 0..255.
 * The photo's gray halo is rewritten as white pixels + alpha = luminance².
 * Scaled below 1 so the brightest storm systems stay translucent — an
 * unscaled rewrite still white-washes the ocean beneath thick clouds
 * (verified live: mid-disk reads 240+ where the daymap shows ocean).
 */
export const CLOUD_ALPHA_SCALE = 0.55;

export function cloudAlpha(lum: number): number {
  return ((lum * lum) / 255) * CLOUD_ALPHA_SCALE;
}

function cloudAlphaTexture(image: HTMLImageElement | HTMLCanvasElement): THREE.CanvasTexture {
  const width = image.width;
  const height = image.height;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, width, height);
  for (let i = 0; i < data.data.length; i += 4) {
    const lum = (data.data[i] + data.data[i + 1] + data.data[i + 2]) / 3;
    const a = cloudAlpha(lum);
    data.data[i] = 255;
    data.data[i + 1] = 255;
    data.data[i + 2] = 255;
    data.data[i + 3] = a;
  }
  ctx.putImageData(data, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping; // clouds drift past the map's edge
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = getMaxAnisotropy();
  return texture;
}

/**
 * Load the NASA texture for a body when enabled; undefined while disabled or
 * pending/failed, so callers fall back to procedural textures.
 */
export function useNasaTexture(id: string, enabled: boolean): THREE.Texture | undefined {
  const { data } = useQuery({
    queryKey: ['nasa-texture', id],
    queryFn: () => fetchNasaTexture(id),
    enabled,
    staleTime: Infinity,
    retry: 0,
  });
  return data;
}

/** Dark stand-in while a photo loads. Clear, so it also works for clouds and rings. */
const PENDING = new THREE.DataTexture(new Uint8Array([20, 20, 24, 0]), 1, 1);
PENDING.needsUpdate = true;

/**
 * The texture to draw for a body in the current texture mode. Procedural maps
 * are painted only when really needed (procedural mode, or no photo): painting
 * the whole set at startup froze the page for seconds.
 */
export function useBodyTexture(id: string): THREE.Texture {
  const nasa = useUiStore((s) => s.textureMode) === 'nasa';
  const hasPhoto = id in TEXTURE_URLS;
  const { data, isPending } = useQuery({
    queryKey: ['nasa-texture', id],
    queryFn: () => fetchNasaTexture(id),
    enabled: nasa && hasPhoto,
    staleTime: Infinity,
    retry: 0,
  });
  if (nasa && hasPhoto) {
    if (data) return data;
    if (isPending) return PENDING;
  }
  return proceduralTexture(id);
}
