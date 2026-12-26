"""Safe access to the cloud payload (no Home Assistant dependency).

A page that failed is stored in the coordinator data as None: the key exists,
so ``data.get("main", {})`` returns None and not the default.
"""

import math
from datetime import date, datetime, timedelta
from typing import Any, Dict, Iterable, List, Optional, Tuple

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

# Inverter frequency (series V27 of the day trends, in Hz, 0 = compressor stopped)
RUNNING_MIN_HZ = 1.0  # from here up the compressor is running
LOW_MAX_HZ = 40.0  # low band: up to this value, included
MEDIUM_MAX_HZ = 70.0  # medium band: up to this value, included; high band above it
SHORT_CYCLE_SECONDS = 10 * 60  # a complete cycle shorter than this is a short one
FULL_LOAD_MIN_HZ = 100.0  # 100 % of the estimated load is never below this value
# Alert "high load": above this frequency, without a break, for this time
HIGH_LOAD_HZ = 90.0
HIGH_LOAD_SECONDS = 3 * 3600
# Alert "short cycles": this many short cycles in the last 24 hours
SHORT_CYCLES_ALERT = 6
# Days in the history for the card, today included
FREQUENCY_DAYS = 6
_DAY_SECONDS = 86400
_POINT_SECONDS = 300  # the cloud has a point every 5 minutes
_SLOT_SECONDS = 300  # the history has the averages of 5 minutes
# Up to this many empty slots in a row are a late or lost point, not a hole
_SLOT_BRIDGE = 2
# A hole up to this long does not interrupt a cycle: the last known value holds. It
# is also how old the last point can be to be called the current value.
_FREQUENCY_MAX_GAP = 1800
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


# (epoch seconds, Hz) and (start, end, Hz) with epoch seconds
FrequencyPoint = Tuple[float, float]
FrequencySpan = Tuple[float, float, float]


def frequency_points(trend_page: Any, day_start: float) -> Optional[List[FrequencyPoint]]:
    """Return the known inverter frequencies of a day trend, the oldest first.

    `day_start` is the local midnight of that day (epoch). The points without a
    value are left out. None if the series is missing or not valid: not the same
    as a day without known points ([]).
    """
    trend = _trend_data(trend_page)
    offsets, values = trend.get("x"), trend.get("V27")
    if not isinstance(offsets, list) or not isinstance(values, list):
        return None
    if len(offsets) != len(values):
        return None
    times = [_number(offset) for offset in offsets]
    known = sorted({time for time in times if time is not None})
    steps = [after - before for before, after in zip(known, known[1:])]
    # The points are 5 minutes apart: the step tells minutes (5) from seconds (300).
    unit = 1 if steps and min(steps) >= 60 else 60
    points = {
        day_start + time * unit: hertz
        for time, raw in zip(times, values)
        if time is not None
        and 0 <= time * unit < _DAY_SECONDS
        and (hertz := _number(raw)) is not None
        and hertz >= 0
    }
    return sorted(points.items())


def frequency_spans(points: List[FrequencyPoint], until: float) -> List[FrequencySpan]:
    """Turn the points into intervals: a value holds until the next point.

    After a longer hole (see _FREQUENCY_MAX_GAP) and at the end of the data it
    holds for the 5 minutes of its point. Nothing goes past `until`.
    """
    spans = []
    for index, (time, hertz) in enumerate(points):
        end = time + _POINT_SECONDS
        if index + 1 < len(points) and points[index + 1][0] - time <= _FREQUENCY_MAX_GAP:
            end = points[index + 1][0]
        if time < until:
            spans.append((time, min(end, until), hertz))
    return spans


def frequency_cycles(spans: List[FrequencySpan]) -> List[Dict[str, Any]]:
    """Return the cycles of the compressor: from when it starts to when it stops.

    Each one has `start` and `end` (epoch), `duration` (seconds), `mean` and `max`
    (Hz) and `short`. A cycle is short only if it was seen both starting and
    stopping: one still running, or cut by a hole in the data, is not.
    """
    cycles: List[Dict[str, Any]] = []
    previous: Optional[FrequencySpan] = None
    for span in spans:
        start, end, hertz = span
        joined = previous is not None and previous[1] == start
        was_running = joined and previous[2] >= RUNNING_MIN_HZ
        if hertz >= RUNNING_MIN_HZ:
            if not was_running:
                cycles.append(
                    {"start": start, "sum": 0.0, "max": 0.0, "seen": joined, "short": False}
                )
            cycle = cycles[-1]
            cycle["end"] = end
            cycle["sum"] += hertz * (end - start)
            cycle["max"] = max(cycle["max"], hertz)
        elif was_running:
            cycle = cycles[-1]
            length = cycle["end"] - cycle["start"]
            cycle["short"] = cycle["seen"] and length < SHORT_CYCLE_SECONDS
        previous = span
    return [
        {
            "start": cycle["start"],
            "end": cycle["end"],
            "duration": cycle["end"] - cycle["start"],
            "mean": round(cycle["sum"] / (cycle["end"] - cycle["start"]), 1),
            "max": cycle["max"],
            "short": cycle["short"],
        }
        for cycle in cycles
    ]


def cycles_between(
    cycles: Iterable[Dict[str, Any]], start: float, end: float
) -> List[Dict[str, Any]]:
    """Return the cycles that ran, even only in part, between two times."""
    return [cycle for cycle in cycles if cycle["end"] > start and cycle["start"] < end]


