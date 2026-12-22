"""Applica la categoria (Configurazione/Diagnostica) alle entità appena create."""

from __future__ import annotations

from homeassistant.helpers.entity import EntityCategory

from .entity_groups import CONFIG, DIAGNOSTIC, enabled_by_default, entity_category

_CATEGORIES = {CONFIG: EntityCategory.CONFIG, DIAGNOSTIC: EntityCategory.DIAGNOSTIC}


def apply_grouping(platform: str, entities) -> None:
    """Imposta la categoria dove l'entità non ne ha già una esplicita."""
    for ent in entities:
        key = getattr(ent, "_attr_translation_key", None)
        if not key:
            continue
        if getattr(ent, "_attr_entity_category", None) is None:
            category = entity_category(platform, key)
            if category:
                ent._attr_entity_category = _CATEGORIES[category]
        if not enabled_by_default(key):
            ent._attr_entity_registry_enabled_default = False
