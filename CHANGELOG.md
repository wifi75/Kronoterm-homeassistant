# Changelog

## 2026-12-27 — v1.28.2

### Changed
- Base card, `fedele` look: the outdoor unit is drawn 15% smaller, together with its shadow, air stream, steam and drips. The pipes and the *Inverter* line still reach it.

### Documentation
- Card guides in French and Spanish; the language bar of both READMEs and of every guide now links all six languages.

## 2026-12-27 — v1.28.1

### Added
- Base card, palette: **Salva** button that writes the choices to Home Assistant at once, reads them back to check and shows the result; if it fails it says why and becomes **Riprova**. A dot and a text next to the title show whether the choices are synchronized.
- Base card, palette: **Copia configurazione** copies the full configuration of the card with the choices in use, to paste in the code editor of the dashboard and share them with all users.

### Changed
- Base card: the palette choices are now saved on the Home Assistant server for the logged-in user, no longer only in the browser. They follow the user on phone and computer, and are read again when the card comes back into view, when the connection returns and every 5 minutes. Choices already in the browser are uploaded the first time.
- Schedules: `homeassistant.update_entity` on a schedule sensor reads that circuit from the portal at once.

### Fixed
- Base card: look, colour, panels, sensors and chart chosen in the palette were lost when the browser data or the frontend cache of the app were cleared, for example after an update, or after logging out, and were different on every device.
- Schedules: a change made on the Kronoterm portal could take up to 35 minutes to show up in Home Assistant, and until then the card drew the old slots. The schedules are now read every 10 minutes (with the default update interval).
- Schedules: when a read fails, one warning says how many days failed and that the last schedules read are still shown, instead of one warning per day.
- Schedule card, editing window: changing a time no longer redraws the window. Typing a time with the keyboard lost the field at the first digits and left a wrong time, often with **Salva su Kronoterm** disabled; where the browser reports the change only when leaving the field, the first tap on Comfort, Normal or Eco was lost and the slot kept its old level.

## 2026-12-27 — v1.28.0

### Added
- Base card: chart of the consumption of the last 24 hours under the numbers, in all three looks, from the history that Home Assistant keeps for the sensor used by *Consumo* (your own `power_entity` or the Kronoterm one, W or kW). It is on by default; `consumption_chart: false` removes it. Without enough history it is not shown.
- Base card: `chart_style` chooses the style of the chart: `curva` (coloured curve with the peaks, average and estimated kWh), `barre` (15-minute bars in three colours with the average) or `striscia` (estimated kWh, the three highest peaks, colour strip and curve). It can be set in YAML, in the visual editor or, only for the device in use, in the palette, which also switches the chart on and off.
- Base card: pointer, finger or arrow keys on the chart show time and power; screen readers hear the peaks, the average and the estimated energy.

## 2026-12-27 — v1.27.4

### Changed
- Shortcuts card: switching the regime (heating / OFF / cooling) to OFF now asks for confirmation in the same panel over the card as the pump button (**Metti su OFF** / **Annulla**). The other regimes apply at once.

### Fixed
- Base card: the choices made with the palette (look, colour, panels, own sensors) are no longer lost when the card configuration changes. Each option is kept on its own, and a value changed in the editor or in YAML wins only for that option. Choices saved by earlier versions are not carried over: make them once more after this update.
- Base card editor: a value chosen in the editor always wins on that device, also when you go back to an earlier value or press the one already configured; before, an old palette choice could cover it.
- Base card editor: title, custom colour and sensor text fields are applied while you type, so they are not lost when you save without leaving the field.

## 2026-12-27 — v1.27.3

### Changed
- Shortcuts card and control card: the confirmation before switching off the heat pump or setting a circuit to OFF is now a panel over the card, in the same style, with **Spegni** and **Annulla**. *Annulla* is selected by default; Esc or a tap outside the panel cancels. The panel stays open while the card updates and closes by itself if the pump or the circuit is already off. Switching on is still immediate.

### Fixed
- Shortcuts card and control card: where the browser or the Home Assistant app does not show the browser confirmation window, the heat pump or the circuit could switch off at the first tap. The command is now sent only after **Spegni**.

### Documentation
- Base card: gallery of the day and night looks and of the solar panels feature in the four guides, with a preview in both READMEs.

## 2026-12-27 — v1.27.2

### Documentation
- Language bar on the repository home and full Italian README (`README.it.md`); the Italian cards guide now links to it.

### Added
- Base card: with `pv_entity`, while the panels produce more than 20 W a label above the roof shows the power (`FV 850 W`, `FV 3,4 kW`) with a small bar. Screen readers hear the power too.
- Base card: new animation of the panels while they produce: sun rays, a clearer reflection and a flow of sparks going down to the electrical box of the house, closer together and faster with more power (fixed scale, full at 6 kW). Without production there is no label and the panels stand still. With reduced motion the label stays and nothing moves.
- Base card: `outdoor_temp_entity`, your own outdoor temperature sensor in °C or °F in place of the Kronoterm one. It can be set in YAML, in the visual editor or, only for the device in use, in the palette (*Sensore temperatura esterna*). Without a valid value the Kronoterm temperature comes back.

### Changed
- Base card: the four phases of the day are now clearly different in all three looks: blue sky with sun and clouds by day, pink at dawn, orange at sunset, moon and stars at night. House, ground and panels follow the light.
- Base card: in the look `fedele` the temperatures drawn over a bright sky have a dark background, so they stay readable.

### Fixed
- Base card: by day the sky was dark blue with a white disc and looked like night.

