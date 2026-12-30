# Solar — interactive 3D solar system

A real-time 3D solar system built with React Three Fiber, running JPL-derived orbital mechanics in the browser.

![Solar](docs/screenshot.png)

## Features

- Real JPL orbital data (Kepler elements, J2000 epoch) for the Sun, 8 planets, Ceres, Pluto, Eris — plus 10 moons
- Time controls: pause, 0.5×–365× speed, jump to real time, reset to J2000
- NASA 2K photo textures by default (vendored, served same-origin); procedural canvas fallback; toggle in-app
- Click any body to focus it; orbit lines, asteroid belt, Bloom post-processing
- Unit tests on the pure orbital math; zero WebGL in tests (jsdom can't run it)

## Quickstart

Requires [Bun](https://bun.sh) 1.3+.

```sh
cd client
bun install
bun run dev      # http://localhost:5173
```

`bun run verify` runs the full gate: lint + typecheck + tests.

## Project layout

```
client/          React 19 + Vite SPA (TypeScript strict)
  src/solar/bodies/jpl.ts         JPL orbital data (AU, km, days)
  src/solar/bodies/display.ts     km→scene-unit scaling + visibility floors
  src/solar/simulation/orbitMath.ts  Kepler solver + J2000 time
  src/solar/simulation/           Zustand time/UI stores (read via getState() in useFrame)
  src/solar/textures/             procedural canvas textures + NASA photo mode
  src/solar/scene/                Sun, planets, moons, orbit lines, asteroid belt
  src/solar/hud/                  time controls, info panel, texture toggle
```

A `server/` (Express 5 + Mongoose API) is planned next.

## Credits

Planet texture maps by [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0), vendored locally; Saturn's ring map is Grant Hutchison's [Celestia texture](https://www.classe.cornell.edu/~seb/celestia/hutchison/saturn-rings.html) (public domain). Pluto, Ceres, Eris and Titania use procedural fallbacks.

Moon maps, shrunk and tinted, with ground no spacecraft photographed filled in: Io, Europa, Ganymede and Callisto from [USGS Astrogeology](https://astrogeology.usgs.gov/) mosaics of Voyager and Galileo images; Charon from the [USGS New Horizons mosaic](https://astrogeology.usgs.gov/search/map/charon_new_horizons_lorri_mvic_global_mosaic_300m) (NASA/JHUAPL/SwRI/LPI); [Titan](https://www.jpl.nasa.gov/images/pia19658-titan-global-map-june-2015/) and [Enceladus](https://photojournal.jpl.nasa.gov/catalog/PIA08417) from Cassini (NASA/JPL/Space Science Institute); [Triton](https://photojournal.jpl.nasa.gov/catalog/PIA18668) from Voyager 2 (NASA/JPL-Caltech/Lunar and Planetary Institute).

## Live demo

Deployed to GitHub Pages from the `main` branch: <https://suvodeep12.github.io/Solar/>

## License

MIT — see [LICENSE](LICENSE).
