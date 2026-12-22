"""Raggruppamento delle entità: categoria (Configurazione/Diagnostica) e attivazione."""

import importlib.util
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location(
    "kronoterm_entity_groups", ROOT / "custom_components/kronoterm/entity_groups.py"
)
G = importlib.util.module_from_spec(_spec)
sys.modules["kronoterm_entity_groups"] = G
_spec.loader.exec_module(G)


def test_numbers_are_configuration():
    assert G.entity_category("number", "loop_1_comfort_offset") == "config"
    assert G.entity_category("number", "update_interval") == "config"


def test_daily_controls_have_no_category():
    assert G.entity_category("switch", "heatpump_switch") is None
    assert G.entity_category("switch", "fast_heating_switch") is None
    assert G.entity_category("select", "sanitary_water_operation") is None
    assert G.entity_category("select", "loop_1_operation") is None
    assert G.entity_category("climate", "dhw_temperature") is None


def test_rare_settings_are_configuration():
    assert G.entity_category("select", "system_regime") == "config"
    assert G.entity_category("switch", "reservoir_entity_switch") == "config"


def test_technical_sensors_are_diagnostic():
    for key in (
        "operating_hours_heating",
        "compressor_activations_heating",
        "heating_system_pressure",
        "loop_1_pump_status",
        "loop_2_schedule_status",
        "loop_2_thermostat_status",
        "krog_1_krivulja_pri_prvi_tocki_15_ali_20",
        "evaporation_temperature",
        "loop_1_eco_offset",
    ):
        assert G.entity_category("sensor", key) == "diagnostic", key


def test_everyday_sensors_have_no_category():
    for key in ("temperature_outside", "working_function", "energy_heating", "cop_value", "dhw_temperature"):
        assert G.entity_category("sensor", key) is None, key


def test_binary_sensor_pumps_are_diagnostic_but_defrost_is_not():
    assert G.entity_category("binary_sensor", "circulation_loop_1") == "diagnostic"
    assert G.entity_category("binary_sensor", "thermostat_loop_2") == "diagnostic"
    assert G.entity_category("binary_sensor", "defrost_status") is None


def test_rarely_useful_entities_are_disabled_by_default():
    for key in ("solar_boiler_setpoint", "solar_reservoir_setpoint", "groundwater_volume"):
        assert G.enabled_by_default(key) is False, key
    # circuiti 3/4 e piscina vengono creati solo se installati: restano attivi
    for key in ("loop_3_setpoint", "pool_setpoint", "loop_1_temp", "dhw_setpoint", "temperature_outside"):
        assert G.enabled_by_default(key) is True, key
