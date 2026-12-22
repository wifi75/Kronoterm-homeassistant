import json
import pathlib

BASE = pathlib.Path(__file__).resolve().parent.parent / "custom_components" / "kronoterm"


def _texts(node):
    if isinstance(node, dict):
        for value in node.values():
            yield from _texts(value)
    elif isinstance(node, str):
        yield node


def test_service_texts_have_no_icu_braces():
    # Il frontend legge le traduzioni come messaggi ICU: "{...}" le rompe.
    for name in ("strings.json", "translations/en.json", "translations/it.json"):
        services = json.loads((BASE / name).read_text(encoding="utf-8"))["services"]
        for text in _texts(services):
            assert "{" not in text and "}" not in text, f"{name}: {text}"


def _it_entity_names() -> dict[str, list[str]]:
    import collections
    import json
    import pathlib

    path = pathlib.Path(__file__).resolve().parent.parent / "custom_components/kronoterm/translations/it.json"
    entity = json.loads(path.read_text(encoding="utf-8"))["entity"]
    names = collections.defaultdict(list)
    for platform, items in entity.items():
        for key, value in items.items():
            names[value["name"]].append(f"{platform}.{key}")
    return names


def test_italian_entity_names_are_unique():
    duplicates = {n: k for n, k in _it_entity_names().items() if len(k) > 1}
    assert not duplicates, duplicates


def test_italian_entity_names_have_no_technical_prefixes():
    for name in _it_entity_names():
        assert not name.startswith(("ON/OFF", "SET ·", "TEMP ·")), name


def test_card_version_matches_manifest():
    import json
    import pathlib
    import re

    root = pathlib.Path(__file__).resolve().parent.parent / "custom_components/kronoterm"
    version = json.loads((root / "manifest.json").read_text(encoding="utf-8"))["version"]
    js = (root / "frontend/kronoterm-schedule-card.js").read_text(encoding="utf-8")
    match = re.search(r'const CARD_VERSION = "([^"]+)";', js)
    assert match and match.group(1) == version
