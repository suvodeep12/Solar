float hash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x),
        mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x),
        mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float fbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * noise3(p);
    p = p * 2.03 + 17.1;
    amp *= 0.5;
  }
  return sum;
}

/** Thin bright threads. Octaves finer than a pixel (size px) turn into their average instead of flickering. */
float threads(vec3 p, float px) {
  const float AVERAGE = 0.53; // measured
  float sum = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 4; i++) {
    float blur = smoothstep(0.3, 0.8, px);
    float bright = AVERAGE;
    if (blur < 1.0) {
      float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
      bright = mix(n * n, AVERAGE, blur);
    }
    sum += amp * bright;
    p = p * 2.17 + 11.3;
    px *= 2.17;
    amp *= 0.52;
  }
  return sum;
}
