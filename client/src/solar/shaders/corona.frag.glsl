uniform float uTime;
uniform float uGlare;
varying vec2 vPlane;
varying float vLimb;
varying vec3 vEdge;

void main() {
  float r = length(vPlane) / vLimb;
  if (r > 9.0) discard;
  float h = max(r - 1.0, 0.0);
  vec3 edge = normalize(vEdge);

  // Rays: noise that varies around the disc, so it only stretches outward.
  float broad = fbm(edge * 2.6 + uTime * 0.012);
  float narrow = noise3(edge * 14.0 + h * 0.5 - uTime * 0.05);
  float hair = noise3(edge * 42.0 + h * 0.8);
  float rays = 0.12 + 2.6 * broad * broad * broad + (0.35 * narrow + 0.22 * hair) * broad;

  float inner = exp(-h * mix(11.0, 5.0, uGlare)) * 0.75;
  float outer = rays * mix(0.34, 0.55, uGlare) / (1.0 + h * h * mix(6.0, 2.2, uGlare));
  vec3 color = vec3(1.0, 0.42, 0.12) * inner + vec3(1.0, 0.66, 0.38) * outer;

  // Up close the edge is a short grass of gas jets.
  if (h < 0.08 && uGlare < 1.0) {
    float grass = noise3(edge * 60.0 + h * 20.0 - uTime * 0.2) * exp(-h * 70.0);
    color += vec3(1.2, 0.24, 0.024) * grass * (1.0 - uGlare);
  }

  float fade = 1.0 - smoothstep(4.0, 9.0, r);
  gl_FragColor = vec4(color * fade * fade, 1.0);
}
