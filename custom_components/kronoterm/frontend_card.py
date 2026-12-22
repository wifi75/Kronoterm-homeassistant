"""Serve the Kronoterm schedule card and load it on every dashboard."""
from __future__ import annotations

import json
import logging
from pathlib import Path

from homeassistant.components import frontend
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

CARD_URL_BASE = "/kronoterm_static"
CARD_FILE = "kronoterm-schedule-card.js"


def _read_version() -> str:
    manifest = Path(__file__).parent / "manifest.json"
    return json.loads(manifest.read_text(encoding="utf-8")).get("version", "0")


async def async_register_card(hass: HomeAssistant) -> None:
    """Expose the card JavaScript file and add it to the frontend."""
    if hass.data.get(f"{DOMAIN}_card_registered"):
        return
    path = Path(__file__).parent / "frontend"
    version = await hass.async_add_executor_job(_read_version)
    try:
        await hass.http.async_register_static_paths(
            [StaticPathConfig(CARD_URL_BASE, str(path), False)]
        )
        frontend.add_extra_js_url(hass, f"{CARD_URL_BASE}/{CARD_FILE}?v={version}")
    except Exception as err:  # noqa: BLE001 - the card is optional, never block setup
        _LOGGER.warning("Could not register the Kronoterm schedule card: %s", err)
        return
    hass.data[f"{DOMAIN}_card_registered"] = True
