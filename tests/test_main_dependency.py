"""Entità cloud e pagina main: cosa arriva da altre pagine e cosa no.

Le proprietà delle entità sono estratte dal sorgente: Home Assistant non serve.
"""

import ast
import importlib.util
import json
import logging
import pathlib
import re
import types

ROOT = pathlib.Path(__file__).resolve().parent.parent
COMPONENT = ROOT / "custom_components/kronoterm"
FIXTURES = pathlib.Path(__file__).parent / "fixtures"


def _load(name):
    spec = importlib.util.spec_from_file_location(f"kt_{name}", COMPONENT / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _fixture(name):
    return json.loads((FIXTURES / f"{name}.json").read_text("utf-8"))


C, R = _load("const"), _load("regs")
SETTINGS = _fixture("main_settings")


def _property(file, class_name, name, data):
    """Valore di una proprietà di un'entità cloud con questi dati."""
    tree = ast.parse((COMPONENT / file).read_text("utf-8"))
    cls = next(n for n in tree.body if getattr(n, "name", None) == class_name)
    method = next(n for n in cls.body if getattr(n, "name", None) == name)
    method.decorator_list, method.returns = [], None
    scope = {
        "MAIN_MODE_OPTIONS": C.MAIN_MODE_OPTIONS,
        "main_modbus_regs": R.main_modbus_regs,
        "_LOGGER": logging.getLogger(__name__),
    }
    exec(compile(ast.Module([method], []), file, "exec"), scope)
    entity = types.SimpleNamespace(
        _is_modbus=False, coordinator=types.SimpleNamespace(data=data)
    )
    return scope[name](entity)


def test_advanced_settings_do_not_need_the_main_page():
    data = {"main": None, "main_settings": SETTINGS}
    offset = ("number.py", "KronotermMainOffsetNumber", "native_value")
    mode = ("select.py", "KronotermOperationalModeSelect", "current_option")
    assert _property(*offset, data) == -1.0
    assert _property(*mode, data) == "auto"
    missing = {"main": None, "main_settings": None}
    assert _property(*offset, missing) is None
    assert _property(*mode, missing) is None


def test_pressure_setting_is_not_shown_as_measured_pressure():
    assert SETTINGS["AdvancedSettings"]["heating_system_pressure"] == 0.5
    data = {"main_settings": SETTINGS, "system_data": _fixture("system_data")}
    assert R.measured_pressure(data) == 1.1
    assert R.measured_pressure({"main_settings": SETTINGS}) is None


# Registri letti da entità cloud che nessuna pagina disponibile fornisce con
# certezza. Un registro nuovo va messo qui oppure ricavato in regs.py.
NOT_RECOVERABLE = {
    # sensori
    2107, 2158, 2327, 2329, 2362, 2364, 2371, 2372,
    # 2325 è l'impostazione: la pressione misurata non passa dai registri
    2325,
    # sensori a elenco
    2006, 2007,
    # sensori binari
    2028, 2038, 2088,
    # offset di pompa di calore e piscina
    2040, 2041, 2086, 2087,
}  # fmt: skip


def test_every_cloud_register_is_classified():
    used = {d.address for d in C.SENSOR_DEFINITIONS + C.ENUM_SENSOR_DEFINITIONS}
    for file, pattern in (
        ("binary_sensor.py", r"^\s+BinarySensorConfig\((\d{4}),"),
        ("number.py", r'^\s+OffsetConfig\("\w+", \d+, (\d{4}),'),
    ):
        found = re.findall(pattern, (COMPONENT / file).read_text("utf-8"), re.M)
        assert found
        used |= {int(address) for address in found}

    circuits = {f"loop{i}": _fixture("loop1") for i in range(1, 5)}
    page = R.synthetic_main(
        _fixture("system_data"),
        _fixture("operating_hours"),
        {**circuits, "dhw": _fixture("dhw")},
        R.synthetic_power(_fixture("trend_power"), 2220),
        {"trend_data": {"D8": {"last": [1, 0]}, "D70": {"last": [1, 0]}}},
    )
    recovered = {reg["address"] for reg in page["ModbusReg"]}
    assert not recovered & NOT_RECOVERABLE
    # The circuit modes (climate entities) are not in the sensor/offset lists.
    modes = {2026, 2042, 2052, 2062, 2072}
    assert modes <= recovered
    assert used == (recovered - modes) | NOT_RECOVERABLE
