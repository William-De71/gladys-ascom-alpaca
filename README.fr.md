# Gladys ASCOM Alpaca

[English](README.md) · **Français** · [Deutsch](README.de.md) · [Español](README.es.md)

[![Licence : Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue.svg)](LICENSE)
[![Dernière version](https://img.shields.io/github/v/release/William-De71/gladys-ascom-alpaca?sort=semver)](https://github.com/William-De71/gladys-ascom-alpaca/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-ascom-alpaca/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-ascom-alpaca/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![ASCOM Alpaca pour Gladys Assistant](cover.jpg)

Intégration externe [Gladys Assistant](https://gladysassistant.com) pour l'**observatoire d'un astronome amateur**, grâce à **ASCOM Alpaca**, le standard réseau des logiciels d'astronomie : moniteur de sécurité, station météo, toit roulant ou coupole, monture du télescope, cache et panneau de flat, boîtiers de prises. Gladys surveille le ciel et le matériel, et peut fermer le toit quand la pluie arrive.

Documentation utilisateur : [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Non affiliée à l'ASCOM Initiative. Écrite d'après les spécifications officielles d'Alpaca et testée contre un observatoire fictif qui les suit ; pas encore contre du vrai matériel ni contre les simulateurs Alpaca officiels.

## Fonctionnalités

- **Découverte** : Gladys diffuse le message de découverte Alpaca (UDP 32227) et trouve les serveurs de votre réseau ; ou saisissez leurs adresses.
- **Un appareil Gladys par appareil Alpaca**, avec seulement les fonctionnalités qu'il possède vraiment (les membres que l'appareil n'implémente pas sont écartés).
- Lecture toutes les 2 à 30 secondes (la météo toutes les 30 s au plus), en une seule requête `DeviceState` quand l'appareil la connaît (ASCOM Platform 7).
- **La commande est désactivée par défaut** : Gladys ne fait que lire tant que vous ne l'autorisez pas à bouger le toit, le cache, le panneau de flat, le suivi et les prises.
- **2 déclencheurs de scène**, **3 actions de scène** et **2 widgets** (ci-dessous), un bouton **Tester la connexion**.
- Quatre langues partout : anglais, français, allemand, espagnol.

## Fonctionnement

![Architecture : Gladys diffuse la découverte, le conteneur de l'intégration lit et pilote les serveurs Alpaca du réseau (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[conteneur gladys-ascom-alpaca]
  I -- "appareils, états modifiés, événements de scène, widgets" --> G
  G -- "UDP 32227 alpacadiscovery1 (scanNetwork)" --> A[serveurs Alpaca]
  I -- "GET /management/v1/configureddevices" --> A
  I -- "GET /api/v1/{type}/{n}/devicestate, PUT /api/v1/{type}/{n}/closeshutter…" --> A
  S[(/data/state.json)] -- "serveurs, capacités, instantanés des déclencheurs" --> I
```

De la pluie à un toit fermé :

```mermaid
sequenceDiagram
  participant U as Utilisateur
  participant G as Gladys
  participant I as Intégration
  participant A as Serveur Alpaca
  I->>G: scanNetwork udp-active-broadcast 32227
  G-->>I: réponse {"AlpacaPort": 11111} de 192.168.1.30
  I->>A: configureddevices, puis les capacités de chaque appareil
  I->>G: appareils découverts
  U->>G: Découverte, ajout du moniteur de sécurité, du toit, de la monture
  A-->>I: SafetyMonitor IsSafe = false (pluie)
  I->>G: risque pour l'observation = 3
  G->>I: action de scène secure_observatory
  I->>A: télescope park, attente de AtPark, coupole closeshutter, cache closecover
  I->>G: toit fermé = 1
```

### Transport

`transports: ["local"]` : l'intégration ne parle qu'aux serveurs Alpaca de votre réseau, en HTTP simple. Le message de découverte est envoyé par Gladys (`network_discovery` : `udp-active-broadcast` sur le port 32227), car le conteneur ne peut pas diffuser. Rien ne sort de chez vous. `/data` garde les serveurs trouvés, les capacités de chaque appareil et les valeurs que comparent les déclencheurs.

## Appareils et fonctionnalités

| Type Alpaca              | Fonctionnalités                                                                  | Catégorie / type                                  |
| ------------------------ | -------------------------------------------------------------------------------- | ------------------------------------------------- |
| Moniteur de sécurité     | Risque pour l'observation (0 sûr, 3 dangereux)                                   | `risk` / `integer`                                |
| Station météo            | Température, point de rosée, température du ciel (°C)                            | `temperature-sensor` / `decimal`                  |
|                          | Humidité (%), pression (hPa), intensité de pluie (mm/h)                          | `humidity`, `pressure`, `precipitation-sensor`    |
|                          | Vitesse du vent et rafales (m/s), direction (°)                                  | `speed-sensor`, `angle-sensor`                    |
|                          | Couverture nuageuse (%), qualité du ciel (mag/arcsec²), luminosité du ciel (lux) | `counter-sensor`, `light-sensor`                  |
| Toit ou coupole          | Toit (ouvrir, fermer, arrêter), toit fermé, état du toit, azimut                 | `shutter` / `state`, `opening-sensor`, `text`     |
| Monture du télescope     | État (parqué, en mouvement, suivi), suivi                                        | `text`, `switch` / `binary`                       |
| Cache et panneau de flat | Cache (ouvrir, fermer, arrêter), état du cache, luminosité du panneau            | `shutter` / `state`, `text`, `switch` / `dimmer`  |
| Boîtier de prises        | Chaque sortie : marche / arrêt, valeur variable, ou valeur en lecture seule      | `switch` / `binary` ou `dimmer`, `counter-sensor` |

L'identifiant externe vient du `UniqueID` que le serveur donne à chaque appareil : il survit à un changement d'adresse. Caméras, focuseurs, roues à filtres et rotateurs restent dans votre logiciel d'acquisition et ne sont pas proposés.

## Déclencheurs, actions de scène et widgets

![Illustration générée des deux widgets : l'observatoire avec les tuiles du ciel, la sécurité, le toit, le télescope et le cache, et la liste des appareils Alpaca — pas une capture d'écran](docs/assets/widgets.fr.png)

Widgets :

- **Observatoire** : couverture nuageuse, qualité du ciel, température, marge de rosée (température moins point de rosée, en orange sous 2 °C), vent et humidité ; sécurité, toit, télescope et cache ; **Ouvrir le toit**, **Fermer le toit** et **Mettre en sécurité** (avec confirmation) quand la commande est autorisée.
- **Appareils Alpaca** : appareils qui répondent et muets, la liste avec les muets en premier, le détail au toucher (serveur, pilote, version d'interface, identifiant unique, dernière réponse, erreur), **Chercher à nouveau**.

Déclencheurs : **Un toit ou un cache est en erreur** (filtres : appareil, toit ou cache), **Un appareil Alpaca ne répond plus ou répond à nouveau** (filtres : appareil, perdu ou revenu). Sûr / dangereux, toit ouvert / fermé, températures… sont des fonctionnalités d'appareil : utilisez pour elles les déclencheurs d'appareil de Gladys.

Actions (elles nécessitent « Autoriser la commande ») : **Mettre l'observatoire en sécurité** (parquer les télescopes, les attendre jusqu'à 60 s, puis fermer les toits et les caches et éteindre les panneaux de flat ; sorties : commandes envoyées, erreurs), **Parquer un télescope ou une coupole**, **Déparquer un télescope**.

Exemples :

- Quand le risque pour l'observation passe à 3 (pluie, nuages) → mettre l'observatoire en sécurité → notifier.
- Quand un appareil Alpaca ne répond plus la nuit → notifier, et mettre en sécurité avec ce qui répond encore.
- À l'aube → parquer le télescope, éteindre les résistances chauffantes (boîtier de prises).

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent (les instances plus anciennes ne peuvent pas l'installer).
- Un serveur ASCOM Alpaca sur votre réseau : ASCOM Remote (pour les pilotes ASCOM d'un PC Windows), un appareil Alpaca natif, INDIGO avec son agent Alpaca, ou les simulateurs Alpaca officiels pour essayer sans matériel.
- Pour la découverte, un serveur qui répond à la découverte Alpaca (la plupart le font) ; sinon saisissez son adresse.

## Installation

- **Depuis le store** : Intégrations → ASCOM Alpaca → Installer.
- **Depuis l'URL du dépôt** : Intégrations → intégration externe → `https://github.com/William-De71/gladys-ascom-alpaca`.
- **Mode développeur** : lancez `npm start` avec les variables fournies par Gladys (voir Développement).

## Configuration

| Champ ou bouton                            | Défaut      | Rôle                                                             |
| ------------------------------------------ | ----------- | ---------------------------------------------------------------- |
| Chercher les serveurs Alpaca sur le réseau | oui         | Découverte UDP 32227, au démarrage et à chaque recherche         |
| Serveurs Alpaca (facultatif)               | —           | `192.168.1.30:11111, 192.168.1.31:32323` (port 11111 par défaut) |
| Intervalle de lecture                      | 5 s         | 2, 5, 10 ou 30 s ; la météo toutes les 30 s au plus              |
| Autoriser la commande                      | non         | Toit, cache, panneau de flat, suivi, parcage, prises             |
| Langue des textes de l'appareil            | automatique | Noms des fonctionnalités et états                                |
| Tester la connexion                        | —           | Cherche, contacte les serveurs, liste leurs appareils            |

## Utilisation

1. Démarrez votre serveur Alpaca, puis cliquez sur **Tester la connexion** (Intégrations → ASCOM Alpaca → Configuration).
2. **Découverte**, puis ajoutez les appareils de votre observatoire.
3. Ajoutez les widgets **Observatoire** et **Appareils Alpaca** à un tableau de bord.
4. Testez vos scènes de jour avec la commande autorisée, le télescope pointé loin du toit.

## Développement

```bash
npm install
npm test                       # node --test, sans jamais toucher au réseau
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg depuis docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<langue>.png
```

En local, le SDK lit `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` et `GLADYS_INTEGRATION_SELECTOR` (fournis par Gladys en mode développeur), et l'intégration lit `TZ` (première estimation de la langue). `DEBUG=gladys-integration-sdk` affiche les journaux du SDK. Les [simulateurs Alpaca](https://github.com/ASCOMInitiative/ASCOM.Alpaca.Simulators) officiels (Linux, macOS, Windows) fournissent tous les types d'appareils sans matériel.

Les tests couvrent le client (URL, `ClientID` et `ClientTransactionID`, corps de formulaire, réponses quelle que soit la casse, numéros d'erreur ASCOM, réponses de découverte, adresses saisies), le modèle (capacités, `DeviceState` ou propriété par propriété, connexion), les appareils (champs exigés par la Découverte, couples catégorie / type, unités, états), les commandes et l'ordre de la mise en sécurité, les événements de scène, les widgets (`validateWidgetContent`), le manifeste, les quatre langues, le script de release, et toute l'intégration contre le faux Gladys du SDK et un observatoire fictif qui répond comme un serveur Alpaca (découverte, lectures, commande désactivée, commandes, mise en sécurité, déclencheurs, serveur muet, redémarrage). `test/structure.test.js` fige chaque clé stockée chez les utilisateurs.

## Processus de release

![Pipeline de release (illustration)](docs/assets/release-pipeline.svg)

Chaque fusion sur `main` lance la CI, puis calcule la version à partir des [Conventional Commits](https://www.conventionalcommits.org/fr/) depuis le dernier tag : `feat` → mineure, `fix` / `perf` → correctif, `!` ou `BREAKING CHANGE` → majeure (une mineure avant 1.0.0) ; `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` seuls ne publient rien. La section du changelog est générée, le tag poussé, l'image multi-architecture construite, puis `main` reçoit le commit de release, la GitHub Release est créée et un dernier job vérifie l'image publique, le validateur du store et le topic.

- Le titre de la pull request devient le commit squash, puis la ligne du changelog : écrivez-le en anglais, pour l'utilisateur (`pr-title.yml` le vérifie). Ne modifiez jamais `CHANGELOG.md` à la main.
- La 1.0.0 est une décision : Actions → Release → Run workflow avec `release-as: 1.0.0`. `dry-run` affiche la version et les notes sans rien publier.
- **Branche protégée** : des rulesets imposent une pull request sur `main` et verrouillent les tags `v*` ; seuls le mainteneur et les deploy keys passent. La release pousse avec la deploy key de l'environnement `release` (secret `RELEASE_DEPLOY_KEY`, `main` seulement) : un run lancé depuis une autre branche ne l'obtient jamais. `build.yml` et `github-release.yml` ne démarrent pas sur un tag : la release les appelle, ou lancez-les à la main (Actions → Run workflow, avec `version` pour l'image) pour terminer une release.
- Après la première release, rendez le package `ghcr.io` public (Package settings → Change visibility), sinon Gladys ne peut pas le télécharger.

## Dépannage

Voir [docs/fr.md](docs/fr.md#dépannage). Signalez un problème avec les versions de Gladys et de l'intégration, votre serveur et vos appareils Alpaca, le résultat de « Tester la connexion » et les journaux de l'intégration.

## Contribuer

Les issues et pull requests sont les bienvenues. Lancez `npm run format:check && npm run lint && npm test` avant d'ouvrir une pull request, et gardez inchangés chaque identifiant externe et chaque clé stockée (voir [CLAUDE.md](CLAUDE.md)).

## Sécurité

Voir [SECURITY.md](SECURITY.md) : signalez les vulnérabilités en privé. Alpaca n'a pas d'authentification : toute personne de votre réseau peut piloter un serveur Alpaca, avec ou sans Gladys. Gardez votre observatoire sur votre réseau local, et n'ouvrez jamais les ports Alpaca sur Internet. Dans Gladys, bouger le matériel est désactivé par défaut.

## Captures à venir

Les images ci-dessus sont des illustrations, pas des captures d'écran. Les vraies captures iront dans `docs/assets/screenshots/` (PNG, 1280 × 800) : `configuration.png` (découverte, commande et « Tester la connexion »), `discovery.png` (les appareils d'un observatoire), `device.png` (un toit), `scene.png` (l'action « Mettre l'observatoire en sécurité »).

## Licence

[Licence Apache 2.0](LICENSE) — voir aussi [NOTICE](NOTICE). ASCOM et Alpaca sont des standards de l'ASCOM Initiative ; les faits du protocole viennent de ses spécifications officielles (MIT), aucun code n'a été copié. Merci à la documentation et au SDK de Gladys.
