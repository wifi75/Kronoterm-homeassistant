"""Guide delle schede e blueprint: ordine, collegamenti ed esempi YAML validi."""

import pathlib
import re

import pytest
import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
LANGUAGES = ("en", "it", "de", "sl", "fr", "es")
GUIDES = [ROOT / f"docs/cards/README.{language}.md" for language in LANGUAGES]
READMES = [ROOT / "README.md", ROOT / "README.it.md"]
BLUEPRINT = ROOT / "blueprints/automation/kronoterm/compressor_alerts.yaml"
CARD = ROOT / "custom_components/kronoterm/frontend/kronoterm-schedule-card.js"
ORDER = [
    ("base", None),
    ("system", None),
    ("control", "floor"),
    ("control", "dhw"),
    ("shortcuts", None),
    ("schedule", "floor"),
    ("schedule", "dhw"),
    ("compressor", None),
]


def _cards(text):
    blocks = [yaml.safe_load(b) for b in re.findall(r"```yaml\n(.*?)```", text, re.S)]
    return [b for b in blocks if isinstance(b, dict) and "type" in b]


def _anchors(text):
    """Come GitHub: minuscole, via la punteggiatura, spazi in trattini."""
    text = re.sub(r"```.*?```", "", text, flags=re.S)
    titles = re.findall(r"^#+ (.+)$", text, re.M)
    return {re.sub(r"[^\w\- ]", "", t.strip().lower()).replace(" ", "-") for t in titles}


@pytest.mark.parametrize("guide", GUIDES, ids=lambda p: p.name)
def test_guide_follows_the_dashboard_order(guide):
    text = guide.read_text("utf-8")
    cards = _cards(text)
    # Prima gli esempi della dashboard, poi un esempio per capitolo
    assert len(cards) == 16
    expected = [(f"custom:kronoterm-{name}-card", circuit) for name, circuit in ORDER]
    assert [(c["type"], c.get("circuit")) for c in cards[:8]] == expected
    assert [(c["type"], c.get("circuit")) for c in cards[8:]] == expected
    assert re.findall(r"^## (\d)\. ", text, re.M) == list("12345678")
    source = CARD.read_text("utf-8")
    for card in cards:
        assert f'customElements.define("{card["type"].removeprefix("custom:")}"' in source
        for option in set(card) - {"type"}:
            assert f"config.{option}" in source


@pytest.mark.parametrize("page", [*GUIDES, *READMES], ids=lambda p: p.name)
def test_links_and_images_exist(page):
    text = page.read_text("utf-8")
    links = re.findall(r"\]\(([^)\s]+)\)", text) + re.findall(r'src="([^"]+)"', text)
    for link in links:
        if link.startswith("http"):
            continue
        path, _, anchor = link.partition("#")
        target = (page.parent / path).resolve() if path else page
        assert target.exists(), link
        if anchor:
            assert anchor in _anchors(target.read_text("utf-8")), link


@pytest.mark.parametrize("page", [*GUIDES, *READMES], ids=lambda p: p.name)
def test_images_are_light(page):
    """Ogni immagine citata esiste e non pesa troppo: 400 KB, 1,5 MB per le animazioni WebP."""
    images = re.findall(r'(?:!\[[^\]]*\]\(|src=")([^)"\s]+)', page.read_text("utf-8"))
    local = {(page.parent / link).resolve() for link in images if not link.startswith("http")}
    assert local
    for image in local:
        assert image.is_file(), image
        assert image.stat().st_size < (1_500_000 if image.suffix == ".webp" else 400_000), image


@pytest.mark.parametrize("guide", GUIDES, ids=lambda p: p.name)
def test_base_chapter_shows_the_gallery_and_the_sensors(guide):
    chapter = re.search(r"^## 1\. .*?(?=^## 2\. )", guide.read_text("utf-8"), re.M | re.S)[0]
    for option in ("solar_panels", "pv_entity", "outdoor_temp_entity", "power_entity", "consumption_chart", "chart_style"):
        assert f"`{option}`" in chapter, option
    shown = set(re.findall(r'src="\.\./images/base/([^"]+)"', chapter))
    assert shown == {image.name for image in (ROOT / "docs/images/base").iterdir()}


