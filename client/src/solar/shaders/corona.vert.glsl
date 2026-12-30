/** Half-width of the glow quad, in Sun radii. */
const float EXTENT = 9.0;
varying vec2 vPlane;
varying float vLimb;
/** World direction of this pixel from the Sun, so rays stay put when the camera moves. */
varying vec3 vEdge;

void main() {
  float radius = length(modelMatrix[0].xyz);
  vec4 center = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vPlane = position.xy * EXTENT;
  // Up close a sphere's outline is wider than its radius; start the glow there.
  float ratio = radius / max(length(center.xyz), radius * 1.02);
  vLimb = 1.0 / sqrt(1.0 - ratio * ratio);
  vEdge = vec3(vPlane, 0.0) * mat3(viewMatrix); // inverse rotation: view to world
  center.xy += vPlane * radius;
  gl_Position = projectionMatrix * center;
}
