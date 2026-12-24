"""Redacted diagnostics of a Kronoterm config entry."""

from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from .config_flow_modbus import CONNECTION_TYPE_MODBUS
from .const import DOMAIN
from .regs import main_modbus_regs

TO_REDACT = {"host", "password", "serial_port", "token", "username"}
# configuration_url holds the address of the heat pump
_DEVICE_KEYS = ("name", "manufacturer", "model", "sw_version")
_FEATURES = (
    "loop1_installed",
    "loop2_installed",
    "loop3_installed",
    "loop4_installed",
    "tap_water_installed",
    "reservoir_installed",
    "pool_installed",
    "alt_source_installed",
    "additional_source_installed",
)


def _modbus_details(entry: ConfigEntry, coordinator: Any) -> dict[str, Any]:
    """Return the connection, the registers and the thermal scaling decision."""
    return {
        "connection": {
            "transport": entry.data.get("transport", "tcp"),
            "register_profile": coordinator.register_set,
            "unit_id": coordinator.unit_id,
            "last_successful_update": coordinator.last_successful_update,
            "last_update_duration_ms": coordinator.last_update_duration_ms,
            "last_error_type": coordinator.last_update_error,
        },
        "register_snapshot": [
            {key: register.get(key) for key in ("address", "name", "value", "raw", "unit")}
            for register in main_modbus_regs(coordinator.data)
        ],
        "thermal_energy_scaling": coordinator.thermal_scale_diagnostics,
    }


def _cloud_details(data: Any) -> dict[str, Any]:
    """Tell which Cloud pages have data, without any value."""
    pages = data if isinstance(data, dict) else {}
    return {"cloud_pages": {str(page): value is not None for page, value in pages.items()}}


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: ConfigEntry
) -> dict[str, Any]:
    """Return the diagnostics of one entry. Nothing is read from the device."""
    coordinator = hass.data[DOMAIN][entry.entry_id]
    integration = await async_get_integration(hass, DOMAIN)
    interval = coordinator.update_interval
    device = getattr(coordinator, "shared_device_info", None) or {}

    result: dict[str, Any] = {
        "integration_version": str(integration.version),
        "entry": {
            "version": entry.version,
            "data": async_redact_data(dict(entry.data), TO_REDACT),
            "options": async_redact_data(dict(entry.options), TO_REDACT),
        },
        "last_update_success": coordinator.last_update_success,
        "update_interval_seconds": interval.total_seconds() if interval else None,
        "device": {key: device[key] for key in _DEVICE_KEYS if key in device},
        "features": {name: getattr(coordinator, name, None) for name in _FEATURES},
    }
    if entry.data.get("connection_type") == CONNECTION_TYPE_MODBUS:
        result.update(_modbus_details(entry, coordinator))
    else:
        result.update(_cloud_details(coordinator.data))
    return result
