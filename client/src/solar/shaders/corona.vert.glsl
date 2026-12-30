/** Half-width of the glow quad, in Sun radii. */
const float EXTENT = 9.0;
varying vec2 vPlane;
varying float vLimb;

void main() {
  float radius = length(modelMatrix[0].xyz);
  vec4 center = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vPlane = position.xy * EXTENT;
  // Up close a sphere's outline is wider than its radius; start the glow there.
  float ratio = radius / max(length(center.xyz), radius * 1.02);
  vLimb = 1.0 / sqrt(1.0 - ratio * ratio);
  center.xy += vPlane * radius;
  gl_Position = projectionMatrix * center;
}
