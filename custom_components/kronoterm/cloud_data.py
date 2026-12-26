"""Values published by the main cloud that have no register entity.

They come from the pages the coordinator already reads (never from 'main'), so
they work also when the cloud refuses that page. Only the defrosts and the history
of the inverter frequency need a request, one per poll for both (see
coordinator._async_read_day_trends). Pure module (no Home Assistant dependency),
tested in ``tests/test_cloud_data.py``.

Only the values with a certain meaning, unit and scale are listed. Left out:
- circle_curve, circle_termo, calc_termo, circle_type, air_water_pump,
  compressor_protection_status, regime: codes without a known list;
- optimization_enabled, service_on: the portal does not show or explain them;
- compressorDaily: the portal does not show it, unit not confirmed;
- ConnectionStatus.cloud: always 1 in an answer of the cloud;
- device_id, location, names: personal data.
"""

from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

# The cloud reports about -60 °C for a sensor that is not there and 500 °C for a
# setpoint that is not active (circuit off).
_MISSING_SENSOR_MAX = -59.0
_SETPOINT_OFF = 500.0

LEVELS = {0: "off", 1: "normal", 2: "eco", 3: "comfort"}

# Pages read only while the 'main' page is refused: their entities are created
# only if the page was requested at startup.
FALLBACK_PAGES = ("operating_hours", "trend", "alarms")

THERMOSTATS = {202: "KT-2A"}  # the only code confirmed by the portal
_MAX_STATE_LENGTH = 255
# Newest defrosts kept in the attribute (7 days with one every 50 minutes)
_MAX_EPISODES = 200

# Result of a converter: (available, value)
State = tuple[bool, Any]
_MISSING: State = (False, None)


def _number(raw: Any) -> float | None:
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    return value if math.isfinite(value) else None


def number(raw: Any) -> State:
    value = _number(raw)
    return _MISSING if value is None else (True, value)


def counter(raw: Any) -> State:
    value = _number(raw)
    return _MISSING if value is None or value < 0 else (True, int(value))


def temperature(raw: Any) -> State:
    value = _number(raw)
    return _MISSING if value is None or value <= _MISSING_SENSOR_MAX else (True, value)


def setpoint(raw: Any) -> State:
    """A circuit that is off has no setpoint: the entity stays, without a value."""
    available, value = temperature(raw)
    if available and value >= _SETPOINT_OFF:
        return True, None
    return available, value


def level(raw: Any) -> State:
    name = LEVELS.get(_number(raw))
    return _MISSING if name is None else (True, name)


def text(raw: Any) -> State:
    value = str(raw).strip() if isinstance(raw, (str, int, float)) else ""
    return (True, value) if value else _MISSING


def version(raw: Any) -> State:
    """A firmware version; 0.0 means that the device is not there."""
    available, value = text(raw)
    return _MISSING if value == "0.0" else (available, value)


def flag(raw: Any) -> State:
    value = _number(raw)
    return (True, value == 1) if value in (0, 1) else _MISSING


def thermostat(raw: Any) -> State:
    name = THERMOSTATS.get(_number(raw))
    return _MISSING if name is None else (True, name)


def _alarms(raw: Any) -> list[dict[str, Any]] | None:
    """Return the alarms, the newest first. None if the list is missing."""
    if not isinstance(raw, list):
        return None

    def when(alarm: dict[str, Any]) -> datetime:
        try:
            return datetime.strptime(str(alarm.get("date")), "%d.%m.%Y %H:%M")
        except ValueError:
            return datetime.min

    alarms = [alarm for alarm in raw if isinstance(alarm, dict)]
    return sorted(alarms, key=when, reverse=True)


def last_alarm(raw: Any) -> State:
    """Description of the newest alarm, active or not; no value without alarms."""
    alarms = _alarms(raw)
    if alarms is None:
        return _MISSING
    if not alarms:
        return True, None
    alarm = alarms[0]
    description = str(alarm.get("desc") or alarm.get("number") or "").strip()
    return True, description[:_MAX_STATE_LENGTH] or None


