import logging
import asyncio
import aiohttp
import json
import time
from datetime import date, datetime, timedelta
from typing import Any, Dict, Iterable, Optional

from aiohttp.client_exceptions import (
    ClientConnectionError,
    ClientError,
    ClientResponseError,
)
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed, HomeAssistantError
from homeassistant.components.recorder.statistics import (
    async_import_statistics,
    statistics_during_period,
)
from homeassistant.components.recorder.models import StatisticMeanType
from homeassistant.components.recorder import get_instance
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import (
    DOMAIN,
    DEVICE_MANUFACTURER,
    PROJECT_URL,
    BASE_URL,
    BASE_URL_DHW,
    API_QUERIES_GET,
    API_QUERIES_GET_DHW,
    API_QUERIES_SET,
    API_QUERIES_SET_DHW,
    PAGE_TO_SET_QUERY_KEY,
    API_PARAM_KEYS,
    CONSUMPTION_FORM_BASE,
    DEFAULT_SCAN_INTERVAL,
    TREND_BACKFILL_PAUSE,
    TREND_DAYS,
    TREND_SAVE_DELAY,
    TREND_SAVE_DELAY_TODAY,
    TREND_STORAGE_KEY,
    TREND_STORAGE_VERSION,
    DENIED_LOG_INTERVAL,
    REQUEST_TIMEOUT,
    CONNECTION_RETRY_DELAYS,
    MAX_PARALLEL_REQUESTS,
    MAX_RETRY_ATTEMPTS,
    MAX_STALE_POLLS,
    RELOGIN_MAX_INTERVAL,
    RELOGIN_MIN_INTERVAL,
    RETRY_DELAY_BASE,
    SCHEDULE_MAX_CHANGES_PER_DAY,
    SCHEDULE_REFRESH_MINUTES,
    ALARMS_INTERVAL,
    TREND_DAY_FORM_BASE,
    TREND_POWER_FORM_BASE,
)
from .regs import (
    count_defrost_starts,
    defrost_episodes,
    frequency_history,
    frequency_points,
    is_access_denied,
    merge_defrosts,
    synthetic_main,
    synthetic_power,
    trend_value,
)
from .schedule import (
    CIRCUITS,
    Interval,
    ScheduleError,
    build_save_form,
    fill_day,
    parse_day,
    read_form,
    read_query,
    save_query,
)
from .temperature import parse_temperature
from .trend_cache import dump_days, load_days

_LOGGER = logging.getLogger(__name__)


def _api_flag(value: Any) -> bool:
    """Convert Kronoterm's numeric/string flags without treating "0" as true."""
    try:
        return int(value) == 1
    except (TypeError, ValueError):
        return bool(value)


def _loop_payload_available(data: Optional[Dict[str, Any]], loop_number: int) -> bool:
    """Return whether a loop response contains its temperature field."""
    payload = (data or {}).get(f"loop{loop_number}") or {}
    temperatures = payload.get("TemperaturesAndConfig") or {}
    return f"heating_circle_{loop_number}_temp" in temperatures


def _reservoir_payload_available(data: Optional[Dict[str, Any]]) -> bool:
    """Return whether the cloud exposes a physical buffer-tank temperature."""
    payload = (data or {}).get("reservoir") or {}
    circle_data = payload.get("HeatingCircleData") or {}
    return (
        parse_temperature(
            circle_data.get("circle_calc_temp"), minimum=0.0, maximum=100.0
        )
        is not None
    )


def _connection_retry_delay(attempt: int) -> int:
    """Seconds to wait after a dropped connection (attempt counted from 0)."""
    return CONNECTION_RETRY_DELAYS[min(attempt, len(CONNECTION_RETRY_DELAYS) - 1)]


