# Kronoterm Enhanced for Home Assistant

English · **[Italiano](README.it.md)** · [Deutsch (Kartenanleitung)](docs/cards/README.de.md) · [Slovenščina (vodnik po karticah)](docs/cards/README.sl.md) · [Français (guide des cartes)](docs/cards/README.fr.md) · [Español (guía de las tarjetas)](docs/cards/README.es.md)

> **Documentazione completa in italiano: [README.it.md](README.it.md)**

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![License](https://img.shields.io/github/license/wifi75/Kronoterm-homeassistant)](LICENSE)
[![Release](https://img.shields.io/github/v/release/wifi75/Kronoterm-homeassistant)](https://github.com/wifi75/Kronoterm-homeassistant/releases)

A maintained fork by **Tiziano Cassone** ([@wifi75](https://github.com/wifi75)) of the original [Favio25/Kronoterm-homeassistant](https://github.com/Favio25/Kronoterm-homeassistant) integration. It supports Kronoterm heat pumps through the **Cloud API**, **Modbus TCP**, and **Modbus RTU**, with automatic migration of legacy entities.

## The six cards at a glance

These are the cards the integration adds to Home Assistant. The names are in Italian, exactly as you see them in the card picker.

| Preview | Name in the card picker | YAML type | What it is for |
| --- | --- | --- | --- |
| <img src="docs/images/cards/thumb-base.png" alt="Preview of the card Kronoterm - Base" width="180"> | **[Kronoterm - Base](docs/cards/README.en.md#1-base-card-main-card)** | `custom:kronoterm-base-card` | The main card: the whole system in one animated drawing, with temperatures, inverter frequency, consumption and a chart of the last 24 hours. |
| <img src="docs/images/cards/thumb-system.png" alt="Preview of the card Kronoterm - controllo del sistema" width="180"> | **[Kronoterm - controllo del sistema](docs/cards/README.en.md#2-system-card-like-the-portal-controllo-del-sistema)** | `custom:kronoterm-system-card` | What the pump is doing now, flow, return and pressure, and the state of tank, floor heating and hot water. |
| <img src="docs/images/cards/thumb-control-floor.png" alt="Preview of the card Kronoterm - comandi circuito" width="180"> | **[Kronoterm - comandi circuito](docs/cards/README.en.md#3-control-card-floor-heating-like-the-portal-base-page)** | `custom:kronoterm-control-card`<br>needs `circuit: floor` or `circuit: dhw` | Set temperature, Comfort and Eco offsets and OFF / AUTO / ON mode of one circuit. Chapter: [floor heating](docs/cards/README.en.md#3-control-card-floor-heating-like-the-portal-base-page), [hot water](docs/cards/README.en.md#4-control-card-hot-water). |
| <img src="docs/images/cards/thumb-shortcuts.png" alt="Preview of the card Kronoterm - scorciatoie" width="180"> | **[Kronoterm - scorciatoie](docs/cards/README.en.md#5-shortcuts-card-like-the-portal-scorciatoie)** | `custom:kronoterm-shortcuts-card` | Round buttons for pump on/off, antilegionella, fast water heating, circulation and heat sources. |
| <img src="docs/images/cards/thumb-schedule.png" alt="Preview of the card Kronoterm - orari" width="180"> | **[Kronoterm - orari](docs/cards/README.en.md#6-schedule-card-floor-heating)** | `custom:kronoterm-schedule-card`<br>needs `circuit: floor` or `circuit: dhw` | The weekly schedule of one circuit, with guided editing (Cloud only). Chapter: [floor heating](docs/cards/README.en.md#6-schedule-card-floor-heating), [hot water](docs/cards/README.en.md#7-schedule-card-hot-water). |
| <img src="docs/images/cards/thumb-compressor.png" alt="Preview of the card Kronoterm - compressore" width="180"> | **[Kronoterm - compressore](docs/cards/README.en.md#8-compressor-card)** | `custom:kronoterm-compressor-card` | Load, consumption, cycles, inverter frequency and defrosts of the last 6 days. |

> **All six come with the integration:** there is nothing else to install. To find them, open *Edit dashboard → Add card* and search "Kronoterm". After an update, restart Home Assistant and refresh the browser with **Ctrl+Shift+R**; in the mobile app, reset the frontend cache from the app settings. The previews use example data; the compressor one shows only the top part of the card.

## Enhanced fork fixes

- Migrates historical entity identifiers in place, preserving dashboards, custom names, and recorder history while removing duplicate registry entries.
- Isolates cloud cookies for every config entry, so multiple Kronoterm accounts cannot overwrite one another.
- Supports both Basic Auth and Kronoterm's web-session login during setup, with automatic heating/DHW endpoint detection.
- Detects loop availability from both installation flags and live loop payloads.
- Gives every energy entity an account-specific unique ID.
- Includes stricter dependency bounds, source linting, and a clean cross-platform checkout.

## Features

### 🌐 Multiple Connection Modes
- **Cloud API**: Internet-based connection using Kronoterm mobile app credentials
- **Modbus TCP**: Local network connection via RS485-to-Ethernet adapter
- **Modbus RTU**: Direct serial connection via RS485 (USB or GPIO)
- **Seamless switching**: Reconfigure between modes without losing entity history

### 🌡️ Climate Entities (Modbus Mode)
- **6 Climate Controls**: DHW, Heating Loop 1-4, Reservoir
- **Smart Temperature Sensors**: Automatically prefers thermostat temperature over loop temperature
- **Direct Control**: Set target temperatures with instant feedback
- Example: Loop 2 displays room temperature (23.2°C) from thermostat instead of loop outlet temperature (27.8°C)

### 📊 Comprehensive Monitoring
- **100+ Sensors**: Temperatures, pressures, energy consumption, operational hours
- **Binary Sensors**: Status indicators for pumps, compressor, heat sources, defrost, antifreeze and more
- **Switches**: Control system operation, reserve source, additional source with **instant UI feedback**
- **Number Entities**: Adjust temperature offsets and setpoints
- **Select Entities**: Change operation modes and working functions

**Read from the cloud pages** (Cloud API, heating systems). An entity is created only if your installation has the circuit and the cloud publishes the field for your account:

| Group | Entities |
|---|---|
| Temperatures | outdoor, flow and return, compressor inlet and outlet, circuits 1-4 (measured, inlet, thermostat), hot water, pool, tank |
| Circuits, hot water, tank | calculated setpoint, level in use (off / normal / eco / comfort), operation mode, Comfort and Eco offsets |
| Heating curve | supply temperature at the first (-15 °C) and second (+15 °C) point for circuits and tank; adaptive curve active for the circuits |
| Compressor | running, compressor hours and starts, electrical power, inverter frequency (Hz) \* |
| Status | working function, error reported by the cloud, winter mode, holiday mode and days, passive cooling, antifreeze program, PV signal, screed drying, system filling, web module connected |
| Heat sources | additional source, both additional sources, reserve source, alternative source, electric heater |
| Advanced settings | thermal disinfection (temperature, period in days, start time in minutes from midnight), system pressure setting |
| Device information | heat pump model, firmware, bootloader, controller version, thermostat model, firmware and KT thermostat active |
| Defrosts | starts in the last 24 hours; last defrost (start time), with the defrosts of today and of the 6 days before in the attribute `episodes` |
| Inverter frequency | current frequency (Hz) with the last 6 days in the attribute `days`; estimated load (%); in the last 24 hours: compressor cycles, average cycle length, hours at low, medium and high frequency |
| Compressor alerts | high load, short cycles (binary sensors, *problem*) |
| Operating hours \* | cooling, main pump, hot water pump, additional source 2, alternative source, heat source, passive, total defrost starts |
| Last alarm \* | description of the most recent alarm, which may no longer be active; attributes `number`, `date`, `status` (raw cloud code) and `count_total` |

\* The Inverter Frequency sensor marked here, these operating hours and the last alarm come from pages that are read only while the cloud refuses its main page: see [Cloud access denied](#cloud-access-denied-since-23122026).

**System pressure** is the measured value. The cloud publishes it only from time to time, so the last one is kept for up to 6 hours. The value in register 2325 is the pressure *setting*, a different thing, and is never shown as the measure in Cloud mode.

**Defrosts and inverter frequency history** come from the cloud trends and do not depend on the main page. They need one request per update, the same for both. The past days are saved on disk and restored at startup, so after a restart the values are there from the first update, and only today is read again (plus the days that ended while Home Assistant was off). Only a first install, or the first start after updating to v1.26.3, needs a short backfill: the 6 past days are read in the first update, one at a time with a pause of 2 seconds, in less than a minute. If the cloud does not answer for one day, the reading stops and goes on at the next update. The 24 h values need yesterday: until it is read they have no value. In the attributes of the last defrost, `episodes` lists `start` and `end` of each defrost (`end` is empty while it is running, or if the cloud does not tell it) and `missing_days` the days not read yet. The list is not stored in the Home Assistant history.

**Inverter frequency.** The cloud has one point every 5 minutes, in Hz; 0 means that the compressor is stopped.

- *Inverter Frequency (history)*: the state is the frequency now (no value if the last point is more than 30 minutes old). The attribute `days` has one item per day, the oldest first: `date`, `hz` (averages of 5 minutes from midnight, empty where there is no data), `cycles`, `hours_low`, `hours_medium`, `hours_high`. It is not stored in the Home Assistant history.
- *Compressor Load (estimated)*: the frequency now as a percentage of the highest one of today and the 6 days before, never less than 100 Hz. It is an estimate: the real load is another value, which the cloud may not publish.
- *Cycles*: from when the compressor starts to when it stops, the running one included. A cycle across midnight counts on both days. The average uses the whole length of the cycles, even if they began before the 24 hours. A hole of up to 30 minutes in the data does not interrupt a cycle.
- *Hours per band*: low up to 40 Hz, medium up to 70 Hz, high above 70 Hz. Only the time with known data counts.
- *Compressor High Load Alert*: on when the frequency has been above 90 Hz for at least 3 hours without a break. In very cold weather this can be normal.
- *Compressor Short Cycles Alert*: on with 6 or more short cycles in the last 24 hours. A cycle is short if it lasts less than 10 minutes; with a point every 5 minutes the length is approximate, and shorter starts may not be seen.

The thresholds are constants at the top of `custom_components/kronoterm/regs.py`. A heat pump for which the cloud has no frequency does not get these entities.

**Compressor starts** (heating, cooling, hot water) are totals since commissioning on the installation where they were checked, even if the entity name says "24 h".

### ⚡ Performance & Features
- **Fast Polling**: Configurable update interval (5-600 seconds with Modbus, at least 30 seconds with the Cloud API)
- **Optimistic Updates**: Switches update instantly when toggled (Modbus mode)
- **Weekly schedules (Cloud)**: read and edit the floor heating and hot water schedules, with ready-made dashboard cards
- **Automatic Controller Detection**: TT3000/TT4000 detected and mapped automatically
- **Connection Resilience**: Automatic retry with exponential backoff for cloud authentication

## Orari / Schedules (Cloud only)

The weekly schedules you see in the Kronoterm portal (page **Orari**) are available in Home Assistant for **floor heating** and **domestic hot water**. They work with the **Cloud API** only: Modbus has no registers for time slots.

> **Full guide to all the cards, with screenshots, YAML and options:** [English](docs/cards/README.en.md) · [Italiano](docs/cards/README.it.md) · [Deutsch](docs/cards/README.de.md) · [Slovenščina](docs/cards/README.sl.md) · [Français](docs/cards/README.fr.md) · [Español](docs/cards/README.es.md)

What you get:

- one sensor per circuit (`Orario riscaldamento pavimento`, `Orario acqua calda sanitaria`) whose state is the level active right now: `off`, `normal`, `eco` or `comfort`; the attribute `schedule` holds the whole week;
- **graphical cards** shipped with the integration (nothing to download, no resource to add): an animated main card with the whole system, system overview, controls, shortcuts and schedules, modelled on the Kronoterm portal, plus the compressor;
- the service `kronoterm.set_schedule`, which **replaces the whole schedule of the chosen days**.

| Level | Meaning |
| --- | --- |
| 👑 `comfort` | Comfort temperature |
| **N** `normal` | Normal temperature |
| 🌿 `eco` | Eco temperature |
| `off` | Circuit off (every time not covered by a slot) |

Time slots use 15-minute steps, up to 3 slots per day in the card. The portal limits how many changes a day can have; the integration refuses anything the portal would not accept before sending it.

### The cards

The integration has six card types; a complete dashboard has eight cards, in this order:

1. [Base](#base-card), the main card
2. [System](#system-card)
3. [Floor heating controls](#control-cards) (`circuit: floor`)
4. [Hot water controls](#control-cards) (`circuit: dhw`)
5. [Shortcuts](#shortcuts-card)
6. [Floor heating schedule](#schedule-cards) (`circuit: floor`)
7. [Hot water schedule](#schedule-cards) (`circuit: dhw`)
8. [Compressor](#compressor-card)

After installing or updating, **restart Home Assistant** and reload the browser page (Ctrl+F5). Then open your dashboard → *Edit dashboard* → *Add card*, search "Kronoterm" and choose a card, or choose *Manual* and paste a block from below. The Base card also has a visual editor. Step by step, with one block per card: [How to add the cards to your dashboard](docs/cards/README.en.md#how-to-add-the-cards-to-your-dashboard).

> The cards are in Italian.

### Base card

The main card: house, outdoor unit, hot water tank and floor heating, animated according to what the pump is doing (hot water, heating, defrost, standby), with outdoor, floor (measured, set and flow) and hot water temperatures, inverter frequency, consumption and compressor outlet gas. The numbers come from your sensors, and what is missing is not shown.

![Base card](docs/images/base/base-solare-produzione.png)

```yaml
type: custom:kronoterm-base-card
style: mista
```

- `style`: `mista` (house in cross-section, default), `fedele` (house seen from above) or `schema` (diagram of the system).
- `unit_color`: colour of the outdoor unit, `grigio` (default), `bianco`, `antracite` or a hexadecimal code in quotes, for example `"#6f8a7a"`. `bianco` and `antracite` are examples, not official colours of the manufacturer.
- `solar_panels: true` draws photovoltaic panels on the roof (`fedele` and `mista`). With `pv_entity`, a sensor of the power produced in W or kW, they are animated while they produce.
- `power_entity`: your own electric power sensor (W or kW) in place of the Kronoterm consumption.
- `outdoor_temp_entity`: your own outdoor temperature sensor (°C or °F) in place of the Kronoterm one.
- `chart_style`: style of the chart of the consumption of the last 24 hours, `curva` (default), `barre` or `striscia`. `consumption_chart: false` removes the chart. It needs the history of the consumption sensor in Home Assistant.
- `quick_switch: false` hides the palette button, which changes look, colour, panels, chart and sensors for the logged-in Home Assistant user, on all their devices.

The sky follows the time of day, and the solar panels show what they produce. All the looks and scenes are in the guide:

| Day | Night | Solar panels |
| --- | --- | --- |
| [<img src="docs/images/base/base-giorno.png" alt="Base card by day: blue sky with sun and clouds" width="250">](docs/cards/README.en.md#1-base-card-main-card) | [<img src="docs/images/base/base-notte.png" alt="Base card at night: dark sky with moon and stars" width="250">](docs/cards/README.en.md#1-base-card-main-card) | [<img src="docs/images/base/base-solare-produzione.png" alt="Base card with solar panels: label FV 3,4 kW, sun rays and sparks close together" width="250">](docs/cards/README.en.md#1-base-card-main-card) |

Look and colour can also be chosen in the visual editor. What each element needs: [guide, chapter 1](docs/cards/README.en.md#1-base-card-main-card).

### System card

Like the portal page "Controllo del sistema": what the pump is doing (with an animated icon: the tap with a falling drop for hot water, the floor with rising heat for heating), flow/return temperature and pressure, and one tile per circuit (tank, floor heating, hot water) with mode, level in use, measured and calculated temperature. A tank without its own sensor shows the calculated temperature, marked `calc.`. Tiles appear only for circuits found; `show_reservoir: false` hides the tank.

![System card](docs/images/system.png)

```yaml
type: custom:kronoterm-system-card
```

### Control cards

Two cards, like the Kronoterm portal page "Base" of each circuit: set temperature (up/down), Comfort and ECO offsets, the calculated set temperature, and the circuit mode **OFF / AUTO / ON**.

**Floor heating:**

![Control card - floor heating](docs/images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Domestic hot water:**

![Control card - hot water](docs/images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

What the modes mean: **AUTO** follows the schedules (and applies the Comfort/ECO offsets to the set temperature); **ON** keeps the circuit always on at the set temperature; **OFF** keeps it off. Changes are sent about one second after the last tap. Optional keys: `title`, `normal_entity`, `comfort_offset_entity`, `eco_offset_entity`, `current_setpoint_entity`, `schedule_entity`.

### Shortcuts card

Like the portal page "Scorciatoie": heat pump on/off, antilegionella, fast hot water heating, DHW circulation, holiday mode, additional and reserve source, and the heating/OFF/cooling regime. A button appears only if the matching entity exists on your system.

![Shortcuts card](docs/images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

### Schedule cards

One card per circuit.

**Floor heating (Riscaldamento a pavimento):**

![Schedule card - floor heating](docs/images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Domestic hot water (Acqua calda sanitaria):**

![Schedule card - hot water](docs/images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

The schedule sensor is found automatically: add `entity: sensor.…` only if the card says it cannot find it.

The **Modifica orari** button opens the guided editing window:

<img src="docs/images/schedule-edit.png" alt="Schedule editing window" width="320">

The legend shows the real temperature of each level (Normal = the set value; Comfort and Eco = Normal plus their offsets), found automatically from the heat pump entities. If something is missing, point the card to the entities with `normal_entity`, `comfort_offset_entity`, `eco_offset_entity` and `temperature_entity`.

The animated icon next to the title moves only while that circuit is working (floor icon: the pump is heating; hot water icon: it is heating the water). It uses the sensor **Funzione della pompa adesso**, found automatically. If the icon stays grey and still, add `status_entity: sensor.your_function_sensor` to the card.

**Modifica orari** opens a guided window: 1) choose the days, 2) choose up to three slots (from, to, level), then check the preview and press **Salva su Kronoterm**. The new schedule replaces the old one for the chosen days; outside the slots the circuit stays off.

After a restart the schedules are read from the portal in the background (about 14 requests), so the card may say **Non disponibile** for a short while: wait a minute and it fills in by itself. A change made on the portal shows up within about 10 minutes (with the default update interval); to read it at once call `homeassistant.update_entity` on the schedule sensor. In the window, **Lun–Ven**, **Sab–Dom** and **Tutti** select the days in one tap. When you call the service from YAML, always put times in quotes (`"12:00"`): without quotes YAML turns them into numbers.

### Compressor card

Load and instant consumption, heat output and COP when the pump publishes them, with compressor temperatures, operating hours and heating starts. With the Cloud API also the inverter frequency of the last 6 days, one chart per day with the defrosts marked on the same time scale, the cycles of the last 24 hours and the hours per frequency band of each day. It follows the light or dark theme.

With the Cloud connection the consumption is an estimate (heat output / COP); while the cloud refuses its main page it is the inverter power taken from the portal trends.

Heat output and COP appear only when they have a value: today the cloud does not publish them, Modbus does. The other tiles stay in place and show **N/A** while their value is missing. In both cases the value comes back by itself. Without the load, the card shows the load estimated from the inverter frequency (*Carico stimato*), and the running / stopped state comes from the *Compressor Running* sensor.

![Compressor card](docs/images/compressor.png)

```yaml
type: custom:kronoterm-compressor-card
# power_entity: sensor.your_power_meter   (optional: a real electric power sensor)
```

### Use the current level in automations

```yaml
triggers:
  - trigger: state
    entity_id: sensor.pompa_di_calore_kronoterm_orario_acqua_calda_sanitaria
    to: comfort
actions:
  - action: notify.notify
    data:
      message: "L'acqua calda è passata in Comfort"
```

### Calling the service directly

```yaml
action: kronoterm.set_schedule
data:
  circuit: dhw            # floor or dhw
  days: [monday, tuesday] # monday ... sunday
  slots:                  # an empty list switches the whole day off
    - { start: "12:00", end: "18:00", mode: comfort }
    - { start: "20:00", end: "23:00", mode: eco }
```

With more than one Cloud account add `config_entry:` with the entry id.

## Automations

### Compressor alerts (blueprint)

A ready-made automation that sends a notification when *Compressor High Load Alert* or *Compressor Short Cycles Alert* stays on for at least 10 minutes. It needs the Cloud API and Home Assistant 2024.10 or newer.

[![Import the blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fwifi75%2FKronoterm-homeassistant%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fkronoterm%2Fcompressor_alerts.yaml)

1. Use the button above, or *Settings → Automations & scenes → Blueprints → Import blueprint* with the address of [`compressor_alerts.yaml`](blueprints/automation/kronoterm/compressor_alerts.yaml). Without internet access, copy the file to `config/blueprints/automation/kronoterm/`.
2. Choose *Create automation* and fill in the fields.

| Field | Meaning |
|---|---|
| Compressor alerts | one or both alert sensors |
| Notify service | the action that sends the message, for example `notify.mobile_app_my_phone` (default `notify.notify`) |
| Wait | minutes the alert must stay on, at least 10 |
| Title, Message | the text; `{{ alert }}` is the name of the alert, `{{ minutes }}` the wait |

HACS installs only the integration, so the blueprint must be imported once by hand.

## Cloud access denied (since 23/12/2026)

This section is about the **Cloud API** for heating systems. Modbus is not affected.

**What happened.** The integration used to read most values from one page of the Kronoterm cloud (`TopPage=5`, `Subpage=3`). It is a hidden page: it is not in the portal menu. Since the evening of 23/12/2026 the cloud answers `Access denied!` to that page for some accounts, with both login modes. The password is correct and logging in again does not help. The reason is not known, and only Kronoterm can reopen the page.

**What the integration does.** The last valid data is kept for 3 updates, then the values are rebuilt from the pages that the portal does show. Values are filled in only when their meaning, unit and scale are certain. The main page is still tried at every update, and its data takes over again as soon as it answers.

### What is rebuilt

| Values | Registers | Cloud page |
|---|---|---|
| Working function, outdoor temperature, defrost, alternative source, circulation of circuits 1-4 | 2001, 2103, 2011, 2004, 2045 / 2055 / 2065 / 2075 | System control (`1/2`) |
| Flow and return temperature, compressor inlet and outlet temperature | 2104, 2101, 2105, 2106 | System control (`1/2`) |
| Operation mode, Comfort and Eco offsets | circuits: 2042 / 2052 / 2062 / 2072, 2047-2048, 2057-2058, 2067-2068, 2077-2078; hot water: 2026, 2030-2031 | Circuits and hot water (`1/5`-`1/9`) |
| Thermostat temperature of circuits 1-4 | 2160-2163 | Circuits (`1/5`-`1/8`) |
| Compressor hours (heating, hot water), additional source 1 hours, compressor starts | 2090, 2091, 2095, 2155-2157 | Operating hours (`3/5`) |
| Electrical power (inverter), used only if at most 10 minutes old | 2129 | Trends (`4/1`), series V29 |
| Additional source and reserve source active | 2002 (bit 0), 2003 | Trends (`4/1`), on/off series D70 and D8 |

These do not depend on the main page and work in both cases: system pressure, setpoints, level in use, heat source and status flags, device information, advanced settings (`1/1`, `1/2`, `1/4`-`1/9`, `3/11`), the switches (Shortcuts, `1/3`), daily energy (`4/4`), the defrost and inverter frequency history (`4/1`, series D24 and V27) and the weekly schedules.

Extra load on the cloud, only while the page is refused: two requests per update (operating hours and trends) and one every 30 minutes (alarms, `1/11`).

### What stays unavailable

| Values | Why |
|---|---|
| Compressor load (%) | not found in any portal page; *Compressor Load (estimated)* is calculated from the inverter frequency |
| COP and SCOP | not found in any portal page |
| Heat output | not found in any portal page |
| Total electrical and thermal energy | the portal only has theoretical daily consumption, which is an estimate |
| Error / warning | the portal has an error flag (available as its own entity) but does not tell a warning from an error |
| Operation regime (heating / cooling / off) | the portal codes do not match those of the register with certainty |
| Activations Defrost (24 h) | the portal gives a total, available as its own entity; for the last 24 hours use *Defrosts in the Last 24 Hours*, counted from the trends |
| Main pump, circulation pump, hot water pump, alternative source pump | no portal field matches these pumps with certainty |
| Comfort and Eco offsets of the heat pump (and of the pool, if installed) | not in the pages that are read |
| Alternative source temperature (if installed) | the scale of the value is not confirmed |

These entities are not removed: **the values come back by themselves if Kronoterm reopens the page**, with no update needed. If Home Assistant was started while the page was refused, some entities (pumps, heat pump offsets) could not be created: reload the integration once the page is back (*Settings → Devices & services → Kronoterm → ⋮ → Reload*).

The opposite holds for the *Inverter Frequency* sensor (not for its history), the additional operating hours and the last alarm: they are created if the page is refused when the integration starts, and become unavailable when it works again.

If you need the missing values now, use [Modbus](#modbus-setup): it reads them directly from the heat pump, as far as your controller supports them.

## Compatibility

### Supported Controllers
- **TT4000** (extended register set) - Auto-detected
- **TT3000** (compact register set) - Auto-detected
- Automatic controller detection and register map selection

### Tested Heat Pumps
- **Hydro S** + Adapt 0416-K3 HT / HK 3F

## Installation

### Via HACS (Recommended)

1. Open HACS → Integrations → ⋮ (Menu) → Custom Repositories
2. Add repository: `https://github.com/wifi75/Kronoterm-homeassistant`
3. Category: Integration
4. Search for "Kronoterm" and install
5. Restart Home Assistant
6. Go to Settings → Devices & Services → Add Integration → Kronoterm

### Manual Installation

1. Copy the `custom_components/kronoterm` folder to your Home Assistant's `custom_components` directory
2. Restart Home Assistant
3. Go to Settings → Devices & Services → Add Integration → Kronoterm

## Configuration

### Cloud API Setup
![Cloud API Setup](images/form.png)

1. Select **Cloud API** as connection type
2. Enter your Kronoterm mobile app username and password
3. Configure update interval (default: 5 minutes, at least 30 seconds)

### Modbus Setup

The integration supports both **Modbus TCP** (network) and **Modbus RTU** (serial) connections.

#### Where to connect (ADAPT, VERSI, WPLV, ETERA, ADAPT MAX with the KSM controller)

**Models covered by this wiring:** the heat pump systems **ADAPT** (all sizes, with the HYDRO C2 or HYDRO S2 indoor unit), **VERSI**, **WPLV**, **ETERA** and **ADAPT MAX**, all with the **KSM** controller (manual for KSM software V3.14-1). Other controllers (for example the older TT3000 / Termotronic 3000) are not covered by that manual: check their own documentation.

Kronoterm's own BMS manual ([Installation and operating manual for the BMS system, KSM V3.14-1](https://nau-gmbh.ch/wp-content/uploads/2025/03/Installation-and-Operating-Manual-for-BMS-System-Datenpunktliste.pdf), section 2, Figure 1) says:

- The BMS is connected to the **TEX** terminals of the KSM controller board: **A+**, **B-** and **GND** (three wires). The other Modbus terminal, **TE2**, is for the room thermostats (KT-1, KT-2): do not use it for Home Assistant.
- Settings: **8 data bits, no parity, 1 stop bit**, **baud rate 115200 (factory setting)** or 19200 (selectable with register 4270 from software version 3.09-1; some controllers are delivered with 19200), **Modbus address 20** (factory setting, changeable with register 4268). Whatever the controller uses, the adapter must use the same values.
- The board also has a **12 V / GND** terminal marked "P. SUPPLY". The manual does not say it can power an adapter, so power the adapter from its own supply.
- The registers of the BMS table include the values the Cloud no longer publishes (since 23/12/2026) in the main page: heat pump load (2327), heat output (2329), COP (2371), SCOP (2372), electrical energy (2361), thermal energy (2363), measured pressure (2326).

Check the position of the TEX terminals on your own board before wiring. This has not been tested on a real heat pump yet.

#### Option 1: Modbus TCP (via RS485-to-Ethernet Adapter)

**⚠️ Hardware Requirement:**  
Kronoterm heat pumps use **Modbus RTU** (RS-485) by default and do not have built-in Modbus TCP support. You need a **Modbus RTU to TCP adapter** to use network-based Modbus.

**Recommended adapters:**
- [USR-TCP232-410S](https://www.aliexpress.com/item/1005008374731458.html) (Ethernet)
- Elfin EW11 (WiFi option)
- Waveshare RS485-to-Ethernet
- Any RS485-to-TCP converter with configurable serial settings

**Adapter configuration:**
- Baud rate: the same as the controller (115200 factory setting, or 19200: see above)
- Data bits: 8
- Parity: None (N)
- Stop bits: 1
- Protocol: Modbus RTU

Once connected, configure the integration:

1. Select **Modbus TCP** as transport type
2. Enter your adapter's IP address
3. Port: `502` (default)
4. Unit ID: `20` (default)
5. Update interval: `5-600` seconds

**Finding your adapter's IP address:**
- Check adapter documentation (web interface or LED display)
- Or find it in your router's DHCP list

#### Option 2: Modbus RTU (Direct Serial Connection)

**Hardware Requirement:**  
Direct RS-485 connection from your Home Assistant host to the heat pump.

**Required hardware:**
- USB-to-RS485 adapter (e.g., Waveshare USB to RS485)
- Or GPIO-based RS485 HAT for Raspberry Pi

**Configuration:**

1. Select **Modbus RTU** as transport type
2. Serial port: `/dev/ttyUSB0` (or your device path)
3. Baud rate: `19200` (default; set the value the controller uses, 115200 at the factory according to the Kronoterm BMS manual)
4. Data bits: `8`
5. Parity: `None`
6. Stop bits: `1`
7. Unit ID: `20` (default)
8. Update interval: `5-600` seconds

**Finding your serial device:**
```bash
ls /dev/tty* | grep -E "USB|AMA"
# Common paths: /dev/ttyUSB0, /dev/ttyAMA0, /dev/ttyS0
```

**Note:** Ensure Home Assistant has permission to access the serial port (may require host mode or device mapping in Docker/VM setups).

#### Modbus options

Settings → Devices & Services → Kronoterm → **Configure** (Modbus entries only):

- **Scan interval**: 5-600 seconds
- **Thermal energy multiplier**: `auto`, `0.1` or `1.0`

**Automatic thermal energy scaling.** Some controllers count the thermal energy (registers 2363/2364) in kWh, others in tenths of a kWh. With `auto` the integration compares thermal / electrical lifetime energy with the SCOP and picks the multiplier that matches within 5% for three consecutive updates (it needs at least 10 kWh of electrical energy and a SCOP between 1 and 10). The choice is saved and never changes by itself. Until it is made, the thermal energy sensor has no value. If it stays that way, set the multiplier by hand: a manual choice does not need the SCOP.

**Energy sensors after the update.** The electrical and thermal totals were swapped in Modbus mode and only the low 16 bits were read. They are now correct, so both readings change once; the statistics already recorded are not repaired.

**Diagnostics.** **Download diagnostics** gives a snapshot of the registers and of the multiplier decision, without credentials or addresses. Five connection sensors (status, transport, profile, last update, response time) are available for Modbus entries, disabled by default.

## Key Differences: Cloud API vs Modbus

| Feature | Cloud API | Modbus TCP | Modbus RTU |
|---------|-----------|------------|------------|
| **Connection** | Internet required | Local network (adapter) | Direct serial (RS485) |
| **Speed** | 5 min by default, at least 30s | 5-600s configurable | 5-600s configurable |
| **Reliability** | Depends on cloud | Direct connection | Direct connection |
| **Hardware** | None | RS485-to-Ethernet | USB/GPIO RS485 adapter |
| **Climate Entities** | Limited | Full support (4 entities) | Full support (4 entities) |
| **Sensors** | ~80 entities, depending on what the cloud publishes | ~120 entities | ~120 entities |
| **Offline Operation** | ❌ No | ✅ Yes | ✅ Yes |

## Advanced Features

### TT3000 Controller Support
The integration automatically detects your controller type (TT3000 or TT4000) and loads the appropriate register map:
- **TT3000**: Compact register set with 100+ sensors
- **TT4000**: Extended register set with 120+ sensors
- **Auto-detection**: No configuration required - works out of the box

**Note**: TT3000 controllers may have different register availability (e.g., no antilegionella or DHW circulation switches).

### Optimistic Switch Updates (Modbus)
When toggling switches in Modbus mode, the UI updates **instantly** without waiting for the next poll cycle:
- Immediate visual feedback
- Coordinator data updated after successful write
- Eliminates lag between action and UI response

### Cloud Connection Resilience
Automatic retry logic handles transient connection issues:
- Login: up to 3 attempts (after 1.5s and 3s, or after 5s and 15s if the cloud dropped the connection)
- At most 2 requests at the same time, so as not to overload the cloud
- A page that fails keeps its last valid data for 3 updates
- New logins at least 2 minutes apart, up to 30 minutes while the failures last
- 15 minute pause if the cloud cannot be reached at login during setup
- Seamless fallback between authentication methods

### Reconfigure Flow
Switch between Cloud API and Modbus modes without losing entity history:
1. Settings → Devices & Services → Kronoterm
2. Click **Reconfigure**
3. Choose new connection type
4. All entity IDs, history, and dashboard references preserved

### Climate Entity Temperature Mapping
Modbus climate entities intelligently select temperature sensors:
- **Priority 1**: Thermostat temperature (room temperature)
- **Priority 2**: Loop temperature (outlet temperature)
- **Result**: Shows the most relevant temperature for each loop

Example:
- Loop 1 (no thermostat): Shows loop outlet temperature (38.9°C)
- Loop 2 (with thermostat): Shows room temperature (23.2°C) ✨

### Writable Registers
Modbus mode supports direct register writes:
- Temperature setpoints via climate entities
- Temperature offsets via number entities
- System control via switch entities

## Troubleshooting

### Integration Not Showing
- Verify files are in `custom_components/kronoterm/`
- Restart Home Assistant
- Check logs: Settings → System → Logs

### Cloud API Issues
- Verify credentials match Kronoterm mobile app
- Check internet connection
- Some sensors may show as unavailable: see [Cloud access denied](#cloud-access-denied-since-23122026)

### "Server disconnected" in the log
The cloud closed the connection without answering. It tends to do so when it receives many requests or logins close together.
- The integration stops asking for that update, keeps the last valid data for 3 updates and logs in again only after a pause.
- If it happens at login while the integration starts, **no call is made for 15 minutes**, then it tries once more. The log says `Kronoterm cloud not reachable, next attempt in … s`. Wait: restarting Home Assistant clears the pause and sends new logins, which can make the block last longer.
- Avoid short update intervals and other tools that use the same account at the same time. The default of 5 minutes is a good choice.
- Cloud requests are sent with a browser-like `User-Agent` (`Mozilla/5.0`) since v1.24.10. It is a precaution: it is not proven that the previous one caused the disconnections. There is nothing to configure.

### Reading the log
*Settings → System → Logs*, search `kronoterm`.

| Message | Meaning |
|---|---|
| `The Kronoterm cloud denies access to page 'main'` | The main page is refused. Repeated at most every 6 hours |
| `Kronoterm page 'main' is available again` | The page works again |
| `Kronoterm pages not available, last valid data kept…` | Some pages failed in this update; the reason follows |
| `Kronoterm cloud not reachable, next attempt in … s` | Pause after the login could not reach the cloud |
| `Kronoterm alarms page not available` | Only the alarms failed; next attempt after 30 minutes |
| `Invalid Kronoterm cloud credentials` | Wrong username or password |

For more detail, add this to `configuration.yaml` and restart. Remove personal data before sharing the log.

```yaml
logger:
  logs:
    custom_components.kronoterm: debug
```

### Card Not Updated
After an update the browser may keep the old card:
1. **Restart Home Assistant**: reloading the integration is not enough.
2. Reload the page with **Ctrl+F5** (**Cmd+Shift+R** on a Mac).
3. Still the old one? Clear the site data of your Home Assistant address in the browser settings, then log in again.
4. In the Home Assistant mobile app, reset the frontend cache from the app settings (Companion app, debugging / troubleshooting section), then close and reopen the app.

To check which version is loaded, open `http://<your-home-assistant>:8123/kronoterm_static/kronoterm-schedule-card.js` and look for `CARD_VERSION` near the top: it must match the version of the integration.

### Modbus Connection Failed
- Verify IP address is correct
- Check port 502 is accessible (firewall)
- Ensure Unit ID is 20 (default)
- Try pinging the heat pump IP

### Entities Unavailable
- **Cloud API**: some registers are not available via cloud (expected)
- **Cloud API, "Access denied" in the log**: the cloud refuses its main page. See [Cloud access denied](#cloud-access-denied-since-23122026) for what still works, what does not and why
- **Cloud API, switch "unknown"** (for example anti-legionella or hot water circulation): the cloud does not publish that field for your account, so the real state is not known
- **Circuits that are not installed**: their temperatures are unavailable because the cloud reports about -60 °C for a missing sensor
- **Modbus**: Check network connection and unit ID
- Use reconfigure flow to refresh

## Contributing

Contributions welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Submit a pull request

**Bug reports**: Open an issue with:
- Home Assistant version
- Integration version
- Connection mode (Cloud API / Modbus)
- Relevant log entries

## Credits

- Original integration: [Favio25](https://github.com/Favio25)
- Enhanced fork maintenance: [Tiziano Cassone (@wifi75)](https://github.com/wifi75)
- Modbus TCP support and climate entities: Community contributions
- Based on Kronoterm official register documentation

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Disclaimer

This integration is not officially endorsed by Kronoterm. Use at your own risk.

---

**Supported Models**: All Kronoterm heat pumps with Modbus TCP interface  
**Home Assistant Version**: 2023.1.0 or newer  
**Python Version**: 3.11+
