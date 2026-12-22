"""Servizio kronoterm.set_schedule (solo Cloud principale)."""

from __future__ import annotations

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv

from .const import DOMAIN
from .coordinator import KronotermMainCoordinator
from .schedule import (
    CIRCUITS,
    DAY_KEYS,
    MODE_KEYS,
    ScheduleError,
    fill_day,
    slots_from_service,
)

SERVICE_SET_SCHEDULE = "set_schedule"

_SLOT_SCHEMA = vol.Schema(
    {
        vol.Required("start"): cv.string,
        vol.Required("end"): cv.string,
        vol.Required("mode"): vol.In(list(MODE_KEYS.values())),
    }
)

SET_SCHEDULE_SCHEMA = vol.Schema(
    {
        vol.Required("circuit"): vol.In(list(CIRCUITS)),
        vol.Required("days"): vol.All(
            cv.ensure_list, vol.Length(min=1), [vol.In(DAY_KEYS)]
        ),
        vol.Required("slots"): vol.All(list, [_SLOT_SCHEMA]),
        vol.Optional("config_entry"): cv.string,
    }
)


def _find_coordinator(hass: HomeAssistant, entry_id: str | None):
    coordinators = {
        key: value
        for key, value in hass.data.get(DOMAIN, {}).items()
        if isinstance(value, KronotermMainCoordinator)
    }
    if entry_id:
        if entry_id not in coordinators:
            raise ServiceValidationError(
                "La voce indicata non è un Cloud Kronoterm principale"
            )
        return coordinators[entry_id]
    if len(coordinators) == 1:
        return next(iter(coordinators.values()))
    if not coordinators:
        raise ServiceValidationError(
            "Nessuna pompa di calore Cloud configurata: gli orari funzionano solo in Cloud"
        )
    raise ServiceValidationError(
        "Più account Cloud configurati: indica la voce con 'config_entry'"
    )


async def _async_set_schedule(hass: HomeAssistant, call: ServiceCall) -> None:
    coordinator = _find_coordinator(hass, call.data.get("config_entry"))
    try:
        slots = slots_from_service(call.data["slots"])
        fill_day(slots)  # controlla subito le fasce, prima di scrivere qualunque giorno
    except ScheduleError as err:
        raise ServiceValidationError(str(err)) from err

    saved: list[str] = []
    for day_key in dict.fromkeys(call.data["days"]):  # senza duplicati, in ordine
        try:
            await coordinator.async_set_schedule_day(
                call.data["circuit"], DAY_KEYS.index(day_key), slots
            )
        except HomeAssistantError as err:
            done = ", ".join(saved) if saved else "nessuno"
            raise HomeAssistantError(
                f"{err} (giorni già salvati: {done})"
            ) from err
        saved.append(day_key)


def async_register_services(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, SERVICE_SET_SCHEDULE):
        return

    async def _handler(call: ServiceCall) -> None:
        await _async_set_schedule(hass, call)

    hass.services.async_register(
        DOMAIN, SERVICE_SET_SCHEDULE, _handler, schema=SET_SCHEDULE_SCHEMA
    )