def band_hours(spans: Iterable[FrequencySpan], start: float, end: float) -> Dict[str, float]:
    """Return the hours spent stopped and in each band between two times.

    Only the time with known data counts, so the sum can be less than the period.
    """
    seconds = {"stopped": 0.0, "low": 0.0, "medium": 0.0, "high": 0.0}
    for span_start, span_end, hertz in spans:
        if hertz < RUNNING_MIN_HZ:
            band = "stopped"
        elif hertz <= LOW_MAX_HZ:
            band = "low"
        elif hertz <= MEDIUM_MAX_HZ:
            band = "medium"
        else:
            band = "high"
        seconds[band] += max(0.0, min(span_end, end) - max(span_start, start))
    return {band: round(value / 3600, 2) for band, value in seconds.items()}


def current_frequency(points: List[FrequencyPoint], now: float) -> Optional[float]:
    """Return the last known frequency, or None if it is too old."""
    if not points or now - points[-1][0] > _FREQUENCY_MAX_GAP:
        return None
    return points[-1][1]


def estimated_load(current: Optional[float], points: Iterable[FrequencyPoint]) -> Optional[int]:
    """Return the current frequency as a percentage of the highest one observed.

    The reference is at least FULL_LOAD_MIN_HZ: a few mild days without a high
    frequency would otherwise make a normal load look like the full one.
    """
    if current is None:
        return None
    highest = max((hertz for _, hertz in points), default=0.0)
    return round(current / max(FULL_LOAD_MIN_HZ, highest, current) * 100)


def high_load_seconds(spans: List[FrequencySpan], now: float) -> Optional[float]:
    """Return for how long the frequency has been above HIGH_LOAD_HZ without a break.

    0 if it is not above it now, None if the current value is not known.
    """
    if not spans or now - spans[-1][0] > _FREQUENCY_MAX_GAP:
        return None
    end = since = spans[-1][1]
    for start, span_end, hertz in reversed(spans):
        if hertz <= HIGH_LOAD_HZ or span_end != since:
            break
        since = start
    return end - since


def slot_averages(points: Iterable[FrequencyPoint], day_start: float) -> List[Optional[int]]:
    """Return the averages of each 5 minutes from midnight, in whole Hz.

    None where there is no data, but the last value holds for up to _SLOT_BRIDGE
    empty slots: the points of the cloud are not always exactly 5 minutes apart.
    The list stops at the last slot with data.
    """
    slots: Dict[int, List[float]] = {}
    for time, hertz in points:
        slots.setdefault(int((time - day_start) // _SLOT_SECONDS), []).append(hertz)
    averages: List[Optional[int]] = []
    for slot in sorted(slots):
        missing = slot - len(averages)
        held = averages[-1] if averages and missing <= _SLOT_BRIDGE else None
        averages += [held] * missing
        averages.append(round(sum(slots[slot]) / len(slots[slot])))
    return averages


def frequency_history(
    days: Dict[date, Optional[List[FrequencyPoint]]],
    now: datetime,
    live: Optional[float] = None,
) -> Dict[str, Any]:
    """Return everything the entities show about the inverter frequency.

    `days` has the points of each day already read (None: the cloud has no
    frequency for it), `live` is a fresher current value, if there is one.
    The values of the last 24 hours are None until yesterday is read too.
    """

    def midnight(day: date) -> float:
        return datetime.combine(day, datetime.min.time(), tzinfo=now.tzinfo).timestamp()

    epoch, today = now.timestamp(), now.date()
    points = [point for day in sorted(days) for point in days[day] or []]
    spans = frequency_spans(points, epoch)
    cycles = frequency_cycles(spans)
    current = live if live is not None else current_frequency(points, epoch)

    history = []
    for back in reversed(range(FREQUENCY_DAYS)):
        day = today - timedelta(days=back)
        start, end = midnight(day), midnight(day + timedelta(days=1))
        row: Dict[str, Any] = {"date": day.isoformat(), "hz": None, "cycles": None}
        hours: Dict[str, Optional[float]] = {}
        if days.get(day):
            row["hz"] = slot_averages(days[day], start)
            row["cycles"] = len(cycles_between(cycles, start, end))
            hours = band_hours(spans, start, end)
        for band in ("low", "medium", "high"):
            row[f"hours_{band}"] = hours.get(band)
        history.append(row)

    result: Dict[str, Any] = {
        "timeline": {"current": current, "days": history},
        "estimated_load": estimated_load(current, points),
        "cycles_24h": None,
        "avg_cycle_minutes_24h": None,
        "hours_low_24h": None,
        "hours_medium_24h": None,
        "hours_high_24h": None,
        "high_load": None,
        "short_cycles": None,
    }
    high = high_load_seconds(spans, epoch)
    if high is not None:
        result["high_load"] = high >= HIGH_LOAD_SECONDS
    if points and days.get(today) is not None and days.get(today - timedelta(days=1)) is not None:
        recent = cycles_between(cycles, epoch - _DAY_SECONDS, epoch)
        hours = band_hours(spans, epoch - _DAY_SECONDS, epoch)
        result["cycles_24h"] = len(recent)
        if recent:
            average = sum(cycle["duration"] for cycle in recent) / len(recent)
            result["avg_cycle_minutes_24h"] = round(average / 60)
        for band in ("low", "medium", "high"):
            result[f"hours_{band}_24h"] = hours[band]
        result["short_cycles"] = sum(c["short"] for c in recent) >= SHORT_CYCLES_ALERT
    return result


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