def alarm_attributes(raw: Any) -> dict[str, Any]:
    """The status is the code of the cloud: its meaning is not known."""
    alarms = _alarms(raw)
    if alarms is None:
        return {}
    alarm = alarms[0] if alarms else {}
    return {
        "number": alarm.get("number"),
        "date": alarm.get("date"),
        "status": alarm.get("error_status"),
        "count_total": len(alarms),
    }


def fault(raw: Any) -> State:
    """Any code other than 0 is a fault."""
    value = _number(raw)
    return _MISSING if value is None else (True, value != 0)


def _local_time(epoch: float, timeline: dict[str, Any]) -> datetime:
    return datetime.fromtimestamp(epoch, timezone.utc).astimezone(timeline.get("timezone"))


def last_defrost(raw: Any) -> State:
    """Start of the newest defrost; no value without defrosts in the history."""
    if not isinstance(raw, dict):
        return _MISSING
    episodes = raw["episodes"]
    return True, _local_time(episodes[-1]["start"], raw) if episodes else None


def defrost_attributes(raw: Any) -> dict[str, Any]:
    """Defrosts in local time, the oldest first, and the days not read yet."""
    if not isinstance(raw, dict):
        return {}

    def iso(epoch: float | None) -> str | None:
        return None if epoch is None else _local_time(epoch, raw).isoformat()

    return {
        "days": raw["days"],
        "missing_days": raw["missing_days"],
        "episodes": [
            {"start": iso(episode["start"]), "end": iso(episode["end"])}
            for episode in raw["episodes"][-_MAX_EPISODES:]
        ],
    }


def current_frequency(raw: Any) -> State:
    """Current Hz; no value if the last point known is too old."""
    if not isinstance(raw, dict):
        return _MISSING
    return True, raw["current"]


def frequency_attributes(raw: Any) -> dict[str, Any]:
    """One item per day, the oldest first: averages of 15 minutes, cycles and hours."""
    return {"days": raw["days"]} if isinstance(raw, dict) else {}


@dataclass(frozen=True)
class CloudValue:
    """A value of a cloud page. ``key`` is translation key and unique ID suffix."""

    key: str
    page: str
    path: tuple[str, ...]
    convert: Callable[[Any], State]
    icon: str | None = None
    unit: str | None = None
    device_class: str | None = None
    state_class: str | None = None
    diagnostic: bool = False
    installed: str | None = None  # coordinator attribute that must be true
    required_flag: str | None = None  # flag of the 'info' page that must not be 0
    options: tuple[str, ...] | None = None
    attributes: Callable[[Any], dict[str, Any]] | None = None


def lookup(data: Any, page: str, path: tuple[str, ...]) -> Any:
    """Return the raw value, or None if the page or the field is missing."""
    node = data.get(page) if isinstance(data, dict) else None
    for name in path:
        node = node.get(name) if isinstance(node, dict) else None
    return node


def read(definition: CloudValue, data: Any) -> State:
    """Return (available, value) of a definition with this coordinator data."""
    return definition.convert(lookup(data, definition.page, definition.path))


def attributes(definition: CloudValue, data: Any) -> dict[str, Any] | None:
    """Return the extra attributes of a definition, if it has any."""
    if definition.attributes is None:
        return None
    return definition.attributes(lookup(data, definition.page, definition.path))


def is_published(definition: CloudValue, coordinator: Any) -> bool:
    """Return whether this installation needs the entity.

    A field missing from a page that was read means that this account or model
    does not have it. A page that failed at startup says nothing: the entity is
    created and gets its value later. The pages of a circuit that is not
    installed exist, with filler values (19.9 °C).
    """
    data = coordinator.data
    if definition.installed and not getattr(coordinator, definition.installed, False):
        return False
    if definition.required_flag:
        path = ("TemperaturesAndConfig", definition.required_flag)
        if flag(lookup(data, "info", path)) == (True, False):
            return False
    if not isinstance(data, dict) or data.get(definition.page) is None:
        return definition.page not in FALLBACK_PAGES or definition.page in (data or {})
    if definition.page == "info":  # read once: the value will not change
        return read(definition, data)[0]
    parent = lookup(data, definition.page, definition.path[:-1])
    return isinstance(parent, dict) and definition.path[-1] in parent


