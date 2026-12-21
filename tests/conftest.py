"""Carica schedule.py per percorso: il pacchetto kronoterm importa Home Assistant."""

import importlib.util
import json
import pathlib
import sys

import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
MODULE_PATH = ROOT / "custom_components" / "kronoterm" / "schedule.py"
FIXTURES = pathlib.Path(__file__).resolve().parent / "fixtures"

_spec = importlib.util.spec_from_file_location("kronoterm_schedule", MODULE_PATH)
_module = importlib.util.module_from_spec(_spec)
sys.modules["kronoterm_schedule"] = _module
_spec.loader.exec_module(_module)


@pytest.fixture
def load_fixture():
    def _load(name: str) -> dict:
        return json.loads((FIXTURES / name).read_text(encoding="utf-8"))

    return _load