class KronotermBaseCoordinator(DataUpdateCoordinator):
    """Base class for Kronoterm coordinators."""

    # Field a page must contain to be considered valid
    _required_fields: Dict[str, str] = {}

    def __init__(
        self,
        hass: HomeAssistant,
        session: aiohttp.ClientSession,
        config_entry,
        base_url,
        api_queries_get,
        api_queries_set,
    ):
        self.hass = hass
        self.session = session
        self.config_entry = config_entry
        self.base_url = base_url
        self.api_queries_get = api_queries_get
        self.api_queries_set = api_queries_set

        # Extract credentials
        self.username = config_entry.options.get(
            "username", config_entry.data.get("username", "")
        )
        self.password = config_entry.options.get(
            "password", config_entry.data.get("password", "")
        )

        if not self.username or not self.password:
            _LOGGER.error(
                "No username/password found in config entry! Authentication will fail."
            )

        # Store Basic Auth object to send with EVERY request
        self.auth = aiohttp.BasicAuth(self.username, self.password)
        # Login mode: legacy basic-auth (default) or web session cookie
        self._use_web_session = False
        # Limits that avoid flooding the cloud
        self._login_lock = asyncio.Lock()
        self._login_count = 0
        self._request_slots = asyncio.Semaphore(MAX_PARALLEL_REQUESTS)
        self._next_relogin_at = 0.0
        self._relogin_delay = RELOGIN_MIN_INTERVAL
        self._down_reason: Optional[str] = None  # set when the cloud drops us
        self._login_unreachable: Optional[str] = None
        # Last valid pages, used while the cloud is failing
        self._last_good: Dict[str, Any] = {}
        self._stale_polls: Dict[str, int] = {}
        self._poll_failures: Dict[str, str] = {}
        # Pages refused by the cloud: when the warning was last logged
        self._denied_logged_at: Dict[str, float] = {}

        # Scan interval
        scan_interval_seconds = config_entry.options.get("scan_interval_seconds")
        if scan_interval_seconds is not None:
            scan_interval_seconds = max(scan_interval_seconds, 30)
            interval = timedelta(seconds=scan_interval_seconds)
        else:
            scan_interval_minutes = config_entry.options.get(
                "scan_interval", DEFAULT_SCAN_INTERVAL
            )
            scan_interval_minutes = max(scan_interval_minutes, 1)
            interval = timedelta(minutes=scan_interval_minutes)

        super().__init__(
            hass,
            _LOGGER,
            name=f"kronoterm_coordinator_{config_entry.entry_id}",
            update_method=self._async_update_data,
            update_interval=interval,
        )

        self._session_valid = False
        self.shared_device_info: Dict[str, Any] = {}
        # Feature flags
        self.reservoir_installed = False
        self.pool_installed = False
        self.alt_source_installed = False
        self.loop1_installed = False
        self.loop2_installed = False
        self.loop3_installed = False
        self.loop4_installed = False
        self.tap_water_installed = False
        self.system_type = config_entry.data.get("system_type", "cloud")

    async def async_initialize(self) -> None:
        """Initialize: Verify auth, then fetch info."""
        await self._perform_login()
        await self.async_config_entry_first_refresh()
        await self._async_fetch_info_once()
        _LOGGER.info("Kronoterm coordinator initialized successfully")

    async def _handshake(self, use_auth: bool, max_retries: int = 3) -> bool:
        """Open the session (Menu=1) and check that the cloud answers with hp_id."""
        query_params = self.api_queries_get["menu"]
        self._login_unreachable = None
        for attempt in range(max_retries):
            try:
                if attempt > 0:
                    if self._login_unreachable:
                        delay = _connection_retry_delay(attempt - 1)
                    else:
                        delay = 1.5 * attempt  # 1.5s, 3s
                    _LOGGER.debug(
                        "Handshake retry %d/%d after %.1fs delay",
                        attempt + 1,
                        max_retries,
                        delay,
                    )
                    await asyncio.sleep(delay)

                _LOGGER.debug(
                    "Handshake attempt %d/%d: use_auth=%s, base_url=%s, username=%s",
                    attempt + 1,
                    max_retries,
                    use_auth,
                    self.base_url,
                    self.username,
                )
                async with self.session.get(
                    self.base_url,
                    auth=self.auth if use_auth else None,
                    params=query_params,
                    headers=self._get_headers(),
                    timeout=aiohttp.ClientTimeout(total=REQUEST_TIMEOUT),
                ) as response:
                    self._login_unreachable = None
                    _LOGGER.debug("Handshake response: status=%s", response.status)
                    if response.status != 200:
                        _LOGGER.error(
                            "Handshake failed. Status: %s", response.status
                        )
                        continue  # Retry
                    try:
                        data = await response.json()
                        if "hp_id" in data:
                            _LOGGER.info(
                                "Handshake successful (%s). Session primed for HP ID: %s",
                                "BasicAuth" if use_auth else "web session",
                                data.get("hp_id"),
                            )
                            return True
                        _LOGGER.warning(
                            "Handshake returned 200 but missing 'hp_id'. Response: %s",
                            data,
                        )
                        continue  # Retry
                    except Exception as json_err:
                        _LOGGER.warning(
                            "Handshake returned 200 but invalid JSON: %s", json_err
                        )
                        continue  # Retry
            except Exception as e:
                if isinstance(e, (ClientConnectionError, asyncio.TimeoutError)):
                    self._login_unreachable = f"{type(e).__name__}: {e}"
                if attempt < max_retries - 1:
                    _LOGGER.debug(
                        "Handshake error (use_auth=%s, attempt %d/%d): %s (%s) - will retry",
                        use_auth,
                        attempt + 1,
                        max_retries,
                        type(e).__name__,
                        e,
                    )
                    continue  # Retry
                else:
                    _LOGGER.debug(
                        "Handshake error (use_auth=%s, attempt %d/%d): %s (%s) - all retries exhausted",
                        use_auth,
                        attempt + 1,
                        max_retries,
                        type(e).__name__,
                        e,
                    )
        return False

    async def _web_login(self) -> bool:
        """Log in like the portal does, to get the PHPSESSID cookie."""
        # Derive login URL from base_url
        if "/dhws/" in self.base_url:
            login_url = "https://cloud.kronoterm.com/dhws/?login=1"
        else:
            login_url = "https://cloud.kronoterm.com/?login=1"
        form = {"username": self.username, "password": self.password}
        headers = {
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Content-Type": "application/x-www-form-urlencoded",
            "Origin": "https://cloud.kronoterm.com",
            "Referer": "https://cloud.kronoterm.com/",
            "User-Agent": "Mozilla/5.0",
        }
        try:
            async with self.session.post(
                login_url,
                data=form,
                headers=headers,
                timeout=aiohttp.ClientTimeout(total=REQUEST_TIMEOUT),
                allow_redirects=True,
            ) as response:
                if response.status not in (200, 302):
                    _LOGGER.error("Web login failed. Status: %s", response.status)
                    return False
        except (ClientConnectionError, asyncio.TimeoutError) as e:
            self._login_unreachable = f"{type(e).__name__}: {e}"
            return False
        except Exception as e:
            _LOGGER.error("Web login error: %s", e)
            return False
        # Expect PHPSESSID cookie in jar
        cookies = self.session.cookie_jar.filter_cookies(login_url)
        if not any("PHPSESSID" in k for k in cookies.keys()):
            _LOGGER.warning("Web login did not set PHPSESSID cookie")
        return True

    def _check_login_reachable(self) -> None:
        """A dropped connection says nothing about the credentials: retry later."""
        if self._login_unreachable:
            self._session_valid = False
            raise UpdateFailed(
                f"Kronoterm cloud not reachable at login ({self._login_unreachable})"
            )

    def _claim_relogin(self) -> bool:
        """Allow a new login only if enough time has passed since the last one."""
        now = time.monotonic()
        if now < self._next_relogin_at:
            return False
        self._next_relogin_at = now + self._relogin_delay
        self._relogin_delay = min(self._relogin_delay * 2, RELOGIN_MAX_INTERVAL)
        return True

    async def _relogin(self, logins_before: int) -> bool:
        """Log in again, at most once for parallel requests and within the limits."""
        async with self._login_lock:
            if self._login_count != logins_before:
                return True  # a parallel request has just logged in
            if not self._claim_relogin():
                return False
            await self._perform_login()
            return True

    async def _perform_login(self) -> None:
        """Perform initial handshake (Menu=1) with auto-detect login."""
        _LOGGER.debug("Performing initial handshake (Menu=1)...")

        try:
            # First try legacy basic-auth handshake
            _LOGGER.debug("Attempting BasicAuth handshake...")
            if await self._handshake(use_auth=True):
                self._use_web_session = False
                self._session_valid = True
                self._login_count += 1
                _LOGGER.info("Using BasicAuth mode (phonegap headers)")
                return
            self._check_login_reachable()
            # Fallback to web-session login
            _LOGGER.debug("BasicAuth failed, attempting web-session login...")
            if await self._web_login():
                self._use_web_session = True
                self._session_valid = True
                _LOGGER.info("Using web-session mode (PHPSESSID cookie)")
                # Try handshake without auth to confirm session
                if await self._handshake(use_auth=False):
                    self._login_count += 1
                    return
                self._check_login_reachable()
                _LOGGER.warning("Web session created but handshake still failed")
                self._session_valid = False
                raise ConfigEntryAuthFailed("Kronoterm cloud session validation failed")
            self._check_login_reachable()
            self._session_valid = False
            _LOGGER.error("Both BasicAuth and web-session login failed")
            raise ConfigEntryAuthFailed("Invalid Kronoterm cloud credentials")
        except (ConfigEntryAuthFailed, UpdateFailed):
            raise
        except Exception as e:
            _LOGGER.error("Error during handshake: %s", e)
            self._session_valid = False
            raise

    def _get_headers(self) -> Dict[str, str]:
        """Generate headers. Overridden by subclasses."""
        raise NotImplementedError

    async def _async_fetch_info_once(self) -> None:
        """Fetch system info. Overridden by subclasses."""
        pass

    async def _request_with_retries(
        self,
        method: str,
        query_params: Dict[str, str],
        form_data=None,
        attempts=MAX_RETRY_ATTEMPTS,
        polling: bool = False,
    ) -> Optional[Dict[str, Any]]:
        """HTTP request with retries; few at a time, to not flood the cloud.

        With polling=True the request is skipped when the cloud has already
        dropped the connections of this poll.
        """
        async with self._request_slots:
            for attempt_idx in range(attempts):
                if polling and self._down_reason:
                    raise UpdateFailed(f"cloud not reachable, {self._down_reason}")
                logins_before = self._login_count
                try:
                    return await self._send_once(method, query_params, form_data)
                except ClientError as e:
                    _LOGGER.debug(
                        "%s %s attempt %d failed: %s",
                        method,
                        query_params,
                        attempt_idx + 1,
                        e,
                    )
                    if isinstance(e, ClientResponseError) and e.status in (401, 403):
                        if await self._relogin(logins_before):
                            continue
                        self._session_valid = False
                        raise UpdateFailed(
                            "session expired, next login postponed"
                        ) from e
                    dropped = isinstance(e, ClientConnectionError)
                    if attempt_idx < attempts - 1:
                        await asyncio.sleep(
                            _connection_retry_delay(attempt_idx)
                            if dropped
                            else RETRY_DELAY_BASE**attempt_idx
                        )
                        continue
                    if dropped:
                        self._down_reason = f"{type(e).__name__}: {e}"
                    raise UpdateFailed(
                        f"Max {method} retries reached for {query_params}: {e}"
                    ) from e
        return None

    async def _send_once(
        self, method: str, query_params: Dict[str, str], form_data
    ) -> Optional[Dict[str, Any]]:
        """Send one HTTP request with the current login mode."""
        method = method.upper()
        kwargs = {
            "auth": self.auth if not self._use_web_session else None,
            "params": query_params,
            "headers": self._get_headers(),
            "cookies": self._get_page_cookies(query_params),
            "timeout": aiohttp.ClientTimeout(total=REQUEST_TIMEOUT),
        }
        if method == "GET":
            request = self.session.get(self.base_url, **kwargs)
        else:
            request = self.session.post(self.base_url, data=form_data, **kwargs)
        async with request as response:
            return await self._process_response(response, method, query_params)

    def _get_page_cookies(self, query_params: Dict[str, str]) -> Dict[str, str]:
        cookies = {"lang": "en"}
        if "TopPage" in query_params:
            cookies["CurrentTopPage"] = query_params["TopPage"]
        if "Subpage" in query_params:
            cookies["CurrentSubPage"] = query_params["Subpage"]
        return cookies

    async def _process_response(
        self, response, method, query_params
    ) -> Optional[Dict[str, Any]]:
        if response.status == 401:
            raise ClientResponseError(
                response.request_info,
                response.history,
                status=401,
                message="Unauthorized",
            )
        if response.status != 200:
            raise UpdateFailed(f"HTTP {response.status} for {method} {query_params}")

        raw_text = await response.text()
        _LOGGER.debug("Raw response %s %s: %s", method, query_params, raw_text)

        try:
            data = json.loads(raw_text)
            if data.get("result") == "action" and "window.location" in data.get(
                "js", ""
            ):
                raise ClientResponseError(
                    response.request_info,
                    response.history,
                    status=401,
                    message="Session Redirect",
                )
            return data
        except json.JSONDecodeError as e:
            raise UpdateFailed(
                f"Invalid JSON response for {method} {query_params}"
            ) from e

    async def _begin_poll(self) -> None:
        """Start a poll: clear the failures and renew an invalid session."""
        self._down_reason = None
        self._poll_failures = {}
        if self._session_valid:
            return
        try:
            await self._relogin(self._login_count)
        except UpdateFailed as err:
            # Skip the requests of this poll: the last valid data is kept.
            self._down_reason = str(err)

    async def _poll_pages(self, *keys: str) -> Dict[str, Any]:
        """Read some pages; a page that fails keeps its last valid data."""
        results = await asyncio.gather(
            *(
                self._request_with_retries(
                    "GET", self.api_queries_get[key], polling=True
                )
                for key in keys
            ),
            return_exceptions=True,
        )
        return {
            key: self._keep_last_good(key, result)
            for key, result in zip(keys, results)
        }

    def _keep_last_good(self, key: str, result: Any) -> Any:
        """Return a page result; on failure note it and reuse the last good one.

        The last valid data is kept for a few polls (MAX_STALE_POLLS). The
        failures are logged together by _finish_poll.
        """
        important = key in (
            "main",
            "shortcuts",
            "consumption",
            "operating_hours",
            "trend_power",
            "day_trend",
        )
        required = self._required_fields.get(key)
        denied = is_access_denied(result)
        if isinstance(result, dict) and (
            not important
            or (result and not denied and (not required or result.get(required)))
        ):
            self._stale_polls[key] = 0
            self._last_good[key] = result
            if self._denied_logged_at.pop(key, None) is not None:
                _LOGGER.warning("Kronoterm page '%s' is available again", key)
            return result

        if isinstance(result, BaseException):
            reason = str(result) or type(result).__name__
        elif isinstance(result, dict):
            reason = "response without data: keys=%s result=%s desc=%s login=%s" % (
                sorted(result)[:12],
                result.get("result"),
                str(result.get("desc"))[:80],
                "web session" if self._use_web_session else "BasicAuth",
            )
        else:
            reason = "empty or invalid response"
        if denied:
            self._log_denied(key, result)
        else:
            self._poll_failures[key] = reason
        self._stale_polls[key] = self._stale_polls.get(key, 0) + 1
        # A new login on the next poll, unless it cannot help: cloud down, or
        # page denied (the cloud refuses it with a valid session too).
        if key in ("main", "shortcuts") and not denied and not self._down_reason:
            self._session_valid = False
        if self._stale_polls[key] <= MAX_STALE_POLLS:
            return self._last_good.get(key)
        return None

    def _log_denied(self, key: str, result: Dict[str, Any]) -> None:
        """Explain a page refused by the cloud, without repeating it at every poll."""
        now = time.monotonic()
        logged_at = self._denied_logged_at.get(key)
        if logged_at is not None and now - logged_at < DENIED_LOG_INTERVAL:
            return
        self._denied_logged_at[key] = now
        _LOGGER.warning(
            "The Kronoterm cloud denies access to page '%s' (%s). The login is valid:"
            " it is a restriction on the cloud side and logging in again does not"
            " help. The values that only this page provides stay unavailable until"
            " the cloud allows it again; the others keep working",
            key,
            result.get("desc"),
        )

    def _finish_poll(self, data: Dict[str, Any]) -> None:
        """Log the failures of a poll once; fail the update if nothing is left."""
        pages_by_reason: Dict[str, list] = {}
        for key, reason in self._poll_failures.items():
            pages_by_reason.setdefault(reason, []).append(key)
        summary = "; ".join(
            f"{', '.join(pages)}: {reason}"
            for reason, pages in pages_by_reason.items()
        )
        if all(page is None for page in data.values()):
            raise UpdateFailed(
                f"no data from the Kronoterm cloud ({summary or 'access denied'})"
            )
        if not self._poll_failures:
            self._relogin_delay = RELOGIN_MIN_INTERVAL
            return
        _LOGGER.warning(
            "Kronoterm pages not available, last valid data kept for up to %d polls"
            " (failed polls in a row: %d): %s",
            MAX_STALE_POLLS,
            max(self._stale_polls[key] for key in self._poll_failures),
            summary,
        )

    async def _async_update_data(self) -> Dict[str, Any]:
        """Main update loop. Overridden by subclasses."""
        raise NotImplementedError


