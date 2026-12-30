/** Everything in planet radii, centered on the planet. */
uniform float uRadius;
varying vec3 vPoint;
varying vec3 vCamera;
varying vec3 vToSun;
varying vec3 vPole;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec3 center = modelMatrix[3].xyz;
  vPoint = (world.xyz - center) / uRadius;
  vCamera = (cameraPosition - center) / uRadius;
  vToSun = -center; // the Sun is the world origin
  vPole = modelMatrix[2].xyz; // the ring is modeled in its local xy plane
  gl_Position = projectionMatrix * viewMatrix * world;
}
