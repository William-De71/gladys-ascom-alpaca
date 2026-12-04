# ASCOM Alpaca

## Overview

This integration brings your **astronomy observatory** into Gladys through **ASCOM Alpaca**, the network standard of astronomy software. Gladys reads your safety monitor, your weather station (cloud cover, sky quality, dew point, wind, rain), your roll-off roof or dome, your telescope mount, your cover and flat panel and your switch boxes; and, once you allow it, it can open or close the roof, park the mount and switch the outputs.

Typical uses: close the roof as soon as the safety monitor says "unsafe", be warned when a device stops answering in the middle of the night, show the sky conditions on the dashboard, turn the dew heaters off at dawn.

Everything stays on your network: Gladys talks to your Alpaca servers in plain HTTP.

## Prerequisites

- Gladys Assistant 5.3.0 or later.
- An ASCOM Alpaca server on your network, for example:
  - **ASCOM Remote**, which publishes the ASCOM drivers of a Windows PC on the network;
  - a device with Alpaca built in (some roof controllers, power boxes, mounts);
  - **INDIGO** with its Alpaca agent;
  - the official **Alpaca simulators** (Linux, macOS, Windows), to try without any hardware.
- For the automatic search, a server that answers the Alpaca discovery (UDP port 32227); otherwise you type its address.

## Configuration

1. **Search the network for Alpaca servers**: on by default. Gladys sends the Alpaca discovery message at start-up and at each scan.
2. **Alpaca servers**: addresses to reach without discovery, separated by commas, for example `192.168.1.30:11111` (the port is 11111 when you leave it out).
3. **Reading interval**: 2, 5, 10 or 30 seconds (5 by default). The weather station is read every 30 seconds at most.
4. **Allow the control**: off by default. As long as it is off, Gladys only reads and never moves anything. Turn it on only once your drivers protect the hardware (park sensor of the mount, interlocks of the roof), and test every scene in daylight.
5. Press **Test the connection**: it searches the network, reaches each server and lists its devices.

## Usage

### Devices

Open **Discover**: each Alpaca device becomes a Gladys device, with only the features it really has.

- **Safety monitor**: "Observing risk", 0 when it is safe to observe, 3 when it is not (rain, clouds, wind, as your monitor decides).
- **Weather station**: temperature, dew point, sky temperature, humidity, pressure, rain rate, wind speed and gust, wind direction, cloud cover (%), sky brightness (lux) and sky quality (mag/arcsec²).
- **Roof or dome**: "Roof" to open, close or stop it, "Roof closed", the status (open, closed, opening, closing, error) and the azimuth of a rotating dome.
- **Telescope mount**: its status (parked, slewing, tracking, not parked) and the tracking, on or off.
- **Cover and flat panel**: the cover (open, close, stop), its status, and the brightness of the flat panel (0 is off).
- **Switch box**: one feature per output, named as the box names it: on / off, a variable value (dew heater), or a value you can only read (voltage).

Cameras, focusers, filter wheels and rotators belong to your imaging software and are not offered.

### Dashboard widgets

![Generated illustration of the two widgets: the observatory with the sky tiles, the safety, roof, telescope and cover, and the list of Alpaca devices — not a screenshot](https://raw.githubusercontent.com/William-De71/gladys-ascom-alpaca/main/docs/assets/widgets.en.png)

- **Observatory**: the sky in tiles (cloud cover, sky quality, temperature, dew margin, wind, humidity; the dew margin is the gap between the temperature and the dew point, orange below 2 °C, when the optics fog), then the safety, the roof, the telescope and the cover. With the control allowed: **Open the roof**, **Close the roof** and **Secure**, each with a confirmation.
- **Alpaca devices**: how many devices answer, how many are silent, the list with the silent ones first; tap a device for its server, driver, unique id, last answer and error. **Search again** runs a new discovery.

### Scenes

Action **Secure the observatory**: parks the telescopes, waits up to 60 seconds for them to be parked, then closes the roofs and the domes, closes the covers and turns the flat panels off. Each step can be turned off. Its outputs: the number of commands sent and the errors. A device already safe receives nothing.

Actions **Park a telescope or dome** and **Unpark a telescope**.

These three actions need "Allow the control".

Trigger **A roof or cover is in error**: the roof, the dome shutter or the cover reports the Error state (blocked, sensor fault…).

Trigger **An Alpaca device stops or starts answering**: its server is off, the network is cut, the driver crashed — or everything is back.

For safe / unsafe, open / closed, temperatures or cloud cover, use the device triggers of Gladys ("when the observing risk is 3").

Examples:

- When the observing risk becomes 3 → Secure the observatory → send a notification with the errors, if any.
- When an Alpaca device stops answering, between 10 pm and 6 am → notify, then Secure the observatory with what still answers.
- At sunrise → Park the telescope → turn the "Dew heater" outputs off.

### Transport

Local only: Gladys talks to your Alpaca servers in plain HTTP on your network, and sends the discovery message on UDP port 32227 itself (the container of the integration cannot broadcast). Alpaca has no password: anyone on your network can drive your observatory, with or without Gladys. Never open the Alpaca ports to the Internet.

## Troubleshooting

- **"No Alpaca server yet"**: the search found nothing. Check that the server runs and that its discovery is on, or type its address in "Alpaca servers".
- **"does not answer"**: wrong address or port, server off, or a firewall on the computer of the server.
- **A device is missing**: Gladys offers safety monitors, weather stations, roofs and domes, mounts, covers and flat panels, and switch boxes only. Press "Search again" after adding a device to the server.
- **A feature is missing**: the device does not implement it (the driver answers "not implemented"). Remove the device in Gladys and add it again after a driver update.
- **"Control is off"** (or "The control of the hardware is off" in a scene): turn on "Allow the control" in the configuration.
- **The roof did not close after "Secure"**: read the errors in the outputs of the action; a driver can refuse to close while the mount is not parked. The action waits 60 seconds for the mount, then closes anyway and says so.
- **The values freeze**: the device answered "not connected": Gladys connects it again by itself. If it lasts, restart the Alpaca server.
