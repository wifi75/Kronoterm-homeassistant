# Kronoterm-Karten für Home Assistant

[English](README.en.md) · [Italiano](README.it.md) · **Deutsch** · [Slovenščina](README.sl.md)

Die Integration enthält **sechs Karten**. Sie sind dem Kronoterm-Portal nachempfunden, sodass Sie alles an den gewohnten Stellen finden. Es muss nichts heruntergeladen und keine Ressource hinzugefügt werden: Die Karten werden zusammen mit der Integration installiert.

## Vorbereitung

1. Aktualisieren Sie die Integration in HACS auf die neueste Version.
2. **Home Assistant neu starten.**
3. Browserseite mit **Strg+F5** neu laden (sonst zeigt der Browser evtl. noch die alte Karte).
4. Dashboard bearbeiten, **Karte hinzufügen → Manuell** und den YAML-Code der gewünschten Karte einfügen.

> Zeitpläne funktionieren **nur mit der Cloud-API** (Modbus hat keine Register für Zeitfenster). Die anderen Karten funktionieren mit beiden Verbindungen.

Die Entitäten (Temperaturen, Offsets, Modi, Schalter) werden **automatisch gefunden**. Jede Karte akzeptiert außerdem optionale Schlüssel, um eine bestimmte Entität anzugeben, falls die automatische Suche nicht reicht.

## 1. Zeitplan-Karte (Fußbodenheizung und Warmwasser)

Zeigt den Wochenplan eines Kreises und erlaubt, ihn zu ändern.

- **Titelzeile:** animiertes Symbol + Temperaturen. Das Symbol bewegt sich nur, solange dieser Kreis arbeitet (Fußboden: aufsteigende Wärme; Warmwasser: aufsteigender Dampf). Sonst grau und still.
- **Gemessene und berechnete Temperatur:** z. B. *Ambiente 21,2 °C · Impostata calcolata 21,3 °C*: die jetzt gemessene Temperatur und die Temperatur, die die Wärmepumpe gerade anstrebt (OFF in einer Pause).
- **Legende:** Comfort, Normal und Eco mit ihrer **echten Temperatur** (Normal = eingestellter Wert; Comfort/Eco = Normal plus Offset). Die laut Zeitplan aktuelle Stufe ist hervorgehoben und **blinkt nur, wenn die Pumpe gerade für diesen Kreis arbeitet**; im Standby bleibt sie ohne Blinken markiert.
- **Sieben 24-Stunden-Balken**, einer pro Tag, heute hervorgehoben, mit Markierung der aktuellen Uhrzeit.
- Schaltfläche **Modifica orari**: öffnet das geführte Bearbeitungsfenster.

**Fußbodenheizung**

