"""Safe access to the cloud payload (no Home Assistant dependency).

A page that failed is stored in the coordinator data as None: the key exists,
so ``data.get("main", {})`` returns None and not the default.
"""

from typing import Any, Dict, List, Optional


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


def synthetic_main(pages: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Build a replacement 'main' page from the other pages, when it is missing.

    Hook for a fallback, not implemented yet: it always returns None, so the
    entities based on the registers stay unavailable. A future version must
    return ``{"ModbusReg": [{"address": ..., "value": ...}, ...]}`` with the same
    values and units as the real page, leaving out the unknown registers.
    ``pages`` is the coordinator data; any page in it can be None.
    """
    return None
