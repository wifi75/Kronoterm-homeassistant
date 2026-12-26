# Kronoterm cards for Home Assistant

**English** · [Italiano](README.it.md) · [Deutsch](README.de.md) · [Slovenščina](README.sl.md)

The integration ships **six cards**. They look like the Kronoterm portal, so you find the same things in the same places. Nothing to download and no resource to add: they are installed together with the integration.

## Before you start

1. Update the integration to the latest version in HACS.
2. **Restart Home Assistant.**
3. Reload the browser page with **Ctrl+F5** (otherwise the browser may keep showing the old card).
4. Edit the dashboard, **Add card → Manual** and paste the YAML of the card you want.

> Schedules work with the **Cloud API** only (Modbus has no registers for time slots). The other cards work with both connections.

The entities (temperatures, offsets, modes, switches) are **found automatically**. Every card also accepts optional keys to point at a specific entity if the automatic search fails.

## 1. Schedule card (floor heating and hot water)

Shows the weekly schedule of one circuit and lets you change it.

- **Title row:** animated icon + temperatures. The icon moves only while that circuit is working (floor: rising heat; hot water: rising steam). Grey and still otherwise.
- **Measured and calculated temperature:** e.g. *Ambiente 21,2 °C · Impostata calcolata 21,3 °C*: the temperature measured now and the temperature the heat pump is aiming at right now (OFF in a pause).
- **Legend:** Comfort, Normal and Eco with their **real temperature** (Normal = the set value; Comfort/Eco = Normal plus the offset). The level the schedule sets right now is highlighted and **blinks only while the pump is actually working on that circuit**; in standby it stays marked without blinking.
- **Seven 24-hour bars**, one per day, with today highlighted and a marker at the current time.
- **Modifica orari** button: opens the guided editing window.

**Floor heating**

