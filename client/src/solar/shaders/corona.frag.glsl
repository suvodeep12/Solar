uniform float uTime;
uniform float uGlare;
varying vec2 vPlane;
varying float vLimb;

void main() {
  float r = length(vPlane) / vLimb;
  if (r > 9.0) discard;
  vec2 dir = vPlane / max(length(vPlane), 1e-4);
  float h = max(r - 1.0, 0.0);

  // Streamers: noise that varies around the disc and only slowly outward.
  float rays = fbm(vec3(dir * 2.6, h * 0.22 - uTime * 0.025));
  float wisps = noise3(vec3(dir * 9.0, h * 0.9 - uTime * 0.12));
  float streamers = 0.35 + 1.5 * rays * rays + 0.28 * wisps;

  float inner = exp(-h * mix(5.5, 2.6, uGlare)) * 0.95;
  float outer = streamers * mix(0.13, 0.55, uGlare) / (1.0 + h * h * 2.2);
  float edge = 1.0 - smoothstep(4.0, 9.0, r);
  vec3 color = vec3(1.0, 0.62, 0.28) * inner + vec3(1.0, 0.72, 0.46) * outer;
  gl_FragColor = vec4(color * edge * edge, 1.0);
}