## 2026-12-27 — v1.27.1

### Added
- Base card: photovoltaic panels on the roof with `solar_panels: true` (off by default), in the looks `fedele` and `mista`. In `schema` there is no roof and nothing changes.
- Base card: with `pv_entity` (sensor of the power produced, in W or kW) light runs over the panels while production is above 20 W, faster and brighter with more power. Without a valid value the panels stand still. No effect without `solar_panels: true`.
- Base card: `power_entity` can be chosen in the visual editor, and *Consumo* says on hover that the value comes from your own sensor.
- The palette button of the Base card also has the panels switch and two menus, for the consumption sensor and the production sensor. They are valid only on that device; for all devices use the editor or YAML.

### Changed
- Base card: the outdoor unit is drawn less deep, by 28% in `mista` and `schema` and by 26% in `fedele`. The front is unchanged.
- Base and compressor cards: `power_entity` counts only with a valid number in W or kW (without a unit it is read as W). Otherwise the card goes back to the Kronoterm consumption instead of showing N/A.

### Fixed
- Compressor card: in the header *Inverter* is at the same height as *Ingresso* and *Uscita*.

### Documentation
- README and card guides (English, Italian, German, Slovenian): new table near the top with all six cards, each with a preview, its name in the card picker, its YAML type and what it is for.
- Refreshed screenshots of the system, control, shortcuts, schedule and compressor cards and of the schedule editing window, with the current design and example data.

## 2026-12-27 — v1.27.0

### Added
- New main card **Kronoterm - Base** (`custom:kronoterm-base-card`): house, outdoor unit, hot water tank and floor heating, animated according to what the pump is doing. It shows outdoor, floor and hot water temperatures, inverter frequency, consumption, compressor outlet gas and a status bar (on, heating, hot water, defrost, alarms, cloud). What has no entity or no value is not shown.
- Under the floor temperature the card also shows the flow temperature of the circuit (*mandata*), from the sensor *Loop 1 Inlet Temperature*, when it has a value.
- Three looks with the option `style`: `mista` (default), `fedele` and `schema`. The defrost scene appears by itself in all three.
- Colour of the outdoor unit with `unit_color`: `grigio` (default), `bianco`, `antracite` or a hexadecimal code. `bianco` and `antracite` are examples, not official colours of the manufacturer.
- Visual editor for the Base card, and a palette button on the card (`quick_switch`) that changes look and colour only on the device in use.
- The animation speed follows the inverter frequency and the sky follows the time of day. Everything stands still if the device asks for reduced motion.

## 2026-12-27 — v1.26.6

### Changed
- Compressor card: under Inlet and Outlet a small note says it is the gas of the compressor, not water (the outlet gas can pass 100 °C).
- Compressor card, inverter frequency chart: stretches of domestic hot water are tinted light blue, read from the history of the *Working function* sensor over the last 6 days, with "acqua sanitaria" in the legend. With less history in the recorder, only the available days are tinted.
- Chart legend: centered, and the defrost entry just says "sbrinamenti" (the count is on the right of each row). The legend under the hours per frequency is aligned to the right.
- Defrost marks are green instead of blue, so they are not mixed up with the water.

## 2026-12-26 — v1.26.5

### Changed
- Control cards: the OFF / AUTO / ON buttons take their color (OFF red, AUTO ochre, ON green) only when selected. The two modes not in use stay off and neutral, as before v1.26.4.

## 2026-12-26 — v1.26.4

### Changed
- Control cards (floor heating and hot water): the circuit mode buttons have a color each, OFF red, AUTO ochre and ON green. The mode in use is filled with its color, the other two keep a colored text and a thin border. Without the mode of the pump the buttons are grey and disabled. A theme can change the colors with `--kronoterm-mode-off`, `--kronoterm-mode-auto` and `--kronoterm-mode-on`.

## 2026-12-26 — v1.26.3

### Fixed
- After a restart of Home Assistant the frequency chart, the cycles, the hours per band and the defrosts of the last 24 hours have their values from the first update, instead of after 5 to 40 minutes. The past days are now saved on disk (one small file per heat pump in `.storage`) and restored at startup: only today is read again, plus the days that ended while Home Assistant was off.
- A past day read in the first hour after midnight, when its last data may not be in the cloud yet, is always read once more after 01:00. Before, this did not happen if Home Assistant had been started in that hour.

### Changed
- Missing past days (first install, first start after this update, long stop) are read in a single update instead of one per update: one request at a time, with a pause of 2 seconds, the newest first. The first failure ends the round and the rest is read at the next update.
- Today is read at every update, also while past days are missing.
- The saved file is deleted together with the integration entry.

## 2026-12-26 — v1.26.2

### Changed
- Cards: new header, the same on the system, control, schedule and compressor cards. The icon is in a small tinted square on the left, the title is centered on the whole card, and the values are large numbers in equal columns with a small label above. Thin lines and more space separate title, values and content.
- System and compressor cards: state and current function are on two lines ("Pompa in funzione" / "produzione acqua calda sanitaria"). With the `title` option the title comes first and the state goes below it.
- System card: shorter labels "Mandata", "Ritorno" and "Pressione". Without the state of the pump the card says "Pompa: stato non disponibile" instead of "Pompa in attesa".
- Compressor card: shorter labels "Ingresso", "Uscita" and "Inverter". An icon that turns green while the compressor runs replaces the dot, and the alerts are in their own row below the header.
- Card headers: a value that is missing shows "–" and keeps its column. The column is left out only if the sensor does not exist.

