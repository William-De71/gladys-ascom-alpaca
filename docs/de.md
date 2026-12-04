# ASCOM Alpaca

## Überblick

Diese Integration bringt deine **Sternwarte** über **ASCOM Alpaca**, den Netzwerkstandard der Astronomie-Software, in Gladys. Gladys liest deinen Sicherheitsmonitor, deine Wetterstation (Bewölkung, Himmelsqualität, Taupunkt, Wind, Regen), dein Rolldach oder deine Kuppel, deine Teleskopmontierung, deine Abdeckung und dein Flatpanel und deine Schaltboxen; und wenn du es erlaubst, kann sie das Dach öffnen oder schließen, die Montierung parken und die Ausgänge schalten.

Typische Anwendungen: das Dach schließen, sobald der Sicherheitsmonitor „unsicher“ meldet, gewarnt werden, wenn ein Gerät mitten in der Nacht nicht mehr antwortet, die Himmelsbedingungen im Dashboard zeigen, die Taukappenheizungen bei Morgendämmerung ausschalten.

Alles bleibt in deinem Netzwerk: Gladys spricht per einfachem HTTP mit deinen Alpaca-Servern.

## Voraussetzungen

- Gladys Assistant 5.3.0 oder neuer.
- Ein ASCOM-Alpaca-Server in deinem Netzwerk, zum Beispiel:
  - **ASCOM Remote**, das die ASCOM-Treiber eines Windows-PCs im Netzwerk veröffentlicht;
  - ein Gerät mit eingebautem Alpaca (manche Dachsteuerungen, Stromverteiler, Montierungen);
  - **INDIGO** mit seinem Alpaca-Agenten;
  - die offiziellen **Alpaca-Simulatoren** (Linux, macOS, Windows), zum Ausprobieren ganz ohne Hardware.
- Für die automatische Suche ein Server, der auf die Alpaca-Erkennung antwortet (UDP-Port 32227); sonst gibst du seine Adresse ein.

## Konfiguration

1. **Netzwerk nach Alpaca-Servern durchsuchen**: standardmäßig an. Gladys sendet die Alpaca-Erkennungsnachricht beim Start und bei jeder Suche.
2. **Alpaca-Server**: Adressen, die ohne Erkennung erreicht werden, durch Kommas getrennt, zum Beispiel `192.168.1.30:11111` (der Port ist 11111, wenn du ihn weglässt).
3. **Leseintervall**: 2, 5, 10 oder 30 Sekunden (standardmäßig 5). Die Wetterstation wird höchstens alle 30 Sekunden gelesen.
4. **Steuerung erlauben**: standardmäßig aus. Solange sie aus ist, liest Gladys nur und bewegt nie etwas. Schalte sie erst ein, wenn deine Treiber die Hardware schützen (Parksensor der Montierung, Verriegelungen des Dachs), und teste jede Szene bei Tageslicht.
5. Klicke auf **Verbindung testen**: das Netzwerk wird durchsucht, jeder Server kontaktiert und seine Geräte aufgelistet.

## Verwendung

### Geräte

Öffne **Erkennung**: jedes Alpaca-Gerät wird zu einem Gladys-Gerät, mit nur den Funktionen, die es wirklich hat.

- **Sicherheitsmonitor**: „Beobachtungsrisiko“, 0 wenn beobachtet werden kann, 3 wenn nicht (Regen, Wolken, Wind, wie dein Monitor entscheidet).
- **Wetterstation**: Temperatur, Taupunkt, Himmelstemperatur, Luftfeuchtigkeit, Luftdruck, Regenrate, Windgeschwindigkeit und Böen, Windrichtung, Bewölkung (%), Himmelshelligkeit (lux) und Himmelsqualität (mag/arcsec²).
- **Dach oder Kuppel**: „Dach“ zum Öffnen, Schließen oder Stoppen, „Dach geschlossen“, der Status (offen, geschlossen, öffnet, schließt, Fehler) und der Azimut einer drehbaren Kuppel.
- **Teleskopmontierung**: ihr Status (geparkt, schwenkt, führt nach, nicht geparkt) und die Nachführung, an oder aus.
- **Abdeckung und Flatpanel**: die Abdeckung (öffnen, schließen, stoppen), ihr Status und die Helligkeit des Flatpanels (0 ist aus).
- **Schaltbox**: eine Funktion pro Ausgang, so benannt wie die Box sie nennt: an / aus, ein variabler Wert (Taukappenheizung) oder ein nur lesbarer Wert (Spannung).

Kameras, Fokussierer, Filterräder und Rotatoren gehören zu deiner Aufnahmesoftware und werden nicht angeboten.

### Dashboard-Widgets

