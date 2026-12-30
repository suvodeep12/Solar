varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vToSun;
varying vec3 vPole;

void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormalW = mat3(modelMatrix) * normal;
  vPole = modelMatrix[1].xyz;
  vToSun = -modelMatrix[3].xyz; // the Sun is the world origin
  gl_Position = projectionMatrix * viewMatrix * world;
}