![Zeitplan-Karte - Fußbodenheizung](../images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Warmwasser**

![Zeitplan-Karte - Warmwasser](../images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

**Optionale Schlüssel:**

- `entity` - Zeitplan-Sensor (wird automatisch gefunden; nur nötig, wenn die Suche nicht reicht)
- `title` - Titel der Karte
- `status_entity` - Sensor *Funzione della pompa adesso* (für das animierte Symbol)
- `normal_entity` - Climate-Entität des Kreises (Solltemperatur)
- `comfort_offset_entity` - Entität des Comfort-Offsets
- `eco_offset_entity` - Entität des Eco-Offsets
- `temperature_entity` - Entität der gemessenen Temperatur

## 2. Bearbeitungsfenster

Öffnet sich mit **Modifica orari**. Schritte: Tage wählen (Schnellwahl *Lun–Ven*, *Sab–Dom*, *Tutti*), bis zu 3 Zeitfenster festlegen (von, bis, Stufe mit Temperatur), Vorschau prüfen und **Salva su Kronoterm** drücken.

<img src="../images/schedule-edit.png" alt="Bearbeitungsfenster" width="320">

- Was Sie speichern, **ersetzt den gesamten Zeitplan der gewählten Tage**; nicht abgedeckte Zeiten bleiben **aus**.
- 15-Minuten-Schritte; das Portal erlaubt nur eine maximale Zahl von Wechseln pro Tag: Die Karte lehnt vor dem Senden ab, was das Portal nicht akzeptieren würde.
- Endzeit *00:00* bedeutet Mitternacht (24:00).

## 3. Bedienkarte (wie die Seite *Base* des Portals)

Eine Karte pro Kreis, mit denselben vier Feldern wie im Portal:

- **Solltemperatur** mit Pfeilen auf/ab (0,1 °C Fußboden, 1 °C Warmwasser).
- **Comfort- und ECO-Offsets** mit Pfeilen.
- **Berechnete Solltemperatur:** der Wert, den die Pumpe jetzt anstrebt, mit der aktiven Stufe (N, Krone, Blatt) oder OFF. Sie ist nach Stufe eingefärbt: Comfort orange, Eco grün, Normal blau.
- **Modus OFF / AUTO / ON.**

**Bedeutung von OFF / AUTO / ON**

- **AUTO** - der Kreis folgt den Zeitplänen und wendet die Comfort-/ECO-Offsets auf die Solltemperatur an.
- **ON** - immer an, mit der Solltemperatur (Zeitpläne werden ignoriert).
- **OFF** - immer aus.

Änderungen werden etwa eine Sekunde nach dem letzten Tippen gesendet (viele Tipper senden nur einen Befehl). Das Umschalten auf OFF fragt nach.

**Fußbodenheizung**

![Bedienkarte - Fußboden](../images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Warmwasser**

![Bedienkarte - Warmwasser](../images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

**Optionale Schlüssel:**

- `title` - Titel der Karte
- `normal_entity` - Climate-Entität des Kreises
- `comfort_offset_entity` - Comfort-Offset (number)
- `eco_offset_entity` - Eco-Offset (number)
- `current_setpoint_entity` - Sensor der berechneten Solltemperatur
- `schedule_entity` - Zeitplan-Sensor (um die aktive Stufe zu kennen)

## 4. Systemkarte (wie *Controllo del sistema* im Portal)

- **Banner:** was die Pumpe gerade tut, mit animiertem Symbol: Wasserhahn mit **fallendem Tropfen** für Warmwasser, Fußboden mit aufsteigender Wärme für Heizen. Dazu Vorlauf- und Rücklauftemperatur (Cloud-Sensoren `hp_outlet_temperature` / `hp_inlet_temperature`) und Systemdruck.
- **Kacheln** (Speicher, Fußbodenheizung, Warmwasser): Modus, aktive Stufe, Umwälzpumpe (dreht sich im Betrieb), gemessene und berechnete Temperatur. Die Fußbodenheizung zeigt auch die Vorlauftemperatur des Kreises. Der Speicher zeigt die gemessene Temperatur, wenn er einen Fühler hat; sonst die berechnete mit dem Zusatz `calc.` und *N/A* nur, wenn beide fehlen.

![Systemkarte](../images/system.png)

```yaml
type: custom:kronoterm-system-card
```

**Optionale Schlüssel:**

- `title` - Titel der Karte
- `show_reservoir` - `false` blendet den Speicher aus
- `status_entity` - Sensor *Funzione della pompa adesso*

## 5. Verknüpfungskarte (wie *Scorciatoie* im Portal)

Runde Tasten, blau wenn aktiv. Eine Taste erscheint **nur, wenn die passende Entität** in Ihrem System existiert:

- Wärmepumpe ein/aus (fragt vor dem Ausschalten)
- Antilegionellen-Funktion
- Schnelle Warmwasserbereitung
- Warmwasser-Zirkulation
- Urlaubsmodus
- Zusatz- und Reservequelle
- Regime Heizen / OFF / Kühlen (wenn die Auswahl existiert)

![Verknüpfungskarte](../images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

**Optionale Schlüssel:**

- `title` - Titel der Karte

## 6. Kompressorkarte

Wie stark der Kompressor arbeitet und was er verbraucht, auf einen Blick:

- grüner Punkt und **Kompressor läuft** (oder *steht*), mit der aktuellen Funktion
- **Kompressorlast** in Prozent, mit Balken
- **Momentaner Verbrauch** (elektrisch), **Heizleistung** (erzeugte Wärme) und **momentaner COP**
- Ein- und Austrittstemperatur des Kompressors, Inverterfrequenz (nur wenn die Cloud sie liefert), Betriebsstunden und Starts im Heizbetrieb (Zähler)
- Zeitleiste der Abtauungen der letzten 6 Tage (nur Cloud, siehe unten)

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
- `power_entity` - Ihr eigener Leistungssensor (Zähler oder Messsteckdose): hat Vorrang vor dem berechneten Verbrauch

**Zeitleiste der Abtauungen (Sbrinamenti)**

Mit der Cloud-Verbindung zeigt die Karte auch, wann die Pumpe abgetaut hat: eine Zeile pro Tag, heute oben, insgesamt 6 Tage, von 0 bis 24 Uhr mit einer Linie pro Stunde.

- Jede blaue Markierung ist eine Abtauung: Sie beginnt zur Startzeit und ist so breit, wie die Abtauung gedauert hat (eine schmale Markierung, wenn das Ende nicht bekannt ist). Mit der Maus darüberfahren, um die Zeiten zu lesen.
- Die Zahl rechts sagt, wie viele Abtauungen an diesem Tag **begonnen** haben; eine über Mitternacht wird an beiden Tagen gezeichnet und am ersten gezählt. Oben rechts steht die Anzahl der letzten 24 Stunden.
- **–** statt der Zahl bedeutet, dass der Tag noch nicht gelesen wurde: Nach einem Neustart kommen die vergangenen Tage einzeln, einer pro Aktualisierung, mit dem Standardintervall in etwa einer halben Stunde.

Die Daten stammen aus den Trends der Cloud, über die Sensoren *Letzte Abtauung* und *Abtauungen in den letzten 24 Stunden*, die automatisch gefunden werden. Fehlt der erste oder ist er nicht verfügbar, erscheint der Abschnitt nicht.

## Wenn eine Karte N/A zeigt

**N/A** bedeutet, dass die Cloud diesen Wert gerade nicht liefert: Die Karte ist nicht defekt und es gibt nichts einzustellen. Die Kachel bleibt an ihrem Platz und füllt sich von selbst, sobald der Wert zurückkommt.

Seit dem 23.12.2026 verweigert die Kronoterm-Cloud einigen Konten ihre Hauptseite. In diesem Fall:

- **Kompressorkarte:** Last, Heizleistung und COP zeigen *N/A*, weil keine Seite des Portals sie enthält. Status, Verbrauch, Temperaturen, Inverterfrequenz, Stunden und Starts funktionieren weiter.
- **Systemkarte:** Aktuelle Funktion, Temperaturen, Modi und Stufen funktionieren weiter. Der Druck verschwindet, wenn die Cloud ihn seit 6 Stunden nicht geliefert hat. Die Warmwasser-Umwälzpumpe kann stehend erscheinen, weil ihr Zustand nicht bekannt ist.
- **Zeitplan-, Steuerungs- und Verknüpfungskarte:** funktionieren weiter. Bei den Verknüpfungen bleibt die Taste einer Funktion, deren Zustand die Cloud nicht liefert, aktiv und funktioniert, zeigt aber nicht den echten Zustand (er ist „unbekannt“).

Einzelheiten und die vollständige Liste der fehlenden Werte stehen in der [Haupt-README](../../README.md#cloud-access-denied-since-23122026) (auf Englisch).

## Wenn etwas nicht erscheint

- Altes Aussehen oder Karte fehlt: in HACS aktualisieren, Home Assistant neu starten, **Strg+F5**. In der Mobil-App den Frontend-Cache in den App-Einstellungen zurücksetzen.
- Das animierte Symbol bleibt grau: `status_entity: sensor.…` mit dem Sensor *Funzione della pompa adesso* ergänzen.
- Eine Temperatur fehlt: den passenden `*_entity`-Schlüssel ergänzen (siehe optionale Schlüssel).
- Eine Verknüpfungstaste fehlt: Ihr System stellt diese Entität nicht bereit (z. B. gibt es den Urlaubsmodus nur bei reinen Warmwassersystemen).

## Dienst für Automatisierungen

Der Zeitplan kann auch aus Automatisierungen mit dem Dienst `kronoterm.set_schedule` geschrieben werden (Beispiele in der Haupt-README).
