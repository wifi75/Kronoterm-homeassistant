import logging
import time
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_create_clientsession
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store
from homeassistant.exceptions import ConfigEntryAuthFailed, ConfigEntryNotReady
from .const import DOMAIN, LOGIN_COOLDOWN, TREND_STORAGE_KEY, TREND_STORAGE_VERSION
from .coordinator import KronotermMainCoordinator, KronotermDHWCoordinator
from .modbus_coordinator import ModbusCoordinator
from .config_flow_modbus import CONNECTION_TYPE_MODBUS
from .entity_migration import async_migrate_entity_registry
from .services import async_register_services
from .frontend_card import async_register_card

_LOGGER = logging.getLogger(__name__)

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

PLATFORMS = [
    "sensor",
    "binary_sensor",
    "switch",
    "climate",
    "select",
    "number",
    "button",
    "text",
]


async def _async_modbus_options_updated(
    hass: HomeAssistant, entry: ConfigEntry
) -> None:
    """Apply changed options to a running Modbus entry (never used by the Cloud)."""
    coordinator = hass.data.get(DOMAIN, {}).get(entry.entry_id)
    if isinstance(coordinator, ModbusCoordinator):
        await coordinator.async_apply_options()


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Set up the Kronoterm component."""
    # This integration is configured via config entries, so setup here is minimal.
    # Returning True signals HA that the component is async-safe to load.
    async_register_services(hass)
    await async_register_card(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up the Kronoterm integration from a config entry."""
    hass.data.setdefault(DOMAIN, {})

    # Check connection type and create appropriate coordinator
    connection_type = entry.data.get("connection_type", "cloud")
    system_type = entry.data.get("system_type", "cloud")

    if connection_type == CONNECTION_TYPE_MODBUS:
        _LOGGER.info("Setting up Kronoterm with Modbus TCP connection")
        coordinator = ModbusCoordinator(hass, entry)
    else:
        # Kronoterm authentication uses PHP session cookies. Every config entry
        # therefore needs its own cookie jar or a second account overwrites the first.
        session = async_create_clientsession(hass)
        if system_type == "dhw":
            _LOGGER.info("Setting up Kronoterm DHW (Water Cloud) connection")
            coordinator = KronotermDHWCoordinator(hass, session, entry)
        else:
            _LOGGER.info("Setting up Kronoterm with Cloud API connection")
            coordinator = KronotermMainCoordinator(hass, session, entry)

    cooldown = hass.data.setdefault(f"{DOMAIN}_login_cooldown", {})
    wait = cooldown.get(entry.entry_id, 0) - time.monotonic()
    if wait > 0:
        # The cloud dropped the connection at login a moment ago: do not call it
        # again until the pause is over, every attempt would extend the block.
        raise ConfigEntryNotReady(
            f"Kronoterm cloud not reachable, next attempt in {int(wait)} s"
        )

    try:
        await coordinator.async_initialize()
    except ConfigEntryAuthFailed:
        raise
    except Exception as err:
        _LOGGER.error(
            "Error initializing Kronoterm coordinator: %s", err, exc_info=True
        )
        # When the cloud drops the connection at login, retry only after a long
        # pause: every new attempt would extend the block.
        if "not reachable at login" in str(err):
            cooldown[entry.entry_id] = time.monotonic() + LOGIN_COOLDOWN
        try:
            not_ready = ConfigEntryNotReady(str(err), retry_after=900)
        except TypeError:  # older Home Assistant without retry_after
            not_ready = ConfigEntryNotReady(str(err))
        raise not_ready from err

    # Store coordinator using entry_id as key to support multiple instances
    hass.data[DOMAIN][entry.entry_id] = coordinator
    _LOGGER.info(
        "Stored coordinator for entry %s (%s)", entry.entry_id, connection_type
    )

    # Repair legacy unique IDs before platforms add their current entities.
    await async_migrate_entity_registry(hass, entry, coordinator)

    # Forward the setup to the required platforms.
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    if connection_type == CONNECTION_TYPE_MODBUS:
        entry.async_on_unload(entry.add_update_listener(_async_modbus_options_updated))
    _LOGGER.debug(
        "Kronoterm integration set up successfully for entry %s", entry.entry_id
    )
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a config entry."""
    _LOGGER.debug("Unloading Kronoterm integration for entry %s", entry.entry_id)

    # Unload platforms
    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)

    if unload_ok:
        # Clean up coordinator for this specific entry
        coordinator = hass.data[DOMAIN].get(entry.entry_id)
        if coordinator and hasattr(coordinator, "async_shutdown"):
            await coordinator.async_shutdown()

        # Remove data for this entry
        hass.data[DOMAIN].pop(entry.entry_id, None)
        _LOGGER.info(
            "Kronoterm integration unloaded successfully for entry %s", entry.entry_id
        )

    return unload_ok


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Delete the saved trends together with the entry."""
    key = TREND_STORAGE_KEY.format(entry.entry_id)
    await Store(hass, TREND_STORAGE_VERSION, key).async_remove()


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Migrate config entries to the current schema version."""
    if entry.version < 3:
        translated_titles = {
            "Kronoterm Heat Pump (Cloud)": "Pompa di calore Kronoterm (Cloud)",
            "Kronoterm DHW (Water Cloud)": "Pompa di calore ACS Kronoterm (Cloud)",
            "Kronoterm Heat Pump (Modbus)": "Pompa di calore Kronoterm (Modbus)",
        }
        hass.config_entries.async_update_entry(
            entry,
            title=translated_titles.get(entry.title, entry.title),
            version=3,
        )
    return True
