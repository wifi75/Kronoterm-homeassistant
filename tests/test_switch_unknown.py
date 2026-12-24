"""A switch whose field the cloud does not publish is unknown, not off."""

import ast
from pathlib import Path

SOURCE = (Path(__file__).parent.parent / "custom_components/kronoterm/switch.py").read_text("utf-8")


def _load():
    tree = ast.parse(SOURCE)
    node = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "_get_shortcuts_value")
    ns = {"Optional": __import__("typing").Optional, "Dict": dict, "Any": object,
          "main_page": lambda data: data.get("main") or {}}
    exec(compile(ast.Module([node], []), "switch", "exec"), ns)
    return ns["_get_shortcuts_value"]


def test_missing_field_is_unknown():
    get = _load()
    assert get({"shortcuts": {"ShortcutsData": {}}}, "antilegionella") is None
    assert get({}, "antilegionella") is None
    assert get(None, "antilegionella") is None


def test_published_values_are_on_or_off():
    get = _load()
    assert get({"shortcuts": {"ShortcutsData": {"antilegionella": 1}}}, "antilegionella") is True
    assert get({"shortcuts": {"ShortcutsData": {"antilegionella": 0}}}, "antilegionella") is False
    assert get({"shortcuts": {"ShortcutsData": {"antilegionella": "1"}}}, "antilegionella") is True
