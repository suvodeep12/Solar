/** Camera and view ray in planet radii, centered on the planet. */
uniform float uShell;
varying vec3 vOrigin;
varying vec3 vRay;
varying vec3 vToSun;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec3 center = modelMatrix[3].xyz;
  float radius = length(modelMatrix[0].xyz) / uShell;
  vOrigin = (cameraPosition - center) / radius;
  vRay = world.xyz - cameraPosition;
  vToSun = -center; // the Sun is the world origin
  gl_Position = projectionMatrix * viewMatrix * world;
}
