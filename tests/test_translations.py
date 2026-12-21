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