## 2026-12-26 — v1.26.1

### Changed
- Compressor card: the tiles "Potenza resa" (heat output) and "COP istantaneo" appear only when they have a value, instead of showing N/A all the time. Today the cloud does not publish them, Modbus does; if the values come back, the tiles come back by themselves.
- Compressor card: load, consumption and cycles are now in one row of three equal tiles, with a smaller load ring that shows a whole percentage. Heat output and COP, when present, go in a second row. With two or four tiles there are two per row.
- Compressor card: the content of the top box (state, function, alerts, temperatures and frequency) is centered, with the values in equal columns.
- Cards: the header of the system, control and schedule cards is centered. In a narrow card the icon goes above the text, and the three values of the system card are in equal columns.
- Compressor card: load, consumption and cycles still show N/A while their sensor has no value, but no tile appears for a sensor that does not exist.
- Compressor card: the 6-day frequency chart is a smooth curve with a color gradient by band, instead of blocks. A stopped compressor is a flat line at 0, missing data is hatched and interrupts the curve, and each defrost is a thin line with a dot at the top.
- Sensor "Inverter Frequency (history)": the attribute `days` has 5-minute averages (up to 288 per day) instead of 15-minute ones. One or two missing points in a row keep the last value; a longer hole stays empty.

## 2026-12-26 — v1.26.0

### Added
- Defrost history (Cloud API, heating systems), from the cloud trends (`TopPage=4`, `Subpage=1`, series D24): when each defrost started and ended, for today and the 6 days before. It does not depend on the main page, so it works also while the cloud refuses it.
- New sensor "Defrosts in the Last 24 Hours": a rolling count of the defrost starts. It replaces the old 24 h counter, which has no value while the main page is refused.
- New sensor "Last Defrost": start of the most recent defrost, with the list in the attribute `episodes` (`start` and `end` in local time). `missing_days` lists the days not read yet. The list is not stored by the recorder.
- Compressor card: new section "Sbrinamenti", a 0-24 h timeline with one row per day (today at the top, 6 days), a mark for each defrost and the count of the day. A day not read yet shows "–" instead of 0. Without the sensor the section does not appear.
- Inverter frequency history (Cloud API, heating systems), from the same request as the defrosts (series V27):
  - sensor "Inverter Frequency (history)": the frequency now, with 6 days of 15-minute averages, cycles and hours per band in the attribute `days`, which is not stored by the recorder;
  - sensor "Compressor Load (estimated)": the frequency now compared with the highest one of the last days (at least 100 Hz). It has a value also while the cloud does not publish the real load;
  - sensors for the last 24 hours: compressor cycles, average cycle length, hours at low (up to 40 Hz), medium (up to 70 Hz) and high frequency.
- Two alerts (binary sensors): "Compressor High Load Alert" (above 90 Hz for at least 3 hours) and "Compressor Short Cycles Alert" (6 or more cycles under 10 minutes in 24 hours).
- Blueprint `blueprints/automation/kronoterm/compressor_alerts.yaml`: a notification when one of the two alerts stays on for at least 10 minutes.
- Compressor card: 6-day frequency chart with the defrosts marked on the same time scale (it replaces the "Sbrinamenti" section, which stays when there is no frequency history), a ring for the load (measured, or estimated if missing), cycles of the last 24 hours, hours per band of each day, and a warning while an alert is on.
- Card guides: new section "How to add the cards to your dashboard", with one YAML example per card, in the four languages.

### Changed
- The compressor card follows the light or dark theme of Home Assistant (before, it was always dark).
- Card guides and README: the cards are in the order of a complete dashboard (system, controls, shortcuts, schedules, compressor).
- One more request to the cloud per poll, for the defrosts and the frequency together. After a restart the first poll reads today and the next six read one past day each, so with the default interval the history is complete in about half an hour. The past days are then kept in memory, and each day is read once more after it has ended.

## 2026-12-24 — v1.25.0

Local Modbus (TCP and RTU) brought up to date with the upstream project. The Cloud code is not touched.

### Fixed (Modbus)
- Modbus RTU: the serial client starts again (the unsupported `method="rtu"` argument is removed).
- Counters of 32 bits are read with both words (before, only the low 16 bits, with a sign).
- Modbus TCP: the transaction ID is no longer fixed, and the connection timeout is respected.
- Registers 2361/2362 are the electrical energy and 2363/2364 the thermal energy (they were swapped). Register 2325 is the pressure setting, 2326 the measured pressure. The two energy totals change value once; the statistics already recorded are not corrected.
- Connection metrics now update, and the status sensor stays visible during an error.

### Added (Modbus)
- Automatic scaling of the thermal energy (0.1 or 1.0) from the SCOP, stored on disk, or set by hand. Until it is detected (at least 3 readings) the thermal energy has no value.
- COP and SCOP normalised, swimming pool detection and pool thermostat, pool writes.
- Dedicated options for Modbus (before, the form asked for Cloud credentials), no duplicate entries, options applied without a reload.
- Downloadable diagnostics, without credentials or addresses.
- Five diagnostic sensors, disabled by default.

### Changed
- Minimum `pymodbus` version is 3.10.0 (the code uses `device_id`).

Not tested on a real heat pump yet.

## 2026-12-24 — v1.24.14

