"""Entità dalle pagine dirette del cloud, con i payload reali del 24/12 (senza dati personali)."""

import copy
import importlib.util
import json
import pathlib
import sys
import types

import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
COMPONENT = ROOT / "custom_components/kronoterm"
FIXTURES = pathlib.Path(__file__).parent / "fixtures"

_spec = importlib.util.spec_from_file_location("kt_cloud_data", COMPONENT / "cloud_data.py")
D = importlib.util.module_from_spec(_spec)
sys.modules["kt_cloud_data"] = D
_spec.loader.exec_module(D)

PAGES = json.loads((FIXTURES / "cloud_pages.json").read_text("utf-8"))
FULL_SETTINGS = json.loads((FIXTURES / "main_settings.json").read_text("utf-8"))
ALL = {d.key: d for d in D.SENSORS + D.BINARY_SENSORS}
LANGUAGES = ("en", "it", "de", "sl")


def _coordinator(data, **installed):
    flags = {f"loop{n}_installed": n == 1 for n in range(1, 5)}
    flags |= {"tap_water_installed": True, "reservoir_installed": True, "pool_installed": False}
    return types.SimpleNamespace(data=data, **(flags | installed))


def _values(data, **installed):
    c = _coordinator(data, **installed)
    return {k: D.read(d, data) for k, d in ALL.items() if D.is_published(d, c)}


def test_values_of_the_real_pages():
    data = {**PAGES, "main": None, "trend": {"inverter_frequency": 100}}
    assert _values(data) == {
        "dhw_temperature": (True, 42.7),
        "loop_1_current_setpoint": (True, 21.3),
        "loop_1_schedule_status": (True, "normal"),
        "dhw_current_setpoint": (True, None),  # 500.0 = circuito spento
        "dhw_schedule_status": (True, "off"),
        "reservoir_current_setpoint": (True, 39.4),
        "reservoir_schedule_status": (True, "normal"),
        "info_pump_model": (True, "Hydro C 2 + Adapt 0312-K3 HT / HK 1F"),
        "info_firmware": (True, "3.7.0 (0xA801)"),
        "info_bootloader": (True, "3.0.0"),
        "info_controller": (True, "3.16-1"),
        "loop_1_thermostat_firmware": (True, "2.9"),
        "loop_1_thermostat_model": (True, "KT-2A"),
        "last_alarm": (
            True,
            "Connessione con modulo Web non è attiva. Si prega di verificare la"
            " connessione a Internet.",
        ),
        "operating_hours_cooling": (True, 0),
        "operating_hours_main_pump": (True, 6100),
        "operating_hours_dhw_pump": (True, 1087),
        "operating_hours_heater_2": (True, 0),
        "operating_hours_alternative_source": (True, 0),
        "operating_hours_heat_source": (True, 5553),
        "operating_hours_passive": (True, 0),
        "activations_defrost_total": (True, 1),
        # Richiesta a parte, non in questo scarico (vedi test_defrosts.py)
        "defrosts_24h": (False, None),
        "defrost_history": (False, None),
        **{
            key: (False, None)  # stessa richiesta (vedi test_inverter_frequency.py)
            for key in (
                "inverter_history",
                "estimated_load",
                "compressor_cycles_24h",
                "compressor_avg_cycle_minutes_24h",
                "compressor_hours_high_24h",
                "compressor_hours_medium_24h",
                "compressor_hours_low_24h",
                "compressor_high_load_alert",
                "compressor_short_cycles_alert",
            )
        },
        "inverter_frequency": (True, 100),
        "compressor_running": (True, True),
        "cloud_error": (True, False),
        "additional_source_running": (True, False),
        "additional_sources_both_active": (True, False),
        "antifreeze_program": (True, False),
        "pv_signal": (True, False),
        "electric_heater": (True, False),
        "passive_cooling": (True, False),
        "holiday_mode": (True, False),
        "winter_mode": (True, True),
        "cloud_module_connection": (True, True),
    }


def test_values_do_not_depend_on_the_main_page():
    data = {k: v for k, v in PAGES.items() if k not in D.FALLBACK_PAGES}
    denied = _values({**data, "main": None})
    assert denied == _values({**data, "main": {"ModbusReg": []}})
    # Ore e tendenze si leggono solo con main negata: niente entità vuote
    assert not any(ALL[key].page in D.FALLBACK_PAGES for key in denied)


def test_settings_published_only_with_the_full_page():
    keys = {
        "thermal_disinfection_setpoint": (True, 61.0),
        "thermal_disinfection_period": (True, 90),
        "thermal_disinfection_start_time": (True, 750),
        "system_pressure_setting": (True, 0.5),
        "screed_drying": (True, False),
    }
    assert not keys.keys() & _values(PAGES).keys()
    full = _values({**PAGES, "main_settings": FULL_SETTINGS})
    assert {k: full[k] for k in keys} == keys


def test_reservoir_temperature_needs_a_real_tank():
    # Senza serbatoio il campo contiene un'altra temperatura (qui 33.8)
    assert PAGES["system_data"]["TemperaturesAndConfig"]["reservoir_temp"] == "33.8"
    assert "reservoir_temperature" not in _values(PAGES)
    data = copy.deepcopy(PAGES)
    data["info"]["TemperaturesAndConfig"]["reservoir_installed"] = 1
    assert _values(data)["reservoir_temperature"] == (True, 33.8)