def _status(key: str, name: str, **kwargs: Any) -> CloudValue:
    kwargs.setdefault("convert", flag)
    return CloudValue(key, "system_data", ("TemperaturesAndConfig", name), **kwargs)


def _temperature(key: str, page: str, path: tuple[str, ...], **kwargs: Any) -> CloudValue:
    return CloudValue(
        key,
        page,
        path,
        kwargs.pop("convert", temperature),
        icon=kwargs.pop("icon", "mdi:thermometer"),
        unit="°C",
        device_class="temperature",
        state_class="measurement",
        **kwargs,
    )


def _circuit(
    page: str, prefix: str, installed: str, required_flag: str | None = None
) -> tuple[CloudValue, ...]:
    return (
        _temperature(
            f"{prefix}_current_setpoint",
            page,
            ("HeatingCircleData", "circle_calc_temp"),
            convert=setpoint,
            icon="mdi:thermometer-check",
            installed=installed,
            required_flag=required_flag,
        ),
        CloudValue(
            f"{prefix}_schedule_status",
            page,
            ("HeatingCircleData", "circle_status"),
            level,
            icon="mdi:calendar-clock",
            device_class="enum",
            options=tuple(LEVELS.values()),
            diagnostic=True,
            installed=installed,
            required_flag=required_flag,
        ),
    )


def _curve(page: str, keys: tuple[str, str], flag_name: str) -> tuple[CloudValue, ...]:
    """Supply temperature at -15 °C and +15 °C outside."""
    return tuple(
        _temperature(
            key,
            page,
            ("HeatingCircleData", f"circle_heating_curve_{point}_point"),
            icon="mdi:chart-bell-curve",
            diagnostic=True,
            installed=f"{page}_installed",
            required_flag=flag_name,
        )
        for key, point in zip(keys, ("first", "second"))
    )


def _info(key: str, name: str, icon: str = "mdi:chip", **kwargs: Any) -> CloudValue:
    return CloudValue(
        key, "info", ("InfoData", name), version, icon=icon, diagnostic=True, **kwargs
    )


def _hours(key: str, name: str) -> CloudValue:
    return CloudValue(
        key,
        "operating_hours",
        ("OperatingHours", name),
        counter,
        icon="mdi:timer-outline",
        unit="h",
        device_class="duration",
        state_class="total_increasing",
        diagnostic=True,
    )


