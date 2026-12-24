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


INFO = json.loads(
    (pathlib.Path(__file__).parent / "fixtures/info_base.json").read_text("utf-8")
)


def _synthetic(**changes):
    values = {**INFO["TemperaturesAndConfig"], **changes}
    page = R.synthetic_main({"TemperaturesAndConfig": values})
    return {reg["address"]: reg["value"] for reg in page["ModbusReg"]}


def test_synthetic_registers_from_the_real_page():
    assert _synthetic() == {
        2103: 4.5,
        2004: 0,
        2011: 0,
        2045: 1,
        2055: 0,
        2065: 0,
        2075: 0,
    }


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
