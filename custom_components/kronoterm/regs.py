"""Safe access to the cloud payload (no Home Assistant dependency).

A page that failed is stored in the coordinator data as None: the key exists,
so ``data.get("main", {})`` returns None and not the default.
"""

import math
from typing import Any, Dict, Iterable, List, Optional

# The cloud reports about -60 °C (-59.9, -60.0) for a sensor that is not there.
_MISSING_SENSOR_MAX = -59.0

# Registers that the 'system_data' page (portal "System control") gives under
# another name. Only the ones with a certain meaning, value and scale are listed.
# Left out on purpose:
# - error (2006): the register also tells warnings, 0 here may hide one;
# - reserve_source_on (2003), additional_source_on (2002): these are also the
#   names of the portal commands, so they may be the setting and not the status
#   (the status comes from the trends, see _TREND_STATES);
# - compressor_status: the compressor is not the main pump (2038);
# - alt_source_temp (2107): the scale of the register is not confirmed;
# - reservoir_temp: 2101 is the return temperature here, not the tank.
_STATUS_TEMPERATURES = {
    2103: "outside_temp",
}
_FUNCTION_TEMPERATURES = {
    2101: "pv_temp",  # povratni vod: return line, heat pump inlet
    2104: "dv_temp",  # dvižni vod: supply line, heat pump outlet
    2105: "in_temp",  # compressor inlet
    2106: "out_temp",  # compressor outlet
}
_STATUS_FLAGS = {
    2004: "alt_source_on",
    2011: "defrost_on",
    2045: "circle_1_circ_pump",
    2055: "circle_2_circ_pump",
    2065: "circle_3_circ_pump",
    2075: "circle_4_circ_pump",
}
# Registers from the 'operating_hours' page, in hours like the real ones, plus the
# start counters. Heating and hot water starts are totals (history of the real
# installation: 750..754 and 1147..1152, +1 a day), like the page: confirmed. The
# defrost entity (2158) is a daily count that resets, while defrostNo is a total:
# not mapped.
_OPERATING_HOURS = {
    2090: "compressorHeating",
    2091: "compressorBoiler",
    2095: "additionalSource1",
    2155: "heatingOnNo",
    2156: "coolingOnNo",
    2157: "tapWaterOnNo",
}
# Offsets of the circuit pages already polled (loop1-4, dhw). The register of each
# field is the one the integration writes to (modbus_writes.async_set_offset), the
# value is in °C like the page. Page -> (eco register, comfort register).
_OFFSET_REGISTERS = {
    "loop1": (2047, 2048),
    "loop2": (2057, 2058),
    "loop3": (2067, 2068),
    "loop4": (2077, 2078),
    "dhw": (2030, 2031),
}
# Seconds: how old the last point of the power trend can be, and how far ahead of
# our clock (a point further ahead belongs to another hour).
_POWER_MAX_AGE = 600
_POWER_MAX_AHEAD = 120
# Operation mode of each circuit page: the register is the one the integration
# writes (modbus_writes.async_set_loop_mode_by_page) and the page field is the
# same value (the hot water climate already reads it as such).
_MODE_REGISTERS = {
    "loop1": 2042,
    "loop2": 2052,
    "loop3": 2062,
    "loop4": 2072,
    "dhw": 2026,
}
# Room thermostat temperature of each heating circuit (circle_termo_temp).
_THERMOSTAT_REGISTERS = {"loop1": 2160, "loop2": 2161, "loop3": 2162, "loop4": 2163}
# On/off series of the trends with the same meaning as a register. For 2002 only
# bit 0 (additional source) is known: it is the only one read by an entity.
# Left out on purpose:
# - D0 (hot water pump): 2028 holds two pumps, circulation (bit 0) and hot water
#   (bit 1); it is not confirmed which one it is and the other would read as off;
# - D25 (tank pump) is not the main pump (2038);
# - D27 (regime): its codes are not known, 2007 has three values.
_TREND_STATES = {2002: "D70", 2003: "D8"}
# Values of register 2001 (kronoterm.json; 6 = start and 8 = compressor protection
# are in the portal's list of the same field)
_WORKING_FUNCTIONS = (0, 1, 2, 3, 4, 5, 6, 7, 8)


def main_page(data: Any) -> Dict[str, Any]:
    """Return the 'main' page, or an empty dict when it is missing or invalid."""
    page = data.get("main") if isinstance(data, dict) else None
    return page if isinstance(page, dict) else {}


def main_modbus_regs(data: Any) -> List[Dict[str, Any]]:
    """Return the registers of the 'main' page, or an empty list when missing."""
    regs = main_page(data).get("ModbusReg")
    return regs if isinstance(regs, list) else []