![Floor heating schedule card](../images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Hot water**

![Hot water schedule card](../images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

**Optional keys:**

- `entity` - schedule sensor (found automatically; only needed if the search fails)
- `title` - card title
- `status_entity` - sensor *Funzione della pompa adesso* (for the animated icon)
- `normal_entity` - climate entity of the circuit (set temperature)
- `comfort_offset_entity` - Comfort offset entity
- `eco_offset_entity` - Eco offset entity
- `temperature_entity` - measured temperature entity

## 2. Editing window

Opened by **Modifica orari**. Steps: choose the days (quick buttons *Lun–Ven*, *Sab–Dom*, *Tutti*), set up to 3 time slots (from, to, level with its temperature), check the preview and press **Salva su Kronoterm**.

<img src="../images/schedule-edit.png" alt="Editing window" width="320">

- What you save **replaces the whole schedule of the chosen days**; times not covered by a slot stay **off**.
- 15-minute steps; the portal allows a maximum number of changes per day: the card refuses anything the portal would not accept before sending it.
- End time *00:00* means midnight (24:00).

## 3. Control card (like the portal *Base* page)

One card per circuit, same four tiles as the portal:

- **Set temperature** with up/down arrows (0.1 °C floor, 1 °C hot water).
- **Comfort and ECO offsets** with arrows.
- **Calculated set temperature:** the value the pump is aiming at now, with the level in use (N, crown, leaf) or OFF. It is coloured by level: Comfort orange, Eco green, Normal blue.
- **Mode OFF / AUTO / ON.**

**What OFF / AUTO / ON mean**

- **AUTO** - the circuit follows the schedules and applies the Comfort/ECO offsets to the set temperature.
- **ON** - always on, at the set temperature (schedules ignored).
- **OFF** - always off.

Changes are sent about one second after your last tap (so many taps send one command). Switching to OFF asks for confirmation.

**Floor heating**

![Floor heating control card](../images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Hot water**

![Hot water control card](../images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

**Optional keys:**

- `title` - card title
- `normal_entity` - climate entity of the circuit
- `comfort_offset_entity` - Comfort offset (number)
- `eco_offset_entity` - Eco offset (number)
- `current_setpoint_entity` - calculated set temperature sensor
- `schedule_entity` - schedule sensor (to know the level in use)

## 4. System card (like the portal *Controllo del sistema*)

- **Banner:** what the pump is doing, with an animated icon: tap with a **falling drop** for hot water, floor with rising heat for heating. Plus flow temperature, return temperature (Cloud sensors `hp_outlet_temperature` / `hp_inlet_temperature`) and system pressure.
- **Tiles** (tank, floor heating, hot water): mode, level in use, circulation pump (turns when running), measured and calculated temperature. Floor heating also shows the circuit flow temperature. The tank shows its measured temperature if it has a sensor; otherwise it shows the calculated one, marked `calc.`, and *N/A* only if both are missing.

![System card](../images/system.png)

```yaml
type: custom:kronoterm-system-card
```

**Optional keys:**

- `title` - card title
- `show_reservoir` - `false` hides the tank tile
- `status_entity` - sensor *Funzione della pompa adesso*

## 5. Shortcuts card (like the portal *Scorciatoie*)

Round buttons, blue when active. A button appears **only if the matching entity exists** on your system:

- Heat pump on/off (asks before switching off)
- Antilegionella
- Fast hot water heating
- Hot water circulation
- Holiday mode
- Additional source and reserve source
- Heating / OFF / cooling regime (if the selector exists)

![Shortcuts card](../images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

**Optional keys:**

- `title` - card title

## 6. Compressor card

How hard the compressor works and what it uses, at a glance:

- a green dot and **Compressor running** (or *stopped*), with the current function
- **Compressor load** in percent, with a bar
- **Instant consumption** (electric), **heat output** and **instant COP**
- compressor inlet and outlet temperature, inverter frequency (only when the cloud publishes it), operating hours and heating starts (counter)
- timeline of the defrosts of the last 6 days (Cloud only, see below)

> **Where the consumption comes from.** With the Cloud connection the integration normally computes it as *heat output ÷ COP*: it is an estimate, not a meter reading. While the cloud refuses its main page, it is the electrical power of the inverter taken from the portal trends, at most 10 minutes old.
>
> **Running or stopped.** The compressor is running when the load is above 0 %. If the load is missing, the card uses the *Compressor Running* sensor; if that is missing too, it only says what the pump is doing.

![Compressor card](../images/compressor.png)

```yaml
type: custom:kronoterm-compressor-card
```

**Optional keys:**

- `title` - card title
- `status_entity` - *Working function* sensor (if the current function does not show)
- `power_entity` - your own electric power sensor (meter or smart plug): takes precedence over the calculated consumption

**Defrost timeline (Sbrinamenti)**

With the Cloud connection the card also shows when the pump defrosted: one row per day, today at the top, 6 days in all, from 0 to 24 h with a line every hour.

- Each blue mark is a defrost: it begins at the start time and is as wide as the defrost lasted (a thin mark if the end is not known). Hover over it to read the times.
- The number on the right is how many defrosts **started** that day; one across midnight is drawn on both days and counted on the first. At the top right, the count of the last 24 hours.
- **–** instead of the number means that the day has not been read yet: after a restart the past days arrive one per update, in about half an hour with the default interval.

The data comes from the cloud trends, through the sensors *Last Defrost* and *Defrosts in the Last 24 Hours*, found automatically. If the first one is missing or unavailable, the section does not appear.

## When a card shows N/A

**N/A** means that the cloud is not publishing that value right now: the card is not broken and there is nothing to configure. The tile stays in place and fills in by itself when the value comes back.

Since 23/12/2026 the Kronoterm cloud refuses its main page for some accounts. In that case:

- **Compressor card:** load, heat output and COP show *N/A*, because no portal page has them. State, consumption, temperatures, inverter frequency, hours and starts keep working.
- **System card:** working function, temperatures, modes and levels keep working. Pressure disappears if the cloud has not published it for 6 hours. The hot water circulation pump may look stopped, because its state is not known.
- **Schedule, control and shortcuts cards:** they keep working. In the shortcuts, the button of a function whose state the cloud does not publish stays active and works, but it does not show the real state (it is "unknown").

Details, and the full list of missing values, in the [main README](../../README.md#cloud-access-denied-since-23122026).

## If something does not show

- Old look or missing card: update in HACS, restart Home Assistant, **Ctrl+F5**. In the mobile app, reset the frontend cache from the app settings.
- The animated icon stays grey: add `status_entity: sensor.…` pointing to the sensor *Funzione della pompa adesso*.
- A temperature is missing: add the matching `*_entity` key (see optional keys).
- A shortcut button is missing: your system does not expose that entity (for example holiday mode exists only on hot-water-only systems).

## Service for automations

The schedule can also be written from automations with the service `kronoterm.set_schedule` (see the main README for examples).
