"""The measured pressure is kept for a few hours when the cloud stops publishing it."""

import ast
import importlib.util
import sys
import time
import types
from pathlib import Path

COMPONENT = Path(__file__).parent.parent / "custom_components/kronoterm"
_spec = importlib.util.spec_from_file_location("kt_regs_p", COMPONENT / "regs.py")
R = importlib.util.module_from_spec(_spec)
sys.modules["kt_regs_p"] = R
_spec.loader.exec_module(R)


def _sensor_class():
    tree = ast.parse((COMPONENT / "sensor.py").read_text("utf-8"))
    cls = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == "KronotermCloudPressureSensor")
    cls.bases = []
    ns = {"Any": object, "Optional": __import__("typing").Optional, "time": time, "measured_pressure": R.measured_pressure}
    ns["super"] = super
    # the base __init__ is not needed: build the object without it
    body = [n for n in cls.body if not (isinstance(n, ast.FunctionDef) and n.name == "__init__")]
    cls.body = body
    exec(compile(ast.Module([cls], []), "sensor", "exec"), ns)
    return ns["KronotermCloudPressureSensor"]


def _new(data):
    sensor = _sensor_class()()
    sensor._last_pressure, sensor._last_pressure_at = None, 0.0
    sensor.coordinator = types.SimpleNamespace(data=data)
    return sensor


PAGE = {"system_data": {"CurrentFunctionData": [{"heating_system_pressure": "1.1"}]}}


def test_measured_value_is_used_and_remembered():
    sensor = _new(PAGE)
    assert sensor._get_modbus_value() == 1.1
    sensor.coordinator.data = {"system_data": {"CurrentFunctionData": [{}]}}
    assert sensor._get_modbus_value() == 1.1


def test_memory_expires():
    sensor = _new(PAGE)
    sensor._get_modbus_value()
    sensor.coordinator.data = {}
    sensor._last_pressure_at -= sensor.KEEP_SECONDS + 1
    assert sensor._get_modbus_value() is None


def test_setting_register_is_never_the_measure():
    sensor = _new({"main": {"ModbusReg": [{"address": 2325, "value": 0.5}]}})
    assert sensor._get_modbus_value() is None
