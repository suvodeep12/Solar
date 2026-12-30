uniform sampler2D uMap;
uniform float uGain;
/** 1 keeps the photo's color, 0 is gray. */
uniform float uSaturation;
/** Height of the map's bright spots in planet radii; 0 for cloud tops. */
uniform float uRelief;
/** How strongly deep gas darkens the disc toward its edge. */
uniform float uLimb;
/** How much color drains out near the day/night line. */
uniform float uDuskGray;
/** Light still reaching ground in full shadow: a planet's air bends red light onto its moon. */
uniform vec3 uShadowGlow;
uniform sampler2D uRingMap;
/** Ring inner and outer edge in planet radii, and opacity. Outer 0 = no rings. */
uniform vec3 uRing;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vToSun;
varying vec3 vPole;

/** Light the sky still scatters into the rings' shadow. */
const float RING_SHADE = 0.14;

float gray(vec3 color) {
  return dot(color, vec3(0.3, 0.59, 0.11));
}

float heightAt(vec2 uv) {
  return gray(texture2D(uMap, uv).rgb);
}

/** Tilt the normal by the slope of the map, so low sun picks out the terrain. */
vec3 reliefNormal(vec3 n, vec3 pole) {
  vec2 px = 1.5 / vec2(textureSize(uMap, 0));
  vec3 east = cross(pole, n);
  float cosLat = max(length(east), 0.08);
  east /= cosLat;
  vec3 north = cross(n, east);
  float dEast = heightAt(vUv + vec2(px.x, 0.0)) - heightAt(vUv - vec2(px.x, 0.0));
  float dNorth = heightAt(vUv + vec2(0.0, px.y)) - heightAt(vUv - vec2(0.0, px.y));
  // One map width is a full turn, one map height half a turn.
  dEast /= 2.0 * px.x * 6.2832 * cosLat;
  dNorth /= 2.0 * px.y * 3.1416;
  return normalize(n - uRelief * (dEast * east + dNorth * north));
}

/** How much ring stands between surface point n and the Sun, 0 to 1. */
float ringCover(vec3 n, vec3 sun, vec3 pole) {
  float sunHeight = dot(sun, pole);
  float steps = -dot(n, pole) / (abs(sunHeight) < 1e-4 ? 1e-4 : sunHeight);
  float u = (length(n + sun * steps) - uRing.x) / (uRing.y - uRing.x);
  // The air blurs the shadow, so never read detail finer than 1% of the ring's width.
  float blur = max(fwidth(u), 0.01);
  float cover = textureLod(uRingMap, vec2(u, 0.5), log2(blur * float(textureSize(uRingMap, 0).x))).a;
  cover *= clamp(min(u, 1.0 - u) / (2.0 * blur), 0.0, 1.0);
  return steps > 0.0 ? cover * uRing.z : 0.0; // else n faces the Sun's side of the rings
}

void main() {
  vec3 n = normalize(vNormalW);
  vec3 sun = normalize(vToSun);
  vec3 pole = normalize(vPole);
  vec3 view = normalize(cameraPosition - vWorld);
  vec3 ground = texture2D(uMap, vUv).rgb * uGain;
  ground = mix(vec3(gray(ground)), ground, uSaturation);

  float mu = dot(n, sun);
  float light = uRelief > 0.0
    ? max(dot(reliefNormal(n, pole), sun), 0.0) * smoothstep(-0.02, 0.1, mu)
    : smoothstep(-0.06, 0.12, mu) * max(mu + 0.03, 0.0);
  light *= mix(1.0, pow(max(dot(n, view), 0.0), 0.55), uLimb);
  float left = pastMoons(n, sun);
  vec3 glow = uShadowGlow * light * (1.0 - left);
  light *= left;

  float night = 0.004;
  float dim = 0.0;
  if (uRing.y > 0.0) {
    float cover = ringCover(n, sun, pole);
    light *= mix(1.0, RING_SHADE, cover);
    dim = cover;
    // Ringshine: the lit face of the rings glows on the night side that sees it.
    float facing = dot(n, pole) * sign(dot(sun, pole));
    night += 0.05 * uRing.z * uRing.z * smoothstep(-0.05, 0.5, facing) * (1.0 - facing * 0.6);
  }
  dim = max(dim, uDuskGray * (1.0 - smoothstep(0.0, 0.3, light)));
  // Dim light washes color out; without this a yellow planet's shadows turn olive.
  vec3 faint = mix(ground, gray(ground) * vec3(0.92, 0.95, 1.1), 0.75);
  gl_FragColor = vec4(mix(ground, faint, dim) * light + ground * glow + faint * night, 1.0);
}
