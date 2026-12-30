uniform sampler2D uRingMap;
uniform vec3 uRing;
uniform vec3 uTint;
varying vec3 vPoint;
varying vec3 vCamera;
varying vec3 vToSun;
varying vec3 vPole;

void main() {
  float u = (length(vPoint) - uRing.x) / (uRing.y - uRing.x);
  vec4 ice = texture2D(uRingMap, vec2(clamp(u, 0.0, 1.0), 0.5));
  // Fade the last pixel, or the thin outermost ring breaks into dots.
  float edge = clamp(min(u, 1.0 - u) / max(fwidth(u), 1e-5), 0.0, 1.0);
  float cover = ice.a * uRing.z * edge;

  vec3 sun = normalize(vToSun);
  vec3 pole = normalize(vPole);
  vec3 ray = normalize(vPoint - vCamera);

  // The lit face reflects. The far face only glows where light leaks through,
  // so there the dense bright bands turn dark and the thin ones shine.
  float sameSide = step(0.0, dot(sun, pole) * dot(vCamera, pole));
  float leak = (1.0 - cover) * 0.9 + 0.05;
  float light = mix(leak, 1.0, sameSide);
  // Fine dust scatters forward when the Sun is nearly behind the rings.
  light += pow(max(dot(ray, sun), 0.0), 10.0) * (1.0 - cover) * 1.6;

  // The planet's shadow: does the line from here to the Sun pass through it?
  float along = dot(vPoint, sun);
  float miss = length(vPoint - sun * along);
  float soft = max(fwidth(miss), 0.012);
  float shadow = along < 0.0 ? smoothstep(1.0 - soft, 1.0 + soft, miss) : 1.0;

  // Dim ice loses its tan, or the unlit face turns olive.
  vec3 color = ice.rgb * uTint;
  color = mix(vec3(dot(color, vec3(0.3, 0.59, 0.11))), color, min(light, 1.0));
  gl_FragColor = vec4(color * light * mix(0.012, 1.0, shadow), cover);
}
