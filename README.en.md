# Astra at Interlagos

[Português (README principal)](README.md)

I created this project for fun to test the capabilities of **GPT Astra 6.3+**. It is a Three.js time-trial simulator that puts you behind the wheel of a **2009 Chevrolet Astra Advantage 2.0**, a front-wheel-drive five-door hatchback, at **Interlagos** in São Paulo, Brazil.

## Screenshots

![Astra on the Interlagos pit straight in the chase camera](docs/screenshots/interlagos.jpg)

| Cockpit | Astra inspection |
| --- | --- |
| ![Driver's view with steering wheel, gauges, and rearview mirror](docs/screenshots/cockpit.jpg) | ![Close-up of the Astra's hood creases and front bumper](docs/screenshots/astra.jpg) |

## How to play

Open [Astra-Interlagos.html](dist/Astra-Interlagos.html) in a WebGL 2 browser. The HTML contains all the assets and works offline. If the file has yet to be generated, run `npm run build`.

Accelerate to start the timer. The **4,309-meter** circuit is timed in three sectors. Exceeding track limits or resetting the car invalidates the current lap. When browser storage is available, the game saves your best valid lap and its **ghost**, which replays the recorded path so you can compare subsequent laps. The racing line is a separate option.

| Key | Action |
| --- | --- |
| W / A / S / D or arrow keys | Accelerate, steer, and brake. Hold the brake while stopped to engage reverse |
| Space | Handbrake |
| Q / E | Shift down or up in manual mode |
| C / V | Cycle cameras or hold to look back |
| R | Reset the car on the track |
| H | Cycle through off, parking lights, low beam, and high beam |
| Z / X / B / N | Left signal, right signal, hazards, and fog light |
| L / M / F | Toggle racing line, sound, and fullscreen |
| Esc / P | Open the pause menu with settings, controls, and session times |

There are four driving cameras, including cockpit, hood, and two chase distances. On touchscreens, on-screen buttons control steering, pedals, and the handbrake. The game also supports controllers compatible with the browser's Gamepad API.

## The Astra and the circuit

- **Bodywork.** The Three.js model is built from body profiles measured in meters. The hood has modeled creases and rounded edges, the front bumper has recessed intakes with slats, and the rear bumper has a license plate recess. The headlights feature projector lenses and reflectors, and the taillight prisms use procedural textures.
- **360° inspection.** Press **Esc → Ver Astra em 360°** to open the viewer. Drag to orbit and use the mouse wheel or pinch to zoom. It includes dedicated views for the hood, bumper, headlight, and taillight, plus six paint colors and controls for testing the lights while the car is stationary.
- **Driving.** Physics runs at a fixed 1/120-second timestep. The model simulates front-wheel drive, tire grip and slip, braking, and automatic or manual shifting. The cockpit camera shows animated gauges and a rearview mirror that renders the track behind the car.
- **Interlagos.** Geographic data provides the circuit layout. Curbs, runoff areas, pits, and grandstands were built for the game. The bodywork, track elevation, and tire behavior are approximations.
- **Rendering.** The paint uses physically based materials and reflections from the scene. Car and track geometry are batched to reduce draw calls. Adaptive quality adjusts resolution according to performance, with low and high quality modes available in the menu.

## Development

Run the following commands with Node.js installed.

```sh
npm ci
npm run dev
```

The local server uses `http://127.0.0.1:5173` by default. Three.js renders the WebGL 2 scene and esbuild bundles the game. Run `npm run build` to generate the offline HTML in `dist/`.

- `npm test` simulates two laps, checks sector timing and the saved ghost, and verifies the hood and license plate recess geometry.
- `npx playwright install chromium --only-shell` installs Chromium for the interface test. After building, run `node tests/browser.mjs` to check the cockpit and touch inspection controls. Use `CHROMIUM_PATH` to specify a local executable and `CAPTURES` to specify a screenshot directory.

## References and licenses

The original project code is released under the [MIT License](LICENSE). Third-party assets retain their respective licenses.

- Vehicle and lighting references. [2009 Astra photos](https://planetcars.com.br/astra-advantage-2009-impressiona-com-4-mil-km-rodados/), [Chevrolet owner's manual](https://www.chevrolet.com.br/content/dam/chevrolet/south-america/brazil/portuguese/index/services/owner-manuals/05-pdf/astra/manual-astra-2009.pdf#page=103).
- Geographic data by Tomislav Bacinger and official circuit information. [Circuit layout](https://github.com/bacinger/f1-circuits/blob/master/circuits/br-1940.geojson), [City of São Paulo](https://prefeitura.sp.gov.br/web/autodromodeinterlagos/pistaoficial).
- CC0 assets from Poly Haven. [Asphalt](https://polyhaven.com/a/asphalt_track), [grass](https://polyhaven.com/a/grass_ground), [sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky).
- Licenses for Three.js, the Barlow and Inter fonts, and the circuit data. [Licenses directory](licenses/).
