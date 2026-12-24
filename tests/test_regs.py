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
    assert _synthetic(working_function=7)[2001] == 7
    for unknown in (6, 8, 99, -1, None, "x"):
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
