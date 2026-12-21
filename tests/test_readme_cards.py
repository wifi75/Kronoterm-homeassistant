"""Controlla che le schede YAML del README siano valide e producano la tabella attesa."""

import ast
import pathlib
import re

import jinja2
import yaml

README = pathlib.Path(__file__).resolve().parent.parent / "README.md"
SENSOR_IDS = {
    "floor": "sensor.pompa_di_calore_kronoterm_orario_riscaldamento_pavimento",
    "dhw": "sensor.pompa_di_calore_kronoterm_orario_acqua_calda_sanitaria",
}


def _section() -> str:
    text = README.read_text(encoding="utf-8")
    match = re.search(r"^## Orari.*?(?=^## |\Z)", text, re.S | re.M)
    assert match, "sezione '## Orari' mancante nel README"
    return match.group(0)


def _blocks() -> list[str]:
    return re.findall(r"```yaml\n(.*?)```", _section(), re.S)


def test_readme_yaml_blocks_parse_and_are_safe():
    blocks = _blocks()
    assert len(blocks) >= 4
    for block in blocks:
        yaml.safe_load(block)
        assert block.count("{{") == block.count("}}")
        assert block.count("{%") == block.count("%}")
        low = block.lower()
        assert "password" not in low and "cookie" not in low and "@" not in block


def test_two_scripts_and_two_cards_per_circuit():
    blocks = _blocks()
    scripts = [b for b in blocks if "sequence:" in b]
    cards = [yaml.safe_load(b) for b in blocks if "type: vertical-stack" in b]
    assert len(scripts) == 2
    assert len(cards) == 2
    assert any("circuit: floor" in b for b in scripts)
    assert any("circuit: dhw" in b for b in scripts)


def _markdown_template(circuit: str) -> str:
    for block in _blocks():
        if "type: vertical-stack" in block and SENSOR_IDS[circuit] in block:
            card = yaml.safe_load(block)
            return next(c["content"] for c in card["cards"] if c["type"] == "markdown")
    raise AssertionError(f"scheda {circuit} non trovata")


def test_markdown_card_renders_week_table():
    schedule = {
        "monday": [{"start": "12:00", "end": "18:00", "mode": "comfort"},
                   {"start": "20:00", "end": "23:00", "mode": "eco"}],
        "tuesday": [], "wednesday": [], "thursday": [], "friday": [],
        "saturday": [], "sunday": [{"start": "05:30", "end": "16:30", "mode": "normal"}],
    }
    for circuit in SENSOR_IDS:
        out = jinja2.Template(_markdown_template(circuit)).render(
            state_attr=lambda entity, attr: schedule if attr == "schedule" else None
        )
        assert "| **Lun** |" in out
        assert "12:00–18:00" in out and "20:00–23:00" in out
        assert "05:30–16:30" in out
        assert out.count("\n|") >= 8  # intestazione, separatore, 7 giorni


def test_script_slots_template_builds_service_data():
    for block in _blocks():
        if "sequence:" not in block:
            continue
        script = next(iter(yaml.safe_load(block).values()))
        data = script["sequence"][0]["data"]
        template = jinja2.Template(data["slots"])
        rendered = template.render(
            spegni_tutto=False,
            inizio_1="12:00:00", fine_1="18:00:00", livello_1="comfort",
            fascia_2_attiva=True,
            inizio_2="20:00:00", fine_2="00:00:00", livello_2="eco",
        )
        assert ast.literal_eval(rendered.strip()) == [
            {"start": "12:00", "end": "18:00", "mode": "comfort"},
            {"start": "20:00", "end": "24:00", "mode": "eco"},
        ]
        off = template.render(spegni_tutto=True, inizio_1="12:00:00",
                              fine_1="18:00:00", livello_1="comfort",
                              fascia_2_attiva=False)
        assert ast.literal_eval(off.strip()) == []
