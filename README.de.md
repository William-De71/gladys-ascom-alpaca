# Gladys ASCOM Alpaca

[English](README.md) · [Français](README.fr.md) · **Deutsch** · [Español](README.es.md)

[![Lizenz: Apache-2.0](https://img.shields.io/badge/Lizenz-Apache--2.0-blue.svg)](LICENSE)
[![Neueste Version](https://img.shields.io/github/v/release/William-De71/gladys-ascom-alpaca?sort=semver)](https://github.com/William-De71/gladys-ascom-alpaca/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-ascom-alpaca/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-ascom-alpaca/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![ASCOM Alpaca für Gladys Assistant](cover.jpg)

Externe [Gladys-Assistant](https://gladysassistant.com)-Integration für die **Sternwarte eines Amateurastronomen**, über **ASCOM Alpaca**, den Netzwerkstandard der Astronomie-Software: Sicherheitsmonitor, Wetterstation, Rolldach oder Kuppel, Teleskopmontierung, Abdeckung und Flatpanel, Schaltboxen. Gladys überwacht Himmel und Hardware und kann das Dach schließen, wenn Regen kommt.

Benutzerdokumentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Nicht mit der ASCOM Initiative verbunden. Nach den offiziellen Alpaca-Spezifikationen geschrieben und gegen eine erfundene Sternwarte getestet, die ihnen folgt; noch nicht mit echter Hardware oder den offiziellen Alpaca-Simulatoren.

## Funktionen

- **Erkennung**: Gladys sendet die Alpaca-Erkennungsnachricht (UDP 32227) und findet die Server deines Netzwerks; oder gib ihre Adressen ein.
- **Ein Gladys-Gerät pro Alpaca-Gerät**, mit nur den Funktionen, die es wirklich hat (nicht implementierte Elemente werden weggelassen).
- Abfrage alle 2 bis 30 Sekunden (das Wetter höchstens alle 30 s), in einer einzigen `DeviceState`-Anfrage, wenn das Gerät sie kennt (ASCOM Platform 7).
- **Die Steuerung ist standardmäßig aus**: Gladys liest nur, bis du ihr erlaubst, Dach, Abdeckung, Flatpanel, Nachführung und Schalter zu bewegen.
- **2 Szenen-Auslöser**, **3 Szenen-Aktionen** und **2 Dashboard-Widgets** (unten), ein Button **Verbindung testen**.
- Vier Sprachen überall: Englisch, Französisch, Deutsch, Spanisch.

## Funktionsweise

![Architektur: Gladys sendet die Erkennung, der Container der Integration liest und steuert die Alpaca-Server des Netzwerks (Illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[Container gladys-ascom-alpaca]
  I -- "Geräte, geänderte Zustände, Szenen-Ereignisse, Widgets" --> G
  G -- "UDP 32227 alpacadiscovery1 (scanNetwork)" --> A[Alpaca-Server]
  I -- "GET /management/v1/configureddevices" --> A
  I -- "GET /api/v1/{type}/{n}/devicestate, PUT /api/v1/{type}/{n}/closeshutter…" --> A
  S[(/data/state.json)] -- "Server, Fähigkeiten, Momentaufnahmen der Auslöser" --> I
```

Vom Regen zum geschlossenen Dach:

```mermaid
sequenceDiagram
  participant U as Benutzer
  participant G as Gladys
  participant I as Integration
  participant A as Alpaca-Server
  I->>G: scanNetwork udp-active-broadcast 32227
  G-->>I: Antwort {"AlpacaPort": 11111} von 192.168.1.30
  I->>A: configureddevices, dann die Fähigkeiten jedes Geräts
  I->>G: erkannte Geräte
  U->>G: Erkennung, Sicherheitsmonitor, Dach und Montierung hinzufügen
  A-->>I: SafetyMonitor IsSafe = false (Regen)
  I->>G: Beobachtungsrisiko = 3
  G->>I: Szenen-Aktion secure_observatory
  I->>A: Teleskop park, auf AtPark warten, Kuppel closeshutter, Abdeckung closecover
  I->>G: Dach geschlossen = 1
```

### Transport

`transports: ["local"]`: die Integration spricht nur mit den Alpaca-Servern deines Netzwerks, über einfaches HTTP. Die Erkennungsnachricht sendet Gladys (`network_discovery`: `udp-active-broadcast` auf Port 32227), weil der Container nicht senden kann. Nichts verlässt dein Zuhause. `/data` speichert die gefundenen Server, die Fähigkeiten jedes Geräts und die Werte, die die Auslöser vergleichen.

## Geräte und Funktionen

| Alpaca-Typ              | Funktionen                                                              | Kategorie / Typ                                     |
| ----------------------- | ----------------------------------------------------------------------- | --------------------------------------------------- |
| Sicherheitsmonitor      | Beobachtungsrisiko (0 sicher, 3 unsicher)                               | `risk` / `integer`                                  |
| Wetterstation           | Temperatur, Taupunkt, Himmelstemperatur (°C)                            | `temperature-sensor` / `decimal`                    |
|                         | Luftfeuchtigkeit (%), Luftdruck (hPa), Regenrate (mm/h)                 | `humidity`, `pressure`, `precipitation-sensor`      |
|                         | Windgeschwindigkeit und Böen (m/s), Richtung (°)                        | `speed-sensor`, `angle-sensor`                      |
|                         | Bewölkung (%), Himmelsqualität (mag/arcsec²), Himmelshelligkeit (lux)   | `counter-sensor`, `light-sensor`                    |
| Dach oder Kuppel        | Dach (öffnen, schließen, stoppen), Dach geschlossen, Dachstatus, Azimut | `shutter` / `state`, `opening-sensor`, `text`       |
| Teleskopmontierung      | Status (geparkt, schwenkt, führt nach), Nachführung                     | `text`, `switch` / `binary`                         |
| Abdeckung und Flatpanel | Abdeckung (öffnen, schließen, stoppen), Abdeckungsstatus, Helligkeit    | `shutter` / `state`, `text`, `switch` / `dimmer`    |
| Schaltbox               | Jeder Ausgang: an / aus, variabler Wert oder schreibgeschützter Wert    | `switch` / `binary` oder `dimmer`, `counter-sensor` |

Die externe ID stammt aus der `UniqueID`, die der Server jedem Gerät gibt: sie übersteht einen Adresswechsel. Kameras, Fokussierer, Filterräder und Rotatoren bleiben bei deiner Aufnahmesoftware und werden nicht angeboten.

## Szenen-Auslöser, Aktionen und Widgets

![Generierte Illustration der zwei Widgets: die Sternwarte mit den Himmelskacheln, Sicherheit, Dach, Teleskop und Abdeckung, und die Liste der Alpaca-Geräte — kein Screenshot](docs/assets/widgets.de.png)

Widgets:

- **Sternwarte**: Bewölkung, Himmelsqualität, Temperatur, Taupunktabstand (Temperatur minus Taupunkt, orange unter 2 °C), Wind und Luftfeuchtigkeit; Sicherheit, Dach, Teleskop und Abdeckung; **Dach öffnen**, **Dach schließen** und **Sichern** (mit Bestätigung), wenn die Steuerung erlaubt ist.
- **Alpaca-Geräte**: antwortende und stumme Geräte, die Liste mit den stummen zuerst, Details per Tippen (Server, Treiber, Schnittstellenversion, eindeutige ID, letzte Antwort, Fehler), **Erneut suchen**.

Szenen-Auslöser: **Ein Dach oder eine Abdeckung meldet einen Fehler** (Filter: Gerät, Dach oder Abdeckung), **Ein Alpaca-Gerät antwortet nicht mehr oder wieder** (Filter: Gerät, verloren oder zurück). Sicher / unsicher, Dach offen / geschlossen, Temperaturen… sind Gerätefunktionen: nutze dafür die Geräte-Auslöser von Gladys.

Szenen-Aktionen (sie erfordern „Steuerung erlauben“): **Sternwarte sichern** (Teleskope parken, bis zu 60 s auf sie warten, dann Dächer und Abdeckungen schließen und Flatpanels ausschalten; Ausgaben: gesendete Befehle, Fehler), **Teleskop oder Kuppel parken**, **Teleskop entparken**.

Beispiele:

- Wenn das Beobachtungsrisiko auf 3 steigt (Regen, Wolken) → Sternwarte sichern → benachrichtigen.
- Wenn ein Alpaca-Gerät nachts nicht mehr antwortet → benachrichtigen und mit dem, was noch antwortet, sichern.
- Bei Morgendämmerung → Teleskop parken, Taukappenheizungen ausschalten (Schaltbox).

## Voraussetzungen

- Gladys Assistant **5.3.0** oder neuer (ältere Instanzen können sie nicht installieren).
- Ein ASCOM-Alpaca-Server in deinem Netzwerk: ASCOM Remote (für die ASCOM-Treiber eines Windows-PCs), ein Gerät mit eingebautem Alpaca, INDIGO mit seinem Alpaca-Agenten oder die offiziellen Alpaca-Simulatoren zum Ausprobieren ohne Hardware.
- Für die Erkennung ein Server, der auf die Alpaca-Erkennung antwortet (die meisten tun es); sonst gib seine Adresse ein.

## Installation

- **Aus dem Store**: Integrationen → ASCOM Alpaca → Installieren.
- **Über die Repository-URL**: Integrationen → externe Integration → `https://github.com/William-De71/gladys-ascom-alpaca`.
- **Entwicklermodus**: `npm start` mit den von Gladys gelieferten Variablen starten (siehe Entwicklung).

## Konfiguration

| Feld oder Button                         | Standard    | Bedeutung                                                     |
| ---------------------------------------- | ----------- | ------------------------------------------------------------- |
| Netzwerk nach Alpaca-Servern durchsuchen | ja          | Erkennung über UDP 32227, beim Start und bei jeder Suche      |
| Alpaca-Server (optional)                 | —           | `192.168.1.30:11111, 192.168.1.31:32323` (Standardport 11111) |
| Leseintervall                            | 5 s         | 2, 5, 10 oder 30 s; das Wetter höchstens alle 30 s            |
| Steuerung erlauben                       | nein        | Dach, Abdeckung, Flatpanel, Nachführung, Parken, Schalter     |
| Sprache der Gerätetexte                  | automatisch | Namen der Funktionen und Status                               |
| Verbindung testen                        | —           | Sucht, kontaktiert die Server, listet ihre Geräte auf         |

## Verwendung

1. Starte deinen Alpaca-Server und klicke auf **Verbindung testen** (Integrationen → ASCOM Alpaca → Konfiguration).
2. **Erkennung**, dann die Geräte deiner Sternwarte hinzufügen.
3. Die Widgets **Sternwarte** und **Alpaca-Geräte** zu einem Dashboard hinzufügen.
4. Teste deine Szenen bei Tageslicht mit erlaubter Steuerung, das Teleskop vom Dach weg gerichtet.

## Entwicklung

```bash
npm install
npm test                       # node --test, nie mit Netzwerkzugriff
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg aus docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<Sprache>.png
```

Lokal liest das SDK `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` und `GLADYS_INTEGRATION_SELECTOR` (von Gladys im Entwicklermodus geliefert), und die Integration liest `TZ` (erste Schätzung der Sprache). `DEBUG=gladys-integration-sdk` zeigt die SDK-Logs. Die offiziellen [Alpaca-Simulatoren](https://github.com/ASCOMInitiative/ASCOM.Alpaca.Simulators) (Linux, macOS, Windows) liefern alle Gerätetypen ohne Hardware.

Die Tests decken den Client (URLs, `ClientID` und `ClientTransactionID`, Formular-Bodys, Antworten in jeder Schreibweise, ASCOM-Fehlernummern, Erkennungsantworten, eingegebene Adressen), das Gerätemodell (Fähigkeiten, `DeviceState` oder Eigenschaft für Eigenschaft, Verbindung), die Geräte (von der Erkennung verlangte Felder, Kategorie/Typ-Paare, Einheiten, Zustände), die Befehle und die Reihenfolge des Sicherns, die Szenen-Ereignisse, die Widgets (`validateWidgetContent`), das Manifest, die vier Sprachen, das Release-Skript und die ganze Integration gegen das falsche Gladys des SDK und eine erfundene Sternwarte ab, die wie ein Alpaca-Server antwortet (Erkennung, Abfragen, Steuerung aus, Befehle, Sichern, Auslöser, stummer Server, Neustart). `test/structure.test.js` friert jeden bei Nutzern gespeicherten Schlüssel ein.

## Release-Prozess

![Release-Pipeline (Illustration)](docs/assets/release-pipeline.svg)

Jeder Merge auf `main` startet die CI und berechnet dann die Version aus den [Conventional Commits](https://www.conventionalcommits.org/de/) seit dem letzten Tag: `feat` → Minor, `fix` / `perf` → Patch, `!` oder `BREAKING CHANGE` → Major (ein Minor vor 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` allein veröffentlichen nichts. Der Changelog-Abschnitt wird erzeugt, der Tag gepusht, das Multi-Architektur-Image gebaut, dann erhält `main` den Release-Commit, das GitHub-Release wird erstellt und ein letzter Job prüft das öffentliche Image, den Store-Validator und das Topic.

- Der Titel des Pull Requests wird zum Squash-Commit und dann zur Changelog-Zeile: schreibe ihn auf Englisch, für den Nutzer (`pr-title.yml` prüft ihn). Bearbeite `CHANGELOG.md` nie von Hand.
- 1.0.0 ist eine Entscheidung: Actions → Release → Run workflow mit `release-as: 1.0.0`. `dry-run` zeigt Version und Notizen, ohne etwas zu veröffentlichen.
- **Geschützter Branch**: Rulesets verlangen einen Pull Request auf `main` und sperren die Tags `v*`; nur der Maintainer und Deploy-Keys kommen durch. Das Release pusht mit dem Deploy-Key der Umgebung `release` (Secret `RELEASE_DEPLOY_KEY`, nur `main`): ein Lauf aus einem anderen Branch bekommt ihn nie. `build.yml` und `github-release.yml` starten nicht bei einem Tag: das Release ruft sie auf, oder starte sie von Hand (Actions → Run workflow, mit `version` für das Image), um ein Release abzuschließen.
- Nach dem ersten Release das Paket auf `ghcr.io` öffentlich machen (Package settings → Change visibility), sonst kann Gladys es nicht laden.

## Fehlerbehebung

Siehe [docs/de.md](docs/de.md#fehlerbehebung). Melde Probleme mit den Versionen von Gladys und der Integration, deinem Alpaca-Server und deinen Geräten, dem Ergebnis von „Verbindung testen“ und den Logs der Integration.

## Mitwirken

Issues und Pull Requests sind willkommen. Führe `npm run format:check && npm run lint && npm test` vor einem Pull Request aus und lass jede externe ID und jeden gespeicherten Schlüssel unverändert (siehe [CLAUDE.md](CLAUDE.md)).

## Sicherheit

Siehe [SECURITY.md](SECURITY.md): Sicherheitslücken bitte privat melden. Alpaca hat keine Authentifizierung: jeder in deinem Netzwerk kann einen Alpaca-Server steuern, mit oder ohne Gladys. Lass deine Sternwarte im lokalen Netzwerk und öffne die Alpaca-Ports nie zum Internet. In Gladys ist das Bewegen der Hardware standardmäßig aus.

## Kommende Screenshots

Die Bilder oben sind Illustrationen, keine Screenshots. Echte Screenshots kommen nach `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (Erkennung, Steuerung und „Verbindung testen“), `discovery.png` (die Geräte einer Sternwarte), `device.png` (ein Dach), `scene.png` (die Aktion „Sternwarte sichern“).

## Lizenz

[Apache License 2.0](LICENSE) — siehe auch [NOTICE](NOTICE). ASCOM und Alpaca sind Standards der ASCOM Initiative; die Protokollfakten stammen aus ihren offiziellen Spezifikationen (MIT), kein Code wurde kopiert. Danke an die Dokumentation und das SDK von Gladys.