### Changed
- Compressor card: when the cloud does not publish the load, the running / stopped state comes from the "Compressor running" sensor. If that is missing too, the card says what the pump is doing instead of "state not available". Load, heat output and COP stay in place and show N/A until the cloud publishes them again.
- Compressor card: shows the inverter frequency (Hz) next to the compressor temperatures, only when it has a value.
- Compressor card: the starts are labelled "Avvii risc." instead of "Avvii (24 h)", because the counter is a total.
- System card: the tank shows its measured temperature, if it has a sensor. Otherwise it shows the calculated temperature, marked "calc.", instead of N/A.

### Fixed
- Shortcuts card: a button whose state the cloud does not publish ("unknown") stays active instead of being disabled.
- System and compressor cards: an unavailable entity no longer hides another one that has the value (for example an entity left over from a Modbus connection).

### Documentation
- README: list of the cloud entities, new section "Cloud access denied" (what is rebuilt, what stays unavailable and why), troubleshooting for "Server disconnected", log messages and card cache. The default Cloud update interval is corrected (5 minutes, not 60 seconds).
- Card guides (English, Italian, German, Slovenian): fallbacks, meaning of N/A, consumption and starts.

## 2026-12-24 — v1.24.13

### Added
- Every value that the cloud publishes in the pages the portal shows now has an entity, even if the bundled cards do not use it: hot water, pool and tank temperatures, calculated setpoints, circuit schedule status, compressor running, error, additional/alternative/electric sources, antifreeze, PV signal, holiday, passive cooling, firmware and controller info, thermostat model/firmware/active, heating curve points and adaptive curve, advanced settings (disinfection, screed drying), operating hours (cooling, pumps, additional source 2, defrost total, ...), inverter frequency (Hz) and the last alarm. They read pages that are already polled; the alarm page is read at most every 30 minutes, and only while the main page is refused.
- Circuit and hot water operation mode is read from the circuit pages (same value the integration writes), so the circuit climate entities do not show "off" while heating when the main page is refused.
- Reserve and additional source states from the digital series of the hourly trends (same request as the power).

### Fixed
- The measured pressure is published by the cloud only from time to time: the last value is kept for 6 hours, and the pressure setting (register 2325) is never shown as the measure.
- Sensors of circuits that are not installed (about -60 °C) are unavailable instead of showing -59.9.
- Switches whose field the cloud does not publish (anti-legionella, circulation) are "unknown" instead of "off".

## 2026-12-24 — v1.24.12

### Added
- While the cloud refuses its main page, the comfort and eco offsets of the heating circuits and of the hot water are read from the circuit pages that are already polled (no extra request), so those entities are available again.
- While the cloud refuses its main page, the current electrical power (W) is read from the hourly trends (`TopPage=4`, `Subpage=1`, series V29, the inverter power). One extra request per poll, only in that case, and the value is used only if it is at most 10 minutes old.
- Not recoverable from any portal page: compressor load (%), COP, heat output. Those entities stay unavailable while the main page is refused.

## 2026-12-24 — v1.24.11

### Added
- While the cloud refuses its main page, the integration also reads the "Ore di funzionamento" page (`TopPage=3`, `Subpage=5`), once per poll, and fills: compressor hours (heating and hot water), additional source hours, and the start counters of the compressor (heating, cooling, hot water). Nothing extra is requested while the main page works.
- The start counters of this page are totals, like the real ones (the entity names say "24 h" but their history shows totals: 750 to 754 in five days).
- Defrost starts are not filled: the entity is a daily count while the page gives a total.

## 2026-12-24 — v1.24.10

### Fixed
- Cloud requests in the legacy login mode now send a browser-like `User-Agent` (`Mozilla/5.0`), as the web-session mode already did. Without it the requests announced themselves as `Python/x aiohttp/y`, and since 23/12 the cloud drops connections quickly ("Server disconnected"). This is a precaution: it is not proven that the User-Agent is the cause.

## 2026-12-24 — v1.24.9

### Fixed
- When the Kronoterm cloud drops the connection at login ("Server disconnected"), Home Assistant retried the setup every 25-35 seconds without end, which kept the cloud blocking the connection. Now, after such a failure, the integration makes no call at all for 15 minutes and then tries again once.

## 2026-12-24 — v1.24.8

### Fixed
- The fallback used while the cloud refuses its main page now reads the "Controllo del sistema" page (`TopPage=1`, `Subpage=2`), already read at every poll, so it needs no extra request. The Base page request added in 1.24.7 is gone.
- Besides outdoor temperature, circulation pumps, defrost and alternative source, the fallback now fills the operating function (heating), the heat pump flow and return temperatures and the compressor inlet and outlet temperatures.
- System pressure: the cloud sensor read the pressure *setting* of the main page (0.5 bar on a real installation) instead of the measured value. It now shows the measured pressure published by the cloud (`CurrentFunctionData`), e.g. 1.1 bar, both with and without the main page. If the cloud does not publish it, it falls back to the old register.

### Still unavailable while the main page is refused
- Compressor load, hours and starts, power, COP, error/warning, main pump. The cloud pages that still answer do not carry them.

## 2026-12-24 — v1.24.7

### Added
- Fallback while the cloud refuses its main page: the integration reads the Base page (`TopPage=1`, `Subpage=1`), which still works, once per poll, and fills the entities that can be taken from it with certainty: outdoor temperature, circulation pumps of circuits 1-4, defrost and alternative source. Nothing extra is requested while the main page works, and the real data take over as soon as it is back.
- Not available in this mode, because the Base page does not carry them: compressor load, system pressure, compressor hours and starts, power, COP, operating function, error/warning, main pump.

