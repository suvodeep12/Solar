uniform float uTime;
/** 1 = seen from a planet: the same surface, a little brighter. 0 = the subject: full detail. */
uniform float uGlare;
/** Active spots: direction from the center, and size. */
uniform vec4 uSpots[SPOTS];
/** x = heat of each spot, y = how far its wave has traveled. */
uniform vec2 uPower[SPOTS];
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vToCamera;

vec3 turnAround(vec3 v, vec3 axis, float angle) {
  return mix(axis * dot(axis, v), v, cos(angle)) + cross(axis, v) * sin(angle);
}

void main() {
  float facing = clamp(dot(normalize(vNormalW), normalize(vToCamera)), 0.0, 1.0);
  vec3 p = normalize(vLocal);
  float px = length(fwidth(vLocal));

  // Pressure winds the gas around an active spot into a swirl; it unwinds as the spot cools.
  // North and south turn opposite ways.
  vec3 wound = p;
  float region = 0.0;
  float wave = 0.0;
  float fray = (noise3(p * 34.0 + uTime * 0.1) - 0.5) * 0.9; // or every spot would be a circle
  for (int i = 0; i < SPOTS; i++) {
    vec3 spot = uSpots[i].xyz;
    float size = uSpots[i].w;
    float power = uPower[i].x;
    float away = distance(p, spot);
    float hold = max(1.0 - away * away / (0.2 * size * size), 0.0);
    if (hold > 0.0) wound = turnAround(wound, spot, sign(spot.y) * power * hold * hold * 1.5);
    float near = 1.0 - away / (0.24 * size * (0.4 + 0.6 * power));
    region = max(region, smoothstep(0.1, 0.9, near + fray) * step(-0.35, near) * power);
    float travel = uPower[i].y;
    float ring = (away - travel * 0.9 * size) / (0.07 * size);
    wave = max(wave, exp(-ring * ring) * smoothstep(0.0, 0.15, travel) * (1.0 - travel));
  }
  // The closer to bursting, the harder a spot throbs.
  region = min(region * mix(1.0, 0.75 + 0.5 * noise3(vec3(uTime * 1.6, p.xy * 2.0)), region) * 1.4, 1.2);

  // Slow large currents bend the threads; small eddies fray them.
  vec3 current = vec3(fbm(wound * 2.4 + uTime * 0.03), fbm(wound * 2.4 + 7.7), fbm(wound * 2.4 + 15.1 - uTime * 0.025));
  vec3 q = wound + (current - 0.47) * 0.26;
  vec3 eddy = vec3(noise3(q * 9.0 + uTime * 0.13), noise3(q * 9.0 + 31.0), noise3(q * 9.0 + 63.0 - uTime * 0.1)) - 0.5;
  float coarse = threads(q * 13.0 + eddy * 1.5, px * 13.0);
  float fine = threads(q * 44.0 + eddy * 3.0 + uTime * 0.12, px * 44.0);
  float heat = 0.05 + 0.62 * coarse * coarse + 0.34 * fine * fine + 0.5 * (current.x - 0.47);

  // Filaments: long ropes of cooler gas that hang in front of the disc.
  float rope = 1.0 - abs(fbm(q * 3.6 + 40.0) * 2.0 - 0.98);
  float filament = smoothstep(0.8, 0.96, rope) * smoothstep(0.5, 0.66, noise3(p * 2.6 + 21.0));
  heat *= 1.0 - 0.72 * filament * (1.0 - region);

  // Active spots run white-hot around small dark sunspots.
  heat += region * (0.08 + 0.85 * coarse);
  heat += wave * (0.1 + 0.7 * coarse); // threads light up as the wave passes
  float hole = smoothstep(0.3, 0.6, region) * smoothstep(0.6, 0.76, noise3(wound * 55.0 + eddy * 0.5));
  heat = mix(heat, 0.13, hole * 0.95);

  // From far away the disc dazzles instead of showing patches.
  heat += 0.15 * smoothstep(0.012, 0.04, px);
  // The rim looks through more hot gas, so it glows and melts into the corona.
  heat = heat * mix(0.72, 1.0, sqrt(facing)) + pow(1.0 - facing, 3.0) * 0.3;

  heat += 0.12 * uGlare;

  // Ember, red, orange, gold, white: a wide range, or the whole disc turns one flat orange.
  vec3 color = mix(vec3(0.06, 0.004, 0.0), vec3(0.62, 0.07, 0.004), smoothstep(0.02, 0.26, heat));
  color = mix(color, vec3(1.25, 0.36, 0.03), smoothstep(0.2, 0.5, heat));
  color = mix(color, vec3(2.1, 1.02, 0.2), smoothstep(0.46, 0.82, heat));
  color = mix(color, vec3(4.6, 3.5, 2.0), smoothstep(0.8, 1.35, heat));

  gl_FragColor = vec4(color, 1.0);
}