def test_missing_sensor_is_not_available():
    values = _values(PAGES, pool_installed=True)
    assert values["pool_temperature"] == (False, None)
    for raw in ("-60.0", "-59.9", None, "", "abc", "nan"):
        assert D.temperature(raw) == (False, None)
    assert D.temperature("-20.5") == (True, -20.5)


def _web_pages():
    """Campi mostrati dal portale web il 24/12 (inventario), assenti nello scarico."""
    data = copy.deepcopy(PAGES)
    data["loop1"]["HeatingCircleData"].update(
        circle_heating_curve_first_point="38.0",
        circle_heating_curve_second_point="28.0",
        circle_adaptive_curve=1,
        circle_KT_thermostat_active=1,
    )
    filler = {"circle_heating_curve_first_point": "19.9", "circle_adaptive_curve": 0}
    for page in ("loop2", "loop3", "loop4", "reservoir"):
        data[page]["HeatingCircleData"].update(filler)
    data["shortcuts"]["ShortcutsData"].update(
        holiday=0, holiday_days=0, filling_heating_system_on=0
    )
    return data


def test_fields_of_the_web_portal():
    new = {
        "krog_1_krivulja_pri_prvi_tocki_15_ali_20": (True, 38.0),
        "krog_1_krivulja_pri_drugi_tocki_15_ali_40": (True, 28.0),
        "loop_1_adaptive_curve": (True, True),
        "loop_1_kt_thermostat": (True, True),
        "vacation_days": (True, 0),
        "system_filling": (True, False),
    }
    before, after = _values(PAGES), _values(_web_pages())
    assert {k: v for k, v in after.items() if k not in before} == new


def test_filler_values_of_missing_circuits_create_nothing():
    # Il coordinator considera installati i circuiti di cui esiste la pagina
    installed = {f"loop{n}_installed": True for n in range(1, 5)}
    values = _values(_web_pages(), **installed)
    assert not [k for k in values if k.startswith(("loop_2", "loop_3", "loop_4"))]
    assert not [k for k in values if "krivulja" in k and not k.startswith("krog_1")]
    # Solo i campi del serbatoio che il portale mostra anche senza serbatoio
    assert {k for k in values if k.startswith("reservoir")} == {
        "reservoir_current_setpoint",
        "reservoir_schedule_status",
    }


def test_circuit_without_the_installed_flag_is_kept():
    data = copy.deepcopy(PAGES)
    del data["info"]["TemperaturesAndConfig"]["circle_2_installed"]
    assert "loop_2_current_setpoint" in _values(data, loop2_installed=True)


def test_last_alarm():
    alarm = ALL["last_alarm"]
    assert D.attributes(alarm, PAGES) == {
        "number": "5051",
        "date": "30.11.2026 13:33",
        "status": 3,
        "count_total": 3,
    }
    older_first = {"alarms": {"AlarmsData": PAGES["alarms"]["AlarmsData"][::-1]}}
    assert D.attributes(alarm, older_first) == D.attributes(alarm, PAGES)
    long = {"alarms": {"AlarmsData": [{"desc": "x" * 400, "date": "?"}, None]}}
    assert D.read(alarm, long) == (True, "x" * 255)
    empty = {"alarms": {"AlarmsData": []}}
    assert D.read(alarm, empty) == (True, None)
    assert D.attributes(alarm, empty)["count_total"] == 0
    for page in (None, {}, {"AlarmsData": None}):
        assert D.read(alarm, {"alarms": page}) == (False, None)
        assert D.attributes(alarm, {"alarms": page}) == {}
    assert D.attributes(ALL["info_firmware"], PAGES) is None


def test_fallback_page_requested_but_failed_keeps_the_entity():
    values = _values({**PAGES, "alarms": None, "operating_hours": None})
    assert values["last_alarm"] == values["operating_hours_passive"] == (False, None)


def test_failed_page_keeps_the_entities_without_a_value():
    values = _values({**PAGES, "system_data": None, "dhw": None})
    assert values["compressor_running"] == (False, None)
    assert values["dhw_current_setpoint"] == (False, None)


def test_trend_without_a_recent_point_keeps_the_entity():
    values = _values({**PAGES, "trend": {"inverter_frequency": None}})
    assert values["inverter_frequency"] == (False, None)


@pytest.mark.parametrize("raw", [None, "", 2, -1, "x"])
def test_unknown_flag_is_not_available(raw):
    assert D.flag(raw) == (False, None)


def test_error_codes():
    assert [D.fault(raw) for raw in (0, "1", 2)] == [(True, False), (True, True), (True, True)]


def test_keys_are_unique():
    assert len(ALL) == len(D.SENSORS) + len(D.BINARY_SENSORS)


@pytest.mark.parametrize("language", LANGUAGES)
def test_every_value_is_translated(language):
    path = COMPONENT / f"translations/{language}.json"
    entity = json.loads(path.read_text("utf-8"))["entity"]
    for platform, definitions in (("sensor", D.SENSORS), ("binary_sensor", D.BINARY_SENSORS)):
        for definition in definitions:
            texts = entity[platform][definition.key]
            assert texts["name"]
            if definition.options:
                assert set(texts["state"]) == set(definition.options)


def test_fixture_has_no_personal_data():
    text = json.dumps(PAGES).lower()
    for word in ("device_id", "@", "location", "circlenames", "username", "city", "last_access"):
        assert word not in text