SENSORS: tuple[CloudValue, ...] = (
    # Temperatures (loops, outside and heat pump ones already have an entity)
    _temperature(
        "dhw_temperature",
        "system_data",
        ("TemperaturesAndConfig", "tap_water_temp"),
        icon="mdi:water-thermometer",
        installed="tap_water_installed",
    ),
    _temperature(
        "pool_temperature",
        "system_data",
        ("TemperaturesAndConfig", "pool_temp"),
        icon="mdi:pool-thermometer",
        installed="pool_installed",
    ),
    # Without a tank the cloud puts another temperature in this field.
    _temperature(
        "reservoir_temperature",
        "system_data",
        ("TemperaturesAndConfig", "reservoir_temp"),
        required_flag="reservoir_installed",
    ),
    # Circuits: calculated setpoint and level active now
    *(
        value
        for number_ in range(1, 5)
        for value in _circuit(
            f"loop{number_}",
            f"loop_{number_}",
            f"loop{number_}_installed",
            f"circle_{number_}_installed",
        )
    ),
    *_circuit("dhw", "dhw", "tap_water_installed"),
    *_circuit("reservoir", "reservoir", "reservoir_installed"),
    # Heating curves (keys shared with the Modbus connection)
    *(
        value
        for number_ in range(1, 5)
        for value in _curve(
            f"loop{number_}",
            (
                f"krog_{number_}_krivulja_pri_prvi_tocki_15_ali_20",
                f"krog_{number_}_krivulja_pri_drugi_tocki_15_ali_40",
            ),
            f"circle_{number_}_installed",
        )
    ),
    *_curve(
        "reservoir",
        (
            "zalogovnik_krivulja_pri_prvi_tocki_15",
            "zalogovnik_krivulja_pri_drugi_tocki_15",
        ),
        "reservoir_installed",
    ),
    CloudValue(
        "vacation_days",
        "shortcuts",
        ("ShortcutsData", "holiday_days"),
        counter,
        icon="mdi:calendar-range",
        unit="d",
        diagnostic=True,
    ),
    # Advanced settings
    _temperature(
        "thermal_disinfection_setpoint",
        "main_settings",
        ("AdvancedSettings", "antilegionella", "temperature"),
        icon="mdi:thermometer-alert",
        diagnostic=True,
    ),
    CloudValue(
        "thermal_disinfection_period",
        "main_settings",
        ("AdvancedSettings", "antilegionella", "period"),
        counter,
        icon="mdi:calendar-refresh",
        unit="d",
        diagnostic=True,
    ),
    CloudValue(
        "thermal_disinfection_start_time",
        "main_settings",
        ("AdvancedSettings", "antilegionella", "time"),
        counter,
        icon="mdi:clock-start",
        unit="min",
        diagnostic=True,
    ),
    CloudValue(
        "system_pressure_setting",
        "main_settings",
        ("AdvancedSettings", "heating_system_pressure"),
        number,
        icon="mdi:gauge",
        unit="bar",
        device_class="pressure",
        diagnostic=True,
    ),
    # Device information (read once at startup)
    _info("info_pump_model", "pumpModel", "mdi:heat-pump"),
    _info("info_firmware", "firmware"),
    _info("info_bootloader", "bootloader"),
    _info("info_controller", "controller"),
    *(
        _info(
            f"loop_{n}_thermostat_firmware",
            f"C{n}_thermostat_fw",
            "mdi:thermostat",
            installed=f"loop{n}_installed",
        )
        for n in range(1, 5)
    ),
    *(
        CloudValue(
            f"loop_{n}_thermostat_model",
            "info",
            ("InfoData", f"C{n}_thermostat_type"),
            thermostat,
            icon="mdi:thermostat",
            diagnostic=True,
            installed=f"loop{n}_installed",
        )
        for n in range(1, 5)
    ),
    CloudValue(
        "last_alarm",
        "alarms",
        ("AlarmsData",),
        last_alarm,
        icon="mdi:alert-circle-outline",
        diagnostic=True,
        attributes=alarm_attributes,
    ),
    # Operating hours and counters
    _hours("operating_hours_cooling", "compressorCooling"),
    _hours("operating_hours_main_pump", "mainCircPump"),
    _hours("operating_hours_dhw_pump", "boilerCircPump"),
    _hours("operating_hours_heater_2", "additionalSource2"),
    _hours("operating_hours_alternative_source", "alternativeSource"),
    _hours("operating_hours_heat_source", "heatingSource"),
    _hours("operating_hours_passive", "passive"),
    CloudValue(
        "activations_defrost_total",
        "operating_hours",
        ("OperatingHours", "defrostNo"),
        counter,
        icon="mdi:snowflake-melt",
        state_class="total_increasing",
        diagnostic=True,
    ),
    # Trends
    CloudValue(  # rolling count, it goes down too: a measurement and not a total
        "defrosts_24h",
        "defrost_history",
        ("starts_24h",),
        counter,
        icon="mdi:snowflake-melt",
        state_class="measurement",
    ),
    CloudValue(
        "defrost_history",
        "defrost_history",
        ("timeline",),
        last_defrost,
        icon="mdi:snowflake-clock",
        device_class="timestamp",
        attributes=defrost_attributes,
    ),
    # Inverter frequency (same request as the defrosts, see regs.frequency_history)
    CloudValue(
        "inverter_history",
        "inverter_history",
        ("timeline",),
        current_frequency,
        icon="mdi:chart-timeline-variant",
        unit="Hz",
        device_class="frequency",
        state_class="measurement",
        attributes=frequency_attributes,
    ),
    CloudValue(
        "estimated_load",
        "inverter_history",
        ("estimated_load",),
        counter,
        icon="mdi:gauge",
        unit="%",
        state_class="measurement",
    ),
    CloudValue(
        "compressor_cycles_24h",
        "inverter_history",
        ("cycles_24h",),
        counter,
        icon="mdi:restart",
        state_class="measurement",
    ),
    CloudValue(
        "compressor_avg_cycle_minutes_24h",
        "inverter_history",
        ("avg_cycle_minutes_24h",),
        counter,
        icon="mdi:timer-sand",
        unit="min",
        device_class="duration",
        state_class="measurement",
    ),
    CloudValue(
        "compressor_hours_high_24h",
        "inverter_history",
        ("hours_high_24h",),
        number,
        icon="mdi:speedometer",
        unit="h",
        device_class="duration",
        state_class="measurement",
    ),
    CloudValue(
        "compressor_hours_medium_24h",
        "inverter_history",
        ("hours_medium_24h",),
        number,
        icon="mdi:speedometer-medium",
        unit="h",
        device_class="duration",
        state_class="measurement",
    ),
    CloudValue(
        "compressor_hours_low_24h",
        "inverter_history",
        ("hours_low_24h",),
        number,
        icon="mdi:speedometer-slow",
        unit="h",
        device_class="duration",
        state_class="measurement",
    ),
    CloudValue(
        "inverter_frequency",
        "trend",
        ("inverter_frequency",),
        number,
        icon="mdi:sine-wave",
        unit="Hz",
        device_class="frequency",
        state_class="measurement",
        diagnostic=True,
    ),
)