![Generierte Illustration der zwei Widgets: die Sternwarte mit den Himmelskacheln, Sicherheit, Dach, Teleskop und Abdeckung, und die Liste der Alpaca-Geräte — kein Screenshot](https://raw.githubusercontent.com/William-De71/gladys-ascom-alpaca/main/docs/assets/widgets.de.png)

- **Sternwarte**: der Himmel in Kacheln (Bewölkung, Himmelsqualität, Temperatur, Taupunktabstand, Wind, Luftfeuchtigkeit; der Taupunktabstand ist der Abstand zwischen Temperatur und Taupunkt, orange unter 2 °C, wenn die Optik beschlägt), dann Sicherheit, Dach, Teleskop und Abdeckung. Mit erlaubter Steuerung: **Dach öffnen**, **Dach schließen** und **Sichern**, jeweils mit Bestätigung.
- **Alpaca-Geräte**: wie viele Geräte antworten, wie viele stumm sind, die Liste mit den stummen zuerst; tippe auf ein Gerät für Server, Treiber, eindeutige ID, letzte Antwort und Fehler. **Erneut suchen** startet eine neue Erkennung.

### Szenen

Aktion **Sternwarte sichern**: parkt die Teleskope, wartet bis zu 60 Sekunden, bis sie geparkt sind, schließt dann Dächer und Kuppeln, schließt die Abdeckungen und schaltet die Flatpanels aus. Jeder Schritt lässt sich abschalten. Ihre Ausgaben: die Zahl der gesendeten Befehle und die Fehler. Ein bereits sicheres Gerät erhält nichts.

Aktionen **Teleskop oder Kuppel parken** und **Teleskop entparken**.

Diese drei Aktionen erfordern „Steuerung erlauben“.

Auslöser **Ein Dach oder eine Abdeckung meldet einen Fehler**: Dach, Kuppelspalt oder Abdeckung melden den Status Fehler (blockiert, Sensorfehler…).

Auslöser **Ein Alpaca-Gerät antwortet nicht mehr oder wieder**: sein Server ist aus, das Netzwerk getrennt, der Treiber abgestürzt — oder alles ist zurück.

Für sicher / unsicher, offen / geschlossen, Temperaturen oder Bewölkung nutze die Geräte-Auslöser von Gladys („wenn das Beobachtungsrisiko 3 ist“).

Beispiele:

- Wenn das Beobachtungsrisiko auf 3 steigt → Sternwarte sichern → eine Benachrichtigung mit eventuellen Fehlern senden.
- Wenn ein Alpaca-Gerät zwischen 22 und 6 Uhr nicht mehr antwortet → benachrichtigen, dann Sternwarte mit dem sichern, was noch antwortet.
- Bei Sonnenaufgang → Teleskop parken → die Ausgänge „Dew heater“ ausschalten.

### Transport

Nur lokal: Gladys spricht per einfachem HTTP in deinem Netzwerk mit deinen Alpaca-Servern und sendet die Erkennungsnachricht auf UDP-Port 32227 selbst (der Container der Integration kann nicht senden). Alpaca hat kein Passwort: jeder in deinem Netzwerk kann deine Sternwarte steuern, mit oder ohne Gladys. Öffne die Alpaca-Ports nie zum Internet.

## Fehlerbehebung

- **„Noch kein Alpaca-Server“**: die Suche hat nichts gefunden. Prüfe, ob der Server läuft und seine Erkennung an ist, oder gib seine Adresse unter „Alpaca-Server“ ein.
- **„antwortet nicht“**: falsche Adresse oder falscher Port, Server aus oder eine Firewall auf dem Computer des Servers.
- **Ein Gerät fehlt**: Gladys bietet nur Sicherheitsmonitore, Wetterstationen, Dächer und Kuppeln, Montierungen, Abdeckungen und Flatpanels sowie Schaltboxen an. Klicke auf „Erneut suchen“, nachdem du dem Server ein Gerät hinzugefügt hast.
- **Eine Funktion fehlt**: das Gerät implementiert sie nicht (der Treiber antwortet „nicht implementiert“). Lösche das Gerät in Gladys und füge es nach einem Treiber-Update erneut hinzu.
- **„Steuerung aus“**: aktiviere „Steuerung erlauben“ in der Konfiguration.
- **Das Dach hat sich nach „Sichern“ nicht geschlossen**: lies die Fehler in den Ausgaben der Aktion; ein Treiber kann das Schließen verweigern, solange die Montierung nicht geparkt ist. Die Aktion wartet 60 Sekunden auf die Montierung, schließt dann trotzdem und meldet es.
- **Die Werte frieren ein**: das Gerät hat „nicht verbunden“ geantwortet: Gladys verbindet es selbst wieder. Wenn es anhält, starte den Alpaca-Server neu.