### Known
- If Home Assistant starts while the main page is refused, only part of the entities are created; reload the integration when the page is back.

## 2026-12-24 — v1.24.6

### Fixed
- Since 23/12 about 22:00 the Kronoterm cloud answers "Access denied!" for its main page (outdoor temperature, pressure, load, pumps, compressor hours, errors), with both login methods; other users report the same. If that page was missing at start-up, the sensors and the six climate entities based on it were not created at all (`'NoneType' object has no attribute 'get'`). All of them now handle a missing page: they are created and stay unavailable until the page is back.
- A refused page is logged once every 6 hours with a clear message (and once when it comes back), instead of being dropped silently. The last valid values are kept for 3 polls.
- Lighter load on the cloud, which was closing connections ("Server disconnected"): at most 2 requests at the same time, a retry after 5 and 15 seconds, and at least 2 minutes between two logins (doubling up to 30 minutes while errors continue). A dropped connection during login is no longer reported as wrong credentials.
- Energy values are no longer reported as 0 when the page is missing, to avoid false peaks in the statistics.

### Known
- The sensors that depend on the main page stay unavailable until Kronoterm allows it again. When it returns, reload the integration so the missing entities are created.

## 2026-12-24 — v1.24.5

### Fixed
- When the cloud main page (outdoor temperature, pressure, load, pumps, compressor hours, errors) failed or came back without data, the integration dropped it silently and about 50 sensors stayed unavailable until a restart. Now the failure is written to the log with the reason, the connection to the cloud is renewed on the next poll, and the last valid values are kept for up to 3 polls (about 15 minutes) before the sensors go unavailable. The same applies to the shortcuts page.

## 2026-12-23 — v1.24.4

### Fixed
- Control card: one write at a time per control. If you press the arrows again while the previous value is still being sent to the cloud, the new value waits for the first call to finish instead of starting a second one that the slow cloud request would cancel (seen in the log as `CancelledError` on `climate.set_temperature`).

## 2026-12-23 — v1.24.3

### Fixed
- Control card: when the cloud is slow, the value you set stays on screen until Home Assistant confirms it (up to 20 s), instead of jumping back to the old value and then forward again.
- Control card: pressing the arrow again while the previous value was still being sent no longer cancels the new value. This could send a call without a temperature and fail with "at least one of ['temperature', 'target_temp_high', 'target_temp_low'] is required".
- Control card: shorter wait before sending (0.7 s instead of 0.9 s). A failed write now shows the real value again and logs a warning in the browser console.

## 2026-12-23 — v1.24.2

### Changed
- Schedule card: the level set by the schedule right now blinks only while the pump is actually working on that circuit. In standby it stays highlighted without blinking (before, it blinked even when the pump was waiting).

## 2026-12-23 — v1.24.1

### Changed
- Control card: the floor heating set temperature now changes in steps of 0.1 °C (was 0.5 °C), like the heat pump itself. Hot water stays at 1 °C.

## 2026-12-23 — docs

### Removed
- README: old "Screenshots" section (Dashboard, Energy Monitoring) with its three images and a dead link to a `dashboard.yaml` that does not exist. The cards documented above replace it. Also removed the "Energy Dashboard" feature line and the "Energy statistics" reimport note from the README (the integration itself is unchanged).

## 2026-12-23 — v1.24.0

### Added
- New card `custom:kronoterm-compressor-card`: compressor load with bar, instant consumption, heat output, instant COP, compressor inlet/outlet temperature, operating hours and starts. Found automatically, no entities to write. With the Cloud connection the consumption is the integration's estimate (heat output / COP). Guides in four languages and screenshot included.

## 2026-12-23 — v1.23.0

### Changed
- Schedule card: the `entity:` line is no longer needed. The card finds the schedule sensor of the circuit by itself (like the other cards), so the YAML is just `type` and `circuit`. `entity:` still works to force a specific sensor.

## 2026-12-23 — v1.22.3

### Fixed
- System card: the calculated set temperature (the blue value in the portal tiles) was missing because the Cloud connection has no such sensors. The card now computes it from the level in use (Normal plus the Comfort/ECO offset; ON: the set temperature), like the control card, and the tank tile shows N/A plus the value the pump reports as tank temperature, as in the portal.

## 2026-12-23 — v1.22.2

### Changed
- System card: flow ("Linea di mand.") and return ("Linea di rito.") temperature now use the Cloud sensors `hp_outlet_temperature` / `hp_inlet_temperature` (the card was looking only for names that exist on Modbus), the circuit flow temperature also tries `loop_1_inlet_temp`, and the tank tile also appears when only its set-temperature sensor exists.
- Control card: the "Impostata calcolata" value and its level marker take the colour of the level in use (Comfort orange, Eco green, Normal blue).
- Control and system cards: new colourful icons for the floor (heat waves, red to yellow gradient) and for hot water (faucet, blue gradient; in the system card the drop keeps animating while the water is being heated).
- System card: the top banner is closer to the portal: text without the colon ("Pompa in funzione produzione acqua calda sanitaria") and flow / return / pressure shown in one row, each with its round marker (red up, blue down, grey gauge).

## 2026-12-23 — v1.22.1

### Changed
- Schedule card: the level in use blinks with a soft glow only; the heavy outline (which squashed the "N" icon) is now used only when the system asks to reduce motion.

## 2026-12-23 — v1.22.0

