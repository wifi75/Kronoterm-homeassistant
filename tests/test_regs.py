"""Letture sicure dei dati cloud: una pagina non riuscita vale None."""

import importlib.util
import json
import pathlib
import re

import pytest

COMPONENT = pathlib.Path(__file__).resolve().parent.parent / "custom_components/kronoterm"
_spec = importlib.util.spec_from_file_location("kronoterm_regs", COMPONENT / "regs.py")
R = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(R)


@pytest.mark.parametrize(
    "data",
    [
        None,
        {},
        [],
        {"main": None},
        {"main": []},
        {"main": {}},
        {"main": {"ModbusReg": None}},
        {"main": {"ModbusReg": "x"}},
    ],
)
def test_missing_registers_are_an_empty_list(data):
    assert R.main_modbus_regs(data) == []


def test_registers_are_returned_not_copied():
    regs = [{"address": 2103, "value": 5}]
    assert R.main_modbus_regs({"main": {"ModbusReg": regs}}) is regs


def test_access_denied():
    denied = {"result": "failure", "desc": "Errore (Access denied!)"}
    assert R.is_access_denied(denied)
    assert not R.is_access_denied({"result": "failure", "desc": "Other"})
    assert not R.is_access_denied({"result": "failure"})
    assert not R.is_access_denied({"result": "success", "desc": "Access denied"})
    assert not R.is_access_denied(None)


def test_no_unsafe_access_to_the_main_page():
    """`get("main", {})` restituisce None quando la pagina non è riuscita."""
    for path in COMPONENT.glob("*.py"):
        if path.name != "regs.py":
            text = path.read_text(encoding="utf-8")
            assert not re.search(r'\.get\(\s*"main"', text), path.name


FIXTURES = pathlib.Path(__file__).parent / "fixtures"
INFO = json.loads((FIXTURES / "info_base.json").read_text("utf-8"))
SYSTEM = json.loads((FIXTURES / "system_data.json").read_text("utf-8"))
HOURS = json.loads((FIXTURES / "operating_hours.json").read_text("utf-8"))
STATUS_REGS = {
    2001: 0,
    2103: 4.5,
    2004: 0,
    2011: 0,
    2045: 1,
    2055: 0,
    2065: 0,
    2075: 0,
}


def _registers(page):
    return {reg["address"]: reg["value"] for reg in R.synthetic_main(page)["ModbusReg"]}


def _synthetic(**changes):
    values = {**INFO["TemperaturesAndConfig"], **changes}
    return _registers({"TemperaturesAndConfig": values})


def test_synthetic_registers_from_the_real_page():
    assert _registers(SYSTEM) == {
        **STATUS_REGS,
        2101: 34.2,  # ritorno = ingresso pompa di calore
        2104: 39.1,  # mandata = uscita pompa di calore
        2105: -7.1,
        2106: 91.3,
    }


def test_page_without_measured_values():
    assert _registers(INFO) == STATUS_REGS


def test_missing_measured_values_are_left_out():
    page = {**SYSTEM, "CurrentFunctionData": [{"pv_temp": "-60.0", "dv_temp": "-59.9"}]}
    assert _registers(page) == STATUS_REGS
    assert _registers({**SYSTEM, "CurrentFunctionData": []}) == STATUS_REGS


def test_working_function_only_with_known_values():
    assert _synthetic(working_function="1")[2001] == 1
    for known in (6, 7, 8):  # avvio, spegnimento remoto, protezione compressore
        assert _synthetic(working_function=known)[2001] == known
    for unknown in (9, 99, -1, None, "x"):
        assert 2001 not in _synthetic(working_function=unknown)


def test_measured_pressure():
    assert R.measured_pressure({"system_data": SYSTEM, "main": None}) == 1.1
    for page in (None, {}, INFO, {"CurrentFunctionData": []}, {"CurrentFunctionData": None}):
        assert R.measured_pressure({"system_data": page}) is None
    assert R.measured_pressure(None) is None


