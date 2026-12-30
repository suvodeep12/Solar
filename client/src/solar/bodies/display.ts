import type { BodySpec, MoonSpec } from './jpl.ts';
import { AU_UNIT } from '../simulation/orbitMath.ts';

/**
 * World units per km. Chosen so Jupiter lands at ~0.49 scene units;
 * small bodies sit on a visibility floor of 0.06.
 */
const KM_UNIT = 7e-6;
const MIN_RADIUS = 0.06;
/** Added to a moon's true size (in planet radii) so the smallest still show. */
const MOON_SIZE_BOOST = 0.035;

export interface SceneMoonSpec extends MoonSpec {
  sceneRadius: number;
  sceneDistance: number;
}

export interface SceneBodySpec {
  id: string;
  name: string;
  kind: BodySpec['kind'];
  distanceScene: number;
  radiusScene: number;
  ringInnerScene?: number;
  ringOuterScene?: number;
  moons: SceneMoonSpec[];
}

function planetRadiusScene(spec: BodySpec): number {
  return Math.max(MIN_RADIUS, spec.radiusKm * KM_UNIT);
}

/**
 * Planets are drawn hundreds of times too big for the space between them, so
 * true moon distances would reach past other planets. The logarithm keeps the
 * moons' order while pulling every orbit to within about 8 planet radii.
 */
export function sceneMoonSpec(moon: MoonSpec, planet: BodySpec): SceneMoonSpec {
  const planetRadius = planetRadiusScene(planet);
  return {
    ...moon,
    sceneRadius: planetRadius * (moon.radiusKm / planet.radiusKm + MOON_SIZE_BOOST),
    sceneDistance: planetRadius * (1.5 + 1.6 * Math.log(moon.distancePlanetRadii)),
  };
}

export function sceneBody(spec: BodySpec): SceneBodySpec {
  const radiusScene = planetRadiusScene(spec);
  return {
    id: spec.id,
    name: spec.name,
    kind: spec.kind,
    distanceScene: spec.distanceAu * AU_UNIT,
    radiusScene,
    ringInnerScene: spec.ring ? (spec.ring.innerKm / spec.radiusKm) * radiusScene : undefined,
    ringOuterScene: spec.ring ? (spec.ring.outerKm / spec.radiusKm) * radiusScene : undefined,
    moons: spec.moons.map((m) => sceneMoonSpec(m, spec)),
  };
}

/** Fixed visual size: a glowing star, larger than every planet, smaller than Mercury's orbit. */
export function sunRadiusScene(): number {
  return 0.55;
}
