"""Raggruppamento delle entità nella pagina del dispositivo.

Home Assistant mette le entità in gruppi in base alla categoria: nessuna
categoria = Controlli/Sensori, ``config`` = Configurazione, ``diagnostic`` =
Diagnostica. Questo modulo decide la categoria dal tipo e dalla chiave di
traduzione, così la regola sta in un posto solo. Modulo puro (nessun import
di Home Assistant), testato in ``tests/test_entity_groups.py``.
"""

from __future__ import annotations

CONFIG = "config"
DIAGNOSTIC = "diagnostic"

# Interruttori e selettori che si toccano di rado: finiscono in Configurazione.
_CONFIG_SWITCHES = {"loop1_temp_source_switch", "reservoir_entity_switch"}
_CONFIG_SELECTS = {"system_regime", "operational_mode"}

# Parti di nome che indicano un sensore tecnico (Diagnostica).
_DIAGNOSTIC_PARTS = (
    "operating_hours",
    "activations",
    "pressure",
    "pump_status",
    "schedule_status",
    "thermostat_status",
    "thermostat_temperature",
    "_offset",
    "krivulja",
    "evaporation",
    "compressor_temperature",
    "temperature_compressor",
    "thermal_disinfection",
    "error",
    "remote_control_status",
    "operation_program",
    "heating_source_pressure",
)

_DIAGNOSTIC_BINARY = ("circulation_", "thermostat_loop", "_pump", "reserve_source_status", "alternative_source_status")

# Entità che quasi nessuno usa: disattivate di default nelle nuove installazioni.
_DISABLED_BY_DEFAULT = ("solar_", "groundwater_")


def entity_category(platform: str, key: str) -> str | None:
    """Categoria per piattaforma e chiave di traduzione (None = gruppo normale)."""
    if platform == "number":
        return CONFIG
    if platform == "select":
        return CONFIG if key in _CONFIG_SELECTS else None
    if platform == "switch":
        return CONFIG if key in _CONFIG_SWITCHES else None
    if platform == "sensor":
        return DIAGNOSTIC if any(part in key for part in _DIAGNOSTIC_PARTS) else None
    if platform == "binary_sensor":
        if key == "defrost_status":
            return None
        return DIAGNOSTIC if any(part in key for part in _DIAGNOSTIC_BINARY) else None
    return None


def enabled_by_default(key: str) -> bool:
    return not any(key.startswith(prefix) for prefix in _DISABLED_BY_DEFAULT)
