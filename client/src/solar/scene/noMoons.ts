import { Vector4 } from 'three';

/** Room for the four shadow casters moonShadows.glsl reads; Planet fills it in every frame. */
export const noMoons = () => Array.from({ length: 4 }, () => new Vector4());