### Added
- New card `custom:kronoterm-system-card` ("Controllo del sistema"): banner with what the pump is doing (animated tap with a falling drop for hot water, animated floor for heating), flow/return temperature and pressure, and compact tiles for tank, floor heating and hot water (mode, level in use, circulation pump, measured and calculated temperature).
- New card `custom:kronoterm-shortcuts-card` ("Scorciatoie"): heat pump on/off (asks before switching off), antilegionella, fast hot water heating, DHW circulation, holiday mode, additional and reserve source, and the heating/OFF/cooling regime. Each button shows only if its entity exists.

## 2026-12-23 — v1.21.0

### Added
- Schedule card (floor and hot water): the calculated set temperature ("Impostata calcolata", the value the pump is aiming at right now, or OFF in a pause) is back under the title next to the measured temperature: "Ambiente 21,2 °C · Impostata calcolata 21,3 °C". If the pump sensor is missing it is computed from the level in use.

## 2026-12-23 — v1.20.1

### Fixed
- Control card: the "Impostata calcolata" tile now always shows a value. If the pump sensor for the current set temperature is missing, it is calculated from the level in use (AUTO: Normal plus Comfort/ECO offset; ON: the set temperature), and it shows OFF only when the circuit is off or in a pause. The floor card also looks for the alternative sensor `loop_1_current_setpoint`.

## 2026-12-23 — v1.20.0

### Changed
- Control cards are much more compact (smaller tiles, numbers and arrows, shorter captions).
- Schedule card: removed the "Pausa" entry from the legend and the OFF / AUTO / ON bar (the mode lives on the control card). The legend now has only Comfort, Normal and Eco, and the card is just the week and "Modifica orari".

## 2026-12-23 — v1.19.0

### Added
- New card `custom:kronoterm-control-card` (one per circuit, `circuit: floor` or `dhw`) that reproduces the Kronoterm portal "Base" page: set temperature with up/down, Comfort and ECO offsets, the calculated set temperature (with the level in use, or OFF), and the OFF / AUTO / ON mode. Changes are sent about a second after the last tap. Documented in the README with the two YAML snippets.

## 2026-12-23 — v1.18.1

### Changed
- Schedule card: the circuit mode buttons now use the same labels as the Kronoterm portal: OFF / AUTO / ON.

## 2026-12-23 — v1.18.0

