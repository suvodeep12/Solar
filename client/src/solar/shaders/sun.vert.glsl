varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vToCamera;

void main() {
  vLocal = normalize(position);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vNormalW = mat3(modelMatrix) * normal;
  vToCamera = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
