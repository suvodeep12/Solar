uniform float uTime;
/** 1 = seen from a planet: one blinding disc. 0 = the subject: full detail. */
uniform float uGlare;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vToCamera;

void main() {
  float facing = clamp(dot(normalize(vNormalW), normalize(vToCamera)), 0.0, 1.0);

  // Slow large currents push fine granules around, so the surface boils.
  float flow = fbm(vLocal * 3.0 + vec3(0.0, uTime * 0.03, 0.0));
  float cells = fbm(vLocal * 17.0 + flow * 5.0 + uTime * 0.06);
  float grains = noise3(vLocal * 85.0 + flow * 5.0 - uTime * 0.22);
  float heat = smoothstep(0.16, 0.86, cells * 0.7 + grains * 0.24 + (flow - 0.45) * 0.4);

  // Limb darkening: the edge shows cooler, higher gas.
  float limb = pow(facing, 0.55);
  heat *= mix(0.45, 1.0, limb);

  vec3 cool = vec3(0.75, 0.13, 0.012);
  vec3 warm = vec3(1.55, 0.52, 0.08);
  vec3 hot = vec3(2.6, 1.6, 0.62);
  vec3 color = mix(cool, warm, smoothstep(0.0, 0.5, heat));
  color = mix(color, hot, smoothstep(0.42, 1.0, heat));

  color = mix(color * mix(0.55, 1.0, limb), vec3(5.0, 4.4, 3.5), uGlare);
  gl_FragColor = vec4(color, 1.0);
}
