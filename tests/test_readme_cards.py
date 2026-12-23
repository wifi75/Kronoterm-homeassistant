"""Controlla che le due schede YAML del README siano valide."""

import pathlib
import re

import yaml

README = pathlib.Path(__file__).resolve().parent.parent / "README.md"


def _blocks() -> list[dict]:
    text = README.read_text(encoding="utf-8")
    match = re.search(r"^## Orari.*?(?=^## |\Z)", text, re.S | re.M)
    assert match, "sezione '## Orari' mancante nel README"
    blocks = re.findall(r"```yaml\n(.*?)```", match.group(0), re.S)
    return [(b, yaml.safe_load(b)) for b in blocks]


def test_one_card_per_circuit():
    cards = [d for _, d in _blocks() if isinstance(d, dict) and d.get("type") == "custom:kronoterm-schedule-card"]
    assert sorted(c["circuit"] for c in cards) == ["dhw", "floor"]
    for card in cards:
        assert "entity" not in card or card["entity"].startswith("sensor.")


def test_blocks_have_no_secrets():
    for raw, _ in _blocks():
        low = raw.lower()
        assert "password" not in low and "cookie" not in low and "@" not in raw