def is_access_denied(response: Any) -> bool:
    """Return whether the cloud refused a page (HTTP 200, result=failure)."""
    return (
        isinstance(response, dict)
        and response.get("result") == "failure"
        and "access denied" in str(response.get("desc")).lower()
    )


def _number(raw: Any) -> Optional[float]:
    """Return a finite number, or None."""
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    return value if math.isfinite(value) else None


def _temperature(raw: Any) -> Optional[float]:
    """Return a temperature in °C, or None if missing or sensor not present."""
    value = _number(raw)
    return value if value is not None and value > _MISSING_SENSOR_MAX else None


def _flag(raw: Any) -> Optional[int]:
    """Return 0 or 1, or None for anything else."""
    value = _number(raw)
    return int(value) if value in (0, 1) else None


def _thermostat(raw: Any) -> Optional[float]:
    """Return a thermostat temperature, or None: 0.0 means no thermostat."""
    return _temperature(raw) or None


def _hours(raw: Any) -> Optional[float]:
    """Return a number of hours, or None if missing or negative."""
    value = _number(raw)
    return value if value is not None and value >= 0 else None


def _working_function(raw: Any) -> Optional[int]:
    """Return a known value of register 2001, or None."""
    value = _number(raw)
    return int(value) if value in _WORKING_FUNCTIONS else None


def _current_function_data(system_data: Any) -> Dict[str, Any]:
    """Return the measured values block of the 'system_data' page."""
    block = system_data.get("CurrentFunctionData") if isinstance(system_data, dict) else None
    if isinstance(block, list):
        block = block[0] if block else None
    return block if isinstance(block, dict) else {}


def measured_pressure(data: Any) -> Optional[float]:
    """Return the measured system pressure in bar, or None if not published.

    Register 2325 of the 'main' page is the pressure setting (low-pressure alarm
    limit), not the measured value.
    """
    page = data.get("system_data") if isinstance(data, dict) else None
    value = _number(_current_function_data(page).get("heating_system_pressure"))
    return value if value is not None and value >= 0 else None


def _trend_data(trend_page: Any) -> Dict[str, Any]:
    trend = trend_page.get("trend_data") if isinstance(trend_page, dict) else None
    return trend if isinstance(trend, dict) else {}


def trend_state(trend_page: Any, series: str) -> Optional[int]:
    """Return the current state (0 or 1) of an on/off series of the trends.

    'ts' and 'ev' are the changes in this hour, 'last' is the change before it:
    {"ts": [time], "ev": [0], "last": [time, 1], "next": [null, null]}.
    """
    data = _trend_data(trend_page).get(series)
    if not isinstance(data, dict):
        return None
    times, events, last = data.get("ts"), data.get("ev"), data.get("last")
    if times or events:
        if not (isinstance(times, list) and isinstance(events, list)):
            return None
        if len(times) != len(events) or any(_number(t) is None for t in times):
            return None
        newest = max(range(len(events)), key=lambda i: (float(times[i]), i))
        return _flag(events[newest])
    if isinstance(last, list) and len(last) == 2:
        return _flag(last[1])
    return None


def defrost_episodes(trend_page: Any) -> Optional[List[Dict[str, Any]]]:
    """Return the defrosts of a day trend: [{"start": epoch, "end": epoch or None}].

    Series D24: 'ts' are the changes of the day (real epoch seconds), 'ev' the new
    state (1 = started, 0 = ended), 'last' is the change before them. A defrost
    already running when the day starts has its real start, in the day before. The
    end is None if the defrost is still open at the end of the data. None if the
    series is missing or not valid: not the same as a day without defrosts ([]).
    """
    data = _trend_data(trend_page).get("D24")
    if not isinstance(data, dict):
        return None
    times, events, last = data.get("ts"), data.get("ev"), data.get("last")
    if not isinstance(times, list) or not isinstance(events, list):
        return None
    if len(times) != len(events):
        return None
    changes = sorted(
        (
            (int(time), state)
            for raw_time, raw_state in zip(times, events)
            if (time := _number(raw_time)) is not None
            and time > 0
            and (state := _flag(raw_state)) is not None
        ),
        key=lambda change: change[0],
    )
    if times and not changes:
        return None
    if isinstance(last, list) and len(last) == 2:
        time = _number(last[0])
        before = time is not None and time > 0 and (not changes or time < changes[0][0])
        if before and _flag(last[1]) == 1:
            changes.insert(0, (int(time), 1))

    episodes: List[Dict[str, Any]] = []
    for time, state in changes:
        running = bool(episodes) and episodes[-1]["end"] is None
        if state == 1:
            # Two starts in a row: the end of the first one is not known.
            if not running or episodes[-1]["start"] != time:
                episodes.append({"start": time, "end": None})
        elif running:
            episodes[-1]["end"] = time
    return episodes


