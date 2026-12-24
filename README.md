# Kronoterm Enhanced for Home Assistant

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![License](https://img.shields.io/github/license/wifi75/Kronoterm-homeassistant)](LICENSE)
[![Release](https://img.shields.io/github/v/release/wifi75/Kronoterm-homeassistant)](https://github.com/wifi75/Kronoterm-homeassistant/releases)

A maintained fork by **Tiziano Cassone** ([@wifi75](https://github.com/wifi75)) of the original [Favio25/Kronoterm-homeassistant](https://github.com/Favio25/Kronoterm-homeassistant) integration. It supports Kronoterm heat pumps through the **Cloud API**, **Modbus TCP**, and **Modbus RTU**, with automatic migration of legacy entities.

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
- **Binary Sensors**: Status indicators for pumps, compressor, heating/cooling modes
- **Switches**: Control system operation, reserve source, additional source with **instant UI feedback**
- **Number Entities**: Adjust temperature offsets and setpoints
- **Select Entities**: Change operation modes and working functions

### ⚡ Performance & Features
- **Fast Polling**: Configurable update interval (5-600 seconds)
- **Optimistic Updates**: Switches update instantly when toggled (Modbus mode)
- **Weekly schedules (Cloud)**: read and edit the floor heating and hot water schedules, with ready-made dashboard cards
- **Automatic Controller Detection**: TT3000/TT4000 detected and mapped automatically
- **Connection Resilience**: Automatic retry with exponential backoff for cloud authentication

## Orari / Schedules (Cloud only)

The weekly schedules you see in the Kronoterm portal (page **Orari**) are available in Home Assistant for **floor heating** and **domestic hot water**. They work with the **Cloud API** only: Modbus has no registers for time slots.

> **Full guide to all six cards, with screenshots, YAML and options:** [English](docs/cards/README.en.md) · [Italiano](docs/cards/README.it.md) · [Deutsch](docs/cards/README.de.md) · [Slovenščina](docs/cards/README.sl.md)

What you get:

- one sensor per circuit (`Orario riscaldamento pavimento`, `Orario acqua calda sanitaria`) whose state is the level active right now: `off`, `normal`, `eco` or `comfort`; the attribute `schedule` holds the whole week;
- **graphical cards** shipped with the integration (nothing to download, no resource to add): schedules, controls, system overview and shortcuts, modelled on the Kronoterm portal;
- the service `kronoterm.set_schedule`, which **replaces the whole schedule of the chosen days**.

| Level | Meaning |
| --- | --- |
| 👑 `comfort` | Comfort temperature |
| **N** `normal` | Normal temperature |
| 🌿 `eco` | Eco temperature |
| `off` | Circuit off (every time not covered by a slot) |

Time slots use 15-minute steps, up to 3 slots per day in the card. The portal limits how many changes a day can have; the integration refuses anything the portal would not accept before sending it.

### Add the two cards

After installing or updating, **restart Home Assistant** and reload the browser page (Ctrl+F5). Then open your dashboard → *Edit* → *Add card* → *Manual* and paste one block per circuit.

1. **Find your sensor names.** *Settings → Devices & services → Entities*, search `orario`. If yours differ from the examples, replace them.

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

> The cards are in Italian.

After a restart the schedules are read from the portal in the background (about 14 requests), so the card may say **Non disponibile** for a short while: wait a minute and it fills in by itself. In the window, **Lun–Ven**, **Sab–Dom** and **Tutti** select the days in one tap. When you call the service from YAML, always put times in quotes (`"12:00"`): without quotes YAML turns them into numbers.

### Control cards (like the Kronoterm portal "Base" page)

Two more cards reproduce the portal page of each circuit: set temperature (up/down), Comfort and ECO offsets, the calculated set temperature, and the circuit mode **OFF / AUTO / ON**.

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

### System card and shortcuts card (like the portal "Controllo del sistema" and "Scorciatoie")

**System overview** - what the pump is doing (with an animated icon: the tap with a falling drop for hot water, the floor with rising heat for heating), flow/return temperature and pressure, and one tile per circuit (tank, floor heating, hot water) with mode, level in use, measured and calculated temperature. Tiles appear only for circuits found; `show_reservoir: false` hides the tank.

![System card](docs/images/system.png)

```yaml
type: custom:kronoterm-system-card
```

**Shortcuts** - heat pump on/off, antilegionella, fast hot water heating, DHW circulation, holiday mode, additional and reserve source, and the heating/OFF/cooling regime. A button appears only if the matching entity exists on your system.

![Shortcuts card](docs/images/shortcuts.png)

```yaml
type: custom:kronoterm-shortcuts-card
```

**Compressor** - load, instant consumption, heat output and COP, with compressor temperatures, operating hours and starts. With the Cloud connection the consumption is an estimate (heat output / COP), not a meter reading.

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
3. Configure update interval (default: 60 seconds)

### Modbus Setup

The integration supports both **Modbus TCP** (network) and **Modbus RTU** (serial) connections.

#### Option 1: Modbus TCP (via RS485-to-Ethernet Adapter)

**⚠️ Hardware Requirement:**  
Kronoterm heat pumps use **Modbus RTU** (RS-485) by default and do not have built-in Modbus TCP support. You need a **Modbus RTU to TCP adapter** to use network-based Modbus.

**Recommended adapters:**
- [USR-TCP232-410S](https://www.aliexpress.com/item/1005008374731458.html) (Ethernet)
- Elfin EW11 (WiFi option)
- Waveshare RS485-to-Ethernet
- Any RS485-to-TCP converter with configurable serial settings

**Adapter configuration:**
- Baud rate: 19200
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
3. Baud rate: `19200` (default)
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

## Key Differences: Cloud API vs Modbus

| Feature | Cloud API | Modbus TCP | Modbus RTU |
|---------|-----------|------------|------------|
| **Connection** | Internet required | Local network (adapter) | Direct serial (RS485) |
| **Speed** | ~60s refresh | 5-600s configurable | 5-600s configurable |
| **Reliability** | Depends on cloud | Direct connection | Direct connection |
| **Hardware** | None | RS485-to-Ethernet | USB/GPIO RS485 adapter |
| **Climate Entities** | Limited | Full support (4 entities) | Full support (4 entities) |
| **Sensors** | ~80 entities | ~120 entities | ~120 entities |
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
- 3 retry attempts with exponential backoff (1.5s, 3s)
- Graceful handling of temporary network failures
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
- Some sensors may show as unavailable (normal)

### Modbus Connection Failed
- Verify IP address is correct
- Check port 502 is accessible (firewall)
- Ensure Unit ID is 20 (default)
- Try pinging the heat pump IP

### Entities Unavailable
- **Cloud API**: Some registers not available via cloud (expected)
- **Cloud API, "Access denied" in the log**: since 23/12/2026 the Kronoterm cloud refuses the hidden main page (`TopPage=5`, `Subpage=3`, not in the portal menu) for some accounts. The integration then builds what it can from the pages the portal does show (system control, operating hours, circuits, hot water, shortcuts, trends, alarms). Not published by any portal page, so unavailable while the page is refused: compressor load, COP/SCOP, heat output, total energies, error/warning, operation regime, defrost starts, main/circulation pumps, heat pump offsets. They come back by themselves if Kronoterm reopens the page.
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