BINARY_SENSORS: tuple[CloudValue, ...] = (
    _status("compressor_running", "compressor_status", icon="mdi:heat-pump", device_class="running"),
    _status("cloud_error", "error", convert=fault, device_class="problem", diagnostic=True),
    # Alerts: the thresholds are the constants of regs.py
    CloudValue(
        "compressor_high_load_alert",
        "inverter_history",
        ("high_load",),
        flag,
        icon="mdi:speedometer",
        device_class="problem",
    ),
    CloudValue(
        "compressor_short_cycles_alert",
        "inverter_history",
        ("short_cycles",),
        flag,
        icon="mdi:restart-alert",
        device_class="problem",
    ),
    # The meaning of these four is also in the manual (bits of register 2002).
    _status("additional_source_running", "actual_additional_source_on", icon="mdi:gas-burner", diagnostic=True),
    _status("additional_sources_both_active", "both_add_sources_on", icon="mdi:gas-burner", diagnostic=True),
    _status("antifreeze_program", "additional_antifrost_program", icon="mdi:snowflake-alert", diagnostic=True),
    _status("pv_signal", "pv_status", icon="mdi:solar-power", diagnostic=True),
    _status("electric_heater", "electric_heater_on", icon="mdi:heating-coil", diagnostic=True),
    _status("passive_cooling", "passive_cooling", icon="mdi:snowflake", diagnostic=True),
    _status("holiday_mode", "holiday_mode_enabled", icon="mdi:beach", diagnostic=True),
    # Icon "winter regime" of the portal status bar
    _status("winter_mode", "annual_winter_mode_on", icon="mdi:snowflake-thermometer", diagnostic=True),
    CloudValue(
        "system_filling",
        "shortcuts",
        ("ShortcutsData", "filling_heating_system_on"),
        flag,
        icon="mdi:water-plus",
        diagnostic=True,
    ),
    CloudValue(
        "pool_enabled",
        "shortcuts",
        ("ShortcutsData", "pool"),
        flag,
        icon="mdi:pool",
        diagnostic=True,
        installed="pool_installed",
    ),
    *(
        CloudValue(
            f"loop_{n}_{key}",
            f"loop{n}",
            ("HeatingCircleData", field),
            flag,
            icon=icon,
            diagnostic=True,
            installed=f"loop{n}_installed",
            required_flag=f"circle_{n}_installed",
        )
        for n in range(1, 5)
        for key, field, icon in (
            ("adaptive_curve", "circle_adaptive_curve", "mdi:chart-bell-curve-cumulative"),
            ("kt_thermostat", "circle_KT_thermostat_active", "mdi:thermostat"),
        )
    ),
    CloudValue(
        "screed_drying",
        "main_settings",
        ("AdvancedSettings", "screed_drying"),
        flag,
        icon="mdi:floor-plan",
        diagnostic=True,
    ),
    CloudValue(
        "cloud_module_connection",
        "system_data",
        ("ConnectionStatus", "module"),
        flag,
        device_class="connectivity",
        diagnostic=True,
    ),
)