def merge_defrosts(days: Iterable[List[Dict[str, Any]]]) -> List[Dict[str, Any]]:
    """Join the defrosts of several days, the oldest first.

    A defrost across midnight is in both days with the same start: it is kept
    once, with its end if one of the two days knows it.
    """
    ends: Dict[int, Optional[int]] = {}
    for episodes in days:
        for episode in episodes:
            if ends.get(episode["start"]) is None:
                ends[episode["start"]] = episode["end"]
    return [{"start": start, "end": ends[start]} for start in sorted(ends)]


def count_defrost_starts(
    episodes: Iterable[Dict[str, Any]], now: float, seconds: float = 86400
) -> int:
    """Return how many defrosts started in the last 24 hours (or `seconds`)."""
    return sum(now - seconds < episode["start"] <= now for episode in episodes)


def synthetic_power(trend_page: Any, now_seconds_in_hour: float) -> Optional[float]:
    """Return the current electrical power in W from the trend of this hour."""
    return trend_value(trend_page, "V29", now_seconds_in_hour)


def trend_value(
    trend_page: Any, series: str, now_seconds_in_hour: float
) -> Optional[float]:
    """Return the current value of a series from the trend of this hour.

    It is the last point that is not null. None if it is not recent, not valid
    or missing (for example in the first minutes of the hour).
    """
    trend = _trend_data(trend_page)
    seconds, powers = trend.get("x"), trend.get(series)
    if not isinstance(seconds, list) or not isinstance(powers, list):
        return None
    for second, power in reversed(list(zip(seconds, powers))):
        if power is None:
            continue
        second, power = _number(second), _number(power)
        if second is None or power is None or power < 0:
            return None
        age = now_seconds_in_hour - second
        return power if -_POWER_MAX_AHEAD <= age <= _POWER_MAX_AGE else None
    return None


def synthetic_main(
    system_data: Any,
    operating_hours: Any = None,
    circuits: Optional[Dict[str, Any]] = None,
    power: Optional[float] = None,
    trend_page: Any = None,
) -> Optional[Dict[str, Any]]:
    """Build a reduced 'main' page from other pages, when 'main' is missing.

    It contains only the registers that can be deduced, with the values of the
    real page (temperatures already in °C). The others are left out, so their
    entities stay unavailable. None if nothing can be deduced.
    """

    def block(page: Any, name: str) -> Dict[str, Any]:
        content = page.get(name) if isinstance(page, dict) else None
        return content if isinstance(content, dict) else {}

    status = block(system_data, "TemperaturesAndConfig")
    hours = block(operating_hours, "OperatingHours")
    regs = [
        {"address": address, "value": value}
        for page, fields, convert in (
            (status, {2001: "working_function"}, _working_function),
            (status, _STATUS_TEMPERATURES, _temperature),
            (status, _STATUS_FLAGS, _flag),
            (_current_function_data(system_data), _FUNCTION_TEMPERATURES, _temperature),
            (hours, _OPERATING_HOURS, _hours),
        )
        for address, field in fields.items()
        if (value := convert(page.get(field))) is not None
    ]
    for name, (eco, comfort) in _OFFSET_REGISTERS.items():
        circuit = block((circuits or {}).get(name), "HeatingCircleData")
        for address, field in ((eco, "circle_eco_offset"), (comfort, "circle_comfort_offset")):
            value = _number(circuit.get(field))
            if value is not None:
                regs.append({"address": address, "value": value})
    for name, address in _THERMOSTAT_REGISTERS.items():
        circuit = block((circuits or {}).get(name), "HeatingCircleData")
        value = _thermostat(circuit.get("circle_termo_temp"))
        if value is not None:
            regs.append({"address": address, "value": value})
    if power is not None:
        regs.append({"address": 2129, "value": power})
    for address, series in _TREND_STATES.items():
        value = trend_state(trend_page, series)
        if value is not None:
            regs.append({"address": address, "value": value})
    for name, address in _MODE_REGISTERS.items():
        circuit = block((circuits or {}).get(name), "HeatingCircleData")
        value = _number(circuit.get("circle_mode"))
        if value is not None and value in range(0, 8):
            regs.append({"address": address, "value": int(value)})
    return {"ModbusReg": regs} if regs else None