class KronotermMainCoordinator(KronotermBaseCoordinator):
    """Coordinator for standard Heat Pumps (Main Cloud)."""

    _required_fields = {
        "main": "ModbusReg",
        "consumption": "trend_consumption",
        "operating_hours": "OperatingHours",
        "trend_power": "trend_data",
        "day_trend": "trend_data",
    }

    def __init__(self, hass, session, config_entry):
        super().__init__(
            hass, session, config_entry, BASE_URL, API_QUERIES_GET, API_QUERIES_SET
        )
        _LOGGER.info("Initializing Kronoterm Main Coordinator")
        self._last_stats_sync_date = None
        self._consumption_date = None
        self._alarms: Optional[Dict[str, Any]] = None
        self._alarms_read_at: Optional[float] = None
        # Defrosts and frequency points by day (None: the answer did not have that
        # series). A past day is final once it was read after it ended. The days
        # are saved to disk, see _async_load_trends
        self._trend_days: Dict[date, tuple[Optional[list], Optional[list]]] = {}
        self._trend_final: set[date] = set()
        self._trend_failures: Dict[date, int] = {}
        # Delay of the write still to do, None if everything is saved
        self._trend_save_delay: Optional[int] = None
        self._trend_store = Store(
            hass,
            TREND_STORAGE_VERSION,
            TREND_STORAGE_KEY.format(config_entry.entry_id),
            atomic_writes=True,
        )
        self._energy_statistic_ids = None
        self._stats_metadata_reset = False
        # Orari settimanali: circuito -> giorno (0 = lunedì) -> intervalli
        self.schedules: Dict[str, Dict[int, list[Interval]]] = {}
        self._schedules_fetched_at: Optional[datetime] = None
        self._schedule_lock = asyncio.Lock()
        self._schedule_task: Optional[asyncio.Task] = None

    async def async_initialize(self) -> None:
        """Restore the saved trends, so the first refresh already has the past days."""
        await self._async_load_trends()
        await super().async_initialize()

    async def async_shutdown(self) -> None:
        """Write what is not saved yet: a reload starts from the file."""
        await super().async_shutdown()
        if self._trend_save_delay is not None:
            await self._trend_store.async_save(self._trends_to_save())

    # ------------------------------------------------------------------
    # Orari settimanali (pavimento e acqua calda sanitaria)
    # ------------------------------------------------------------------
    async def _async_read_schedule_day(
        self, circuit: str, day: int, polling: bool = False
    ) -> tuple[list[Interval], int]:
        """Legge un giorno dal portale: intervalli e livello iniziale."""
        response = await self._request_with_retries(
            "POST", read_query(circuit), read_form(day), polling=polling
        )
        if (
            not isinstance(response, dict)
            or response.get("result") != "success"
            or "ScheduleData" not in response
        ):
            raise UpdateFailed(f"Risposta orari non valida per {circuit}/{day}")
        if int(response.get("current_day", day)) != day:
            raise UpdateFailed(
                f"Il portale ha restituito un altro giorno ({circuit}/{day})"
            )
        return parse_day(response)

    async def _async_maybe_refresh_schedules(self) -> None:
        """Avvia la rilettura degli orari (all'avvio e ogni SCHEDULE_REFRESH_MINUTES).

        La lettura (14 richieste) gira in background: non rallenta l'avvio
        né gli aggiornamenti normali dei sensori.
        """
        fetched = self._schedules_fetched_at
        if fetched is not None and dt_util.utcnow() - fetched < timedelta(
            minutes=SCHEDULE_REFRESH_MINUTES
        ):
            return
        task = self._schedule_task
        if task is not None and not task.done():
            return
        self._schedule_task = self.hass.async_create_background_task(
            self.async_refresh_schedules(), "kronoterm_schedule_refresh"
        )

    async def async_refresh_schedules(self, circuits: Iterable[str] = CIRCUITS) -> None:
        """Legge 7 giorni per circuito. Un errore lascia il valore precedente."""
        circuits = tuple(circuits)
        if len(circuits) == len(CIRCUITS):
            # Dall'inizio della lettura, anche in caso di errore: niente
            # ritentativi a ogni aggiornamento.
            self._schedules_fetched_at = dt_util.utcnow()
        failures: list[str] = []
        try:
            async with self._schedule_lock:
                for circuit in circuits:
                    days = self.schedules.setdefault(circuit, {})
                    for day in range(7):
                        try:
                            days[day], _ = await self._async_read_schedule_day(
                                circuit, day, polling=True
                            )
                        except Exception as err:  # noqa: BLE001 - un giorno non blocca gli altri
                            failures.append(
                                f"{circuit}/{day}: {str(err) or type(err).__name__}"
                            )
        finally:
            if failures:
                _LOGGER.warning(
                    "Lettura degli orari non riuscita per %d giorni su %d: restano"
                    " gli ultimi orari letti, che possono essere diversi dal portale"
                    " (primo errore: %s)",
                    len(failures),
                    7 * len(circuits),
                    failures[0],
                )
            self.async_update_listeners()

    async def async_set_schedule_day(
        self, circuit: str, day: int, slots: list[Interval]
    ) -> None:
        """Sostituisce un giorno. Solleva HomeAssistantError se non verificato."""
        try:
            target = fill_day(slots)
        except ScheduleError as err:
            raise HomeAssistantError(str(err)) from err

        async with self._schedule_lock:
            try:
                _, last_mode = await self._async_read_schedule_day(circuit, day)
                form = build_save_form(
                    circuit, day, target, last_mode, SCHEDULE_MAX_CHANGES_PER_DAY
                )
                result = await self._request_with_retries(
                    "POST", save_query(circuit), form
                )
                if not isinstance(result, dict) or result.get("result") != "success":
                    raise HomeAssistantError(
                        f"Il portale ha rifiutato il salvataggio ({circuit}, giorno {day})"
                    )
                saved, _ = await self._async_read_schedule_day(circuit, day)
            except ScheduleError as err:
                raise HomeAssistantError(str(err)) from err
            except UpdateFailed as err:
                raise HomeAssistantError(
                    f"Errore di comunicazione con il portale: {err}"
                ) from err
            except (asyncio.TimeoutError, KeyError, TypeError, ValueError) as err:
                raise HomeAssistantError(
                    f"Risposta imprevista dal portale ({circuit}, giorno {day}): "
                    f"{type(err).__name__}. Il salvataggio potrebbe essere stato "
                    "eseguito: controlla il portale."
                ) from err

            self.schedules.setdefault(circuit, {})[day] = saved
            # Il livello a inizio giornata può dipendere dal giorno precedente:
            # rilegge anche il giorno dopo, così la cache resta fedele al portale.
            next_day = (day + 1) % 7
            try:
                self.schedules[circuit][next_day], _ = await self._async_read_schedule_day(
                    circuit, next_day
                )
            except (UpdateFailed, ScheduleError, KeyError, TypeError, ValueError) as err:
                _LOGGER.debug("Rilettura del giorno dopo non riuscita: %s", err)
            if saved != target:
                self.async_update_listeners()
                raise HomeAssistantError(
                    f"Salvato, ma la verifica non coincide ({circuit}, giorno {day})"
                )
        self.async_update_listeners()

    async def _request_consumption(self, day_offset: int = 0) -> Any:
        """Request daily consumption using year + day-of-year params."""
        target = datetime.now().date() + timedelta(days=day_offset)
        form = CONSUMPTION_FORM_BASE + [
            ("year", str(target.year)),
            ("d1", str(target.timetuple().tm_yday)),
        ]
        return await self._request_with_retries(
            "POST", self.api_queries_get["consumption"], form, polling=True
        )

    async def _async_read_alarms(self) -> Optional[Dict[str, Any]]:
        """Return the alarms page, read at most every ALARMS_INTERVAL seconds.

        A failed read counts too: the last valid page is kept until the next one.
        """
        now = time.monotonic()
        read_at = self._alarms_read_at
        if self._down_reason or (
            read_at is not None and now - read_at < ALARMS_INTERVAL
        ):
            return self._alarms
        self._alarms_read_at = now
        try:
            page = await self._request_with_retries(
                "GET", self.api_queries_get["alarms"], polling=True
            )
        except Exception as err:  # noqa: BLE001 - the alarms must not stop the poll
            _LOGGER.warning("Kronoterm alarms page not available: %s", err)
            return self._alarms
        if is_access_denied(page):
            self._log_denied("alarms", page)
        elif isinstance(page, dict) and isinstance(page.get("AlarmsData"), list):
            self._denied_logged_at.pop("alarms", None)
            self._alarms = page
        else:
            _LOGGER.warning("Kronoterm alarms page without data")
        return self._alarms

    async def _async_read_trend(self) -> tuple[Any, float]:
        """Read the trends of this hour: the page and the seconds in the hour."""
        now = dt_util.now()
        form = TREND_POWER_FORM_BASE + [
            ("year", str(now.year)),
            ("d1", str(now.timetuple().tm_yday)),
            ("d2", str(now.hour)),
        ]
        try:
            page = await self._request_with_retries(
                "POST", self.api_queries_get["trend_power"], form, polling=True
            )
        except Exception as err:  # noqa: BLE001 - reported by _finish_poll
            page = err
        # An old page is never reused: its times are relative to its own hour.
        self._last_good.pop("trend_power", None)
        page = self._keep_last_good("trend_power", page)
        return page, now.minute * 60 + now.second

    async def _async_load_trends(self) -> None:
        """Restore the past days saved before the restart.

        Any problem with the file means an empty start: the days are read again.
        """
        now = dt_util.now()
        try:
            days = load_days(await self._trend_store.async_load(), now, TREND_DAYS)
        except Exception as err:  # noqa: BLE001 - unknown version or unreadable file
            _LOGGER.debug("Saved trends ignored: %s: %s", type(err).__name__, err)
            return
        self._trend_days = dict(days)
        self._trend_final = set(days)
        _LOGGER.debug("Trends restored for %d past days", len(days))

    def _trends_to_save(self) -> Dict[str, Any]:
        self._trend_save_delay = None
        return dump_days(self._trend_days, self._trend_final, dt_util.now())

    def _save_trends_later(self, delay: int) -> None:
        # The change of today must not put off a past day still to be written.
        if self._trend_save_delay is not None:
            delay = min(delay, self._trend_save_delay)
        self._trend_save_delay = delay
        self._trend_store.async_delay_save(self._trends_to_save, delay)

    def _missing_trend_days(self, now: datetime) -> list[date]:
        """Return the past days to read, the newest first.

        The 24 h count needs yesterday. The days that failed go last, so a bad one
        does not block the others.
        """
        missing = []
        for back in range(1, TREND_DAYS + 1):
            day = now.date() - timedelta(days=back)
            # The day that has just ended is read again to complete it, but not in
            # the first hour: its last changes may not be in the cloud yet.
            waiting = self._just_ended(day, now) and day in self._trend_days
            if day not in self._trend_final and not waiting:
                missing.append(day)
        return sorted(missing, key=lambda day: self._trend_failures.get(day, 0))

    @staticmethod
    def _just_ended(day: date, now: datetime) -> bool:
        return now.hour == 0 and day == now.date() - timedelta(days=1)

    @staticmethod
    def _parse_day_trend(
        page: Any, day: date, now: datetime
    ) -> Optional[tuple[Optional[list], Optional[list]]]:
        """Return defrosts and frequency points of a day, None if it has neither."""
        midnight = datetime.combine(day, datetime.min.time(), tzinfo=now.tzinfo)
        series = (defrost_episodes(page), frequency_points(page, midnight.timestamp()))
        return None if series == (None, None) else series

    async def _async_request_day_trend(self, day: date) -> Any:
        """Return the page with the trends of a day, or the error of the request."""
        form = TREND_DAY_FORM_BASE + [
            ("year", str(day.year)),
            ("d1", str(day.timetuple().tm_yday)),
        ]
        try:
            return await self._request_with_retries(
                "POST", self.api_queries_get["trend_power"], form, polling=True
            )
        except Exception as err:  # noqa: BLE001 - the trends must not stop the poll
            return err

    async def _async_read_day_trends(self) -> datetime:
        """Read the trends of today, then those of the past days still missing.

        One request per day, defrosts and inverter frequency together. Normally
        only today is read. The missing days are read one at a time, with a pause
        in between, and the first failure ends the round until the next poll: the
        cloud drops the connections of who asks too much. The result goes in
        _trend_days. Return the time of the read.
        """
        now = dt_util.now()
        today = now.date()
        oldest = today - timedelta(days=TREND_DAYS)
        self._trend_days = {d: e for d, e in self._trend_days.items() if d >= oldest}
        self._trend_final = {d for d in self._trend_final if d >= oldest}
        self._trend_failures = {
            d: n for d, n in self._trend_failures.items() if d >= oldest
        }

        page = await self._async_request_day_trend(today)
        if today not in self._trend_days:
            # Yesterday's page must not be reused as today's.
            self._last_good.pop("day_trend", None)
        series = self._parse_day_trend(
            self._keep_last_good("day_trend", page), today, now
        )
        if series is None:
            self._trend_days.pop(today, None)
        else:
            self._trend_days[today] = series
        if self._parse_day_trend(page, today, now) is None:
            return now  # today failed, even if its last valid page is still in use

        delay = TREND_SAVE_DELAY_TODAY
        for day in self._missing_trend_days(now):
            await asyncio.sleep(TREND_BACKFILL_PAUSE)
            page = await self._async_request_day_trend(day)
            series = self._parse_day_trend(page, day, now)
            if series is None:
                _LOGGER.debug("Trends of %s not available: %s", day, page)
                self._trend_failures[day] = self._trend_failures.get(day, 0) + 1
                break
            self._trend_days[day] = series
            if not self._just_ended(day, now):
                self._trend_final.add(day)
            delay = TREND_SAVE_DELAY
        self._save_trends_later(delay)
        return now

    def _defrost_history(self, now: datetime) -> Optional[Dict[str, Any]]:
        """Return the defrosts of today and of the TREND_DAYS days before.

        None if the defrosts of today are not known.
        """
        today = now.date()
        oldest = today - timedelta(days=TREND_DAYS)
        days = {d: s[0] for d, s in self._trend_days.items() if s[0] is not None}
        if today not in days:
            return None
        first_second = datetime.combine(
            oldest, datetime.min.time(), tzinfo=now.tzinfo
        ).timestamp()
        history = [
            episode
            for episode in merge_defrosts(days.values())
            if episode["start"] >= first_second
        ]
        window = [today - timedelta(days=back) for back in range(TREND_DAYS + 1)]
        return {
            # Not known, and not a low number, until yesterday is read too
            "starts_24h": count_defrost_starts(history, now.timestamp())
            if window[1] in days
            else None,
            "timeline": {
                "episodes": history,
                "days": TREND_DAYS,
                "missing_days": [
                    d.isoformat() for d in window if d not in days
                ],
                "timezone": now.tzinfo,
            },
        }

    def _inverter_history(
        self, now: datetime, live: Optional[float]
    ) -> Optional[Dict[str, Any]]:
        """Return the values of the inverter frequency (see regs.frequency_history).

        None if today is not known. Empty if the cloud answers without the
        frequency: this heat pump does not have it, so no entity is created.
        """
        today = self._trend_days.get(now.date())
        if today is None:
            return None
        if today[1] is None:
            return {}
        return frequency_history({d: s[1] for d, s in self._trend_days.items()}, now, live)

    def _get_headers(self) -> Dict[str, str]:
        if getattr(self, "_use_web_session", False):
            return {
                "Accept": "*/*",
                "Accept-Language": "en-US,en;q=0.9",
                "X-Requested-With": "XMLHttpRequest",
                "Referer": "https://cloud.kronoterm.com/?login=1",
                "Origin": "https://cloud.kronoterm.com",
                "Connection": "keep-alive",
                "User-Agent": "Mozilla/5.0",
            }
        return {
            "phonegap": "1.5.0",
            "Accept": "*/*",
            "Accept-Language": "en-US,en;q=0.9",
            "X-Requested-With": "XMLHttpRequest",
            "Referer": self.base_url,
            "Origin": "https://cloud.kronoterm.com",
            "Connection": "keep-alive",
            # Without it aiohttp sends "Python/x aiohttp/y": the cloud now drops
            # connections quickly, and the web-session mode already sends this.
            "User-Agent": "Mozilla/5.0",
        }

    async def _async_fetch_info_once(self) -> None:
        try:
            info_data = await self._request_with_retries(
                "GET", self.api_queries_get["info"]
            )
            if info_data is None:
                raise UpdateFailed("No 'info' data returned from API")
            if not self.data:
                self.data = {}
            self.data["info"] = info_data

            self._parse_device_info(info_data)

            temp_config = info_data.get("TemperaturesAndConfig", {})
            self.pool_installed = _api_flag(temp_config.get("pool_active", 0))
            # This endpoint also exists without a buffer tank; in that case the
            # cloud returns 500°C as an invalid sentinel.
            self.reservoir_installed = _reservoir_payload_available(self.data)
            self.alt_source_installed = _api_flag(
                temp_config.get("alt_source_temp_visible", 0)
            )
            self.loop1_installed = _api_flag(
                temp_config.get("circle_1_installed", 0)
            ) or _loop_payload_available(self.data, 1)
            self.loop2_installed = _api_flag(
                temp_config.get("circle_2_installed", 0)
            ) or _loop_payload_available(self.data, 2)
            self.loop3_installed = _api_flag(
                temp_config.get("circle_3_installed", 0)
            ) or _loop_payload_available(self.data, 3)
            self.loop4_installed = _api_flag(
                temp_config.get("circle_4_installed", 0)
            ) or _loop_payload_available(self.data, 4)
            self.tap_water_installed = _api_flag(
                temp_config.get("tap_water_installed", 0)
            )
        except Exception as e:
            _LOGGER.error("Failed to fetch 'info' data: %s", e)
            raise

    def _parse_device_info(self, info_data: Dict[str, Any]) -> None:
        info_data_section = info_data.get("InfoData", {})
        self.shared_device_info = {
            "identifiers": {(DOMAIN, self.config_entry.entry_id)},
            "name": "Pompa di calore Kronoterm",
            "manufacturer": DEVICE_MANUFACTURER,
            "model": info_data_section.get("pumpModel", "Unknown Model"),
            "sw_version": info_data_section.get("firmware", "Unknown Firmware"),
            "configuration_url": PROJECT_URL,
        }

    async def _async_update_data(self) -> Dict[str, Any]:
        await self._begin_poll()

        try:
            # 1. Main & Shortcuts, 2. Loops/DHW/Reservoir
            data = await self._poll_pages("main", "shortcuts")
            data.update(
                await self._poll_pages(
                    "loop1",
                    "loop2",
                    "dhw",
                    "reservoir",
                    "loop3",
                    "loop4",
                    "main_settings",
                    "system_data",
                )
            )
            today = dt_util.now().date()
            if self._consumption_date != today:
                # Yesterday's totals must not be reused as today's.
                self._last_good.pop("consumption", None)
                self._consumption_date = today
            try:
                consumption = await self._request_consumption()
            except Exception as err:  # noqa: BLE001 - reported by _finish_poll
                consumption = err
            data["consumption"] = self._keep_last_good("consumption", consumption)
            if data["main"] is None:
                # Fallback: the pages already read above have part of the values,
                # operating hours and power need one more request each.
                data.update(await self._poll_pages("operating_hours"))
                trend_page, seconds = await self._async_read_trend()
                data["main"] = synthetic_main(
                    data["system_data"],
                    data["operating_hours"],
                    {k: data.get(k) for k in ("loop1", "loop2", "loop3", "loop4", "dhw")},
                    synthetic_power(trend_page, seconds),
                    trend_page,
                )
                data["trend"] = trend_page and {
                    "inverter_frequency": trend_value(trend_page, "V27", seconds)
                }
                data["alarms"] = await self._async_read_alarms()
            read_at = await self._async_read_day_trends()
            self._finish_poll(data)
            data["defrost_history"] = self._defrost_history(read_at)
            data["inverter_history"] = self._inverter_history(
                read_at, (data.get("trend") or {}).get("inverter_frequency")
            )

            if self.data and "info" in self.data:
                data["info"] = self.data["info"]

            if self._down_reason:
                return data  # nothing else to ask to a cloud that is not answering

            # Sync previous day's finalized energy statistics once per day
            await self._sync_previous_day_statistics()
            try:
                await self._async_maybe_refresh_schedules()
            except Exception as sched_err:  # gli orari non devono rompere il resto
                _LOGGER.warning("Aggiornamento orari non riuscito: %s", sched_err)
            return data
        except UpdateFailed:
            raise
        except Exception as err:
            raise UpdateFailed(f"Main update failed: {err}") from err

    # Setter methods for Main Cloud (kept from original class)
    async def _async_set_page_parameter(
        self, page: int, param_name: str, param_value: str
    ) -> bool:
        query_key = PAGE_TO_SET_QUERY_KEY.get(page)
        if not query_key:
            return False
        form_data = [
            ("param_name", param_name),
            ("param_value", param_value),
            ("page", str(page)),
        ]
        return await self._send_set_request(query_key, form_data)

    async def _async_set_shortcut(self, param_name: str, enable: bool) -> bool:
        form_data = [
            ("param_name", param_name),
            ("param_value", "1" if enable else "0"),
            ("page", "-1"),
        ]
        return await self._send_set_request("switch", form_data)

    async def _send_set_request(self, query_key, form_data):
        try:
            _LOGGER.info(
                "Sending SET request: query_key=%s, form_data=%s, URL params=%s",
                query_key,
                dict(form_data),
                self.api_queries_set[query_key],
            )
            result = await self._request_with_retries(
                "POST", self.api_queries_set[query_key], form_data
            )
            _LOGGER.info("SET request response: %s", result)
            if result and result.get("result") == "success":
                await self.async_request_refresh()
                return True
            _LOGGER.warning(
                "SET request failed or returned non-success result: %s", result
            )
            return False
        except UpdateFailed as e:
            _LOGGER.error("SET request raised UpdateFailed: %s", e)
            return False

    # (Add other specific setters here if needed, keeping it minimal for now)
    async def async_set_temperature(self, page: int, new_temp: float) -> bool:
        return await self._async_set_page_parameter(
            page, API_PARAM_KEYS["TEMP"], str(round(new_temp, 1))
        )

    async def async_set_offset(
        self, page: int, param_name: str, new_value: float
    ) -> bool:
        """Set eco/comfort offsets for cloud loops/DHW."""
        return await self._async_set_page_parameter(
            page, param_name, str(round(new_value, 1))
        )

    async def async_set_loop_mode_by_page(self, page: int, new_mode: int) -> bool:
        return await self._async_set_page_parameter(
            page, API_PARAM_KEYS["MODE"], str(new_mode)
        )

    async def async_set_main_mode(self, new_mode: int) -> bool:
        """Set operational mode (auto/comfort/eco) via main_settings."""
        _LOGGER.info("Setting operational mode to %d via cloud API", new_mode)
        form_data = [
            ("param_name", API_PARAM_KEYS["MAIN_MODE"]),
            ("param_value", str(new_mode)),
            ("page", "11"),
        ]
        result = await self._send_set_request("main_settings", form_data)
        _LOGGER.info("Operational mode change %s", "succeeded" if result else "failed")
        return result

    async def async_set_main_temp_offset(self, value: float) -> bool:
        """Set system temperature correction via main_settings."""
        _LOGGER.info("Setting main temperature offset to %.1f via cloud API", value)
        form_data = [
            ("param_name", "main_temp"),
            ("param_value", str(int(value))),
            ("page", "-1"),
        ]
        result = await self._send_set_request("main_settings", form_data)
        _LOGGER.info(
            "Main temperature offset change %s", "succeeded" if result else "failed"
        )
        return result

    async def async_set_heatpump_state(self, turn_on: bool) -> bool:
        """Turn heat pump on/off via shortcuts."""
        return await self._async_set_shortcut(API_PARAM_KEYS["HEAT_PUMP"], turn_on)

    async def async_set_fast_water_heating(self, enable: bool) -> bool:
        """Enable/disable fast DHW heating via shortcuts."""
        return await self._async_set_shortcut(API_PARAM_KEYS["FAST_HEATING"], enable)

    async def async_set_dhw_circulation(self, enable: bool) -> bool:
        """Enable/disable DHW circulation via shortcuts (if supported)."""
        return await self._async_set_shortcut(API_PARAM_KEYS["CIRCULATION"], enable)

    async def async_set_antilegionella(self, enable: bool) -> bool:
        """Enable/disable antilegionella via shortcuts."""
        return await self._async_set_shortcut(API_PARAM_KEYS["ANTILEGIONELLA"], enable)

    async def async_set_reserve_source(self, enable: bool) -> bool:
        """Enable/disable reserve source via shortcuts."""
        return await self._async_set_shortcut(API_PARAM_KEYS["RESERVE_SOURCE"], enable)

    async def async_set_additional_source(self, enable: bool) -> bool:
        """Enable/disable additional source via shortcuts."""
        return await self._async_set_shortcut(
            API_PARAM_KEYS["ADDITIONAL_SOURCE"], enable
        )

    async def _sync_previous_day_statistics(self) -> None:
        """Re-import finalized daily energy statistics for yesterday after midnight."""
        today = dt_util.now().date()
        if self._last_stats_sync_date == today:
            return

        try:
            consumption = await self._request_consumption(day_offset=-1)
        except Exception as err:  # noqa: BLE001 - tried again on the next poll
            _LOGGER.debug("Previous day consumption request failed: %s", err)
            return
        if not consumption or "trend_consumption" not in consumption:
            _LOGGER.debug("No consumption data for previous day; skipping stats sync")
            return

        await self._import_energy_statistics_for_date(
            today - timedelta(days=1), consumption
        )
        self._last_stats_sync_date = today
        _LOGGER.info("Re-imported previous day energy statistics")

    async def _fetch_consumption_for_date(
        self, target_date: datetime.date
    ) -> Optional[Dict[str, Any]]:
        """Fetch consumption for a specific date."""
        form = CONSUMPTION_FORM_BASE + [
            ("year", str(target_date.year)),
            ("d1", str(target_date.timetuple().tm_yday)),
        ]
        try:
            return await self._request_with_retries(
                "POST",
                self.api_queries_get["consumption"],
                form,
            )
        except Exception as err:
            _LOGGER.debug("Consumption request failed for %s: %s", target_date, err)
            return None

    async def _import_energy_statistics_for_date(
        self, target_date: datetime.date, consumption: Dict[str, Any]
    ) -> None:
        if isinstance(target_date, (int, float)):
            target_date = dt_util.as_local(
                dt_util.utc_from_timestamp(target_date)
            ).date()
        elif isinstance(target_date, datetime):
            target_date = target_date.date()

        trend = consumption.get("trend_consumption", {})
        keys = ["CompHeating", "CompTapWater", "CPLoops", "CPAddSource"]
        series_map = {k: [float(v) for v in trend.get(k, [])] for k in keys}
        length = max((len(v) for v in series_map.values()), default=0)
        if length == 0:
            return

        window_start = target_date - timedelta(days=length - 1)
        index = (target_date - window_start).days

        entity_ids = await self._get_energy_statistic_entity_ids()
        if not entity_ids:
            return

        for key, entity_id in entity_ids.items():
            if key != "combined" and key not in series_map:
                continue

            if key == "combined":
                value = 0.0
                for k in keys:
                    values = series_map.get(k, [])
                    if index < len(values):
                        value += values[index]
            else:
                values = series_map.get(key, [])
                if index >= len(values):
                    continue
                value = values[index]

            last_sum = await self._get_last_statistics_sum(entity_id)
            running_sum = last_sum + value

            start_local = datetime.combine(
                target_date,
                datetime.min.time(),
                tzinfo=dt_util.DEFAULT_TIME_ZONE,
            )
            start = dt_util.as_utc(start_local)
            stats = [
                {
                    "start": start,
                    "state": running_sum,
                    "sum": running_sum,
                    "last_reset": None,
                }
            ]

            metadata = {
                "statistic_id": entity_id,
                "source": "recorder",
                "name": entity_id,
                "unit_of_measurement": "kWh",
                "unit_class": "energy",
                "has_sum": True,
                "has_mean": False,
                "mean_type": StatisticMeanType.NONE,
            }

            async_import_statistics(self.hass, metadata, stats)

    async def _get_energy_statistic_entity_ids(self) -> Optional[Dict[str, str]]:
        if self._energy_statistic_ids is not None:
            return self._energy_statistic_ids

        keys = ["CompHeating", "CompTapWater", "CPLoops", "CPAddSource"]
        key_to_unique = {
            "CompHeating": f"{self.config_entry.entry_id}_{DOMAIN}_daily_CompHeating",
            "CompTapWater": f"{self.config_entry.entry_id}_{DOMAIN}_daily_CompTapWater",
            "CPLoops": f"{self.config_entry.entry_id}_{DOMAIN}_daily_CPLoops",
            "CPAddSource": f"{self.config_entry.entry_id}_{DOMAIN}_daily_CPAddSource",
        }
        combined_unique = (
            f"{self.config_entry.entry_id}_{DOMAIN}_daily_combined_{'_'.join(keys)}"
        )

        registry = er.async_get(self.hass)
        result = {}
        for key, unique_id in key_to_unique.items():
            entity_id = registry.async_get_entity_id("sensor", DOMAIN, unique_id)
            if entity_id:
                result[key] = entity_id
        combined_id = registry.async_get_entity_id("sensor", DOMAIN, combined_unique)
        if combined_id:
            result["combined"] = combined_id

        self._energy_statistic_ids = result
        return result

    async def _ensure_energy_statistics_metadata(self) -> None:
        if self._stats_metadata_reset:
            return

        entity_ids = await self._get_energy_statistic_entity_ids()
        if not entity_ids:
            return

        recorder = get_instance(self.hass)
        recorder.async_clear_statistics(list(entity_ids.values()))
        self._stats_metadata_reset = True

    async def _get_last_statistics_sum(self, entity_id: str) -> float:
        start_window = dt_util.utcnow() - timedelta(days=14)

        def _fetch():
            return statistics_during_period(
                self.hass,
                start_window,
                None,
                {entity_id},
                "day",
                None,
                {"sum"},
            )

        recorder = get_instance(self.hass)
        stats = await recorder.async_add_executor_job(_fetch)
        rows = stats.get(entity_id, [])
        if not rows:
            return 0.0
        return float(rows[-1].get("sum") or 0.0)

    async def reimport_all_energy_statistics(self) -> None:
        """Re-import all available energy statistics by walking backwards until no data."""
        entity_ids = await self._get_energy_statistic_entity_ids()
        if not entity_ids:
            _LOGGER.warning("No energy statistic entities found for reimport")
            return

        current = dt_util.now().date() - timedelta(days=1)
        max_days = 3650
        empty_days = 0
        last_imported = None
        day_values: dict[datetime.date, dict[str, float]] = {}

        while max_days > 0:
            consumption = await self._fetch_consumption_for_date(current)
            trend = consumption.get("trend_consumption") if consumption else None
            if trend:
                keys = ["CompHeating", "CompTapWater", "CPLoops", "CPAddSource"]
                series_map = {k: [float(v) for v in trend.get(k, [])] for k in keys}
                length = max((len(v) for v in series_map.values()), default=0)
                if length == 0:
                    empty_days += 1
                else:
                    window_start = current - timedelta(days=length - 1)
                    for offset in range(length):
                        day = window_start + timedelta(days=offset)
                        if day in day_values:
                            continue

                        day_values[day] = {}
                        for key, entity_id in entity_ids.items():
                            if key == "combined":
                                value = sum(
                                    series_map.get(k, [0.0] * length)[offset]
                                    if offset < len(series_map.get(k, []))
                                    else 0.0
                                    for k in keys
                                )
                            else:
                                values = series_map.get(key, [])
                                if offset >= len(values):
                                    continue
                                value = values[offset]

                            day_values[day][entity_id] = value

                    _LOGGER.info(
                        "Consumption window: %s → %s (len=%s)",
                        window_start,
                        window_start + timedelta(days=length - 1),
                        length,
                    )
                    last_imported = current
                    empty_days = 0
                    current = window_start - timedelta(days=1)
                    max_days -= length
                    continue
            else:
                _LOGGER.debug(
                    "No consumption data for %s (empty streak %s)",
                    current,
                    empty_days + 1,
                )
                empty_days += 1

            if empty_days >= 7:
                _LOGGER.info(
                    "Stopping backward scan after %s consecutive empty days. Last imported: %s",
                    empty_days,
                    last_imported,
                )
                break

            current -= timedelta(days=1)
            max_days -= 1

        running_totals = {k: 0.0 for k in entity_ids.values()}
        today = dt_util.now().date()
        cutoff = today - timedelta(days=1)
        _LOGGER.info(
            "Importing up to day before yesterday. Today=%s, max_day=%s",
            today,
            max(day_values.keys()) if day_values else None,
        )
        for day in sorted(day_values.keys()):
            if day >= cutoff:
                continue
            for entity_id, value in day_values[day].items():
                running_totals[entity_id] += value
                start_local = datetime.combine(
                    day,
                    datetime.min.time(),
                    tzinfo=dt_util.DEFAULT_TIME_ZONE,
                )
                start = dt_util.as_utc(start_local)
                metadata = {
                    "statistic_id": entity_id,
                    "source": "recorder",
                    "name": entity_id,
                    "unit_of_measurement": "kWh",
                    "unit_class": "energy",
                    "has_sum": True,
                    "has_mean": False,
                    "mean_type": StatisticMeanType.NONE,
                }
                stats = [
                    {
                        "start": start,
                        "state": running_totals[entity_id],
                        "sum": running_totals[entity_id],
                        "last_reset": None,
                    }
                ]
                async_import_statistics(self.hass, metadata, stats)

        self._last_stats_sync_date = dt_util.now().date()
        _LOGGER.info(
            "Re-imported energy statistics for all available history (backward scan)"
        )