@pytest.mark.parametrize("page", [*GUIDES, *READMES], ids=lambda p: p.name)
def test_table_lists_every_registered_card(page):
    """Ogni scheda registrata ha la sua riga: anteprima, nome esatto e tipo, nell'ordine dei capitoli."""
    source = CARD.read_text("utf-8")
    registered = re.findall(r'window\.customCards\.\w+\(\{\s*type: "([^"]+)",\s*name: "([^"]+)"', source)
    assert len(registered) == source.count("window.customCards.push(") + source.count("window.customCards.unshift(") == 6
    rows = re.findall(
        r'^\| <img src="[^"]*/images/cards/thumb-[\w-]+\.png"[^>]*> \| \*\*\[([^\]]+)\]\([^)]*#[^)]+\)\*\* \| `custom:([\w-]+)`(.*)$',
        page.read_text("utf-8"),
        re.M,
    )
    assert sorted((card, name) for name, card, _ in rows) == sorted(registered)
    assert [card for _, card, _ in rows] == list(dict.fromkeys(f"kronoterm-{name}-card" for name, _ in ORDER))
    for _, card, rest in rows:
        needs_circuit = card in ("kronoterm-control-card", "kronoterm-schedule-card")
        assert ("`circuit: floor`" in rest and "`circuit: dhw`" in rest) == needs_circuit


def test_readmes_start_with_the_language_bar():
    for page, other in zip(READMES, reversed(READMES), strict=True):
        bar = page.read_text("utf-8").split("\n")[2]
        links = re.findall(r"\]\(([^)]+)\)", bar)
        assert links == [other.name, *(f"docs/cards/README.{language}.md" for language in LANGUAGES[2:])]


@pytest.mark.parametrize("guide", GUIDES, ids=lambda p: p.name)
def test_guides_start_with_the_language_bar(guide):
    """Ogni guida porta a tutte le altre, nello stesso ordine; la propria lingua è in grassetto, senza collegamento."""
    entries = guide.read_text("utf-8").split("\n")[2].split(" · ")
    assert len(entries) == len(GUIDES)
    for entry, other in zip(entries, GUIDES, strict=True):
        assert re.fullmatch(r"\*\*\w+\*\*" if other == guide else rf"\[\w+\]\({re.escape(other.name)}\)", entry), entry


def test_readmes_have_the_same_structure():
    """Stessi titoli (per livello), stessi blocchi di codice e stesse immagini, così le due lingue restano allineate."""
    english, italian = (page.read_text("utf-8") for page in READMES)
    code = r"```.*?```"
    assert re.findall(code, english, re.S) == re.findall(code, italian, re.S)
    for pattern in (r"^(#+) ", r'(?:!\[[^\]]*\]\(|src=")([^)"]+)'):
        found = [re.findall(pattern, re.sub(code, "", text, flags=re.S), re.M) for text in (english, italian)]
        assert found[0] == found[1]


class _Loader(yaml.SafeLoader):
    pass


_Loader.add_constructor("!input", lambda loader, node: ("input", node.value))


def test_blueprint_inputs_and_wait():
    blueprint = yaml.load(BLUEPRINT.read_text("utf-8"), _Loader)  # noqa: S506
    head = blueprint["blueprint"]
    assert head["domain"] == "automation"
    assert head["source_url"].endswith(str(BLUEPRINT.relative_to(ROOT)))
    used = set(re.findall(r"!input (\w+)", BLUEPRINT.read_text("utf-8")))
    assert used == set(head["input"])
    assert head["input"]["minutes"]["default"] == head["input"]["minutes"]["selector"]["number"]["min"] == 10
    trigger = blueprint["triggers"][0]
    assert trigger["to"] == "on" and trigger["entity_id"] == ("input", "alerts")
    assert blueprint["actions"][0]["action"] == ("input", "notify_service")


def test_blueprint_is_accepted_by_home_assistant():
    pytest.importorskip("homeassistant")
    from homeassistant.components.automation.config import AUTOMATION_BLUEPRINT_SCHEMA
    from homeassistant.components.blueprint.models import Blueprint
    from homeassistant.util.yaml import load_yaml_dict

    blueprint = Blueprint(
        load_yaml_dict(str(BLUEPRINT)),
        expected_domain="automation",
        path=BLUEPRINT.name,
        schema=AUTOMATION_BLUEPRINT_SCHEMA,
    )
    assert blueprint.validate() is None
