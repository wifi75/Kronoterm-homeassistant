"""Safe access to the cloud payload (no Home Assistant dependency).

A page that failed is stored in the coordinator data as None: the key exists,
so ``data.get("main", {})`` returns None and not the default.
"""

import math
from typing import Any, Dict, List, Optional

# The cloud reports about -60 °C (-59.9, -60.0) for a sensor that is not there.
_MISSING_SENSOR_MAX = -59.0

# Registers that the 'info' page (portal "Base" page) gives under another name.
# Only the ones with a certain meaning, value and scale are listed. Left out on
# purpose, because equal names do not prove an equal meaning:
# - working_function (2001) and error (2006): value lists not confirmed;
# - reserve_source_on (2003), additional_source_on (2002): these are also the
#   names of the portal commands, so they may be the setting and not the status;
# - alt_source_temp (2107): the scale of the register is not confirmed;
# - reservoir_temp: 2101 is the return temperature here, not the tank.
_INFO_TEMPERATURES = {
    2103: "outside_temp",
}
_INFO_FLAGS = {
    2004: "alt_source_on",
    2011: "defrost_on",
    2045: "circle_1_circ_pump",
    2055: "circle_2_circ_pump",
    2065: "circle_3_circ_pump",
    2075: "circle_4_circ_pump",
}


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


def _temperature(raw: Any) -> Optional[float]:
    """Return a temperature in °C, or None if missing or sensor not present."""
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    return value if math.isfinite(value) and value > _MISSING_SENSOR_MAX else None


def _flag(raw: Any) -> Optional[int]:
    """Return 0 or 1, or None for anything else."""
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    return int(value) if value in (0, 1) else None


def synthetic_main(info: Any) -> Optional[Dict[str, Any]]:
    """Build a reduced 'main' page from the 'info' page, when 'main' is missing.

    It contains only the registers that can be deduced with certainty, with the
    values of the real page (temperatures already in °C). The others are left
    out, so their entities stay unavailable. None if nothing can be deduced.
    """
    values = info.get("TemperaturesAndConfig") if isinstance(info, dict) else None
    if not isinstance(values, dict):
        return None
    regs = [
        {"address": address, "value": value}
        for fields, convert in ((_INFO_TEMPERATURES, _temperature), (_INFO_FLAGS, _flag))
        for address, field in fields.items()
        if (value := convert(values.get(field))) is not None
    ]
    return {"ModbusReg": regs} if regs else None
