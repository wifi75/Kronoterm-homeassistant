"""Letture sicure dei dati cloud: una pagina non riuscita vale None."""

import importlib.util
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
