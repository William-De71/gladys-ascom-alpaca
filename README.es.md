# Gladys ASCOM Alpaca

[English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Español**

[![Licencia: Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue.svg)](LICENSE)
[![Última versión](https://img.shields.io/github/v/release/William-De71/gladys-ascom-alpaca?sort=semver)](https://github.com/William-De71/gladys-ascom-alpaca/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-ascom-alpaca/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-ascom-alpaca/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![ASCOM Alpaca para Gladys Assistant](cover.jpg)

Integración externa de [Gladys Assistant](https://gladysassistant.com) para el **observatorio de un astrónomo aficionado**, mediante **ASCOM Alpaca**, el estándar de red del software de astronomía: monitor de seguridad, estación meteorológica, techo corredizo o cúpula, montura del telescopio, tapa y panel de flats, cajas de interruptores. Gladys vigila el cielo y el hardware, y puede cerrar el techo cuando llega la lluvia.

Documentación de usuario: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

No afiliada a la ASCOM Initiative. Escrita a partir de las especificaciones oficiales de Alpaca y probada contra un observatorio ficticio que las sigue; aún no contra hardware real ni contra los simuladores Alpaca oficiales.

## Funciones

- **Descubrimiento**: Gladys difunde el mensaje de descubrimiento Alpaca (UDP 32227) y encuentra los servidores de tu red; o introduce sus direcciones.
- **Un dispositivo Gladys por dispositivo Alpaca**, con solo las funciones que realmente tiene (los miembros que el dispositivo no implementa se dejan fuera).
- Lectura cada 2 a 30 segundos (la meteo cada 30 s como máximo), en una sola petición `DeviceState` cuando el dispositivo la conoce (ASCOM Platform 7).
- **El control está desactivado por defecto**: Gladys solo lee hasta que le permitas mover el techo, la tapa, el panel de flats, el seguimiento y los interruptores.
- **2 disparadores de escena**, **3 acciones de escena** y **2 widgets** (abajo), un botón **Probar la conexión**.
- Cuatro idiomas en todo: inglés, francés, alemán, español.

## Funcionamiento

![Arquitectura: Gladys difunde el descubrimiento, el contenedor de la integración lee y controla los servidores Alpaca de la red (ilustración)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[contenedor gladys-ascom-alpaca]
  I -- "dispositivos, estados cambiados, eventos de escena, widgets" --> G
  G -- "UDP 32227 alpacadiscovery1 (scanNetwork)" --> A[servidores Alpaca]
  I -- "GET /management/v1/configureddevices" --> A
  I -- "GET /api/v1/{type}/{n}/devicestate, PUT /api/v1/{type}/{n}/closeshutter…" --> A
  S[(/data/state.json)] -- "servidores, capacidades, instantáneas de los disparadores" --> I
```

De la lluvia a un techo cerrado:

```mermaid
sequenceDiagram
  participant U as Usuario
  participant G as Gladys
  participant I as Integración
  participant A as Servidor Alpaca
  I->>G: scanNetwork udp-active-broadcast 32227
  G-->>I: respuesta {"AlpacaPort": 11111} de 192.168.1.30
  I->>A: configureddevices, luego las capacidades de cada dispositivo
  I->>G: dispositivos descubiertos
  U->>G: Descubrir, añadir el monitor de seguridad, el techo, la montura
  A-->>I: SafetyMonitor IsSafe = false (lluvia)
  I->>G: riesgo para la observación = 3
  G->>I: acción de escena secure_observatory
  I->>A: telescopio park, esperar AtPark, cúpula closeshutter, tapa closecover
  I->>G: techo cerrado = 1
```

### Transporte

`transports: ["local"]`: la integración solo habla con los servidores Alpaca de tu red, en HTTP simple. El mensaje de descubrimiento lo envía Gladys (`network_discovery`: `udp-active-broadcast` en el puerto 32227), porque el contenedor no puede difundir. Nada sale de tu casa. `/data` guarda los servidores encontrados, las capacidades de cada dispositivo y los valores que comparan los disparadores.

## Dispositivos y funciones

| Tipo Alpaca            | Funciones                                                                | Categoría / tipo                                 |
| ---------------------- | ------------------------------------------------------------------------ | ------------------------------------------------ |
| Monitor de seguridad   | Riesgo para la observación (0 seguro, 3 inseguro)                        | `risk` / `integer`                               |
| Estación meteorológica | Temperatura, punto de rocío, temperatura del cielo (°C)                  | `temperature-sensor` / `decimal`                 |
|                        | Humedad (%), presión (hPa), intensidad de lluvia (mm/h)                  | `humidity`, `pressure`, `precipitation-sensor`   |
|                        | Velocidad y rachas de viento (m/s), dirección (°)                        | `speed-sensor`, `angle-sensor`                   |
|                        | Nubosidad (%), calidad del cielo (mag/arcsec²), brillo del cielo (lux)   | `counter-sensor`, `light-sensor`                 |
| Techo o cúpula         | Techo (abrir, cerrar, detener), techo cerrado, estado del techo, acimut  | `shutter` / `state`, `opening-sensor`, `text`    |
| Montura del telescopio | Estado (aparcado, moviéndose, siguiendo), seguimiento                    | `text`, `switch` / `binary`                      |
| Tapa y panel de flats  | Tapa (abrir, cerrar, detener), estado de la tapa, brillo del panel       | `shutter` / `state`, `text`, `switch` / `dimmer` |
| Caja de interruptores  | Cada salida: encendido / apagado, valor variable o valor de solo lectura | `switch` / `binary` o `dimmer`, `counter-sensor` |

El identificador externo viene del `UniqueID` que el servidor da a cada dispositivo: sobrevive a un cambio de dirección. Cámaras, enfocadores, ruedas de filtros y rotadores se quedan en tu software de captura y no se ofrecen.

## Disparadores, acciones de escena y widgets

![Ilustración generada de los dos widgets: el observatorio con los mosaicos del cielo, la seguridad, el techo, el telescopio y la tapa, y la lista de dispositivos Alpaca — no es una captura de pantalla](docs/assets/widgets.es.png)

Widgets:

- **Observatorio**: nubosidad, calidad del cielo, temperatura, margen de rocío (temperatura menos punto de rocío, en naranja por debajo de 2 °C), viento y humedad; seguridad, techo, telescopio y tapa; **Abrir el techo**, **Cerrar el techo** y **Asegurar** (con confirmación) cuando el control está permitido.
- **Dispositivos Alpaca**: dispositivos que responden y mudos, la lista con los mudos primero, el detalle al tocar (servidor, controlador, versión de interfaz, identificador único, última respuesta, error), **Buscar de nuevo**.

Disparadores: **Un techo o una tapa está en error** (filtros: dispositivo, techo o tapa), **Un dispositivo Alpaca deja de responder o vuelve a responder** (filtros: dispositivo, perdido o de vuelta). Seguro / inseguro, techo abierto / cerrado, temperaturas… son funciones de dispositivo: usa para ellas los disparadores de dispositivo de Gladys.

Acciones (requieren «Permitir el control»): **Asegurar el observatorio** (aparcar los telescopios, esperarlos hasta 60 s, luego cerrar techos y tapas y apagar los paneles de flats; salidas: órdenes enviadas, errores), **Aparcar un telescopio o cúpula**, **Desaparcar un telescopio**.

Ejemplos:

- Cuando el riesgo para la observación pasa a 3 (lluvia, nubes) → asegurar el observatorio → notificar.
- Cuando un dispositivo Alpaca deja de responder de noche → notificar, y asegurar con lo que aún responde.
- Al amanecer → aparcar el telescopio, apagar las resistencias antirrocío (caja de interruptores).

## Requisitos

- Gladys Assistant **5.3.0** o posterior (las instancias anteriores no pueden instalarla).
- Un servidor ASCOM Alpaca en tu red: ASCOM Remote (para los controladores ASCOM de un PC Windows), un dispositivo con Alpaca integrado, INDIGO con su agente Alpaca, o los simuladores Alpaca oficiales para probar sin hardware.
- Para el descubrimiento, un servidor que responda al descubrimiento Alpaca (la mayoría lo hace); si no, introduce su dirección.

## Instalación

- **Desde la tienda**: Integraciones → ASCOM Alpaca → Instalar.
- **Desde la URL del repositorio**: Integraciones → integración externa → `https://github.com/William-De71/gladys-ascom-alpaca`.
- **Modo desarrollador**: ejecuta `npm start` con las variables que da Gladys (ver Desarrollo).

## Configuración

| Campo o botón                        | Por defecto | Significado                                                         |
| ------------------------------------ | ----------- | ------------------------------------------------------------------- |
| Buscar servidores Alpaca en la red   | sí          | Descubrimiento UDP 32227, al iniciar y en cada búsqueda             |
| Servidores Alpaca (opcional)         | —           | `192.168.1.30:11111, 192.168.1.31:32323` (puerto 11111 por defecto) |
| Intervalo de lectura                 | 5 s         | 2, 5, 10 o 30 s; la meteo cada 30 s como máximo                     |
| Permitir el control                  | no          | Techo, tapa, panel de flats, seguimiento, aparcado, interruptores   |
| Idioma de los textos del dispositivo | automático  | Nombres de las funciones y estados                                  |
| Probar la conexión                   | —           | Busca, contacta con los servidores, lista sus dispositivos          |

## Uso

1. Inicia tu servidor Alpaca y pulsa **Probar la conexión** (Integraciones → ASCOM Alpaca → Configuración).
2. **Descubrir**, luego añade los dispositivos de tu observatorio.
3. Añade los widgets **Observatorio** y **Dispositivos Alpaca** a un panel.
4. Prueba tus escenas de día con el control permitido, el telescopio apuntando lejos del techo.

## Desarrollo

```bash
npm install
npm test                       # node --test, nunca toca la red
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg desde docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<idioma>.png
```

En local, el SDK lee `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` y `GLADYS_INTEGRATION_SELECTOR` (dados por Gladys en modo desarrollador), y la integración lee `TZ` (primera estimación del idioma). `DEBUG=gladys-integration-sdk` muestra los registros del SDK. Los [simuladores Alpaca](https://github.com/ASCOMInitiative/ASCOM.Alpaca.Simulators) oficiales (Linux, macOS, Windows) ofrecen todos los tipos de dispositivo sin hardware.

Las pruebas cubren el cliente (URL, `ClientID` y `ClientTransactionID`, cuerpos de formulario, respuestas con cualquier mayúscula, números de error ASCOM, respuestas de descubrimiento, direcciones introducidas), el modelo (capacidades, `DeviceState` o propiedad por propiedad, conexión), los dispositivos (campos que exige el Descubrimiento, pares categoría / tipo, unidades, estados), las órdenes y el orden del aseguramiento, los eventos de escena, los widgets (`validateWidgetContent`), el manifiesto, los cuatro idiomas, el script de publicación y toda la integración contra el Gladys falso del SDK y un observatorio ficticio que responde como un servidor Alpaca (descubrimiento, lecturas, control desactivado, órdenes, aseguramiento, disparadores, servidor mudo, reinicio). `test/structure.test.js` congela cada clave guardada por los usuarios.

## Proceso de publicación

![Pipeline de publicación (ilustración)](docs/assets/release-pipeline.svg)

Cada fusión en `main` lanza la CI y luego calcula la versión a partir de los [Conventional Commits](https://www.conventionalcommits.org/es/) desde la última etiqueta: `feat` → menor, `fix` / `perf` → parche, `!` o `BREAKING CHANGE` → mayor (una menor antes de 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` solos no publican nada. Se genera la sección del changelog, se sube la etiqueta, se construye la imagen multiarquitectura, luego `main` recibe el commit de publicación, se crea la GitHub Release y un último job comprueba la imagen pública, el validador de la tienda y el topic.

- El título de la pull request se convierte en el commit squash y luego en la línea del changelog: escríbelo en inglés, para el usuario (`pr-title.yml` lo comprueba). Nunca edites `CHANGELOG.md` a mano.
- La 1.0.0 es una decisión: Actions → Release → Run workflow con `release-as: 1.0.0`. `dry-run` muestra la versión y las notas sin publicar nada.
- **Rama protegida**: los rulesets exigen una pull request en `main` y bloquean las etiquetas `v*`; solo pasan el mantenedor y las deploy keys. La publicación sube con la deploy key del entorno `release` (secreto `RELEASE_DEPLOY_KEY`, solo `main`): una ejecución desde otra rama nunca la obtiene. `build.yml` y `github-release.yml` no arrancan con una etiqueta: la publicación los llama, o lánzalos a mano (Actions → Run workflow, con `version` para la imagen) para terminar una publicación.
- Tras la primera publicación, haz público el paquete de `ghcr.io` (Package settings → Change visibility), o Gladys no podrá descargarlo.

## Solución de problemas

Ver [docs/es.md](docs/es.md#solución-de-problemas). Informa de los problemas con las versiones de Gladys y de la integración, tu servidor y dispositivos Alpaca, el resultado de «Probar la conexión» y los registros de la integración.

## Contribuir

Las issues y pull requests son bienvenidas. Ejecuta `npm run format:check && npm run lint && npm test` antes de abrir una pull request, y deja sin cambios cada identificador externo y cada clave guardada (ver [CLAUDE.md](CLAUDE.md)).

## Seguridad

Ver [SECURITY.md](SECURITY.md): informa de las vulnerabilidades en privado. Alpaca no tiene autenticación: cualquiera en tu red puede controlar un servidor Alpaca, con o sin Gladys. Mantén tu observatorio en tu red local y nunca abras los puertos Alpaca a Internet. En Gladys, mover el hardware está desactivado por defecto.

## Capturas pendientes

Las imágenes de arriba son ilustraciones, no capturas de pantalla. Las capturas reales irán en `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (descubrimiento, control y «Probar la conexión»), `discovery.png` (los dispositivos de un observatorio), `device.png` (un techo), `scene.png` (la acción «Asegurar el observatorio»).

## Licencia

[Licencia Apache 2.0](LICENSE) — ver también [NOTICE](NOTICE). ASCOM y Alpaca son estándares de la ASCOM Initiative; los hechos del protocolo vienen de sus especificaciones oficiales (MIT), no se copió ningún código. Gracias a la documentación y al SDK de Gladys.