### Added
- Schedule card: the circuit mode of the pump (**Spento / Automatico / Acceso**) is now shown and can be changed from the card (it uses the climate entity's preset, so it needs the Modbus connection). Off asks for confirmation. When the mode is not Automatico the week bars are dimmed (the schedule only applies in Automatico) and no level blinks.

### Changed
- The schedule level "Spento" is renamed "Pausa" so it is not confused with the circuit mode Spento.

## 2026-12-23 — v1.17.0

### Changed
- Schedule card: removed the "Adesso: Normal" badge; the level in force now blinks in the legend (with an outline, still visible with "reduce motion"). The measured value is now a clear line under the title: "Temperatura ambiente" (floor) or "Temperatura dell'acqua" (hot water). The legend is on a single row of four (Comfort, Normal, Eco, Spento).

## 2026-12-23 — v1.16.0

### Changed
- Schedule card: the floor and hot water cards now have exactly the same layout (title on one row; below it the active level on the left and the measured temperature, larger, on the right; legend in an even grid with the same wording, "disattivato" for off). Before, the long floor title pushed the badge to a second row and the cards did not line up.

## 2026-12-22 — v1.15.0

### Changed
- Schedule card (floor and hot water): removed the footer version line and the "Today (day, time)" text; the "Edit schedule" button is now small and discreet; the badge says only the active level ("Adesso: Normal") and a single line shows the measured temperature (the level temperatures stay in the legend); new, more realistic floor icon (slab with serpentine pipe).

## 2026-12-22 — v1.14.0

### Changed
- Schedule card: the text box "what the circuit is doing" is replaced by an animated icon next to the title (rising heat waves). It moves only while that circuit is working: the floor icon when the pump is heating, the hot water icon when it is heating the water; grey and still otherwise. The explanation is in the icon tooltip, so the card is shorter. Animation stops with "reduce motion".

## 2026-12-22 — v1.13.0

### Added
- Schedule card: the real temperature of every level. Normal is the set value, Comfort and Eco are Normal plus the Comfort/Eco offset (for example Comfort 51 °C, Normal 45 °C, Eco 40 °C). It shows in the legend, in "Adesso: Comfort · 51 °C", in the editing window, and the card also shows the current temperature and the target at this moment. The entities are found automatically; `normal_entity`, `comfort_offset_entity`, `eco_offset_entity` and `temperature_entity` can override them.

## 2026-12-22 — v1.12.0

### Changed
- Schedule card: the whole week is shown as seven 24-hour bars under a single hour axis (0–24), with today highlighted, a marker on the current time and one line with today's slots. Hover (or screen reader) gives the exact times of each slot. The per-day pills and the separate "today" box are gone.

## 2026-12-22 — v1.11.1

### Added
- The schedule card shows its version at the bottom ("Scheda orari Kronoterm v…") and in the browser console, so you can tell whether the browser is running the new file or a cached one.

## 2026-12-22 — v1.11.0

### Changed
- Italian entity names are now clear and grouped by subject: `Acqua calda · …`, `Circuito 1 · …`, `Piscina · …`, `Puffer · …` instead of the technical prefixes `ON/OFF ·`, `SET ·` and `TEMP ·`. Duplicate names are gone. Entity IDs do not change, so automations and dashboards keep working.
- Device page groups: number entities, rarely used switches/selects (regime, mode, temperature source) go under **Configurazione**; operating hours, pressures, activations, pump/thermostat/schedule status and heating curves go under **Diagnostica**. Daily controls, schedules and everyday sensors stay in the main groups. Home Assistant applies this to existing installations too.
- Solar and groundwater entities are disabled by default on new installations.

## 2026-12-22 — v1.10.1

### Changed
- Schedule card: one line per day (time slots with level icons) and a single 24-hour bar for today with the current time, instead of a bar plus a second line for every day.

## 2026-12-22 — v1.10.0

### Added
- Schedule card: **Lun–Ven**, **Sab–Dom** and **Tutti** shortcuts to pick the days in the editing window.

### Changed
- Schedules are read from the portal in the background, so Home Assistant starts and updates the other sensors without waiting for the 14 requests.
- `kronoterm.set_schedule` checks the slots once, before writing any day, and reports invalid slots as a validation error.
- A failure while reading one schedule day no longer prevents the others from loading.

## 2026-12-22 — v1.9.1

### Fixed
- Schedule card: the status box showed the same pump function on both cards. Each card now says what happens to its own circuit (for example "Sta riscaldando il pavimento" on the floor card and "L'acqua sanitaria non sta scaldando" on the hot water card, since the pump does one function at a time).

## 2026-12-22 — v1.9.0

### Added
- Graphical schedule card shipped with the integration (`type: custom:kronoterm-schedule-card`): current level, what the heat pump is doing right now, legend (Comfort, Normal, Eco, Spento), a 24-hour bar per day and a guided "Modifica orari" window. It is loaded automatically: no resource to add.

### Changed
- README: the schedule dashboard is now two short YAML cards (one per circuit) instead of scripts plus Markdown. The `kronoterm.set_schedule` service is unchanged.
- The manifest now depends on `http` and `frontend` to serve the card.

## 2026-12-21 — v1.8.0

### Added
- Weekly schedules for floor heating and domestic hot water (Cloud only): one sensor per circuit with the current level and the whole week as attributes, and the `kronoterm.set_schedule` service that replaces the schedule of the chosen days.
- README section "Orari" with a ready-to-paste Lovelace card and script for each circuit.
- Pure-Python unit tests (`tests/`) for schedule conversion and for the README cards.

## 2026-07-16 — v1.7.5

### Changed
- Translates the Home Assistant device and configuration-entry names to Italian: `Pompa di calore Kronoterm`.
- Migrates only the historical default English titles, preserving any title renamed manually by the user.

## 2026-07-13 — v1.7.4

### Changed
- Shows `Kronoterm · Enhanced by Tiziano Cassone (@wifi75)` in Home Assistant's device information for Cloud, DHW, and Modbus installations.
- Adds the maintained fork URL as the device configuration link for Cloud installations while preserving the local device URL for Modbus.

## 2026-07-13 — v1.7.3

### Changed
- Shortens Italian entity labels to fit Home Assistant's narrow device-control column without truncation.
- Preserves type-based sorting with compact `ON/OFF`, `SET`, and `TEMP` prefixes and uses `C1`–`C4` for heating circuits.
- Runs validation on feature branches only through pull requests, avoiding duplicate GitHub Actions runs and failure emails for every branch push.

## 2026-07-13 — v1.7.2

### Changed
- Groups all Italian heating and DHW controls by sortable labels: `Comando` switches first, `Regolazione` selectors and offsets second, and `Temperatura` climate values last.
- Lets Home Assistant resolve climate names from translations instead of forcing the English fallback names (`DHW Temperature` and `Loop Temperature`).

## 2026-07-13 — v1.7.1

### Fixed
- Stops exposing a phantom “Reservoir Temperature” climate entity when the Kronoterm Cloud returns the `500 °C` sentinel used for systems without a buffer tank.
- Filters invalid and non-finite temperature values consistently across Cloud and Modbus climate entities.
- Clarifies the Italian label as “Temperatura accumulo (puffer)”.

## 2026-07-13 — v1.7.0

### Fixed
- Migrates legacy sensor, binary sensor, switch, and energy `unique_id` values in place; when both registry records exist, the historical entity is retained and the generated duplicate is removed.
- Isolates cloud HTTP sessions per config entry, fixing cross-account cookie and data leakage.
- Adds web-session authentication fallback and automatic heating/DHW cloud detection to the config flow.
- Rejects invalid cloud sessions instead of continuing with a coordinator that can never update.
- Restores loop entities when the cloud reports live loop data but omits or mis-encodes installation flags.
- Fixes the undefined `self_coordinator` reference in the reservoir option switch.
- Makes energy sensor identifiers config-entry-specific and updates statistic lookup accordingly.

### Changed
- Personalized and maintained by Tiziano Cassone (`@wifi75`) while retaining attribution to the original project.
- Constrains `pymodbus` to the supported 3.x API range.
- Removes committed Python bytecode and the case-colliding dashboard image.
- Adds Python source-quality validation to CI.

## 2026-03-17 — v1.6.4

### Added
- **TT3000 support**: Auto-detect Modbus register set (extended vs TT3000) and load matching JSON map
- TT3000 register map file (`kronoterm_tt3000.json`)
- TT3000 loop temperature mapping (buffer tank + loop temps, no thermostat)
- TT3000: passive cooling temperature register (2108)
- TT3000: missing registers from PDF (status/commands/ops/temps)
- BasicAuth handshake retry logic: 3 retry attempts with exponential backoff (1.5s, 3s) for transient connection failures
- Missing coordinator method: `async_set_additional_source()` for additional_source switch
- Modbus switch optimistic updates: instant UI feedback after write (updates both `value` and `raw` in coordinator data)

### Fixed
- **Modbus power sensor calculation**: Register 2129 (`current_heating_cooling_power`) now reads directly from Modbus register; calculation from capacity/COP only applies to cloud integration
- TT3000: loop 4 operation mode uses register 2074
- TT3000: hide switches for registers not present (antilegionella 2301, DHW circulation 2328)
- TT3000: reservoir write uses register 2032
- NoneType errors in entity setup: double guards in `binary_sensor.py` and `number.py`
- Cloud main temperature offset: use correct `param_name="main_temp"` and `page=-1`
- DHW climate HVAC modes: all three DHW climate classes now correctly show only `[HEAT, OFF]` modes

### Changed
- Merged upstream PR #47: added new `working_function` states (`6: "start"`, `8: "protection"`)
- BasicAuth retry logs at DEBUG level (reduced noise)

## 2026-03-14 — v1.6.3

### Added
- Energy statistics maintenance:
  - Daily auto re-import of **yesterday’s** energy statistics
  - **Reimport Energy Statistics** button (rebuilds full history)
- Modbus RTU support (transport selection + serial config flow)

### Fixed
- Energy statistics import pipeline:
  - Use **30‑day daily totals** from Kronoterm consumption API
  - Import **chronologically** with monotonic cumulative sums
  - Avoid duplicate-day imports across overlapping windows
  - Robust handling of timestamps/metadata for recorder statistics
- Operational mode select (cloud + modbus) and read fallback
- Restored cloud heatpump on/off shortcut
- Disabled DHW external source temperature sensor

## 2026-03-09 — v1.6.2

### Added
- Auto-detect cloud login method (legacy vs web login)
- Web-session login fallback with browser-like headers
- Cloud consumption fetch: hardened logging and debug controls

### Fixed
- Modbus client strict/transaction checks disabled for compatibility
- Daily energy sensors now report **TOTAL** state_class
- State_class auditing based on units
- Legacy handshake JSON validation and error severity cleanup
- Consumption log index error and stability fixes

## 2026-03-04 — v1.6.1

### Added
- Display precision for setpoint sensors
- Loop setpoint registers used as Modbus target temp
- HVAC mode mapping to global regime + system regime select
- Cooling/auto HVAC modes enabled by default

### Fixed
- COP/SCOP scaling, units, and state_class cleanup
- Modbus HVAC mode logic (global regime OFF → HVAC OFF)
- Preset labels normalized (ON/OFF/AUTO)
- DHW HVAC modes restricted to HEAT
- Reverted invalid 500°C Modbus climate handling

## 2026-02-22 — v1.5.1

### Fixed
- Reverted consumption request parameter change (compatibility)

## 2026-02-16 — v1.5.0

### Added
- Cloud + Modbus entity unification
- Climate **OFF** mode and auto-entity cleanup
- DHW support: climates, shortcuts, presets, sensors, and offsets
- Modbus number entities for register control (min/max temp, party mode)
- Presets for Modbus DHW/reservoir climates
- Multi-instance support (Cloud + Modbus simultaneously)
- Updated translations (SL/DE/IT to 100%)

### Fixed
- Cloud/Modbus binary sensor issues
- Cloud temperature scaling and JSON parsing for DHW/reservoir
- Unique ID conflicts for multi-instance setups
- Enum mapping alignment with Cloud API
- HP load sensor visibility (read/write measurement register)

### Changed
- License switched to **MIT**
- README updates and cleanup of old documentation artifacts

## 2026-02-04 — v1.4.0

### Fixed
- Cloud API temperature/pressure scaling
- operation_regime enum mapping

## 2026-02-04 — v1.3.0

### Added
- Major refactor: clean architecture and production optimizations
- v1.2.0 entity ID compatibility retained
- Register system consolidation; writes migrated to JSON

### Changed
- Repository cleanup (removed temporary docs/test files)
- README documentation overhaul

## 2025-11-24 — v1.2.0

### Added
- Dashboard refresh and updated imagery
- Quick‑start guide and progress summary docs
- Comprehensive README expansion (usage and setup)
- Session summary/reference notes

## 2025-11-24 — v1.1.9

### Added
- Additional properties in `hacs.json`

## 2025-10-21 — v1.1.8

### Changed
- Metadata refresh and content cleanup

## 2025-04-19 — v1.1.7

### Changed
- Manifest updates

## 2025-04-08 — v1.1.6

### Added
- HACS + hassfest CI workflows (`validate_hacs`, `hassfest`)
- `hacs.json` metadata alignment

## 2025-03-30 — v1.1.5

### Changed
- Packaging refresh / uploads

## 2025-03-30 — v1.1.4

### Changed
- Manifest update

## 2025-03-29

### Added
- DHW switch functionality (PR #7)

## 2025-03-07 — v1.1.3

### Changed
- Manifest update

## 2025-02-14 — v1.1.2

### Changed
- Packaging refresh / uploads

## 2025-02-05 — v1.1.1

### Changed
- Packaging refresh / uploads

## 2025-02-04 — v1.1.0

### Added
- README updates and initial metadata polish

## 2025-01-14 — v1.0.3 / v1.0.2 / v1.0.1

### Fixed
- Early bug fixes and sensor updates (`sensor.py`)
- Packaging/cleanup adjustments

## 2025-01-13 — v1.0.0

### Added
- Initial public release
