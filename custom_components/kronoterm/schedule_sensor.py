"""Sensori della fascia oraria attuale (pavimento e acqua calda, solo Cloud)."""

from __future__ import annotations

from typing import Any, Dict

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.core import callback
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.update_coordinator import CoordinatorEntity
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .schedule import MODE_KEYS, ScheduleError, mode_at, mode_key, week_attribute

_ICONS = {"floor": "mdi:heating-coil", "dhw": "mdi:water-boiler"}


class KronotermScheduleSensor(CoordinatorEntity, SensorEntity):
    """Livello attuale (off/normal/eco/comfort) e settimana intera negli attributi."""

    _attr_has_entity_name = True
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = list(MODE_KEYS.values())

    def __init__(
        self, coordinator, circuit: str, device_info: Dict[str, Any]
    ) -> None:
        super().__init__(coordinator)
        self._circuit = circuit
        self._device_info = device_info
        self._attr_translation_key = f"schedule_{circuit}"
        self._attr_icon = _ICONS.get(circuit)
        self._attr_unique_id = (
            f"{coordinator.config_entry.entry_id}_{DOMAIN}_schedule_{circuit}"
        )

    @property
    def device_info(self) -> Dict[str, Any]:
        return self._device_info

    @property
    def _week(self) -> dict:
        return self.coordinator.schedules.get(self._circuit, {})

    @property
    def available(self) -> bool:
        return bool(super().available and len(self._week) == 7)

    @property
    def native_value(self) -> str | None:
        now = dt_util.now()
        day = self._week.get(now.weekday())
        if not day:
            return None
        try:
            return mode_key(mode_at(day, now.hour * 60 + now.minute))
        except ScheduleError:
            return None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"schedule": week_attribute(self._week)}

    async def async_update(self) -> None:
        """homeassistant.update_entity: rilegge subito gli orari del circuito."""
        if self.enabled:
            await self.coordinator.async_refresh_schedules((self._circuit,))

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        # Le fasce cambiano ai quarti d'ora: aggiorna lo stato senza nuove richieste.
        self.async_on_remove(
            async_track_time_change(
                self.hass, self._handle_quarter, minute=(0, 15, 30, 45), second=1
            )
        )

    @callback
    def _handle_quarter(self, _now) -> None:
        self.async_write_ha_state()
