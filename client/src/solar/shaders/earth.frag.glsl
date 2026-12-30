uniform sampler2D uDay;
uniform sampler2D uNight;
uniform sampler2D uClouds;
uniform float uNightOn;
/** Cloud drift as a fraction of a full turn. */
uniform float uCloudShift;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vToSun;

void main() {
  vec3 n = normalize(vNormalW);
  vec3 sun = normalize(vToSun);
  vec3 view = normalize(cameraPosition - vWorld);
  float mu = dot(n, sun);

  vec3 ground = texture2D(uDay, vUv).rgb;
  vec2 cloudUv = vUv + vec2(uCloudShift, 0.0);
  float cloud = min(texture2D(uClouds, cloudUv).a * 2.3, 1.0);
  float shade = min(texture2D(uClouds, cloudUv + vec2(0.0022, 0.0012)).a * 2.3, 1.0);

  // Sunlight reddens as it crosses more air near the day/night line.
  float day = smoothstep(-0.04, 0.12, mu) * max(mu + 0.04, 0.0);
  vec3 light = mix(vec3(1.0, 0.82, 0.68), vec3(1.0, 0.97, 0.92), smoothstep(0.0, 0.18, mu));
  light *= pastMoons(n, sun);

  float water = smoothstep(0.0, 0.05, ground.b - ground.r * 1.15);
  // Deep water is far darker than the photo's flat blue; it leaves room for the glint.
  ground = mix(ground, ground * vec3(0.55, 0.62, 0.5), water);
  vec3 lit = ground * (1.0 - 0.5 * shade) * 2.1;

  // Sun glint: a tight core inside a broad sheen, stronger at low angles.
  float spec = max(dot(n, normalize(sun + view)), 0.0);
  float fresnel = 0.25 + 0.75 * pow(1.0 - max(dot(n, view), 0.0), 4.0);
  float glint = (pow(spec, 420.0) * 1.8 + pow(spec, 60.0) * 0.3) * fresnel * water;
  vec3 color = lit * light * day;
  color += light * glint * smoothstep(-0.02, 0.1, mu) * (1.0 - cloud);
  color = mix(color, vec3(1.5) * light * day, cloud * 0.85);

  // City lights fade in through dusk and dim under cloud.
  float dark = 1.0 - smoothstep(-0.16, 0.04, mu);
  // The night photo starts at Greenwich, the day photo at the date line.
  vec3 lamps = texture2D(uNight, vUv + vec2(0.5, 0.0)).rgb * uNightOn;
  float lamp = smoothstep(0.012, 0.3, lamps.r);
  color += dark * lamp * vec3(2.6, 1.35, 0.5) * (1.0 - cloud * 0.75);
  // Same everywhere: scaling this by `dark` left a black stripe beside a lighter night.
  color += ground * 0.004 + vec3(0.0008, 0.0014, 0.0028) * (1.0 + cloud * 2.0);
  gl_FragColor = vec4(color, 1.0);
}