@pytest.mark.parametrize("missing", ["-59.9", "-60.0", -60, "", None, "nan", "x"])
def test_missing_sensor_is_left_out(missing):
    assert 2103 not in _synthetic(outside_temp=missing)


def test_real_low_temperatures_and_flags():
    assert _synthetic(outside_temp="-25.5")[2103] == -25.5
    assert _synthetic(defrost_on="1")[2011] == 1
    assert 2011 not in _synthetic(defrost_on=None)
    assert 2011 not in _synthetic(defrost_on=7)


@pytest.mark.parametrize(
    "info", [None, [], {}, {"TemperaturesAndConfig": None}, {"TemperaturesAndConfig": {}}]
)
def test_no_synthetic_page_without_data(info):
    assert R.synthetic_main(info) is None


def test_operating_hours():
    # ore e avviamenti totali (755 e 1153 sono totali, +1 al giorno; sbrinamento escluso)
    hours = {2090: 4469, 2091: 1038, 2095: 10, 2155: 755, 2156: 0, 2157: 1153}
    page = R.synthetic_main(SYSTEM, HOURS)
    regs = {reg["address"]: reg["value"] for reg in page["ModbusReg"]}
    assert regs == {**_registers(SYSTEM), **hours}
    # Anche da sole, se manca system_data
    page = R.synthetic_main(None, HOURS)
    assert {reg["address"]: reg["value"] for reg in page["ModbusReg"]} == hours


@pytest.mark.parametrize(
    "page",
    [None, [], {}, {"OperatingHours": None}, {"OperatingHours": {"compressorHeating": -1}}],
)
def test_missing_operating_hours_are_left_out(page):
    assert R.synthetic_main(SYSTEM, page) == R.synthetic_main(SYSTEM)
    assert R.synthetic_main(None, page) is None


LOOP1 = json.loads((FIXTURES / "loop1.json").read_text("utf-8"))
DHW = json.loads((FIXTURES / "dhw.json").read_text("utf-8"))
TREND = json.loads((FIXTURES / "trend_power.json").read_text("utf-8"))


def test_offsets_from_the_circuit_pages():
    page = R.synthetic_main(None, None, {"loop1": LOOP1, "loop2": None, "dhw": DHW})
    regs = {reg["address"]: reg["value"] for reg in page["ModbusReg"]}
    assert regs == {2047: -0.5, 2048: 0.5, 2030: -5, 2031: 6, 2042: 2, 2026: 2, 2160: 21.4}


@pytest.mark.parametrize("loop", [1, 2, 3, 4])
def test_each_loop_has_its_own_registers(loop):
    page = R.synthetic_main(None, None, {f"loop{loop}": LOOP1})
    eco = 2037 + 10 * loop
    assert page["ModbusReg"] == [
        {"address": eco, "value": -0.5},
        {"address": eco + 1, "value": 0.5},
        {"address": 2159 + loop, "value": 21.4},
        {"address": 2032 + 10 * loop, "value": 2},
    ]


@pytest.mark.parametrize(
    "page",
    [
        None,
        [],
        {},
        {"result": "failure"},
        {"HeatingCircleData": None},
        {"HeatingCircleData": {"circle_eco_offset": None, "circle_comfort_offset": "x"}},
    ],
)
def test_missing_offsets_are_left_out(page):
    assert R.synthetic_main(None, None, {"loop1": page, "dhw": page}) is None
    assert R.synthetic_main(None, None, None) is None


def _trend(x, v29):
    return {"result": "success", "trend_data": {"type": "hour", "x": x, "V29": v29}}


def test_power_is_the_last_point_that_is_not_null():
    assert R.synthetic_power(TREND, 2220) == 2394
    assert R.synthetic_power(_trend([2100, 2156, 2216], [2487, 2400, None]), 2220) == 2400
    assert R.synthetic_power(_trend([2216], [0]), 2220) == 0
    page = R.synthetic_main(None, power=2394.0)
    assert page == {"ModbusReg": [{"address": 2129, "value": 2394.0}]}