class KronotermDHWCoordinator(KronotermBaseCoordinator):
    """Coordinator for DHW Heat Pumps (Water Cloud)."""

    def __init__(self, hass, session, config_entry):
        super().__init__(
            hass,
            session,
            config_entry,
            BASE_URL_DHW,
            API_QUERIES_GET_DHW,
            API_QUERIES_SET_DHW,
        )
        _LOGGER.info("Initializing Kronoterm DHW Coordinator")
        self.system_type = "dhw"
        # Ensure we don't accidentally check flags that don't exist
        self.tap_water_installed = True

    def _get_headers(self) -> Dict[str, str]:
        if getattr(self, "_use_web_session", False):
            return {
                "Accept": "*/*",
                "Accept-Language": "en-US,en;q=0.9",
                "X-Requested-With": "XMLHttpRequest",
                "Referer": "https://cloud.kronoterm.com/dhws/?login=1",
                "Origin": "https://cloud.kronoterm.com",
                "Connection": "keep-alive",
                "User-Agent": "Mozilla/5.0",
            }
        return {
            "phonegap": "1.0.7",
            "Accept": "*/*",
            "Accept-Language": "en-US,en;q=0.9",
            "X-Requested-With": "XMLHttpRequest",
            "Referer": self.base_url,
            "Origin": "https://cloud.kronoterm.com",
            "Connection": "keep-alive",
        }

    async def _async_fetch_info_once(self) -> None:
        # DHW doesn't have an "info" page like Main.
        # We fetch "main" to get basic info if needed.
        # Just set device info manually for now based on what we know.
        self.shared_device_info = {
            "identifiers": {(DOMAIN, self.config_entry.entry_id)},
            "name": "Pompa di calore ACS Kronoterm",
            "manufacturer": DEVICE_MANUFACTURER,
            "model": "DHW Heat Pump",
            "sw_version": "Unknown",
            "configuration_url": PROJECT_URL,
        }

    async def _async_update_data(self) -> Dict[str, Any]:
        await self._begin_poll()

        try:
            # Fetch Main (Basic Data) and Shortcuts
            data = await self._poll_pages("main", "shortcuts")
            self._finish_poll(data)

            # Nullify others to be safe
            for key in [
                "loop1",
                "loop2",
                "dhw",
                "reservoir",
                "loop3",
                "loop4",
                "main_settings",
                "system_data",
                "info",
                "consumption",
            ]:
                data[key] = None

            return data
        except UpdateFailed:
            raise
        except Exception as err:
            raise UpdateFailed(f"DHW update failed: {err}") from err

    # Setter methods for DHW
    async def async_set_temperature(self, page: int, new_temp: float) -> bool:
        # DHW Temp is usually on page 1 ("main")
        form_data = [
            ("param_name", "boiler_setpoint"),
            ("param_value", str(round(new_temp, 1))),
            ("page", "1"),
        ]
        return await self._send_set_request("main", form_data)

    async def async_set_luxury_shower(self, enable: bool) -> bool:
        return await self._send_shortcut("shrtct_luxury_shower", enable)

    async def async_set_antilegionella(self, enable: bool) -> bool:
        return await self._send_shortcut("shrtct_antilegionela", enable)

    async def async_set_reserve_source(self, enable: bool) -> bool:
        return await self._send_shortcut("shrtct_reserve_source", enable)

    async def async_set_additional_source(self, enable: bool) -> bool:
        return await self._send_shortcut("shrtct_add_source", enable)

    async def async_set_holiday(self, enable: bool) -> bool:
        # Use current holiday_days if available
        days = 0
        try:
            days = int(
                self.data.get("shortcuts", {})
                .get("ShortcutsData", {})
                .get("holiday_days", 0)
            )
        except Exception:
            days = 0
        return await self._send_shortcut(
            "shrtct_holiday", enable, additional_value=days
        )

    async def async_set_dhw_eco_offset(self, value: float) -> bool:
        form_data = [
            ("param_name", "boiler_eco_offset"),
            ("param_value", str(round(value, 1))),
            ("page", "1"),
        ]
        return await self._send_set_request("main", form_data)

    async def async_set_dhw_comfort_offset(self, value: float) -> bool:
        form_data = [
            ("param_name", "boiler_comfort_offset"),
            ("param_value", str(round(value, 1))),
            ("page", "1"),
        ]
        return await self._send_set_request("main", form_data)

    async def async_set_dhw_default_mode(self, mode: int) -> bool:
        form_data = [
            ("param_name", "default_mode"),
            ("param_value", str(int(mode))),
            ("page", "1"),
        ]
        return await self._send_set_request("main", form_data)

    async def _send_shortcut(
        self, param_name: str, enable: bool, additional_value: Optional[int] = None
    ) -> bool:
        form_data = [
            ("param_name", param_name),
            ("param_value", "1" if enable else "0"),
            ("page", "2"),
        ]
        if additional_value is not None:
            form_data.append(("additional_value", str(additional_value)))
        return await self._send_set_request("shortcuts", form_data)

    async def _send_set_request(self, query_key, form_data):
        try:
            result = await self._request_with_retries(
                "POST", self.api_queries_set[query_key], form_data
            )
            if result and result.get("result") == "success":
                await self.async_request_refresh()
                return True
            return False
        except UpdateFailed:
            return False


# Compatibility alias for existing code
KronotermCoordinator = KronotermMainCoordinator
