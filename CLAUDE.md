# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** for the observatory of an amateur
astronomer, through **ASCOM Alpaca** (the network standard of astronomy
software): a Node.js service (Node 22+, ESM, no build step) that runs in its
own sandboxed Docker container and talks to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js),
its only runtime dependency. It reads and drives the Alpaca devices of the
user's network over plain HTTP, after the official Alpaca specifications of
the ASCOM Initiative (AlpacaDeviceAPI_v1.yaml, AlpacaManagementAPI_v1.yaml,
MIT). Transport: local. Discovery: the datagram `alpacadiscovery1` on UDP
32227, broadcast by Gladys (`scanNetwork('udp-active-broadcast')`).

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/app.test.js              # one file
DEBUG=gladys-integration-sdk npm test     # with the SDK debug logs
npm run coverage                          # tests with the coverage of node --test
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npx github:GladysAssistant/integration-store . --skip-image-check   # store checks
scripts/build-cover.sh                    # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh              # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next     # the version the next release would get
```

The official ASCOM Alpaca simulators
(https://github.com/ASCOMInitiative/ASCOM.Alpaca.Simulators, MIT) give every
device type without hardware.

## Architecture

```
index.js                SDK wiring only (new GladysIntegration + createApp)
src/app.js              every handler, registered before connect(); discovery
                        (servers typed, kept, broadcast), the 1 s clock
                        (devices due: 2-30 s, weather 30 s, silent 30 s), one
                        reading at a time, commands behind "Allow the
                        control", the secure sequence, widgets
src/alpaca-api.js       the HTTP client: ClientID / ClientTransactionID, form
                        bodies, answers in any casing, ASCOM error numbers,
                        discovery datagram and replies, addresses typed
src/alpaca.js           the six device types: capabilities (probed once),
                        state (DeviceState, else property by property), the
                        enumerations of the ASCOM spec
src/device.js           one Gladys device per Alpaca device, its features and states
src/commands.js         the Alpaca call of a value Gladys sets; the secure plan
src/events.js           scene trigger detection (transitions) and action keys
src/widgets.js          observatory and devices widgets
src/state.js            /data/state.json: servers, capabilities, trigger snapshots
src/config.js           configuration (discovery, servers, interval, control, language)
src/i18n.js             runtime texts, en / fr / de / es
gladys-assistant-integration.json   manifest
docs/{en,fr,de,es}.md   user documentation, re-hosted by the store
docs/illustrations/     generated widget images (render.sh, gen.mjs, render.js)
test/helpers/observatory.js   a made-up observatory answering like an Alpaca server
.github/scripts/release.mjs   version, changelog, bump (tested in test/)
```

## Rules

- **Safety of the hardware first.** "Allow the control" is off by default;
  every write (onSetValue, scene actions, widget buttons) goes through
  `requireControl()`. "Secure" parks the mounts FIRST and waits for AtPark
  (60 s at most) before closing a roof. Never disconnect a device (other
  clients share it); connect it when it says "not connected".
- **External ids are forever**, and so is every key users store: the device
  external id `ext:<selector>:<type>:<UniqueID lower-case, URI-encoded>` (else
  `host:port:number`), the feature keys (`safe`, `temperature`, `dew_point`…,
  `shutter`, `roof_closed`, `shutter_status`, `azimuth`, `status`,
  `tracking`, `cover`, `cover_status`, `calibrator`, `switch_<id>`), feature
  `category` / `type` / `unit` / `min` / `max` / `step`, the keys of
  `config_schema`, the select values, `actions`, the widgets, the widget
  button actions (`open_roof`, `close_roof`, `secure`, `scan`), the scene
  triggers (fields, options, variables) and scene actions (fields, outputs).
  `test/structure.test.js` compares them to
  `test/fixtures/discovery.baseline.json`: never update the baseline to make a
  test pass without a documented migration.
- **Only what the device has**: a member answering 0x400 (not implemented)
  or HTTP 400 is left out of the capabilities, and so of the features.
- **Category / type pairs**: `risk` / `integer` for the safety monitor (0
  safe, 3 unsafe); `shutter` / `state` (1 open, -1 close, 0 stop) for a roof
  or a cover; `opening-sensor` / `binary` (1 closed); `text` / `text`
  published as `{ text }`; Gladys accepts no unit on a counter sensor (cloud
  cover %, sky quality mag/arcsec² say it in their names).
- **`should_poll` stays false**: the integration's own 1 s clock; the weather
  every 30 s at most; one DeviceState request when the device has it (tried
  once per device).
- **Scene events**: one per transition, compared with the snapshot in /data;
  the first reading is the baseline; only for created devices.
- **Gladys does not pass DEBUG / LOG_LEVEL to the container**: never tell a
  store user to set them; "Test the connection" is the diagnostic button.
- **The container rootfs is read-only.** Write only under `/data`.
- **Four languages.** Every user-facing text (manifest, runtime messages in
  `src/i18n.js`, `docs/*.md`, README) exists in English, French, German and
  Spanish. `test/i18n.test.js` checks it.
- **Widget budget**: 8 components; the observatory trims its sky tiles
  (lowest priority last) to keep the status and the buttons.
- **Widget images.** After any change to the content of a widget, run
  `docs/illustrations/render.sh` again and look at the four PNG files.
- **No copied code.** The protocol facts come from the official Alpaca
  specifications and the ASCOM Master Interface Definitions.
- **Versions belong to the Release workflow**: never edit `version` in
  `package.json`, the lockfile or the manifest, nor the `docker_image` tag.
  The version stays below 1.0.0 until the maintainer runs the Release workflow
  with `release-as: 1.0.0`.
- **Changelog.** Never edit CHANGELOG.md by hand, it is generated at the
  release. Write the PR title as the line the user will read.
- **Commits and PR titles** follow Conventional Commits, in English: `feat` ->
  minor, `fix` / `perf` -> patch, `!` or `BREAKING CHANGE:` -> major (minor
  below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build`
  release nothing.
- **Manifest.** Texts are objects `{ "en", "fr", "de", "es" }`; the catalog
  `description` holds 10 to 100 characters per language; the file stays under
  100 KB. `>=5.3.0`; no `countries`; the only permission is
  `network_discovery` `udp-active-broadcast` on port 32227. Transport:
  `["local"]`.
- **CI smoke test.** `ci.yml` counts the features (3) and states (3) of a
  roll-off roof in the Docker image: update it with the features.
- **Forum drafts** (`.github/forum-*.md`) are never committed.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network.