def test_power_must_be_recent():
    assert R.synthetic_power(TREND, 2216 + 600) == 2394
    assert R.synthetic_power(TREND, 2216 + 601) is None
    # Appena iniziata un'altra ora: il punto è di quella prima
    assert R.synthetic_power(TREND, 60) is None
    # L'orologio del cloud può essere poco avanti
    assert R.synthetic_power(TREND, 2200) == 2394


@pytest.mark.parametrize(
    "page",
    [
        None,
        [],
        {},
        {"result": "failure"},
        {"trend_data": None},
        {"trend_data": []},
        {"trend_data": {"x": [2216]}},
        {"trend_data": {"x": None, "V29": [2394]}},
        _trend([], []),
        _trend([2216], [None]),
        _trend([2216], [-1]),
        _trend([2216], ["x"]),
        _trend([2216], [float("nan")]),
        _trend([None], [2394]),
    ],
)
def test_no_power_without_valid_data(page):
    assert R.synthetic_power(page, 2220) is None


@pytest.mark.parametrize("mode", [None, "x", -1, 99, 1.5e9])
def test_invalid_circuit_mode_is_left_out(mode):
    page = {"HeatingCircleData": {"circle_mode": mode}}
    assert R.synthetic_main(None, None, {"loop1": page}) is None


def test_circuit_mode_registers_match_the_write_path():
    page = R.synthetic_main(None, None, {k: LOOP1 for k in ("loop1", "loop2", "loop3", "loop4", "dhw")})
    modes = {reg["address"]: reg["value"] for reg in page["ModbusReg"] if reg["value"] == 2 and reg["address"] in (2042, 2052, 2062, 2072, 2026)}
    assert set(modes) == {2042, 2052, 2062, 2072, 2026}


# Serie reali della richiesta Tendenze del 24/12 (D90 riscaldamento, D24 sbrinamento)
D90 = {"ts": [1798101416], "ev": [0], "last": [1798091789, 1], "next": [None, None]}
D24 = {"ts": [], "ev": [], "last": [1797878392, 0], "next": [None, None]}


def _digital(**series):
    return {"trend_data": series}


def test_trend_state_uses_the_last_event_then_the_previous_state():
    page = _digital(D90=D90, D24=D24)
    assert R.trend_state(page, "D90") == 0  # l'evento dell'ora vince su last = 1
    assert R.trend_state(page, "D24") == 0
    assert R.trend_state(_digital(D90={**D90, "ts": [], "ev": []}), "D90") == 1
    two = {**D90, "ts": [1798101416, 1798101000], "ev": [0, 1]}
    assert R.trend_state(_digital(D90=two), "D90") == 0


@pytest.mark.parametrize(
    "series",
    [
        None,
        [],
        {},
        {"last": [None, None]},
        {"last": [1797878392]},
        {"last": [1797878392, 7]},
        {"ts": [1798101416], "ev": [], "last": [1797878392, 1]},
        {"ts": [None], "ev": [1], "last": [1797878392, 1]},
        {"ts": [1798101416], "ev": [None], "last": [1797878392, 1]},
    ],
)
def test_invalid_trend_state(series):
    assert R.trend_state(_digital(D8=series), "D8") is None
    assert R.synthetic_main(None, trend_page=_digital(D8=series)) is None


def test_trend_states_become_registers():
    page = R.synthetic_main(None, trend_page=_digital(D8=D24, D70=D90, D0=D90, D25=D90))
    assert page == {
        "ModbusReg": [{"address": 2002, "value": 0}, {"address": 2003, "value": 0}]
    }


def test_thermostat_temperature_of_a_loop_without_thermostat_is_left_out():
    def loop(value):
        return {"HeatingCircleData": {"circle_termo_temp": value}}

    circuits = {"loop1": loop("21.4"), "loop2": loop("0.0"), "loop3": loop("-60.0")}
    page = R.synthetic_main(None, circuits=circuits)
    assert page == {"ModbusReg": [{"address": 2160, "value": 21.4}]}
