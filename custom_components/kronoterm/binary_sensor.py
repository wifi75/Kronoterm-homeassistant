import logging
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass,
    BinarySensorEntity,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity import EntityCategory
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import (
    CoordinatorEntity,
    DataUpdateCoordinator,
)

from .entities import KronotermBinarySensor
from .cloud_data import BINARY_SENSORS, CloudValue, is_published, read
from .const import DOMAIN
from .coordinator import KronotermMainCoordinator
from .grouping import apply_grouping
from .regs import main_modbus_regs

_LOGGER = logging.getLogger(__name__)


@dataclass
class BinarySensorConfig:
    """Configuration for a Kronoterm binary sensor."""
    address: int
    name_key: str  # Translation key
    bit: Optional[int] = None
    icon: Optional[str] = None
    install_flag: Optional[str] = None # Coordinator attribute to check, if applicable


BINARY_SENSOR_DEFINITIONS: List[BinarySensorConfig] = [
    # Circulation Pumps
    BinarySensorConfig(2038, "main_pump_status", icon="mdi:pump"),
    BinarySensorConfig(2045, "circulation_loop_1", icon="mdi:pump", install_flag="loop1_installed"),
    BinarySensorConfig(2055, "circulation_loop_2", icon="mdi:pump", install_flag="loop2_installed"),
    BinarySensorConfig(2065, "circulation_loop_3", icon="mdi:pump", install_flag="loop3_installed"),
    BinarySensorConfig(2075, "circulation_loop_4", icon="mdi:pump", install_flag="loop4_installed"),
    # Register 2028 bitmask - two separate sensors (MA_2028 in manual)
    BinarySensorConfig(2028, "circulation_pump", bit=0, icon="mdi:pump"),  # Bit 0: Status cirkulacijske črpalke
    BinarySensorConfig(2028, "dhw_circulation_pump", bit=1, icon="mdi:pump"),  # Bit 1: Status obtočne črpalke za sanitarno vodo

    # System status
    BinarySensorConfig(2011, "defrost_status", icon="mdi:snowflake-melt"),
    
    # Heat sources (on/off status sensors - separate from control switches)
    BinarySensorConfig(2003, "reserve_source_status", icon="mdi:heating-coil"),  # Internal electric heater
    BinarySensorConfig(2004, "alternative_source_status", icon="mdi:solar-power"),  # Renewable/manual (solar, wood)
    BinarySensorConfig(2088, "alternative_source_pump", icon="mdi:pump"),  # Alternative source circulation pump
    
    # Other flags
    BinarySensorConfig(2002, "additional_source", bit=0, icon="mdi:gas-burner"),  # External backup boiler
    
    # Example: Add thermostat flags if needed
    # BinarySensorConfig(LOOP1_THERMOSTAT_FLAG_ADDR, "thermostat_loop_1", icon="mdi:thermostat", install_flag="loop1_installed"),
    # BinarySensorConfig(LOOP2_THERMOSTAT_FLAG_ADDR, "thermostat_loop_2", icon="mdi:thermostat", install_flag="loop2_installed"),
    # BinarySensorConfig(LOOP3_THERMOSTAT_FLAG_ADDR, "thermostat_loop_3", icon="mdi:thermostat", install_flag="loop3_installed"),
    # BinarySensorConfig(LOOP4_THERMOSTAT_FLAG_ADDR, "thermostat_loop_4", icon="mdi:thermostat", install_flag="loop4_installed"),
]


class KronotermCloudValueBinarySensor(CoordinatorEntity, BinarySensorEntity):
    """Read-only flag of a cloud page (see cloud_data.py)."""

    _attr_has_entity_name = True

    def __init__(
        self,
        coordinator: DataUpdateCoordinator,
        device_info: Dict[str, Any],
        definition: CloudValue,
    ) -> None:
        super().__init__(coordinator)
        self._definition = definition
        self._attr_device_info = device_info
        self._attr_translation_key = definition.key
        self._attr_unique_id = (
            f"{coordinator.config_entry.entry_id}_{DOMAIN}_{definition.key}"
        )
        self._attr_icon = definition.icon
        if definition.device_class:
            self._attr_device_class = BinarySensorDeviceClass(definition.device_class)
        if definition.diagnostic:
            self._attr_entity_category = EntityCategory.DIAGNOSTIC

    @property
    def available(self) -> bool:
        return super().available and read(self._definition, self.coordinator.data)[0]

    @property
    def is_on(self) -> Optional[bool]:
        return read(self._definition, self.coordinator.data)[1]


async def async_setup_entry(
    hass: HomeAssistant, 
    config_entry: ConfigEntry, 
    async_add_entities: AddEntitiesCallback
) -> bool:
    data = hass.data.get(DOMAIN)
    if not data:
        _LOGGER.error("No data found in hass.data for domain %s", DOMAIN)
        return False

    coordinator = data.get(config_entry.entry_id)
    if not coordinator:
        _LOGGER.error("Coordinator not found in hass.data[%s]", DOMAIN)
        return False

    shared_device_info = coordinator.shared_device_info

    # Get the list of all addresses reported by the heat pump
    modbus_list = main_modbus_regs(coordinator.data)
    available_addresses = {reg.get("address") for reg in modbus_list}

    binary_sensors = []
    for config in BINARY_SENSOR_DEFINITIONS:
        
        # Check if the feature is installed, if applicable
        is_installed = True # Default to True if no flag specified
        if config.install_flag:
            is_installed = getattr(coordinator, config.install_flag, False)

        # Check if the specific Modbus address is reported by the pump
        is_available = config.address in available_addresses

        if is_installed and is_available:
            binary_sensors.append(
                KronotermBinarySensor(
                    coordinator=coordinator,
                    address=config.address,
                    name=config.name_key,  # Pass the translation key
                    device_info=shared_device_info,
                    bit=config.bit,
                    icon=config.icon
                )
            )
        else:
             _LOGGER.info(
                "Skipping entity %s: Installed=%s, Address %s Available=%s",
                config.name_key,
                is_installed,
                config.address,
                is_available,
            )

    if isinstance(coordinator, KronotermMainCoordinator):
        binary_sensors += [
            KronotermCloudValueBinarySensor(coordinator, shared_device_info, definition)
            for definition in BINARY_SENSORS
            if is_published(definition, coordinator)
        ]

    apply_grouping("binary_sensor", binary_sensors)
    async_add_entities(binary_sensors, update_before_add=False)
    return True