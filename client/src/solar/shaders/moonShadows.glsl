/** Moons in planet radii from the planet's center; w is the moon's radius, 0 = no moon. */
uniform vec4 uMoons[4];

/** Sunlight left at surface point n after the moons' shadows. Soft edges, round as the Sun sees them. */
float pastMoons(vec3 n, vec3 sun) {
  float left = 1.0;
  for (int i = 0; i < 4; i++) {
    vec3 up = uMoons[i].xyz - n;
    float along = dot(up, sun);
    float radius = uMoons[i].w;
    if (radius > 0.0 && along > 0.0) {
      float miss = length(up - sun * along);
      left *= mix(0.08, 1.0, smoothstep(0.5 * radius, 1.2 * radius, miss));
    }
  }
  return left;
}
