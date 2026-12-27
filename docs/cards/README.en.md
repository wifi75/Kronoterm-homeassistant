# Kronoterm cards for Home Assistant

**English** · [Italiano](README.it.md) · [Deutsch](README.de.md) · [Slovenščina](README.sl.md) · [Français](README.fr.md) · [Español](README.es.md)

The integration ships **six card types**, eight cards on a complete dashboard. They look like the Kronoterm portal, so you find the same things in the same places. Nothing to download and no resource to add: they are installed together with the integration.

## The six cards at a glance

These are the cards the integration adds to Home Assistant. The names are in Italian, exactly as you see them in the card picker.

| Preview | Name in the card picker | YAML type | What it is for |
| --- | --- | --- | --- |
| <img src="../images/cards/thumb-base.png" alt="Preview of the card Kronoterm - Base" width="180"> | **[Kronoterm - Base](#1-base-card-main-card)** | `custom:kronoterm-base-card` | The main card: the whole system in one animated drawing, with temperatures, inverter frequency, consumption and a chart of the last 24 hours. |
| <img src="../images/cards/thumb-system.png" alt="Preview of the card Kronoterm - controllo del sistema" width="180"> | **[Kronoterm - controllo del sistema](#2-system-card-like-the-portal-controllo-del-sistema)** | `custom:kronoterm-system-card` | What the pump is doing now, flow, return and pressure, and the state of tank, floor heating and hot water. |
| <img src="../images/cards/thumb-control-floor.png" alt="Preview of the card Kronoterm - comandi circuito" width="180"> | **[Kronoterm - comandi circuito](#3-control-card-floor-heating-like-the-portal-base-page)** | `custom:kronoterm-control-card`<br>needs `circuit: floor` or `circuit: dhw` | Set temperature, Comfort and Eco offsets and OFF / AUTO / ON mode of one circuit. Chapter: [floor heating](#3-control-card-floor-heating-like-the-portal-base-page), [hot water](#4-control-card-hot-water). |
| <img src="../images/cards/thumb-shortcuts.png" alt="Preview of the card Kronoterm - scorciatoie" width="180"> | **[Kronoterm - scorciatoie](#5-shortcuts-card-like-the-portal-scorciatoie)** | `custom:kronoterm-shortcuts-card` | Round buttons for pump on/off, antilegionella, fast water heating, circulation and heat sources. |
| <img src="../images/cards/thumb-schedule.png" alt="Preview of the card Kronoterm - orari" width="180"> | **[Kronoterm - orari](#6-schedule-card-floor-heating)** | `custom:kronoterm-schedule-card`<br>needs `circuit: floor` or `circuit: dhw` | The weekly schedule of one circuit, with guided editing (Cloud only). Chapter: [floor heating](#6-schedule-card-floor-heating), [hot water](#7-schedule-card-hot-water). |
| <img src="../images/cards/thumb-compressor.png" alt="Preview of the card Kronoterm - compressore" width="180"> | **[Kronoterm - compressore](#8-compressor-card)** | `custom:kronoterm-compressor-card` | Load, consumption, cycles, inverter frequency and defrosts of the last 6 days. |

> **All six come with the integration:** there is nothing else to install. To find them, open *Edit dashboard → Add card* and search "Kronoterm". After an update, restart Home Assistant and refresh the browser with **Ctrl+Shift+R**; in the mobile app, reset the frontend cache from the app settings. The previews use example data; the compressor one shows only the top part of the card.

## Before you start

1. Update the integration to the latest version in HACS.
2. **Restart Home Assistant.**
3. Reload the browser page with **Ctrl+F5** (otherwise the browser may keep showing the old card).
4. Add the cards: see [How to add the cards to your dashboard](#how-to-add-the-cards-to-your-dashboard).

> Schedules work with the **Cloud API** only (Modbus has no registers for time slots). The other cards work with both connections.

The entities (temperatures, offsets, modes, switches) are **found automatically**. Every card also accepts optional keys to point at a specific entity if the automatic search fails.

## How to add the cards to your dashboard

1. **Install the integration.** With HACS: *HACS → ⋮ → Custom repositories*, add `https://github.com/wifi75/Kronoterm-homeassistant` (category *Integration*), then search "Kronoterm" and download it. By hand: download `kronoterm.zip` from the [latest release](https://github.com/wifi75/Kronoterm-homeassistant/releases/latest) and extract it into `config/custom_components/kronoterm`.
2. **Restart Home Assistant** and, the first time, add the integration in *Settings → Devices & services*.
3. **Reload the page with Ctrl+F5** (Cmd+Shift+R on a Mac).
4. Open the dashboard and choose **Edit dashboard** (the pencil at the top right), then **Add card**.
5. **Search "Kronoterm"** and choose a card. The Base card has a visual editor, with a preview. The other cards have none: the YAML editor opens, already filled in. For the hot water change `circuit: floor` to `circuit: dhw`.
6. Or choose **Manual** and paste one of the blocks below. Then **Save**, and repeat for each card.

**Suggested order:** Base, system, floor heating controls, hot water controls, shortcuts, floor heating schedule, hot water schedule, compressor. The Base card comes first because it sums up the whole system, then what the pump is doing in detail, then the controls you use every day, then the schedules, and last the compressor history, which is the tallest card. This guide follows the same order.

`circuit` is required for the control and schedule cards (`floor` or `dhw`); `title` is always optional. The other keys are in the chapter of each card.

```yaml
# 1 - Base (main card)
type: custom:kronoterm-base-card
style: mista
```

```yaml
# 2 - System
type: custom:kronoterm-system-card
title: Heat pump
show_reservoir: true
```

```yaml
# 3 - Floor heating controls
type: custom:kronoterm-control-card
circuit: floor
title: Floor heating
```

```yaml
# 4 - Hot water controls
type: custom:kronoterm-control-card
circuit: dhw
title: Hot water
```

```yaml
# 5 - Shortcuts
type: custom:kronoterm-shortcuts-card
title: Shortcuts
```

```yaml
# 6 - Floor heating schedule
type: custom:kronoterm-schedule-card
circuit: floor
title: Floor heating schedule
```

```yaml
# 7 - Hot water schedule
type: custom:kronoterm-schedule-card
circuit: dhw
title: Hot water schedule
```

```yaml
# 8 - Compressor
type: custom:kronoterm-compressor-card
title: Compressor
```

## 1. Base card (main card)

The whole system at a glance: the house, the outdoor unit, the hot water tank and the floor heating, animated according to what the pump is doing. The numbers are the real ones of your sensors; the drawing around them is decorative.

![Base card, "mista" look](../images/base.png)

```yaml
type: custom:kronoterm-base-card
style: mista
```

**Options** (all optional):

| Option | Values | Default | What it does |
| --- | --- | --- | --- |
| `style` | `mista`, `fedele`, `schema` | `mista` | look of the drawing |
| `unit_color` | `grigio`, `bianco`, `antracite` or `"#rrggbb"` | `grigio` | colour of the outdoor unit |
| `solar_panels` | `true`, `false` | `false` | photovoltaic panels drawn on the roof (`fedele` and `mista` only) |
| `pv_entity` | entity | none | sensor of the power produced, in W or kW: while they produce, the card shows the power and animates the panels. No effect without `solar_panels: true` |
| `quick_switch` | `true`, `false` | `true` | palette button at the top right |
| `title` | text | none | replaces the state as title; the state moves below |
| `status_entity` | entity | automatic | *Working function* sensor |
| `power_entity` | entity | automatic | your own electric power sensor, in W or kW (meter, current clamp or smart plug): it replaces the Kronoterm consumption |
| `outdoor_temp_entity` | entity | automatic | your own outdoor temperature sensor, in °C or °F (shown in °C): it replaces the Kronoterm value |
| `consumption_chart` | `true`, `false` | `true` | chart of the consumption of the last 24 hours, under the numbers |
| `chart_style` | `curva`, `barre`, `striscia` | `curva` | style of that chart |

**The three looks**

- `mista` - house in cross-section, with the unit outside, the tank in the technical room and the heated floor in the living room; all the numbers are below.
- `fedele` - the house seen from above at an angle, with the numbers around it.
- `schema` - diagram of the system: unit, pipes, tank and the layers of the heated floor.

| `fedele` | `mista` | `schema` |
| --- | --- | --- |
| <img src="../images/base/base-fedele.png" alt="Base card, 'fedele' look, by day" width="250"> | <img src="../images/base/base-giorno.png" alt="Base card, 'mista' look, by day" width="250"> | <img src="../images/base/base-schema.png" alt="Base card, 'schema' look, by day" width="250"> |

**Day and night**

The sky, and the light on the house and the ground, change with the time of day in all three looks. There are four phases:

- **dawn**, pink, from 40 minutes before sunrise to 40 minutes after;
- **day**, blue with sun and clouds;
- **sunset**, orange, from 40 minutes before sunset to 40 minutes after;
- **night**, dark with moon and stars.

Sunrise and sunset come from `sun.sun`, in the time zone of Home Assistant. Without `sun.sun` the card uses 7:30 and 17:30. There is nothing to set, and the weather is not shown.

| Day | Sunset | Night |
| --- | --- | --- |
| <img src="../images/base/base-giorno.png" alt="Base card by day: blue sky with sun and clouds" width="250"> | <img src="../images/base/base-alba-tramonto.png" alt="Base card at sunset: orange and purple sky, low sun" width="250"> | <img src="../images/base/base-notte.png" alt="Base card at night: dark sky with moon and stars" width="250"> |

**Colour of the unit.** `grigio` (light grey side, anthracite front) is the default. `bianco` and `antracite` are only examples, not the manufacturer's official colours. For any other colour write the hexadecimal code **in quotes**: without them YAML reads `#` as a comment. A code that is not valid counts as `grigio`.

```yaml
# add these lines to the card
style: schema
unit_color: "#6f8a7a"
quick_switch: false
```

**Solar panels**

With `solar_panels: true` the roof has panels, bright by day and dark at night. In `schema` there is no roof, so the option changes nothing there. With `pv_entity` too, while production is above 20 W a label above the roof shows the power (`FV 850 W`, `FV 3,4 kW`) with a small bar, sunlight reaches the panels, a reflection runs over them and sparks go down along the roof to the electrical box of the house. With more power the sparks are closer together and faster and the glow is stronger; the scale is fixed, full at 6 kW. With less than that, without a number or with a unit other than W and kW, there is no label and the panels stand still.

| High production, 3.4 kW | Low production, 0.4 kW |
| --- | --- |
| <img src="../images/base/base-solare-produzione.png" alt="Base card with solar panels: label FV 3,4 kW, sun rays and sparks close together" width="320"> | <img src="../images/base/base-solare-poca.png" alt="Base card with solar panels: label FV 400 W, short bar and few sparks" width="320"> |

The flow in motion, at 3.4 kW:

<img src="../images/base/base-solare-flusso.webp" alt="Animation of the Base card: sparks go down from the solar panels to the electrical box of the house" width="420">

```yaml
# add these lines to the card
solar_panels: true
pv_entity: sensor.fotovoltaico_potenza
```

**Your own consumption sensor.** With `power_entity` the *Consumo* tile shows your sensor instead of the Kronoterm value; pointing at it shows "da sensore proprio" (from your own sensor). If the sensor has no valid number, the Kronoterm value comes back by itself.

```yaml
# add this line to the card
power_entity: sensor.contatore_potenza
```

**Your own outdoor temperature sensor.** With `outdoor_temp_entity` the outdoor temperature comes from your sensor, with the same hint "da sensore proprio". A value in °F is converted to °C. Without a valid number, or with another unit, the Kronoterm value comes back by itself.

```yaml
# add this line to the card
outdoor_temp_entity: sensor.termometro_esterno
```

**Consumption of the last 24 hours**

Under the numbers, in all three looks, a chart shows how much the pump has consumed in the last 24 hours and when the peaks were. `chart_style` chooses one of three styles:

- `curva` - a curve from cold to warm colours, with power and time of the highest peak, the time of the other peaks, the average and the estimated energy;
- `barre` - one bar every 15 minutes, green, amber, and red above 70% of the maximum, with the average as a dashed line;
- `striscia` - the estimated energy and the three highest peaks with time and power, a colour strip of the 24 hours and a small curve below.

| `curva` | `barre` | `striscia` |
| --- | --- | --- |
| <img src="../images/base/base-consumi-curva.png" alt="Base card, chart 'curva': coloured curve with the peak of 2.4 kW at 07:40" width="250"> | <img src="../images/base/base-consumi-barre.png" alt="Base card, chart 'barre': green, amber and red bars with the average line" width="250"> | <img src="../images/base/base-consumi-striscia.png" alt="Base card, chart 'striscia': 19 kWh, three numbered peaks, colour strip and curve" width="250"> |

```yaml
# add this line to the card
chart_style: barre
```

With `consumption_chart: false` the chart is not shown.

- **Data:** the history that Home Assistant keeps for the sensor used by *Consumo* (`power_entity` if you set it, otherwise the Kronoterm one), in W or kW. It is read again about every 5 minutes. Each point is the highest value of 5 minutes (15 in the bars and in the strip).
- **Energy (kWh)** is an estimate worked out from the power, not a meter reading.
- **Peaks:** up to three, at least 45 minutes apart and above 60% of the maximum. If two labels would overlap, one is left out.
- **Reading a value:** move the pointer or a finger over the chart, or select it with Tab and use the arrow keys (Page Up and Page Down move by one hour, Esc closes).
- **No history:** if the sensor is excluded from the recorder, has fewer than 6 values in 24 hours or has another unit, the chart is not there. With less than 20 hours of data it says "dati parziali" (partial data).
- **From the palette** you can switch the chart on or off and change its style; like the other palette choices, this applies to your Home Assistant user, on all your devices.

**How to choose look and colour**

- **In the editor:** *Edit dashboard*, then the pencil of the card. Choose the look from the thumbnails and the colour from the dots or with the hexadecimal field. Below are the consumption sensor (*Sensore consumi*), the outdoor temperature sensor (*Sensore temperatura esterna*), the *Pannelli FV* switch and, with the panels on, the production sensor (*Sensore produzione FV*). It applies to everybody.
- **From the card:** the palette button at the top right opens the same choices: look, colour, the *Pannelli FV* switch, the *Consumi 24 ore* switch with the three chart styles, and three menus with the sensors of Home Assistant: *Sensore consumi*, *Sensore temperatura esterna* and, with the panels on, *Sensore produzione FV*. *Predefinito Kronoterm* goes back to the Kronoterm value, *Nessuno* removes the production sensor. The choice is saved **on the Home Assistant server, for the logged-in user**, and wins over the configuration. Going back to the configured value removes it. Palette choices survive changes to the other options of the card; a value written in the editor or in YAML wins for that option. A value chosen in the editor immediately removes, for your user, the palette choice that was covering it, even if you then cancel the edit. The Base cards of the same user share these choices for the options configured with the same value. With `quick_switch: false` the button disappears and saved choices are ignored. While you edit the dashboard the card always shows the configuration.

**Where the palette choices are saved**

- **They stay** after updates, restarts and clearing the browser or app cache, and they follow you on every device where you log in with the **same Home Assistant user** (phone app and browser). Another device picks them up when you go back to the card, and in any case within about 5 minutes while it is visible.
- **Every choice is saved by itself.** The **Salva** (save) button writes it at once, reads it back from the server and says **Salvato su Home Assistant ✓** or **Non riesco a salvare** with the reason; the button then becomes **Riprova** (retry). Without a connection the choice stays on the device and is sent later.
- **The dot next to the title** is green when everything is on the server (*Sincronizzato* with the time), orange when a choice is not saved yet, red when the server cannot be reached.
- **Different users have different choices.** A wall tablet with its own user has its own.

> **To share the choices with all users**, press **Copia configurazione** (copy configuration), then *Edit dashboard* → pencil of the card → *Show code editor*, replace the text with the copied one and save. The card never changes the dashboard configuration by itself.

<img src="../images/base/base-tavolozza.png" alt="Palette of the Base card: looks, colours, panels switch, the sync status and the Salva and Copia configurazione buttons" width="420">

**What each element shows and what it needs**

An element without its entity, or a number without a value, is not shown: no empty tiles.

| Element | What it shows | Entity (key) |
| --- | --- | --- |
| Title | what the pump is doing | `working_function`, `defrost_status` |
| *Accesa* / *Spenta* | pump on or off | `heatpump_switch`; if its state is not known, the working function |
| *Riscald.*, *Acqua* | the function in use now, one at a time | `working_function` |
| *Sbrin.* | defrost in progress | `defrost_status` |
| *Allarmi* | red with a warning, an error or an alarm | `error_warning`, `cloud_error` |
| *Cloud* | the cloud module of the pump is connected (Cloud API only) | `cloud_module_connection` |
| Outdoor temperature | air outside | `temperature_outside`; `outdoor_temp_entity` comes first |
| Floor heating | temperature measured and the one the pump is aiming at | climate `loop_1_temperature`, `loop_1_room_current_setpoint` or `loop_1_current_setpoint` |
| *mandata* (under the floor heating) | flow temperature: the water entering the floor circuit | `loop_1_inlet_temperature` (*Loop 1 Inlet Temperature*) |
| Hot water | the same, for the tank | climate or sensor `dhw_temperature`, `dhw_current_setpoint` |
| Inverter | frequency of the compressor in Hz | `inverter_frequency` |
| Consumption (*Consumo*) | electric power now | `current_heating_cooling_power`, or heat output ÷ COP; `power_entity` comes first |
| *Gas in uscita* | gas leaving the compressor, **not water** | `temperature_compressor_outlet` |

**Animations**

- **Hot water:** the pipes to the tank and the coil light up. **Heating:** the pipes to the floor and the floor itself. Only one at a time, because the pump does one thing at a time.
- **Air and louvres** move while the compressor runs (`compressor_running`). The speed follows the inverter frequency.
- **Defrost:** in every look the unit is covered with frost, with vapour and drops. It is not a look to choose: it appears by itself.
- **Photovoltaic panels:** sun rays, reflection and a flow of sparks towards the house while `pv_entity` says they are producing, livelier with more power.
- **Sky:** dawn, day, sunset and night, see *Day and night* above.
- If your device asks for reduced motion, everything stands still; the photovoltaic label with the power stays, and the chart appears without the drawing effect.

The defrost scene:

<img src="../images/base/base-sbrinamento.png" alt="Base card during a defrost: the outdoor unit is covered with frost, with drops and icicles" width="420">

If a circuit does not exist (for example no hot water), it is removed from the drawing too.

The card is always dark, also with a light theme.

## 2. System card (like the portal *Controllo del sistema*)

- **Header:** what the pump is doing, with an animated icon: tap with a **falling drop** for hot water, floor with rising heat for heating. Below, in three columns: flow temperature (*Mandata*), return temperature (*Ritorno*; Cloud sensors `hp_outlet_temperature` / `hp_inlet_temperature`) and system pressure (*Pressione*). With `title`, the state moves below the title.
- **Tiles** (tank, floor heating, hot water): mode, level in use, circulation pump (turns when running), measured and calculated temperature. Floor heating also shows the circuit flow temperature. The tank shows its measured temperature if it has a sensor; otherwise it shows the calculated one, marked `calc.`, and *N/A* only if both are missing.

![System card](../images/system.png)

```yaml
type: custom:kronoterm-system-card
```

**Optional keys:**

- `title` - card title
- `show_reservoir` - `false` hides the tank tile
- `status_entity` - sensor *Funzione della pompa adesso*

## 3. Control card: floor heating (like the portal *Base* page)

One card per circuit, same four tiles as the portal:

- **Set temperature** with up/down arrows (0.1 °C floor, 1 °C hot water).
- **Comfort and ECO offsets** with arrows.
- **Calculated set temperature:** the value the pump is aiming at now, with the level in use (N, crown, leaf) or OFF. It is coloured by level: Comfort orange, Eco green, Normal blue.
- **Mode OFF / AUTO / ON:** OFF red, AUTO ochre, ON green. Only the mode in use is filled with its colour; the other two stay neutral.

**What OFF / AUTO / ON mean**

- **AUTO** - the circuit follows the schedules and applies the Comfort/ECO offsets to the set temperature.
- **ON** - always on, at the set temperature (schedules ignored).
- **OFF** - always off.

Changes are sent about one second after your last tap (so many taps send one command). Switching to OFF asks for confirmation in a panel over the card, with **Spegni** (switch off) and **Annulla** (cancel): nothing is sent until you press **Spegni**. It works in the Home Assistant app too.

![Floor heating control card](../images/control-floor.png)

```yaml
type: custom:kronoterm-control-card
circuit: floor
```

**Optional keys:**

- `title` - card title
- `normal_entity` - climate entity of the circuit
- `comfort_offset_entity` - Comfort offset (number)
- `eco_offset_entity` - Eco offset (number)
- `current_setpoint_entity` - calculated set temperature sensor
- `schedule_entity` - schedule sensor (to know the level in use)

## 4. Control card: hot water

The same card as [chapter 3](#3-control-card-floor-heating-like-the-portal-base-page), with the same tiles and the same optional keys, for the hot water circuit.

![Hot water control card](../images/control-dhw.png)

```yaml
type: custom:kronoterm-control-card
circuit: dhw
```

## 5. Shortcuts card (like the portal *Scorciatoie*)

Round buttons, blue when active. A button appears **only if the matching entity exists** on your system:

- Heat pump on/off (before switching off, a panel over the card asks for confirmation with **Spegni** (switch off) and **Annulla** (cancel); it works in the Home Assistant app too. Switching on is immediate)
- Antilegionella
- Fast hot water heating
- Hot water circulation
- Holiday mode
- Additional source and reserve source
- Heating / OFF / cooling regime (if the selector exists) Switching to OFF asks for the same confirmation panel over the card (**Metti su OFF** / **Annulla**); the other regimes apply at once.

![Shortcuts card](../images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

**Optional keys:**

- `title` - card title

## 6. Schedule card: floor heating

Shows the weekly schedule of one circuit and lets you change it.

- **Header:** animated icon on the left, centered title, temperatures below. The icon moves only while that circuit is working (floor: rising heat; hot water: rising steam). Grey and still otherwise.
- **Measured and calculated temperature:** in two columns, e.g. *Ambiente* 21,2 °C and *Impostata calcolata* 21,3 °C: the temperature measured now and the temperature the heat pump is aiming at right now (OFF in a pause).
- **Legend:** Comfort, Normal and Eco with their **real temperature** (Normal = the set value; Comfort/Eco = Normal plus the offset). The level the schedule sets right now is highlighted and **blinks only while the pump is actually working on that circuit**; in standby it stays marked without blinking.
- **Seven 24-hour bars**, one per day, with today highlighted and a marker at the current time.
- **Modifica orari** button: opens the guided editing window.

![Floor heating schedule card](../images/schedule-floor.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: floor
title: Orari riscaldamento a pavimento
```

**Optional keys:**

- `entity` - schedule sensor (found automatically; only needed if the search fails)
- `title` - card title
- `status_entity` - sensor *Funzione della pompa adesso* (for the animated icon)
- `normal_entity` - climate entity of the circuit (set temperature)
- `comfort_offset_entity` - Comfort offset entity
- `eco_offset_entity` - Eco offset entity
- `temperature_entity` - measured temperature entity

## 7. Schedule card: hot water

The same card as [chapter 6](#6-schedule-card-floor-heating), with the same optional keys, for the hot water circuit.

![Hot water schedule card](../images/schedule-dhw.png)

```yaml
type: custom:kronoterm-schedule-card
circuit: dhw
title: Orari acqua calda sanitaria
```

## Editing window

Opened by **Modifica orari**. Steps: choose the days (quick buttons *Lun–Ven*, *Sab–Dom*, *Tutti*), set up to 3 time slots (from, to, level with its temperature), check the preview and press **Salva su Kronoterm**.

<img src="../images/schedule-edit.png" alt="Editing window" width="320">

- What you save **replaces the whole schedule of the chosen days**; times not covered by a slot stay **off**.
- 15-minute steps; the portal allows a maximum number of changes per day: the card refuses anything the portal would not accept before sending it.
- End time *00:00* means midnight (24:00).
- A change made on the portal shows up within about 10 minutes (with the default update interval). To read it at once, call `homeassistant.update_entity` on the schedule sensor: do it before editing here, because saving replaces the whole day.

## 8. Compressor card

How hard the compressor works and what it uses, at a glance:

- header with **Compressor running** (or *stopped*) and the current function; the icon is green while the compressor runs. Below, in three columns: compressor inlet temperature (*Ingresso*), outlet temperature (*Uscita*) and inverter frequency (*Inverter*)
- **Compressor load** in percent, with a ring. If the cloud does not publish it, the ring shows the **estimated load** and the title says so (*Carico stimato*): it is the inverter frequency now, compared with the highest one of the last days (at least 100 Hz)
- **Cycles** of the compressor in the last 24 hours, with their average length
- **Instant consumption** (electric)
- **Heat output** and **instant COP**, in a second row, only when the pump publishes them: today the cloud does not, a local Modbus connection does. Without a value the two tiles are hidden, and they come back by themselves
- operating hours and heating starts (counter)
- a warning when one of the two compressor alerts is on
- inverter frequency and defrosts of the last 6 days, and hours per frequency band (Cloud only, see below)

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
- `power_entity` - your own electric power sensor (meter or smart plug): takes precedence over the Kronoterm consumption, which comes back if your sensor has no valid number in W or kW

**Inverter frequency and defrosts**

With the Cloud connection the card shows one chart per day, today at the top, 6 days in all, from 0 to 24 h with a line every hour.

- The height is the **frequency in Hz** (averages of 5 minutes, joined by a curve; the scale goes to 100 Hz, or higher if needed) and the color changes with the height, by band: up to 40 Hz, 40-70 Hz, over 70 Hz. A flat line at 0 means that the compressor was stopped, grey hatching that there is no data. Move the mouse or your finger over the chart to read time and value.
- Each **green mark** is a defrost, on the same time scale: it begins at the start time and is as wide as the defrost lasted (a thin mark if the end is not known).
- Stretches of **domestic hot water** are tinted light blue in the curve, read from the history of the *Working function* sensor over the last 6 days (the Home Assistant recorder must keep it: with less history only the available days are tinted). The legend shows "acqua sanitaria" only when there are such stretches.
- Under **Inlet** and **Outlet** a small note says they are the *gas* of the compressor, not water: the outlet gas can reach 100 °C and more.
- The number on the right is how many defrosts **started** that day; one across midnight is drawn on both days and counted on the first. At the top right, the count of the last 24 hours.
- The vertical line in today's row is the current time.
- **non ancora letto** and **–** mean that the day has not been read yet: the history is saved and restored at startup, so after a restart it is there at once. Only a first install has to read it from the cloud, in about a minute; if the cloud does not answer, the reading goes on at the next update.

**Hours per band (Ore per frequenza)**

One bar per day, 24 hours long, with the hours spent in each band; on the right, the total hours running and the number of cycles. A cycle across midnight counts on both days. Below, the hours of the last 24 hours.

The cloud has one point every 5 minutes: a shorter stop or start may not be seen. The data comes from the cloud trends, through the sensors *Inverter Frequency (history)* and *Last Defrost*, found automatically. Without the first one only the defrost timeline (Sbrinamenti) appears; without both, neither section.

## When a card shows N/A

**N/A** means that the cloud is not publishing that value right now: the card is not broken and there is nothing to configure. The tile stays in place and fills in by itself when the value comes back. Heat output and COP in the compressor card are the exception: without a value they are hidden. In the card headers a missing value is a dash (**–**).

Since 23/12/2026 the Kronoterm cloud refuses its main page for some accounts. In that case:

- **Compressor card:** heat output and COP do not appear, because no portal page contains them (a local Modbus connection provides them), and the load is replaced by the estimate from the inverter frequency. State, consumption, temperatures, inverter frequency, hours and starts keep working.
- **System card:** working function, temperatures, modes and levels keep working. Pressure becomes **–** if the cloud has not published it for 6 hours. The hot water circulation pump may look stopped, because its state is not known.
- **Schedule, control and shortcuts cards:** they keep working. In the shortcuts, the button of a function whose state the cloud does not publish stays active and works, but it does not show the real state (it is "unknown").

Details, and the full list of missing values, in the [main README](../../README.md#cloud-access-denied-since-23122026).

## If something does not show

- Old look or missing card: update in HACS, restart Home Assistant, **Ctrl+F5**. In the mobile app, reset the frontend cache from the app settings.
- The animated icon stays grey: add `status_entity: sensor.…` pointing to the sensor *Funzione della pompa adesso*.
- A temperature is missing: add the matching `*_entity` key (see optional keys).
- A shortcut button is missing: your system does not expose that entity (for example holiday mode exists only on hot-water-only systems).

## Service for automations

The schedule can also be written from automations with the service `kronoterm.set_schedule` (see the main README for examples).

To be notified when the compressor works at high load for hours, or starts and stops too often, import the ready-made blueprint: see [Automations](../../README.md#automations) in the main README.
