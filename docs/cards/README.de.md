# Kronoterm-Karten für Home Assistant

[English](README.en.md) · [Italiano](README.it.md) · **Deutsch** · [Slovenščina](README.sl.md) · [Français](README.fr.md) · [Español](README.es.md)

Die Integration enthält **sechs Kartentypen**, acht Karten auf einem vollständigen Dashboard. Sie sind dem Kronoterm-Portal nachempfunden, sodass Sie alles an den gewohnten Stellen finden. Es muss nichts heruntergeladen und keine Ressource hinzugefügt werden: Die Karten werden zusammen mit der Integration installiert.

## Die sechs Karten auf einen Blick

Diese Karten fügt die Integration zu Home Assistant hinzu. Die Namen sind italienisch, genau so, wie sie in der Kartenauswahl stehen.

| Vorschau | Name in der Kartenauswahl | YAML-Typ | Wofür sie da ist |
| --- | --- | --- | --- |
| <img src="../images/cards/thumb-base.png" alt="Vorschau der Karte Kronoterm - Base" width="180"> | **[Kronoterm - Base](#1-base-karte-hauptkarte)** | `custom:kronoterm-base-card` | Die Hauptkarte: die ganze Anlage in einer animierten Zeichnung, mit Temperaturen, Inverterfrequenz, Verbrauch und einem Diagramm der letzten 24 Stunden. |
| <img src="../images/cards/thumb-system.png" alt="Vorschau der Karte Kronoterm - controllo del sistema" width="180"> | **[Kronoterm - controllo del sistema](#2-systemkarte-wie-controllo-del-sistema-im-portal)** | `custom:kronoterm-system-card` | Was die Pumpe gerade tut, Vorlauf, Rücklauf und Druck sowie der Zustand von Speicher, Fußbodenheizung und Warmwasser. |
| <img src="../images/cards/thumb-control-floor.png" alt="Vorschau der Karte Kronoterm - comandi circuito" width="180"> | **[Kronoterm - comandi circuito](#3-bedienkarte-fußbodenheizung-wie-die-seite-base-des-portals)** | `custom:kronoterm-control-card`<br>erfordert `circuit: floor` oder `circuit: dhw` | Solltemperatur, Comfort- und Eco-Offsets und Modus OFF / AUTO / ON eines Kreises. Kapitel: [Fußbodenheizung](#3-bedienkarte-fußbodenheizung-wie-die-seite-base-des-portals), [Warmwasser](#4-bedienkarte-warmwasser). |
| <img src="../images/cards/thumb-shortcuts.png" alt="Vorschau der Karte Kronoterm - scorciatoie" width="180"> | **[Kronoterm - scorciatoie](#5-verknüpfungskarte-wie-scorciatoie-im-portal)** | `custom:kronoterm-shortcuts-card` | Runde Tasten für Pumpe ein/aus, Antilegionellen-Funktion, schnelle Wassererwärmung, Zirkulation und Wärmequellen. |
| <img src="../images/cards/thumb-schedule.png" alt="Vorschau der Karte Kronoterm - orari" width="180"> | **[Kronoterm - orari](#6-zeitplan-karte-fußbodenheizung)** | `custom:kronoterm-schedule-card`<br>erfordert `circuit: floor` oder `circuit: dhw` | Der Wochenzeitplan eines Kreises, mit geführter Bearbeitung (nur Cloud). Kapitel: [Fußbodenheizung](#6-zeitplan-karte-fußbodenheizung), [Warmwasser](#7-zeitplan-karte-warmwasser). |
| <img src="../images/cards/thumb-compressor.png" alt="Vorschau der Karte Kronoterm - compressore" width="180"> | **[Kronoterm - compressore](#8-kompressorkarte)** | `custom:kronoterm-compressor-card` | Last, Verbrauch, Zyklen, Inverterfrequenz und Abtauungen der letzten 6 Tage. |

> **Alle sechs sind in der Integration enthalten:** Es muss nichts weiter installiert werden. Öffnen Sie *Dashboard bearbeiten → Karte hinzufügen* und suchen Sie nach "Kronoterm". Starten Sie nach einem Update Home Assistant neu und laden Sie die Browserseite mit **Strg+Umschalt+R** neu; in der mobilen App setzen Sie den Frontend-Cache in den App-Einstellungen zurück. Die Vorschaubilder zeigen Beispieldaten; das Bild der Kompressorkarte zeigt nur den oberen Teil.

## Vorbereitung

1. Aktualisieren Sie die Integration in HACS auf die neueste Version.
2. **Home Assistant neu starten.**
3. Browserseite mit **Strg+F5** neu laden (sonst zeigt der Browser evtl. noch die alte Karte).
4. Karten hinzufügen: siehe [So fügen Sie die Karten zum Dashboard hinzu](#so-fügen-sie-die-karten-zum-dashboard-hinzu).

> Zeitpläne funktionieren **nur mit der Cloud-API** (Modbus hat keine Register für Zeitfenster). Die anderen Karten funktionieren mit beiden Verbindungen.

Die Entitäten (Temperaturen, Offsets, Modi, Schalter) werden **automatisch gefunden**. Jede Karte akzeptiert außerdem optionale Schlüssel, um eine bestimmte Entität anzugeben, falls die automatische Suche nicht reicht.

## So fügen Sie die Karten zum Dashboard hinzu

1. **Integration installieren.** Mit HACS: *HACS → ⋮ → Benutzerdefinierte Repositories*, `https://github.com/wifi75/Kronoterm-homeassistant` hinzufügen (Kategorie *Integration*), dann "Kronoterm" suchen und herunterladen. Von Hand: `kronoterm.zip` aus der [neuesten Version](https://github.com/wifi75/Kronoterm-homeassistant/releases/latest) herunterladen und nach `config/custom_components/kronoterm` entpacken.
2. **Home Assistant neu starten** und beim ersten Mal die Integration unter *Einstellungen → Geräte & Dienste* hinzufügen.
3. **Seite mit Strg+F5 neu laden** (Cmd+Umschalt+R auf dem Mac).
4. Dashboard öffnen und **Dashboard bearbeiten** wählen (Stift oben rechts), dann **Karte hinzufügen**.
5. **"Kronoterm" suchen** und eine Karte wählen. Die Base-Karte hat einen visuellen Editor mit Vorschau. Die anderen Karten haben keinen: Es öffnet sich der bereits ausgefüllte YAML-Editor. Für das Warmwasser `circuit: floor` in `circuit: dhw` ändern.
6. Oder **Manuell** wählen und einen der folgenden Blöcke einfügen. Dann **Speichern** und für jede Karte wiederholen.

**Empfohlene Reihenfolge:** Base, System, Bedienung Fußbodenheizung, Bedienung Warmwasser, Verknüpfungen, Zeitplan Fußbodenheizung, Zeitplan Warmwasser, Kompressor. Zuerst die Base-Karte, die die ganze Anlage zusammenfasst, dann im Detail, was die Pumpe gerade tut, dann die täglichen Bedienelemente, dann die Zeitpläne und zuletzt der Verlauf des Kompressors, die höchste Karte. Diese Anleitung folgt derselben Reihenfolge.

`circuit` ist für die Bedien- und Zeitplan-Karten erforderlich (`floor` oder `dhw`); `title` ist immer optional. Die anderen Schlüssel stehen im Kapitel der jeweiligen Karte.

```yaml
# 1 - Base (Hauptkarte)
type: custom:kronoterm-base-card
style: mista
```

```yaml
# 2 - System
type: custom:kronoterm-system-card
title: Wärmepumpe
show_reservoir: true
```

```yaml
# 3 - Bedienung Fußbodenheizung
type: custom:kronoterm-control-card
circuit: floor
title: Fußbodenheizung
```

```yaml
# 4 - Bedienung Warmwasser
type: custom:kronoterm-control-card
circuit: dhw
title: Warmwasser
```

```yaml
# 5 - Verknüpfungen
type: custom:kronoterm-shortcuts-card
title: Verknüpfungen
```

```yaml
# 6 - Zeitplan Fußbodenheizung
type: custom:kronoterm-schedule-card
circuit: floor
title: Zeitplan Fußbodenheizung
```

```yaml
# 7 - Zeitplan Warmwasser
type: custom:kronoterm-schedule-card
circuit: dhw
title: Zeitplan Warmwasser
```

```yaml
# 8 - Kompressor
type: custom:kronoterm-compressor-card
title: Kompressor
```

## 1. Base-Karte (Hauptkarte)

Die ganze Anlage auf einen Blick: Haus, Außeneinheit, Warmwasserspeicher und Fußbodenheizung, animiert je nachdem, was die Pumpe gerade tut. Die Zahlen sind die echten Werte Ihrer Sensoren; die Zeichnung darum herum ist dekorativ.

![Base-Karte, Aussehen "mista"](../images/base.png)

```yaml
type: custom:kronoterm-base-card
style: mista
```

**Optionen** (alle optional):

| Option | Werte | Standard | Wirkung |
| --- | --- | --- | --- |
| `style` | `mista`, `fedele`, `schema` | `mista` | Aussehen der Zeichnung |
| `unit_color` | `grigio`, `bianco`, `antracite` oder `"#rrggbb"` | `grigio` | Farbe der Außeneinheit |
| `solar_panels` | `true`, `false` | `false` | Photovoltaikmodule auf dem Dach (nur `fedele` und `mista`) |
| `pv_entity` | Entität | keine | Sensor der erzeugten Leistung in W oder kW: Solange die Module Strom erzeugen, zeigt die Karte die Leistung und animiert sie. Ohne `solar_panels: true` keine Wirkung |
| `quick_switch` | `true`, `false` | `true` | Palettenknopf oben rechts |
| `title` | Text | keiner | ersetzt den Zustand als Titel; der Zustand rückt darunter |
| `status_entity` | Entität | automatisch | Sensor *Working function* |
| `power_entity` | Entität | automatisch | eigener Sensor für die elektrische Leistung in W oder kW (Zähler, Stromzange oder Steckdose): ersetzt den Kronoterm-Verbrauch |
| `outdoor_temp_entity` | Entität | automatisch | eigener Sensor für die Außentemperatur in °C oder °F (Anzeige in °C): ersetzt den Kronoterm-Wert |
| `consumption_chart` | `true`, `false` | `true` | Diagramm des Verbrauchs der letzten 24 Stunden, unter den Zahlen |
| `chart_style` | `curva`, `barre`, `striscia` | `curva` | Stil dieses Diagramms |

**Die drei Aussehen**

- `mista` - Haus im Schnitt, mit der Einheit draußen, dem Speicher im Technikraum und dem beheizten Boden im Wohnzimmer; alle Zahlen stehen darunter.
- `fedele` - das Haus schräg von oben, mit den Zahlen darum herum.
- `schema` - Anlagenschema: Einheit, Rohre, Speicher und die Schichten des beheizten Bodens.

| `fedele` | `mista` | `schema` |
| --- | --- | --- |
| <img src="../images/base/base-fedele.png" alt="Base-Karte, Aussehen 'fedele', am Tag" width="250"> | <img src="../images/base/base-giorno.png" alt="Base-Karte, Aussehen 'mista', am Tag" width="250"> | <img src="../images/base/base-schema.png" alt="Base-Karte, Aussehen 'schema', am Tag" width="250"> |

**Tag und Nacht**

Der Himmel und das Licht auf Haus und Boden ändern sich mit der Tageszeit, in allen drei Aussehen. Es gibt vier Phasen:

- **Morgendämmerung**, rosa, von 40 Minuten vor bis 40 Minuten nach Sonnenaufgang;
- **Tag**, blau mit Sonne und Wolken;
- **Abenddämmerung**, orange, von 40 Minuten vor bis 40 Minuten nach Sonnenuntergang;
- **Nacht**, dunkel mit Mond und Sternen.

Sonnenaufgang und Sonnenuntergang kommen von `sun.sun`, in der Zeitzone von Home Assistant. Ohne `sun.sun` verwendet die Karte 7:30 und 17:30 Uhr. Einzustellen ist nichts, und das Wetter wird nicht gezeigt.

| Tag | Abenddämmerung | Nacht |
| --- | --- | --- |
| <img src="../images/base/base-giorno.png" alt="Base-Karte am Tag: blauer Himmel mit Sonne und Wolken" width="250"> | <img src="../images/base/base-alba-tramonto.png" alt="Base-Karte bei Sonnenuntergang: Himmel in Orange und Violett, tief stehende Sonne" width="250"> | <img src="../images/base/base-notte.png" alt="Base-Karte in der Nacht: dunkler Himmel mit Mond und Sternen" width="250"> |

**Farbe der Einheit.** `grigio` (hellgraue Seite, anthrazitfarbene Front) ist der Standard. `bianco` (weiß) und `antracite` (anthrazit) sind nur Beispiele, keine offiziellen Farben des Herstellers. Für jede andere Farbe schreiben Sie den Hexadezimalcode **in Anführungszeichen**: Ohne sie liest YAML `#` als Kommentar. Ein ungültiger Code gilt als `grigio`.

```yaml
# diese Zeilen zur Karte hinzufügen
style: schema
unit_color: "#6f8a7a"
quick_switch: false
```

**Solarmodule**

Mit `solar_panels: true` liegen Module auf dem Dach, hell am Tag und dunkel in der Nacht. In `schema` gibt es kein Dach, dort ändert die Option nichts. Mit `pv_entity` zeigt außerdem ein Schild über dem Dach die Leistung (`FV 850 W`, `FV 3,4 kW`) mit einem kleinen Balken, solange die Erzeugung über 20 W liegt: Sonnenstrahlen treffen auf die Module, ein Lichtreflex läuft darüber und Funken wandern am Dach entlang zum Stromkasten des Hauses. Bei mehr Leistung sind die Funken dichter und schneller und das Leuchten stärker; die Skala ist fest, voll bei 6 kW. Bei weniger als 20 W, ohne Zahl oder mit einer anderen Einheit als W und kW gibt es kein Schild, und die Module stehen still.

| Hohe Erzeugung, 3,4 kW | Geringe Erzeugung, 0,4 kW |
| --- | --- |
| <img src="../images/base/base-solare-produzione.png" alt="Base-Karte mit Solarmodulen: Schild FV 3,4 kW, Sonnenstrahlen und dichte Funken" width="320"> | <img src="../images/base/base-solare-poca.png" alt="Base-Karte mit Solarmodulen: Schild FV 400 W, kurzer Balken und wenige Funken" width="320"> |

Der Energiefluss in Bewegung, bei 3,4 kW:

<img src="../images/base/base-solare-flusso.webp" alt="Animation der Base-Karte: Funken wandern von den Solarmodulen zum Stromkasten des Hauses" width="420">

```yaml
# diese Zeilen zur Karte hinzufügen
solar_panels: true
pv_entity: sensor.fotovoltaico_potenza
```

**Eigener Verbrauchssensor.** Mit `power_entity` zeigt die Kachel *Consumo* Ihren Sensor statt des Kronoterm-Werts; beim Zeigen darauf erscheint "da sensore proprio" (vom eigenen Sensor). Hat der Sensor keine gültige Zahl, kommt der Kronoterm-Wert von selbst zurück.

```yaml
# diese Zeile zur Karte hinzufügen
power_entity: sensor.contatore_potenza
```

**Eigener Außentemperatursensor.** Mit `outdoor_temp_entity` kommt die Außentemperatur von Ihrem Sensor, mit demselben Hinweis "da sensore proprio". Ein Wert in °F wird in °C umgerechnet. Ohne gültige Zahl oder mit einer anderen Einheit kommt der Kronoterm-Wert von selbst zurück.

```yaml
# diese Zeile zur Karte hinzufügen
outdoor_temp_entity: sensor.termometro_esterno
```

**Verbrauch der letzten 24 Stunden**

Unter den Zahlen zeigt ein Diagramm in allen drei Aussehen, wie viel die Pumpe in den letzten 24 Stunden verbraucht hat und wann die Spitzen waren. `chart_style` wählt einen von drei Stilen:

- `curva` - eine Kurve von kalten zu warmen Farben, mit Leistung und Uhrzeit der höchsten Spitze, Uhrzeit der anderen Spitzen, Mittelwert und geschätzter Energie;
- `barre` - ein Balken alle 15 Minuten, grün, gelb und über 70 % des Höchstwerts rot, mit dem Mittelwert als gestrichelter Linie;
- `striscia` - die geschätzte Energie und die drei höchsten Spitzen mit Uhrzeit und Leistung, ein Farbstreifen der 24 Stunden und darunter eine kleine Kurve.

| `curva` | `barre` | `striscia` |
| --- | --- | --- |
| <img src="../images/base/base-consumi-curva.png" alt="Base-Karte, Diagramm 'curva': farbige Kurve mit der Spitze von 2,4 kW um 07:40" width="250"> | <img src="../images/base/base-consumi-barre.png" alt="Base-Karte, Diagramm 'barre': grüne, gelbe und rote Balken mit der Mittelwertlinie" width="250"> | <img src="../images/base/base-consumi-striscia.png" alt="Base-Karte, Diagramm 'striscia': 19 kWh, drei nummerierte Spitzen, Farbstreifen und Kurve" width="250"> |

```yaml
# diese Zeile zur Karte hinzufügen
chart_style: barre
```

Mit `consumption_chart: false` wird das Diagramm nicht gezeigt.

- **Daten:** der Verlauf, den Home Assistant für den Sensor von *Consumo* speichert (`power_entity`, falls eingestellt, sonst der von Kronoterm), in W oder kW. Er wird etwa alle 5 Minuten neu gelesen. Jeder Punkt ist der höchste Wert von 5 Minuten (15 bei den Balken und beim Streifen).
- **Energie (kWh):** eine aus der Leistung berechnete Schätzung, kein Zählerstand.
- **Spitzen:** höchstens drei, mindestens 45 Minuten auseinander und über 60 % des Höchstwerts. Würden sich zwei Beschriftungen überdecken, entfällt eine.
- **Einen Wert ablesen:** mit dem Zeiger oder dem Finger über das Diagramm fahren, oder es mit Tab auswählen und die Pfeiltasten benutzen (Bild auf und Bild ab springen um eine Stunde, Esc schließt).
- **Ohne Verlauf:** Ist der Sensor vom Recorder ausgeschlossen, hat er in 24 Stunden weniger als 6 Werte oder eine andere Einheit, gibt es kein Diagramm. Bei weniger als 20 Stunden Daten steht dort "dati parziali" (unvollständige Daten).
- **Über die Palette** lässt sich das Diagramm ein- und ausschalten und sein Stil ändern; wie die anderen Auswahlen der Palette gilt das für Ihren Home-Assistant-Benutzer, auf allen Ihren Geräten.

**Aussehen und Farbe wählen**

- **Im Editor:** *Dashboard bearbeiten*, dann der Stift der Karte. Wählen Sie das Aussehen über die Miniaturen und die Farbe über die Punkte oder das Hexadezimalfeld. Darunter stehen der Verbrauchssensor (*Sensore consumi*), der Außentemperatursensor (*Sensore temperatura esterna*), der Schalter *Pannelli FV* und, bei eingeschalteten Modulen, der Erzeugungssensor (*Sensore produzione FV*). Das gilt für alle.
- **Auf der Karte:** Der Palettenknopf oben rechts öffnet dieselbe Auswahl: Aussehen, Farbe, den Schalter *Pannelli FV*, den Schalter *Consumi 24 ore* mit den drei Diagrammstilen und drei Menüs mit den Sensoren von Home Assistant: *Sensore consumi*, *Sensore temperatura esterna* und, bei eingeschalteten Modulen, *Sensore produzione FV*. *Predefinito Kronoterm* kehrt zum Kronoterm-Wert zurück, *Nessuno* entfernt den Erzeugungssensor. Die Wahl wird **auf dem Home-Assistant-Server für den angemeldeten Benutzer** gespeichert und hat Vorrang vor der Konfiguration. Sie entfällt, wenn Sie zum konfigurierten Wert zurückkehren. Die Auswahlen der Palette bleiben erhalten, auch wenn Sie andere Optionen der Karte ändern; ein im Editor oder in YAML eingetragener Wert hat für diese Option Vorrang. Ein im Editor gewählter Wert entfernt für Ihren Benutzer sofort die Palettenauswahl, die ihn überdeckte, auch wenn Sie die Bearbeitung danach abbrechen. Die Base-Karten desselben Benutzers teilen sich diese Auswahlen bei Optionen, die mit demselben Wert konfiguriert sind. Mit `quick_switch: false` verschwindet der Knopf, und gespeicherte Auswahlen zählen nicht. Beim Bearbeiten des Dashboards zeigt die Karte immer die Konfiguration.

**Wo die Auswahlen der Palette gespeichert sind**

- **Sie bleiben erhalten** nach Updates, Neustarts und dem Leeren des Browser- oder App-Caches und gelten auf jedem Gerät, auf dem Sie sich mit **demselben Home-Assistant-Benutzer** anmelden (App auf dem Telefon und Browser). Ein anderes Gerät übernimmt sie, wenn Sie zur Karte zurückkehren, spätestens aber nach etwa 5 Minuten, solange sie sichtbar ist.
- **Jede Auswahl wird von selbst gespeichert.** Der Knopf **Salva** (Speichern) schreibt sie sofort, liest sie vom Server zurück und meldet **Salvato su Home Assistant ✓** oder **Non riesco a salvare** mit dem Grund; der Knopf heißt dann **Riprova** (Erneut versuchen). Ohne Verbindung bleibt die Auswahl auf dem Gerät und wird später gesendet.
- **Der Punkt neben dem Titel** ist grün, wenn alles auf dem Server ist (*Sincronizzato* mit Uhrzeit), orange, wenn eine Auswahl noch nicht gespeichert ist, und rot, wenn der Server nicht erreichbar ist.
- **Verschiedene Benutzer haben verschiedene Auswahlen.** Ein Wandtablet mit eigenem Benutzer hat seine eigenen.

> **Um die Auswahlen mit allen Benutzern zu teilen**, drücken Sie **Copia configurazione** (Konfiguration kopieren), dann *Dashboard bearbeiten* → Stift der Karte → *Code-Editor anzeigen*, ersetzen Sie den Text durch den kopierten und speichern Sie. Die Karte ändert die Konfiguration des Dashboards nie von selbst.

<img src="../images/base/base-tavolozza.png" alt="Palette der Base-Karte: Aussehen, Farben, Schalter für die Module, der Synchronisierungsstatus und die Knöpfe Salva und Copia configurazione" width="420">

**Was jedes Element zeigt und was es braucht**

Ein Element ohne seine Entität oder eine Zahl ohne Wert wird nicht angezeigt: keine leeren Kacheln.

| Element | Was es zeigt | Entität (Schlüssel) |
| --- | --- | --- |
| Titel | was die Pumpe gerade tut | `working_function`, `defrost_status` |
| *Accesa* / *Spenta* | Pumpe ein oder aus | `heatpump_switch`; ist der Zustand unbekannt, die Funktion der Pumpe |
| *Riscald.*, *Acqua* | die laufende Funktion (Heizung, Wasser), immer nur eine | `working_function` |
| *Sbrin.* | Abtauung läuft | `defrost_status` |
| *Allarmi* | rot bei Warnung, Fehler oder Alarm | `error_warning`, `cloud_error` |
| *Cloud* | das Cloud-Modul der Pumpe ist verbunden (nur Cloud-API) | `cloud_module_connection` |
| Außentemperatur | Luft draußen | `temperature_outside`; `outdoor_temp_entity` hat Vorrang |
| Fußbodenheizung | gemessene Temperatur und die, die die Pumpe anstrebt | Climate `loop_1_temperature`, `loop_1_room_current_setpoint` oder `loop_1_current_setpoint` |
| *mandata* (unter der Fußbodenheizung) | Vorlauftemperatur: das Wasser am Eintritt des Bodenkreises | `loop_1_inlet_temperature` |
| Warmwasser | dasselbe für den Speicher | Climate oder Sensor `dhw_temperature`, `dhw_current_setpoint` |
| Inverter | Frequenz des Kompressors in Hz | `inverter_frequency` |
| Verbrauch (*Consumo*) | elektrische Leistung jetzt | `current_heating_cooling_power` oder Heizleistung ÷ COP; `power_entity` hat Vorrang |
| *Gas in uscita* | Gas am Austritt des Kompressors, **kein Wasser** | `temperature_compressor_outlet` |

**Animationen**

- **Warmwasser:** Die Rohre zum Speicher und die Rohrschlange leuchten. **Heizung:** die Rohre zum Boden und der Boden selbst. Immer nur eines, weil die Pumpe nur eine Sache auf einmal tut.
- **Luft und Lamellen** bewegen sich, solange der Kompressor läuft (`compressor_running`). Die Geschwindigkeit folgt der Inverterfrequenz.
- **Abtauung:** In jedem Aussehen ist die Einheit mit Reif bedeckt, mit Dampf und Tropfen. Das ist kein wählbares Aussehen: Es erscheint von selbst.
- **Photovoltaikmodule:** Sonnenstrahlen, Lichtreflex und ein Funkenstrom zum Haus, solange `pv_entity` eine Erzeugung meldet, bei mehr Leistung lebhafter.
- **Himmel:** Morgendämmerung, Tag, Abenddämmerung und Nacht, siehe *Tag und Nacht* weiter oben.
- Wenn Ihr Gerät weniger Bewegung verlangt, steht alles still; das Photovoltaik-Schild mit der Leistung bleibt, und das Diagramm erscheint ohne Einblendeffekt.

Die Karte während einer Abtauung:

<img src="../images/base/base-sbrinamento.png" alt="Base-Karte während einer Abtauung: Die Außeneinheit ist mit Reif bedeckt, mit Tropfen und Eiszapfen" width="420">

Gibt es einen Kreis nicht (zum Beispiel kein Warmwasser), verschwindet er auch aus der Zeichnung.

Die Karte ist immer dunkel, auch mit einem hellen Design.

## 2. Systemkarte (wie *Controllo del sistema* im Portal)

- **Kopfbereich:** was die Pumpe gerade tut, mit animiertem Symbol: Wasserhahn mit **fallendem Tropfen** für Warmwasser, Fußboden mit aufsteigender Wärme für Heizen. Darunter in drei Spalten: Vorlauftemperatur (*Mandata*), Rücklauftemperatur (*Ritorno*; Cloud-Sensoren `hp_outlet_temperature` / `hp_inlet_temperature`) und Systemdruck (*Pressione*). Mit `title` steht der Status unter dem Titel.
- **Kacheln** (Speicher, Fußbodenheizung, Warmwasser): Modus, aktive Stufe, Umwälzpumpe (dreht sich im Betrieb), gemessene und berechnete Temperatur. Die Fußbodenheizung zeigt auch die Vorlauftemperatur des Kreises. Der Speicher zeigt die gemessene Temperatur, wenn er einen Fühler hat; sonst die berechnete mit dem Zusatz `calc.` und *N/A* nur, wenn beide fehlen.

![Systemkarte](../images/system.png)

```yaml
type: custom:kronoterm-system-card
```

**Optionale Schlüssel:**

- `title` - Titel der Karte
- `show_reservoir` - `false` blendet den Speicher aus
- `status_entity` - Sensor *Funzione della pompa adesso*

## 3. Bedienkarte: Fußbodenheizung (wie die Seite *Base* des Portals)

Eine Karte pro Kreis, mit denselben vier Feldern wie im Portal:

- **Solltemperatur** mit Pfeilen auf/ab (0,1 °C Fußboden, 1 °C Warmwasser).
- **Comfort- und ECO-Offsets** mit Pfeilen.
- **Berechnete Solltemperatur:** der Wert, den die Pumpe jetzt anstrebt, mit der aktiven Stufe (N, Krone, Blatt) oder OFF. Sie ist nach Stufe eingefärbt: Comfort orange, Eco grün, Normal blau.
- **Modus OFF / AUTO / ON:** OFF rot, AUTO ocker, ON grün. Der aktive Modus ist mit seiner Farbe gefüllt.

**Bedeutung von OFF / AUTO / ON**

- **AUTO** - der Kreis folgt den Zeitplänen und wendet die Comfort-/ECO-Offsets auf die Solltemperatur an.
- **ON** - immer an, mit der Solltemperatur (Zeitpläne werden ignoriert).
- **OFF** - immer aus.

Änderungen werden etwa eine Sekunde nach dem letzten Tippen gesendet (viele Tipper senden nur einen Befehl). Das Umschalten auf OFF fragt in einem Feld über der Karte nach, mit **Spegni** (ausschalten) und **Annulla** (abbrechen): Gesendet wird erst nach **Spegni**. Das funktioniert auch in der Home-Assistant-App.

![Bedienkarte - Fußboden](../images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Optionale Schlüssel:**

- `title` - Titel der Karte
- `normal_entity` - Climate-Entität des Kreises
- `comfort_offset_entity` - Comfort-Offset (number)
- `eco_offset_entity` - Eco-Offset (number)
- `current_setpoint_entity` - Sensor der berechneten Solltemperatur
- `schedule_entity` - Zeitplan-Sensor (um die aktive Stufe zu kennen)

## 4. Bedienkarte: Warmwasser

Dieselbe Karte wie in [Kapitel 3](#3-bedienkarte-fußbodenheizung-wie-die-seite-base-des-portals), mit denselben Kacheln und optionalen Schlüsseln, für den Warmwasserkreis.

![Bedienkarte - Warmwasser](../images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

## 5. Verknüpfungskarte (wie *Scorciatoie* im Portal)

Runde Tasten, blau wenn aktiv. Eine Taste erscheint **nur, wenn die passende Entität** in Ihrem System existiert:

- Wärmepumpe ein/aus (vor dem Ausschalten fragt ein Feld über der Karte nach, mit **Spegni** (ausschalten) und **Annulla** (abbrechen); das funktioniert auch in der Home-Assistant-App. Das Einschalten erfolgt sofort)
- Antilegionellen-Funktion
- Schnelle Warmwasserbereitung
- Warmwasser-Zirkulation
- Urlaubsmodus
- Zusatz- und Reservequelle
- Regime Heizen / OFF / Kühlen (wenn die Auswahl existiert) Der Wechsel auf OFF fragt mit demselben Bestätigungsfeld über der Karte nach (**Metti su OFF** / **Annulla**); die anderen Betriebsarten gelten sofort.

![Verknüpfungskarte](../images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

**Optionale Schlüssel:**

- `title` - Titel der Karte

## 6. Zeitplan-Karte: Fußbodenheizung

Zeigt den Wochenplan eines Kreises und erlaubt, ihn zu ändern.

- **Kopfbereich:** animiertes Symbol links, Titel in der Mitte, Temperaturen darunter. Das Symbol bewegt sich nur, solange dieser Kreis arbeitet (Fußboden: aufsteigende Wärme; Warmwasser: aufsteigender Dampf). Sonst grau und still.
- **Gemessene und berechnete Temperatur:** in zwei Spalten, z. B. *Ambiente* 21,2 °C und *Impostata calcolata* 21,3 °C: die jetzt gemessene Temperatur und die Temperatur, die die Wärmepumpe gerade anstrebt (OFF in einer Pause).
- **Legende:** Comfort, Normal und Eco mit ihrer **echten Temperatur** (Normal = eingestellter Wert; Comfort/Eco = Normal plus Offset). Die laut Zeitplan aktuelle Stufe ist hervorgehoben und **blinkt nur, wenn die Pumpe gerade für diesen Kreis arbeitet**; im Standby bleibt sie ohne Blinken markiert.
- **Sieben 24-Stunden-Balken**, einer pro Tag, heute hervorgehoben, mit Markierung der aktuellen Uhrzeit.
- Schaltfläche **Modifica orari**: öffnet das geführte Bearbeitungsfenster.

![Zeitplan-Karte - Fußbodenheizung](../images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Optionale Schlüssel:**

- `entity` - Zeitplan-Sensor (wird automatisch gefunden; nur nötig, wenn die Suche nicht reicht)
- `title` - Titel der Karte
- `status_entity` - Sensor *Funzione della pompa adesso* (für das animierte Symbol)
- `normal_entity` - Climate-Entität des Kreises (Solltemperatur)
- `comfort_offset_entity` - Entität des Comfort-Offsets
- `eco_offset_entity` - Entität des Eco-Offsets
- `temperature_entity` - Entität der gemessenen Temperatur

## 7. Zeitplan-Karte: Warmwasser

Dieselbe Karte wie in [Kapitel 6](#6-zeitplan-karte-fußbodenheizung), mit denselben optionalen Schlüsseln, für den Warmwasserkreis.

![Zeitplan-Karte - Warmwasser](../images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

## Bearbeitungsfenster

Öffnet sich mit **Modifica orari**. Schritte: Tage wählen (Schnellwahl *Lun–Ven*, *Sab–Dom*, *Tutti*), bis zu 3 Zeitfenster festlegen (von, bis, Stufe mit Temperatur), Vorschau prüfen und **Salva su Kronoterm** drücken.

<img src="../images/schedule-edit.png" alt="Bearbeitungsfenster" width="320">

- Was Sie speichern, **ersetzt den gesamten Zeitplan der gewählten Tage**; nicht abgedeckte Zeiten bleiben **aus**.
- 15-Minuten-Schritte; das Portal erlaubt nur eine maximale Zahl von Wechseln pro Tag: Die Karte lehnt vor dem Senden ab, was das Portal nicht akzeptieren würde.
- Endzeit *00:00* bedeutet Mitternacht (24:00).
- Eine Änderung im Portal erscheint nach spätestens etwa 10 Minuten (beim voreingestellten Aktualisierungsintervall). Um sie sofort zu lesen, rufen Sie `homeassistant.update_entity` für den Zeitplan-Sensor auf: am besten vor dem Bearbeiten hier, denn das Speichern ersetzt den ganzen Tag.

## 8. Kompressorkarte

Wie stark der Kompressor arbeitet und was er verbraucht, auf einen Blick:

- Kopfbereich mit **Kompressor läuft** (oder *steht*) und der aktuellen Funktion; das Symbol ist grün, solange der Kompressor läuft. Darunter in drei Spalten: Eintrittstemperatur (*Ingresso*) und Austrittstemperatur (*Uscita*) des Kompressors sowie Inverterfrequenz (*Inverter*)
- **Kompressorlast** in Prozent, mit einem Ring. Liefert die Cloud sie nicht, zeigt der Ring die **geschätzte Last**, und der Titel sagt es (*Carico stimato*): die aktuelle Inverterfrequenz im Verhältnis zur höchsten der letzten Tage (mindestens 100 Hz)
- **Zyklen** des Kompressors in den letzten 24 Stunden, mit ihrer mittleren Dauer
- **Momentaner Verbrauch** (elektrisch)
- **Heizleistung** (erzeugte Wärme) und **momentaner COP**, in einer zweiten Zeile, nur wenn die Pumpe sie liefert: Die Cloud liefert sie derzeit nicht, eine lokale Modbus-Verbindung schon. Ohne Wert sind die beiden Kacheln ausgeblendet und kommen von selbst zurück
- Betriebsstunden und Starts im Heizbetrieb (Zähler)
- ein Hinweis, wenn eine der beiden Kompressorwarnungen aktiv ist
- Inverterfrequenz und Abtauungen der letzten 6 Tage sowie Stunden je Frequenzbereich (nur Cloud, siehe unten)

> **Woher der Verbrauch kommt.** Bei der Cloud-Verbindung berechnet die Integration ihn normalerweise als *Heizleistung ÷ COP*: das ist eine Schätzung, kein Zählerwert. Solange die Cloud ihre Hauptseite verweigert, ist es die elektrische Leistung des Inverters aus den Trends des Portals, höchstens 10 Minuten alt.
>
> **Läuft oder steht.** Der Kompressor läuft, wenn die Last über 0 % liegt. Fehlt die Last, verwendet die Karte den Sensor *Kompressor in Betrieb*; fehlt auch dieser, zeigt sie nur, was die Pumpe gerade tut.

![Kompressorkarte](../images/compressor.png)

```yaml
type: custom:kronoterm-compressor-card
```

**Optionale Schlüssel:**

- `title` - Titel der Karte
- `status_entity` - Sensor *Aktuelle Funktion* (falls die laufende Funktion nicht erscheint)
- `power_entity` - Ihr eigener Leistungssensor (Zähler oder Messsteckdose): hat Vorrang vor dem Kronoterm-Verbrauch, der zurückkommt, wenn Ihr Sensor keine gültige Zahl in W oder kW hat

**Inverterfrequenz und Abtauungen**

Mit der Cloud-Verbindung zeigt die Karte ein Diagramm pro Tag, heute oben, insgesamt 6 Tage, von 0 bis 24 Uhr mit einer Linie pro Stunde.

- Die Höhe ist die **Frequenz in Hz** (Mittelwerte über 5 Minuten, durch eine Kurve verbunden; die Skala reicht bis 100 Hz, bei Bedarf höher), die Farbe ändert sich mit der Höhe, je nach Bereich: bis 40 Hz, 40-70 Hz, über 70 Hz. Eine flache Linie bei 0 bedeutet, dass der Kompressor stand, graue Schraffur, dass Daten fehlen. Mit der Maus oder dem Finger über das Diagramm fahren, um Uhrzeit und Wert zu lesen.
- Jede **grüne Markierung** ist eine Abtauung auf derselben Zeitskala: Sie beginnt zur Startzeit und ist so breit, wie die Abtauung gedauert hat (eine schmale Markierung, wenn das Ende nicht bekannt ist).
- Zeiten mit **Warmwasser** sind in der Kurve hellblau gefärbt, gelesen aus dem Verlauf des Sensors *Betriebsfunktion* der letzten 6 Tage (der Recorder von Home Assistant muss ihn behalten: bei weniger Verlauf werden nur die vorhandenen Tage gefärbt). Die Legende zeigt „acqua sanitaria“ nur, wenn es solche Zeiten gibt.
- Unter **Eintritt** und **Austritt** steht eine kleine Notiz: Es ist das *Gas* des Verdichters, kein Wasser; das Gas am Austritt kann 100 °C und mehr erreichen.
- Die Zahl rechts sagt, wie viele Abtauungen an diesem Tag **begonnen** haben; eine über Mitternacht wird an beiden Tagen gezeichnet und am ersten gezählt. Oben rechts steht die Anzahl der letzten 24 Stunden.
- Die senkrechte Linie in der heutigen Zeile ist die aktuelle Uhrzeit.
- **non ancora letto** und **–** bedeuten, dass der Tag noch nicht gelesen wurde: Der Verlauf wird gespeichert und beim Start wiederhergestellt, nach einem Neustart ist er also sofort da. Nur bei der ersten Installation muss er aus der Cloud gelesen werden, in etwa einer Minute; antwortet die Cloud nicht, geht es bei der nächsten Aktualisierung weiter.

**Stunden je Bereich (Ore per frequenza)**

Ein Balken pro Tag, 24 Stunden lang, mit den Stunden in jedem Bereich; rechts die gesamten Laufstunden und die Anzahl der Zyklen. Ein Zyklus über Mitternacht zählt an beiden Tagen. Darunter die Stunden der letzten 24 Stunden.

Die Cloud hat alle 5 Minuten einen Punkt: Ein kürzerer Stopp oder Start ist eventuell nicht zu sehen. Die Daten stammen aus den Trends der Cloud, über die Sensoren *Inverterfrequenz (Verlauf)* und *Letzte Abtauung*, die automatisch gefunden werden. Ohne den ersten erscheint nur die Zeitleiste der Abtauungen (Sbrinamenti), ohne beide keiner der Abschnitte.

## Wenn eine Karte N/A zeigt

**N/A** bedeutet, dass die Cloud diesen Wert gerade nicht liefert: Die Karte ist nicht defekt und es gibt nichts einzustellen. Die Kachel bleibt an ihrem Platz und füllt sich von selbst, sobald der Wert zurückkommt. Ausnahme sind Heizleistung und COP in der Kompressorkarte: Ohne Wert sind sie ausgeblendet. Im Kopfbereich der Karten steht für einen fehlenden Wert ein Strich (**–**).

Seit dem 23.12.2026 verweigert die Kronoterm-Cloud einigen Konten ihre Hauptseite. In diesem Fall:

- **Kompressorkarte:** Heizleistung und COP erscheinen nicht, weil keine Seite des Portals sie enthält (eine lokale Modbus-Verbindung liefert sie), und anstelle der Last steht die Schätzung aus der Inverterfrequenz. Status, Verbrauch, Temperaturen, Inverterfrequenz, Stunden und Starts funktionieren weiter.
- **Systemkarte:** Aktuelle Funktion, Temperaturen, Modi und Stufen funktionieren weiter. Der Druck wird zu **–**, wenn die Cloud ihn seit 6 Stunden nicht geliefert hat. Die Warmwasser-Umwälzpumpe kann stehend erscheinen, weil ihr Zustand nicht bekannt ist.
- **Zeitplan-, Steuerungs- und Verknüpfungskarte:** funktionieren weiter. Bei den Verknüpfungen bleibt die Taste einer Funktion, deren Zustand die Cloud nicht liefert, aktiv und funktioniert, zeigt aber nicht den echten Zustand (er ist „unbekannt“).

Einzelheiten und die vollständige Liste der fehlenden Werte stehen in der [Haupt-README](../../README.md#cloud-access-denied-since-23122026) (auf Englisch).

## Wenn etwas nicht erscheint

- Altes Aussehen oder Karte fehlt: in HACS aktualisieren, Home Assistant neu starten, **Strg+F5**. In der Mobil-App den Frontend-Cache in den App-Einstellungen zurücksetzen.
- Das animierte Symbol bleibt grau: `status_entity: sensor.…` mit dem Sensor *Funzione della pompa adesso* ergänzen.
- Eine Temperatur fehlt: den passenden `*_entity`-Schlüssel ergänzen (siehe optionale Schlüssel).
- Eine Verknüpfungstaste fehlt: Ihr System stellt diese Entität nicht bereit (z. B. gibt es den Urlaubsmodus nur bei reinen Warmwassersystemen).

## Dienst für Automatisierungen

Der Zeitplan kann auch aus Automatisierungen mit dem Dienst `kronoterm.set_schedule` geschrieben werden (Beispiele in der Haupt-README).

Um benachrichtigt zu werden, wenn der Kompressor stundenlang mit hoher Last läuft oder zu oft startet und stoppt, importieren Sie den fertigen Blueprint: siehe [Automations](../../README.md#automations) in der Haupt-README (auf Englisch).
