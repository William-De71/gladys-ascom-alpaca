# Gladys ASCOM Alpaca

**English** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md)

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/William-De71/gladys-ascom-alpaca?sort=semver)](https://github.com/William-De71/gladys-ascom-alpaca/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-ascom-alpaca/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-ascom-alpaca/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![ASCOM Alpaca for Gladys Assistant](cover.jpg)

[Gladys Assistant](https://gladysassistant.com) external integration for the **observatory of an amateur astronomer**, through **ASCOM Alpaca**, the network standard of astronomy software: safety monitor, weather station, roll-off roof or dome, telescope mount, cover and flat panel, switch boxes. Gladys watches the sky and the hardware, and can close the roof when the rain comes.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Not affiliated with the ASCOM Initiative. Written after the official Alpaca specifications and tested against a made-up observatory that follows them; not yet against real hardware nor the official Alpaca simulators.

## Features

- **Discovery**: Gladys broadcasts the Alpaca discovery datagram (UDP 32227) and finds the servers of your network; or type their addresses.
- **One Gladys device per Alpaca device**, with only the features it really has (members the device does not implement are left out).
- Readings every 2 to 30 seconds (the weather every 30 s at most), in one `DeviceState` request when the device has it (ASCOM Platform 7).
- **The control is off by default**: Gladys only reads until you allow it to move the roof, the cover, the flat panel, the tracking and the switches.
- **2 scene triggers**, **3 scene actions** and **2 dashboard widgets** (below), a **Test the connection** button.
- Four languages everywhere: English, French, German, Spanish.

## How it works

![Architecture: Gladys broadcasts the discovery, the integration container reads and drives the Alpaca servers of the network (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[gladys-ascom-alpaca container]
  I -- "devices, changed states, scene events, widgets" --> G
  G -- "UDP 32227 alpacadiscovery1 (scanNetwork)" --> A[Alpaca servers]
  I -- "GET /management/v1/configureddevices" --> A
  I -- "GET /api/v1/{type}/{n}/devicestate, PUT /api/v1/{type}/{n}/closeshutter…" --> A
  S[(/data/state.json)] -- "servers, capabilities, trigger snapshots" --> I
```

From the rain to a closed roof:

```mermaid
sequenceDiagram
  participant U as User
  participant G as Gladys
  participant I as Integration
  participant A as Alpaca server
  I->>G: scanNetwork udp-active-broadcast 32227
  G-->>I: reply {"AlpacaPort": 11111} from 192.168.1.30
  I->>A: configureddevices, then the capabilities of each device
  I->>G: discovered devices
  U->>G: Discover, add the safety monitor, the roof, the mount
  A-->>I: SafetyMonitor IsSafe = false (rain)
  I->>G: observing risk = 3
  G->>I: scene action secure_observatory
  I->>A: telescope park, wait for AtPark, dome closeshutter, cover closecover
  I->>G: roof closed = 1
```

### Transport

`transports: ["local"]`: the integration only talks to the Alpaca servers of your network, over plain HTTP. The discovery datagram is sent by Gladys (`network_discovery`: `udp-active-broadcast` on port 32227), because the container cannot broadcast. Nothing leaves your home. `/data` keeps the servers found, the capabilities of each device and the values the triggers compare.

## Devices and features

| Alpaca type          | Features                                                         | Category / type                                   |
| -------------------- | ---------------------------------------------------------------- | ------------------------------------------------- |
| Safety monitor       | Observing risk (0 safe, 3 unsafe)                                | `risk` / `integer`                                |
| Weather station      | Temperature, dew point, sky temperature (°C)                     | `temperature-sensor` / `decimal`                  |
|                      | Humidity (%), pressure (hPa), rain rate (mm/h)                   | `humidity`, `pressure`, `precipitation-sensor`    |
|                      | Wind speed and gust (m/s), direction (°)                         | `speed-sensor`, `angle-sensor`                    |
|                      | Cloud cover (%), sky quality (mag/arcsec²), sky brightness (lux) | `counter-sensor`, `light-sensor`                  |
| Roof or dome         | Roof (open, close, stop), roof closed, roof status, azimuth      | `shutter` / `state`, `opening-sensor`, `text`     |
| Telescope mount      | Status (parked, slewing, tracking), tracking                     | `text`, `switch` / `binary`                       |
| Cover and flat panel | Cover (open, close, stop), cover status, flat panel brightness   | `shutter` / `state`, `text`, `switch` / `dimmer`  |
| Switch box           | Each output: on / off, variable value, or read-only value        | `switch` / `binary` or `dimmer`, `counter-sensor` |

The external id comes from the `UniqueID` the server gives each device: it survives an address change. Cameras, focusers, filter wheels and rotators stay with your imaging software and are not offered.

## Scene triggers, actions and widgets

![Generated illustration of the two widgets: the observatory with the sky tiles, the safety, roof, telescope and cover, and the list of Alpaca devices — not a screenshot](docs/assets/widgets.en.png)

Widgets:

- **Observatory**: cloud cover, sky quality, temperature, dew margin (temperature minus dew point, orange below 2 °C), wind and humidity; safety, roof, telescope and cover; **Open the roof**, **Close the roof** and **Secure** (with a confirmation) when the control is allowed.
- **Alpaca devices**: answering and silent devices, the list with the silent ones first, the details on tap (server, driver, interface version, unique id, last answer, error), **Search again**.

Scene triggers: **A roof or cover is in error** (filters: device, roof or cover), **An Alpaca device stops or starts answering** (filters: device, lost or back). Safe / unsafe, roof open / closed, temperatures… are device features: use the device triggers of Gladys for them.

Scene actions (they need "Allow the control"): **Secure the observatory** (park the telescopes, wait for them up to 60 s, then close the roofs and covers and turn the flat panels off; outputs: commands sent, errors), **Park a telescope or dome**, **Unpark a telescope**.

Examples:

- When the observing risk becomes 3 (rain, clouds) → secure the observatory → notify.
- When an Alpaca device stops answering at night → notify, and secure the observatory with what still answers.
- At dawn → park the telescope, turn the dew heaters off (switch box).

## Requirements

- Gladys Assistant **5.3.0** or later (older instances cannot install it).
- An ASCOM Alpaca server on your network: ASCOM Remote (for the ASCOM drivers of a Windows PC), a device with Alpaca built in, INDIGO with its Alpaca agent, or the official Alpaca simulators to try without hardware.
- For the discovery, a server that answers the Alpaca discovery (most do); otherwise type its address.

## Installation

- **From the store**: Integrations → ASCOM Alpaca → Install.
- **From the repository URL**: Integrations → external integration → `https://github.com/William-De71/gladys-ascom-alpaca`.
- **Developer mode**: run `npm start` with the variables given by Gladys (see Development).

## Configuration

| Field or button                       | Default   | Meaning                                                       |
| ------------------------------------- | --------- | ------------------------------------------------------------- |
| Search the network for Alpaca servers | yes       | UDP 32227 discovery, at start-up and at each scan             |
| Alpaca servers (optional)             | —         | `192.168.1.30:11111, 192.168.1.31:32323` (port 11111 default) |
| Reading interval                      | 5 s       | 2, 5, 10 or 30 s; the weather every 30 s at most              |
| Allow the control                     | no        | Roof, cover, flat panel, tracking, park, switches             |
| Language of the device texts          | automatic | Feature names and statuses                                    |
| Test the connection                   | —         | Searches, reaches the servers, lists their devices            |

## Usage

1. Start your Alpaca server, then press **Test the connection** (Integrations → ASCOM Alpaca → Configuration).
2. **Discover**, then add the devices of your observatory.
3. Add the **Observatory** and **Alpaca devices** widgets to a dashboard.
4. Test your scenes in daylight with the control allowed, the telescope pointed away from the roof.

## Development

```bash
npm install
npm test                       # node --test, never touches the network
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

Locally, the SDK reads `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` and `GLADYS_INTEGRATION_SELECTOR` (given by Gladys in developer mode), and the integration reads `TZ` (first guess of the language). `DEBUG=gladys-integration-sdk` shows the SDK logs. The official [Alpaca simulators](https://github.com/ASCOMInitiative/ASCOM.Alpaca.Simulators) (Linux, macOS, Windows) give every device type without hardware.

The tests cover the client (URLs, `ClientID` and `ClientTransactionID`, form bodies, answers in any casing, ASCOM error numbers, discovery replies, addresses typed by the user), the device model (capabilities, `DeviceState` or property by property, connection), the devices (fields Discovery requires, category / type pairs, units, states), the commands and the order of "secure", the scene events, the widgets (`validateWidgetContent`), the manifest, the four languages, the release script, and the whole integration against the fake Gladys of the SDK and a made-up observatory answering like an Alpaca server (discovery, readings, control off, commands, secure, triggers, silent server, restart). `test/structure.test.js` freezes every key users store.

## Release process

![Release pipeline (illustration)](docs/assets/release-pipeline.svg)

Every merge on `main` runs the CI, then computes the version from the [Conventional Commits](https://www.conventionalcommits.org/) since the last tag: `feat` → minor, `fix` / `perf` → patch, `!` or `BREAKING CHANGE` → major (a minor below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` alone publish nothing. The changelog section is generated, the tag pushed, the multi-architecture image built, then `main` receives the release commit, the GitHub Release is created and a last job checks the public image, the store validator and the topic.

- The pull request title becomes the squash commit, then the changelog line: write it in English, for the user (`pr-title.yml` checks it). Never edit `CHANGELOG.md` by hand.
- 1.0.0 is a decision: Actions → Release → Run workflow with `release-as: 1.0.0`. `dry-run` shows the version and the notes without publishing.
- **Protected branch**: rulesets require a pull request on `main` and lock the `v*` tags; only the maintainer and deploy keys get through. The release pushes with the deploy key of the `release` environment (secret `RELEASE_DEPLOY_KEY`, `main` only): a run from another branch never gets it. `build.yml` and `github-release.yml` do not start on a tag: the release calls them, or run them by hand (Actions → Run workflow, with `version` for the image) to finish a release.
- After the first release, make the `ghcr.io` package public (Package settings → Change visibility), or Gladys cannot pull it.

## Troubleshooting

See [docs/en.md](docs/en.md#troubleshooting). Report issues with the versions of Gladys and of the integration, your Alpaca server and devices, the result of "Test the connection" and the logs of the integration.

## Contributing

Issues and pull requests are welcome. Run `npm run format:check && npm run lint && npm test` before opening a pull request, and keep every external id and stored key unchanged (see [CLAUDE.md](CLAUDE.md)).

## Security

See [SECURITY.md](SECURITY.md): report vulnerabilities privately. Alpaca has no authentication: anyone on your network can drive an Alpaca server, with or without Gladys. Keep your observatory on your local network, and never open the Alpaca ports to the Internet. Moving hardware is off by default in Gladys.

## Screenshots to come

The images above are illustrations, not screenshots. Real screenshots will go in `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (discovery, control and "Test the connection"), `discovery.png` (the devices of an observatory), `device.png` (a roof), `scene.png` (the "Secure the observatory" action).

## License

[Apache License 2.0](LICENSE) — see also [NOTICE](NOTICE). ASCOM and Alpaca are standards of the ASCOM Initiative; the protocol facts come from its official specifications (MIT), no code was copied. Thanks to the Gladys documentation and SDK.
