uniform vec3 uDayColor;
uniform vec3 uDuskColor;
uniform float uIntensity;
/** Air scale height in planet radii (exaggerated so it is visible). */
uniform float uHeight;
varying vec3 vOrigin;
varying vec3 vRay;
varying vec3 vToSun;

void main() {
  vec3 ray = normalize(vRay);
  vec3 sun = normalize(vToSun);
  float along = -dot(vOrigin, ray);
  vec3 closest = vOrigin + ray * along;
  float miss2 = dot(closest, closest);

  // Outside the disc the air thins with height; over the disc it thins as the
  // view turns straight down. Both meet at 1 on the edge.
  float height = max(sqrt(miss2) - 1.0, 0.0);
  float down = sqrt(max(1.0 - miss2, 0.0));
  float air = miss2 > 1.0 ? exp(-height / uHeight) : 1.0 / (1.0 + down * 14.0);
  vec3 p = normalize(closest - ray * down);

  float mu = dot(p, sun);
  float lift = clamp(height / (uHeight * 3.0), 0.0, 1.0);
  float day = smoothstep(-0.2 - lift * 0.12, 0.24, mu);
  // Air reddens light passing through it toward the camera, so only a backlit
  // edge turns warm. Seen from the lit side the same edge stays blue.
  float toward = max(dot(ray, sun), 0.0);
  float dusk = clamp(1.0 - smoothstep(-0.04, 0.3, mu) - lift * 0.9, 0.0, 1.0);
  dusk *= smoothstep(0.35, 0.85, toward) * (miss2 > 1.0 ? 1.0 : air);
  vec3 color = mix(uDayColor, uDuskColor, dusk);

  // Haze scatters forward: the edge flares where the Sun sits right behind it.
  float haze = pow(toward, 14.0) * 1.6 + pow(toward, 160.0) * 5.0;
  color = color * (0.65 + 0.35 * toward * toward) + mix(uDuskColor, vec3(1.0), 0.35) * haze * air;
  gl_FragColor = vec4(color * air * day * uIntensity, 1.0);
}
