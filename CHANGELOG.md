# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions
follow [Semantic Versioning](https://semver.org/). This file is generated at
each release from the Conventional Commits: do not edit it by hand.

## [0.1.0] - unreleased

### Added

- ASCOM Alpaca on your own network: the Alpaca servers found by discovery (UDP 32227, sent by Gladys) or typed in the configuration, their devices probed once, read every 2 to 30 seconds (the weather every 30 s at most, in one DeviceState request when the device has it), a "Test the connection" button that lists the servers and their devices.
- One Gladys device per Alpaca device, with only the features it has: safety monitor (observing risk), weather station (temperature, dew point, humidity, pressure, rain rate, wind, cloud cover, sky brightness, sky quality, sky temperature), roll-off roof or dome (roof open / close / stop, roof closed, status, azimuth), telescope mount (status, tracking), cover and flat panel (cover, status, brightness), switch boxes (on / off and variable outputs, read-only values).
- The control of the hardware is off by default: "Allow the control" in the configuration lets Gladys move the roof, the cover, the flat panel, the tracking and the switches.
- Scene actions: secure the observatory (park the telescopes, wait for them, close the roofs and covers, flat panels off), park a telescope or dome, unpark a telescope.
- Scene triggers: a roof or cover goes into error, an Alpaca device stops or starts answering.
- Dashboard widgets: the observatory (sky tiles, dew margin, safety, roof, telescope, cover, "Open the roof", "Close the roof", "Secure") and the list of Alpaca devices with their server and "Search again".
- English, French, German and Spanish everywhere: settings, devices, widgets, scenes and documentation.

[0.1.0]: https://github.com/William-De71/gladys-ascom-alpaca/releases/tag/v0.1.0
