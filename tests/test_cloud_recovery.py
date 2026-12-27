"""Errori del cloud: accesso negato, connessioni chiuse, limiti sui login.

Home Assistant e aiohttp sono sostituiti da moduli finti: qui si prova solo la
logica del coordinator contro un cloud simulato.
"""

import asyncio
import datetime
import importlib
import json
import pathlib
import sys
import types
from zoneinfo import ZoneInfo

import pytest

COMPONENT = pathlib.Path(__file__).resolve().parent.parent / "custom_components/kronoterm"
DENIED = {"result": "failure", "desc": "Errore (Access denied!)"}
FIXTURES = pathlib.Path(__file__).parent / "fixtures"
INFO = json.loads((FIXTURES / "info_base.json").read_text("utf-8"))
SYSTEM = json.loads((FIXTURES / "system_data.json").read_text("utf-8"))
HOURS = json.loads((FIXTURES / "operating_hours.json").read_text("utf-8"))
LOOP1 = json.loads((FIXTURES / "loop1.json").read_text("utf-8"))
DHW = json.loads((FIXTURES / "dhw.json").read_text("utf-8"))
TREND = json.loads((FIXTURES / "trend_power.json").read_text("utf-8"))
DEFROSTS = json.loads((FIXTURES / "trend_defrost_days.json").read_text("utf-8"))
FREQUENCIES = json.loads((FIXTURES / "trend_frequency_days.json").read_text("utf-8"))
MAIN = {"ModbusReg": [{"address": 2103, "value": 5}]}


class ClientError(Exception):
    pass


class ClientConnectionError(ClientError):
    pass


class ClientResponseError(ClientError):
    def __init__(self, info, history, status, message):
        super().__init__(message)
        self.status = status


class UpdateFailed(Exception):
    pass


class AuthFailed(Exception):
    pass


class FakeUpdateCoordinator:
    def __init__(self, hass, logger, **kwargs):
        self.data = None

    async def async_config_entry_first_refresh(self):
        self.data = await self._async_update_data()

    async def async_shutdown(self):
        pass


class FakeStore:
    """Il disco è `files`: testo JSON per chiave, come il vero Store."""

    files = {}

    def __init__(self, hass, version, key, **kwargs):
        self.version, self.key = version, key
        self.pending = None
        self.delays = []

    async def async_load(self):
        if self.key not in self.files:
            return None
        saved = json.loads(self.files[self.key])
        if saved["version"] != self.version:
            raise NotImplementedError
        return saved["data"]

    async def async_save(self, data):
        self.pending = None
        self.files[self.key] = json.dumps({"version": self.version, "data": data})

    def async_delay_save(self, data_func, delay=0):
        self.pending = data_func
        self.delays.append(delay)

    async def flush(self):
        """Il tempo dell'attesa è passato, o Home Assistant si ferma."""
        if self.pending:
            await self.async_save(self.pending())


@pytest.fixture
def mod(monkeypatch):
    def fake(name, **attrs):
        module = types.ModuleType(name)
        module.__path__ = []
        module.__dict__.update(attrs)
        monkeypatch.setitem(sys.modules, name, module)
        return module

    errors = {
        "ClientError": ClientError,
        "ClientConnectionError": ClientConnectionError,
        "ClientResponseError": ClientResponseError,
    }
    fake(
        "aiohttp",
        BasicAuth=lambda user, password: (user, password),
        ClientTimeout=lambda total: total,
        ClientSession=object,
    )
    fake("aiohttp.client_exceptions", **errors)
    fake("homeassistant")
    fake("homeassistant.core", HomeAssistant=object)
    fake(
        "homeassistant.exceptions",
        ConfigEntryAuthFailed=AuthFailed,
        HomeAssistantError=type("HomeAssistantError", (Exception,), {}),
    )
    fake("homeassistant.helpers", entity_registry=None)
    fake(
        "homeassistant.helpers.update_coordinator",
        DataUpdateCoordinator=FakeUpdateCoordinator,
        UpdateFailed=UpdateFailed,
    )
    fake("homeassistant.helpers.storage", Store=FakeStore)
    fake("homeassistant.components")
    fake("homeassistant.components.recorder", get_instance=None)
    fake("homeassistant.components.recorder.models", StatisticMeanType=None)
    fake(
        "homeassistant.components.recorder.statistics",
        async_import_statistics=None,
        statistics_during_period=None,
    )
    fake("homeassistant.util", dt=types.SimpleNamespace(now=datetime.datetime.now))
    monkeypatch.setattr(FakeStore, "files", {})
    package = fake("kronoterm_fake")
    package.__path__ = [str(COMPONENT)]
    yield importlib.import_module("kronoterm_fake.coordinator")
    for name in [n for n in sys.modules if n.startswith("kronoterm_fake.")]:
        del sys.modules[name]


FAIL = object()


class Response:
    request_info = None
    history = ()

    def __init__(self, body):
        self.body = body
        self.status = 500 if body is FAIL else 200

    async def json(self):
        return self.body

    async def text(self):
        return json.dumps(self.body)


class Cloud:
    """Cloud simulato: `answer(page, web)` decide la risposta di ogni pagina."""

    def __init__(self):
        self.answer = lambda page, web: self.good(page)
        self.down = False
        self.handshakes = self.web_logins = 0
        self.pages = []
        self.forms = {}
        self.defrost_days = []  # giorno dell'anno di ogni richiesta
        self.active = self.peak = 0
        self.cookie_jar = types.SimpleNamespace(
            filter_cookies=lambda url: {"PHPSESSID": "x"}
        )

    @staticmethod
    def good(page):
        if page == "5/3":
            return dict(MAIN)
        if page == "1/1":
            return INFO
        if page == "1/2":
            return SYSTEM
        if page == "3/5":
            return HOURS
        if page == "4/1":
            return TREND
        if page == "4/1 day":  # stessa pagina, tendenze di un giorno intero
            return DEFROSTS["2026-12-25"]
        if page == "1/11":
            return {"AlarmsData": [], "result": "success"}
        if page == "4/4":
            return {"trend_consumption": {"CompHeating": [1]}}
        return {"result": "success"}

    def get(self, url, **kwargs):
        return self._request(url, kwargs)

    post = get

    def _request(self, url, kwargs):
        cloud = self

        class Context:
            async def __aenter__(self):
                cloud.active += 1
                cloud.peak = max(cloud.peak, cloud.active)
                for _ in range(3):
                    await REAL_SLEEP(0)
                params = kwargs.get("params") or {}
                if "login=1" in url:
                    cloud.web_logins += 1
                elif "Menu" in params:
                    cloud.handshakes += 1
                else:
                    page = f"{params['TopPage']}/{params['Subpage']}"
                    if page == "4/1" and ("type", "day") in kwargs["data"]:
                        page = "4/1 day"
                        cloud.defrost_days.append(int(dict(kwargs["data"])["d1"]))
                    cloud.pages.append(page)
                    cloud.forms[page] = kwargs.get("data")
                if cloud.down:
                    cloud.active -= 1
                    raise ClientConnectionError("Server disconnected")
                if "login=1" in url:
                    return Response({})
                if "Menu" in params:
                    return Response({"hp_id": 1})
                return Response(cloud.answer(page, kwargs["auth"] is None))

            async def __aexit__(self, *exc):
                cloud.active -= 1

        return Context()


REAL_SLEEP = asyncio.sleep


@pytest.fixture
def env(mod, monkeypatch):
    """Coordinator, cloud simulato, orologio e attese registrate."""
    cloud = Cloud()
    clock = types.SimpleNamespace(now=10_000.0, sleeps=[])

    async def sleep(seconds):
        clock.sleeps.append(seconds)
        await REAL_SLEEP(0)

    monkeypatch.setattr(mod, "time", types.SimpleNamespace(monotonic=lambda: clock.now))
    monkeypatch.setattr(mod.asyncio, "sleep", sleep)
    clock.today = datetime.datetime(2026, 12, 24, 9, 37)
    monkeypatch.setattr(mod.dt_util, "now", lambda: clock.today)
    entry = types.SimpleNamespace(
        options={}, data={"username": "u", "password": "p"}, entry_id="e"
    )

    def make(cls="KronotermMainCoordinator"):
        coordinator = getattr(mod, cls)(None, cloud, entry)

        async def nothing():
            return None

        coordinator._sync_previous_day_statistics = nothing
        coordinator._async_maybe_refresh_schedules = nothing
        return coordinator

    return types.SimpleNamespace(make=make, cloud=cloud, clock=clock)


def test_denied_main_page_degrades_without_new_logins(env, caplog):
    env.cloud.answer = lambda page, web: DENIED if page == "5/3" else Cloud.good(page)

    def warnings():
        return [r.getMessage() for r in caplog.records if r.levelname == "WARNING"]

    async def run():
        c = env.make()
        await c._perform_login()
        for _ in range(5):
            data = await c._async_update_data()
            assert {"address": 2103, "value": 4.5} in data["main"]["ModbusReg"]
            assert data["loop1"] == {"result": "success"}
            env.clock.now += 300
        assert env.cloud.pages.count("5/3") == 5  # una richiesta per ciclo
        assert env.cloud.pages.count("1/2") == 5  # già letta, nessuna in più
        assert env.cloud.pages.count("3/5") == 5  # ore: una in più per ciclo
        assert env.cloud.pages.count("4/1") == 5  # potenza: una in più per ciclo
        assert env.cloud.pages.count("1/11") == 1  # allarmi: una ogni 30 minuti
        assert "1/1" not in env.cloud.pages
        assert len(warnings()) == 1 and "denies access" in warnings()[0]

        env.clock.now += 6 * 3600
        await c._async_update_data()
        assert len(warnings()) == 2

        env.cloud.answer = lambda page, web: Cloud.good(page)
        assert (await c._async_update_data())["main"] == MAIN
        assert "available again" in warnings()[2]

    asyncio.run(run())
    assert env.cloud.handshakes == 1 and env.cloud.web_logins == 0


def test_fallback_starts_when_the_last_good_data_expires(env):
    async def run():
        c = env.make()
        await c._perform_login()
        assert (await c._async_update_data())["main"] == MAIN
        env.cloud.pages.clear()  # il primo aggiornamento legge anche i giorni passati
        env.cloud.answer = lambda page, web: (
            DENIED if page == "5/3" else Cloud.good(page)
        )
        for _ in range(3):
            assert (await c._async_update_data())["main"] == MAIN
        requests = len(env.cloud.pages)
        data = await c._async_update_data()
        assert {"address": 2104, "value": 39.1} in data["main"]["ModbusReg"]
        assert {"address": 2090, "value": 4469} in data["main"]["ModbusReg"]
        assert {"address": 2129, "value": 2394} in data["main"]["ModbusReg"]
        # Solo adesso le pagine delle ore e della potenza, e una volta sola
        for page in ("3/5", "4/1"):
            assert page not in env.cloud.pages[:requests]
            assert env.cloud.pages.count(page) == 1
        assert env.cloud.pages.count("1/11") == 1
        assert len(env.cloud.pages) - requests == requests // 3 + 3

        env.cloud.answer = lambda page, web: Cloud.good(page)
        assert (await c._async_update_data())["main"] == MAIN  # i dati veri vincono
        assert env.cloud.pages.count("3/5") == env.cloud.pages.count("4/1") == 1

    asyncio.run(run())


@pytest.mark.parametrize("answer", [DENIED, {}, {"result": "success"}, None])
def test_failed_fallback_page_does_not_break_the_poll(env, answer):
    env.cloud.answer = lambda page, web: (
        DENIED if page == "5/3" else answer if page in ("1/2", "3/5", "4/1") else Cloud.good(page)
    )
    if answer is None:  # errore HTTP
        env.cloud.answer = lambda page, web: (
            DENIED if page == "5/3" else FAIL if page in ("1/2", "3/5", "4/1") else Cloud.good(page)
        )

    async def run():
        c = env.make()
        await c._perform_login()
        data = await c._async_update_data()
        assert data["main"] is None
        assert data["loop1"] == {"result": "success"}

    asyncio.run(run())


@pytest.mark.parametrize("answer", [DENIED, {}, {"result": "success"}, FAIL])
def test_failed_hours_page_leaves_the_rest_of_the_fallback(env, answer):
    env.cloud.answer = lambda page, web: (
        DENIED if page == "5/3" else answer if page == "3/5" else Cloud.good(page)
    )

    async def run():
        c = env.make()
        await c._perform_login()
        for _ in range(2):
            data = await c._async_update_data()
            addresses = {reg["address"] for reg in data["main"]["ModbusReg"]}
            assert 2103 in addresses and 2090 not in addresses
            assert c._session_valid  # nessun nuovo login per questa pagina

    asyncio.run(run())
    assert env.cloud.handshakes == 1 and env.cloud.web_logins == 0


def _registers(data):
    return {reg["address"]: reg["value"] for reg in data["main"]["ModbusReg"]}


def test_offsets_and_power_reach_the_registers(env):
    pages = {"5/3": DENIED, "1/5": LOOP1, "1/9": DHW}
    env.cloud.answer = lambda page, web: pages.get(page) or Cloud.good(page)

    async def run():
        c = env.make()
        await c._perform_login()
        regs = _registers(await c._async_update_data())
        assert (regs[2047], regs[2048], regs[2030], regs[2031]) == (-0.5, 0.5, -5, 6)
        assert regs[2129] == 2394 and regs[2160] == 21.4
        assert not {2002, 2003} & set(regs)  # serie non presenti nella risposta

    asyncio.run(run())
    assert sorted(env.cloud.forms["4/1"]) == [
        ("aValues[]", "27"),
        ("aValues[]", "29"),
        ("d1", "358"),
        ("d2", "9"),
        ("dValues[]", "70"),
        ("dValues[]", "8"),
        ("type", "hour"),
        ("year", "2026"),
    ]


@pytest.mark.parametrize("answer", [DENIED, {}, {"result": "failure"}, FAIL])
def test_failed_power_page_leaves_the_rest_and_is_never_reused(env, answer):
    pages = {"5/3": DENIED}
    env.cloud.answer = lambda page, web: pages.get(page, Cloud.good(page))

    async def run():
        c = env.make()
        await c._perform_login()
        assert 2129 in _registers(await c._async_update_data())
        pages["4/1"] = answer
        regs = _registers(await c._async_update_data())
        assert 2129 not in regs and regs[2090] == 4469
        assert c._session_valid

    asyncio.run(run())
    assert env.cloud.handshakes == 1 and env.cloud.web_logins == 0


def test_hours_and_trend_are_stored_only_while_main_is_denied(env):
    trend = json.loads(json.dumps(TREND))
    trend["trend_data"]["D8"] = {"ts": [], "ev": [], "last": [1797878392, 0]}
    trend["trend_data"]["D70"] = {"ts": [1798101416], "ev": [1], "last": [1798091789, 0]}
    pages = {"5/3": DENIED, "4/1": trend}
    env.cloud.answer = lambda page, web: pages.get(page) or Cloud.good(page)

    async def run():
        c = env.make()
        await c._perform_login()
        data = await c._async_update_data()
        assert data["operating_hours"]["OperatingHours"]["mainCircPump"] == 6099
        assert data["trend"] == {"inverter_frequency": 100}
        regs = _registers(data)
        assert (regs[2003], regs[2002]) == (0, 1)

        del pages["5/3"]
        requests = len(env.cloud.pages)
        data = await c._async_update_data()
        assert "operating_hours" not in data and "trend" not in data
        assert not {"3/5", "4/1"} & set(env.cloud.pages[requests:])

    asyncio.run(run())


def test_alarms_are_read_every_half_hour_and_only_while_main_is_denied(env):
    alarms = {"AlarmsData": [{"number": "5051", "desc": "x"}], "result": "success"}
    pages = {"1/11": alarms}
    env.cloud.answer = lambda page, web: pages.get(page) or Cloud.good(page)

    def reads():
        return env.cloud.pages.count("1/11")

    async def run():
        c = env.make()
        await c._perform_login()
        assert "alarms" not in await c._async_update_data()
        assert reads() == 0

        pages["5/3"] = DENIED
        c._last_good.clear()
        for _ in range(6):  # 25 minuti
            assert (await c._async_update_data())["alarms"] == alarms
            env.clock.now += 299
        assert reads() == 1
        env.clock.now += 10
        for answer in (DENIED, {"result": "success"}, FAIL):
            pages["1/11"] = answer
            env.clock.now += 1800
            before = reads()
            for _ in range(2):  # anche una lettura fallita vale per mezz'ora
                data = await c._async_update_data()
                assert data["alarms"] == alarms and data["main"]
            assert reads() > before
            done = reads()
            await c._async_update_data()
            assert reads() == done
        assert c._session_valid

    asyncio.run(run())
    assert env.cloud.handshakes == 1 and env.cloud.web_logins == 0


def test_last_good_data_is_kept_then_dropped(env):
    async def run():
        c = env.make()
        await c._perform_login()
        await c._async_update_data()
        env.cloud.answer = lambda page, web: (
            DENIED if page == "5/3" else Cloud.good(page)
        )
        seen = []
        for _ in range(4):
            env.clock.now += 300
            seen.append((await c._async_update_data())["main"])
        assert seen[:3] == [MAIN, MAIN, MAIN] and seen[3] != MAIN

    asyncio.run(run())


def test_dropped_connections_do_not_flood_the_cloud(env, caplog):
    async def run():
        c = env.make()
        await c._perform_login()
        good = await c._async_update_data()
        assert env.cloud.peak <= 2
        env.cloud.down = True
        env.cloud.pages.clear()
        env.clock.sleeps.clear()
        assert await c._async_update_data() == good

    asyncio.run(run())
    assert len(env.cloud.pages) <= 6  # 2 richieste x 3 tentativi, le altre saltate
    assert set(env.clock.sleeps) == {5, 15}
    assert env.cloud.handshakes == 1 and env.cloud.web_logins == 0
    assert len([r for r in caplog.records if r.levelname == "WARNING"]) == 1


def test_nothing_available_fails_the_update(env):
    async def run():
        c = env.make()
        await c._perform_login()
        env.cloud.down = True
        with pytest.raises(UpdateFailed, match="Server disconnected"):
            await c._async_update_data()

    asyncio.run(run())


def test_dropped_login_is_not_reported_as_wrong_credentials(env):
    env.cloud.down = True

    async def run():
        with pytest.raises(UpdateFailed, match="not reachable"):
            await env.make()._perform_login()

    asyncio.run(run())
    assert env.cloud.handshakes == 3 and env.cloud.web_logins == 0


def test_expired_session_logs_in_once_and_then_waits(env):
    redirect = {"result": "action", "js": "window.location='/'"}

    async def run():
        c = env.make()
        await c._perform_login()
        await c._async_update_data()
        env.cloud.answer = lambda page, web: redirect
        await c._async_update_data()
        assert env.cloud.handshakes == 2
        env.clock.now += 30
        await c._async_update_data()
        assert env.cloud.handshakes == 2  # meno di 2 minuti: nessun login
        env.clock.now += 120
        await c._async_update_data()
        assert env.cloud.handshakes == 3
        env.clock.now += 130
        with pytest.raises(UpdateFailed, match="postponed"):  # dati ormai scaduti
            await c._async_update_data()
        assert env.cloud.handshakes == 3  # l'attesa è raddoppiata

    asyncio.run(run())


def test_dhw_coordinator_still_works(env):
    async def run():
        c = env.make("KronotermDHWCoordinator")
        await c._perform_login()
        good = await c._async_update_data()
        assert good["main"] == INFO  # nel cloud ACS la pagina main è 1/1
        assert good["loop1"] is None
        env.cloud.down = True
        assert await c._async_update_data() == good

    asyncio.run(run())


def _rome(*when):
    return datetime.datetime(*when, tzinfo=ZoneInfo("Europe/Rome"))


def _defrost_cloud(env, failing=()):
    """Giorni della fixture; gli altri non hanno sbrinamenti. `failing`: d1 negati."""

    def answer(page, web):
        if page != "4/1 day":
            return Cloud.good(page)
        number = env.cloud.defrost_days[-1]
        if number in failing:
            return DENIED
        date = datetime.date(2026, 1, 1) + datetime.timedelta(days=number - 1)
        return DEFROSTS.get(date.isoformat(), DEFROSTS["2026-12-25"])

    env.cloud.answer = answer
    env.clock.today = _rome(2026, 12, 26, 12, 0)


def test_missing_days_are_read_in_one_poll_with_pauses_then_only_today(env):
    _defrost_cloud(env)

    async def run():
        c = env.make()
        await c._perform_login()
        env.clock.sleeps.clear()
        data = await c._async_update_data()
        # 26 dicembre = 360. Oggi, poi i 6 giorni prima dal più recente
        assert env.cloud.defrost_days == [360, 359, 358, 357, 356, 355, 354]
        assert env.clock.sleeps == [2] * 6
        assert data["defrost_history"]["starts_24h"] == 3
        timeline = data["defrost_history"]["timeline"]
        assert timeline["days"] == 6 and timeline["missing_days"] == []
        starts = [episode["start"] for episode in timeline["episodes"]]
        assert starts == [1798066680, 1798100000, 1798264978, 1798270227, 1798275610]
        for _ in range(3):
            await c._async_update_data()
        assert env.cloud.defrost_days[7:] == [360, 360, 360]
        assert env.clock.sleeps == [2] * 6

    asyncio.run(run())
    assert sorted(env.cloud.forms["4/1 day"]) == [
        ("aValues[]", "27"),
        ("d1", "360"),
        ("d2", "0"),
        ("dValues[]", "24"),
        ("type", "day"),
        ("year", "2026"),
    ]
    assert env.cloud.handshakes == 1 and env.cloud.web_logins == 0


def test_inverter_frequency_comes_with_the_same_request(env):
    _defrost_cloud(env)
    defrosts_only = env.cloud.answer

    def answer(page, web):
        if page != "4/1 day":
            return defrosts_only(page, web)
        date = datetime.date(2026, 1, 1) + datetime.timedelta(env.cloud.defrost_days[-1] - 1)
        return FREQUENCIES.get(date.isoformat(), FREQUENCIES["2026-12-24"])

    env.cloud.answer = answer

    async def run():
        c = env.make()
        await c._perform_login()
        data = await c._async_update_data()
        assert data["inverter_history"]["estimated_load"] == 100
        assert data["inverter_history"]["cycles_24h"] == 4
        assert data["defrost_history"]["starts_24h"] == 3
        assert all(day["hz"] for day in data["inverter_history"]["timeline"]["days"])
        # Una richiesta per giorno, per tutte e due le serie
        assert env.cloud.defrost_days == [360, 359, 358, 357, 356, 355, 354]
        # Cloud che nega tutto: dopo le letture tollerate il valore non c'è più
        env.cloud.answer = lambda page, web: DENIED if page == "4/1 day" else Cloud.good(page)
        for _ in range(4):
            data = await c._async_update_data()
        assert data["inverter_history"] is None

    asyncio.run(run())


def test_heat_pump_without_the_frequency_keeps_its_defrosts(env):
    _defrost_cloud(env)  # questa fixture non ha V27

    async def run():
        c = env.make()
        await c._perform_login()
        data = await c._async_update_data()
        assert data["inverter_history"] == {}
        assert len(data["defrost_history"]["timeline"]["episodes"]) == 5

    asyncio.run(run())


def test_defrost_day_that_has_just_ended_is_read_once_more(env):
    _defrost_cloud(env)

    async def run():
        c = env.make()
        await c._perform_login()
        for _ in range(8):
            await c._async_update_data()
        env.cloud.defrost_days.clear()
        env.clock.today = _rome(2026, 12, 27, 0, 3)
        for _ in range(2):  # nella prima ora i dati di ieri possono non essere completi
            history = (await c._async_update_data())["defrost_history"]
            assert history["starts_24h"] == 3
            assert history["timeline"]["missing_days"] == []
        env.clock.today = _rome(2026, 12, 27, 1, 3)
        for _ in range(3):
            await c._async_update_data()
        assert env.cloud.defrost_days == [361, 361, 361, 360, 361, 361]
        # Capodanno: anno e giorno sono quelli del giorno chiesto
        env.clock.today = _rome(2027, 1, 1, 9, 0)
        env.cloud.defrost_days.clear()
        await c._async_update_data()
        assert env.cloud.defrost_days == [1, 365, 364, 363, 362, 361]
        assert ("year", "2026") in env.cloud.forms["4/1 day"]
        await c._async_update_data()
        assert {("year", "2027"), ("d1", "1")} <= set(env.cloud.forms["4/1 day"])

    asyncio.run(run())


def test_defrost_past_day_that_fails_does_not_block_the_others(env):
    failing = {359}
    _defrost_cloud(env, failing)

    async def run():
        c = env.make()
        await c._perform_login()
        history = (await c._async_update_data())["defrost_history"]
        # Al primo errore ci si ferma fino al prossimo aggiornamento
        assert env.cloud.defrost_days == [360, 359]
        assert history["starts_24h"] is None and len(history["timeline"]["missing_days"]) == 6
        env.cloud.defrost_days.clear()
        history = (await c._async_update_data())["defrost_history"]
        assert env.cloud.defrost_days == [360, 358, 357, 356, 355, 354, 359]
        assert history["starts_24h"] is None
        assert history["timeline"]["missing_days"] == ["2026-12-25"]
        failing.clear()
        history = (await c._async_update_data())["defrost_history"]
        assert history["starts_24h"] == 3 and history["timeline"]["missing_days"] == []
        assert c._session_valid

    asyncio.run(run())
    assert env.cloud.handshakes == 1 and env.cloud.web_logins == 0


def test_defrosts_of_today_are_kept_for_a_few_polls_then_dropped(env):
    failing = set()
    _defrost_cloud(env, failing)

    async def run():
        c = env.make()
        await c._perform_login()
        for _ in range(7):
            good = (await c._async_update_data())["defrost_history"]
        failing.add(360)
        seen = [(await c._async_update_data()) for _ in range(5)]
        assert [data["defrost_history"] == good for data in seen] == [True] * 3 + [False] * 2
        assert seen[-1]["defrost_history"] is None and seen[-1]["main"] == MAIN
        failing.clear()
        env.cloud.defrost_days.clear()
        assert (await c._async_update_data())["defrost_history"] == good
        assert env.cloud.defrost_days == [360]  # i giorni passati non si rileggono

    asyncio.run(run())


def test_yesterdays_page_is_never_shown_as_today(env):
    failing = {361}
    _defrost_cloud(env, failing)

    async def run():
        c = env.make()
        await c._perform_login()
        for _ in range(7):
            await c._async_update_data()
        env.clock.today = _rome(2026, 12, 27, 0, 3)
        assert (await c._async_update_data())["defrost_history"] is None

    asyncio.run(run())


@pytest.mark.parametrize("answer", [{}, FAIL, {"trend_data": {"type": "day"}}])
def test_defrosts_not_available_leave_the_rest_of_the_poll(env, answer):
    env.cloud.answer = lambda page, web: answer if page == "4/1 day" else Cloud.good(page)

    async def run():
        c = env.make()
        await c._perform_login()
        for _ in range(3):
            data = await c._async_update_data()
            assert data["main"] == MAIN and data["defrost_history"] is None
        assert env.cloud.pages.count("4/1 day") == 3 and c._session_valid

    asyncio.run(run())
    assert env.cloud.handshakes == 1


def _all_series_cloud(env):
    """Tutti i giorni con sbrinamenti e frequenza insieme, come il vero cloud."""
    _defrost_cloud(env)
    defrosts = env.cloud.answer

    def answer(page, web):
        if page != "4/1 day":
            return defrosts(page, web)
        date = datetime.date(2026, 1, 1) + datetime.timedelta(env.cloud.defrost_days[-1] - 1)
        frequency = FREQUENCIES.get(date.isoformat(), FREQUENCIES["2026-12-24"])
        both = {**defrosts(page, web)["trend_data"], **frequency["trend_data"]}
        both["D24"] = defrosts(page, web)["trend_data"]["D24"]
        return {"trend_data": both}

    env.cloud.answer = answer


def test_restart_has_every_value_at_the_first_refresh_and_reads_only_today(env):
    _all_series_cloud(env)

    async def run():
        first = env.make()
        await first.async_initialize()
        await first._trend_store.flush()
        env.cloud.defrost_days.clear()
        env.clock.sleeps.clear()
        second = env.make()
        await second.async_initialize()
        assert env.cloud.defrost_days == [360] and env.clock.sleeps == []
        for page in ("defrost_history", "inverter_history"):
            assert second.data[page] == first.data[page]
        assert second.data["defrost_history"]["starts_24h"] == 3
        assert second.data["defrost_history"]["timeline"]["missing_days"] == []
        assert second.data["inverter_history"]["cycles_24h"] == 4
        assert all(day["hz"] for day in second.data["inverter_history"]["timeline"]["days"])

    asyncio.run(run())


def test_restart_after_a_stop_reads_only_the_days_not_complete(env):
    _all_series_cloud(env)

    async def run():
        first = env.make()
        await first.async_initialize()
        await first._trend_store.flush()  # il 26 è salvato alle 12: non è completo
        env.cloud.defrost_days.clear()
        env.clock.today = _rome(2026, 12, 28, 9, 0)
        second = env.make()
        await second.async_initialize()
        assert env.cloud.defrost_days == [362, 361, 360]
        assert min(second._trend_days) == datetime.date(2026, 12, 22)  # il 20 e il 21 sono scaduti

    asyncio.run(run())


def test_restart_in_the_first_hour_reads_yesterday_now_and_again_after_one(env):
    _all_series_cloud(env)

    async def run():
        first = env.make()
        await first.async_initialize()
        await first._trend_store.flush()
        env.clock.today = _rome(2026, 12, 27, 0, 20)
        env.cloud.defrost_days.clear()
        second = env.make()
        await second.async_initialize()
        assert second.data["defrost_history"]["starts_24h"] == 3
        assert env.cloud.defrost_days == [361, 360]
        await second._trend_store.flush()
        saved = await second._trend_store.async_load()
        complete = {day["date"]: day["complete"] for day in saved["days"]}
        assert complete["2026-12-26"] is False and complete["2026-12-25"] is True
        env.clock.today = _rome(2026, 12, 27, 1, 5)
        for _ in range(2):
            await second._async_update_data()
        assert env.cloud.defrost_days == [361, 360, 361, 360, 361]
        # Riavvio dopo la rilettura: ieri è completo e non si chiede più
        await second._trend_store.flush()
        env.cloud.defrost_days.clear()
        await env.make().async_initialize()
        assert env.cloud.defrost_days == [361]

    asyncio.run(run())


@pytest.mark.parametrize(
    "content",
    ["{", '{"version": 2, "data": {"days": []}}', '{"version": 1, "data": [1]}',
     '{"version": 1, "data": {"days": [{"date": "2026-12-25", "complete": true}, 7]}}'],
)
def test_unusable_file_is_like_a_first_install(env, caplog, content):
    _all_series_cloud(env)

    async def run():
        c = env.make()
        c._trend_store.files[c._trend_store.key] = content
        await c.async_initialize()
        assert len(env.cloud.defrost_days) == 7
        assert c.data["defrost_history"]["starts_24h"] == 3

    asyncio.run(run())
    assert not [r for r in caplog.records if r.levelname in ("WARNING", "ERROR")]


def test_past_days_are_saved_soon_and_today_does_not_put_them_off(env):
    _all_series_cloud(env)

    async def run():
        c = env.make()
        await c.async_initialize()
        await c._async_update_data()
        assert c._trend_store.delays == [10, 10]
        await c._trend_store.flush()
        await c._async_update_data()
        assert c._trend_store.delays[2:] == [1800]
        # Ricaricare l'integrazione scrive subito quello che manca, una volta sola
        c._trend_store.files.clear()
        await c.async_shutdown()
        assert list(c._trend_store.files) == ["kronoterm.e.trends"]
        c._trend_store.files.clear()
        await c.async_shutdown()
        assert not c._trend_store.files

    asyncio.run(run())


def test_dropped_connection_during_the_backfill_stops_it(env):
    _all_series_cloud(env)
    answer = env.cloud.answer

    def drop_at_358(page, web):
        if page == "4/1 day" and env.cloud.defrost_days[-1] == 358:
            raise ClientConnectionError("Server disconnected")
        return answer(page, web)

    env.cloud.answer = drop_at_358

    async def run():
        c = env.make()
        await c.async_initialize()
        # Tre tentativi con le attese lunghe, poi basta: gli altri giorni aspettano
        assert env.cloud.defrost_days == [360, 359, 358, 358, 358]
        assert env.clock.sleeps == [2, 2, 5, 15]
        assert c.data["defrost_history"]["starts_24h"] == 3

    asyncio.run(run())


def test_today_failing_does_not_start_the_backfill(env):
    _defrost_cloud(env, {360})

    async def run():
        c = env.make()
        await c._perform_login()
        await c._async_update_data()
        assert env.cloud.defrost_days == [360]

    asyncio.run(run())


class SchedulePortal:
    """Orari sul portale: stessi punti per ogni giorno, letti da 2/3 e 2/7."""

    def __init__(self, cloud):
        self.cloud = cloud
        self.broken = False
        self.points = [(12, 3), (18, 0), (20, 1), (23, 0)]
        cloud.answer = self.answer

    def answer(self, page, web):
        if page not in ("2/3", "2/7"):
            return Cloud.good(page)
        if self.broken:
            return {"result": "failure"}
        return {
            "result": "success",
            "current_day": int(self.cloud.forms[page]["day"]),
            "LastSetIntervalMode": 0,
            "ScheduleData": [
                {"hour": h, "minute": 0, "status": s} for h, s in self.points
            ],
        }


OLD_WEEK = [(720, 1080, 3), (1200, 1380, 1)]
NEW_WEEK = [(480, 1080, 1), (1080, 1140, 2)]


@pytest.fixture
def schedules(env, mod, monkeypatch):
    """Coordinator con la vera rilettura degli orari e un orologio UTC."""
    clock = types.SimpleNamespace(
        now=datetime.datetime(2026, 12, 27, 16, 55, tzinfo=datetime.timezone.utc)
    )
    monkeypatch.setattr(mod.dt_util, "utcnow", lambda: clock.now, raising=False)
    c = env.make()
    del c._async_maybe_refresh_schedules  # torna il metodo della classe
    c.hass = types.SimpleNamespace(
        async_create_background_task=lambda coro, name: asyncio.create_task(coro)
    )
    c.async_update_listeners = lambda: None

    async def poll():
        await c._async_maybe_refresh_schedules()
        await c._schedule_task

    def slots(circuit, day):
        return [
            (i.start, i.end, i.mode) for i in c.schedules[circuit][day] if i.mode
        ]

    return types.SimpleNamespace(
        c=c, clock=clock, poll=poll, slots=slots, portal=SchedulePortal(env.cloud)
    )


@pytest.mark.parametrize("circuit", ["dhw", "floor"])
def test_schedule_changed_on_the_portal_is_read_within_ten_minutes(schedules, circuit):
    env = schedules

    async def run():
        await env.poll()
        assert env.slots(circuit, 0) == OLD_WEEK
        env.portal.points = [(8, 1), (18, 2), (19, 0)]
        env.clock.now += datetime.timedelta(minutes=5)
        await env.poll()
        assert env.slots(circuit, 0) == OLD_WEEK  # non a ogni aggiornamento
        env.clock.now += datetime.timedelta(minutes=5)
        await env.poll()
        for day in range(7):
            assert env.slots(circuit, day) == NEW_WEEK

    asyncio.run(run())


def test_schedule_interval_counts_from_the_start_of_the_read(schedules):
    env = schedules
    start = env.clock.now

    async def run():
        # La lettura dura qualche secondo: non deve far saltare un aggiornamento.
        original = env.c._async_read_schedule_day

        async def slow(*args, **kwargs):
            env.clock.now += datetime.timedelta(seconds=1)
            return await original(*args, **kwargs)

        env.c._async_read_schedule_day = slow
        await env.poll()
        env.portal.points = [(8, 1), (18, 2), (19, 0)]
        env.clock.now = start + datetime.timedelta(minutes=10)
        await env.poll()
        assert env.slots("dhw", 0) == NEW_WEEK

    asyncio.run(run())


def test_schedule_read_failure_keeps_the_old_week_and_warns_once(schedules, caplog):
    env = schedules

    def warnings():
        return [r.getMessage() for r in caplog.records if r.levelname == "WARNING"]

    async def run():
        await env.poll()
        assert warnings() == []
        env.portal.broken = True
        env.clock.now += datetime.timedelta(minutes=10)
        await env.poll()
        assert env.slots("dhw", 0) == OLD_WEEK
        assert len(warnings()) == 1  # un avviso per lettura, non uno per giorno
        assert "14 giorni su 14" in warnings()[0]
        assert "ultimi orari letti" in warnings()[0]

    asyncio.run(run())


def test_schedule_can_be_read_again_on_request(schedules, env):
    """homeassistant.update_entity: solo il circuito chiesto, senza aspettare."""
    s = schedules

    async def run():
        await s.poll()
        s.portal.points = [(8, 1), (18, 2), (19, 0)]
        env.cloud.pages.clear()
        await s.c.async_refresh_schedules(("dhw",))
        assert env.cloud.pages == ["2/7"] * 7
        assert s.slots("dhw", 0) == NEW_WEEK
        assert s.slots("floor", 0) == OLD_WEEK

    asyncio.run(run())


def test_schedule_sensor_update_reads_its_circuit(mod, monkeypatch):
    def fake(name, **attrs):
        module = types.ModuleType(name)
        module.__dict__.update(attrs)
        monkeypatch.setitem(sys.modules, name, module)

    fake(
        "homeassistant.components.sensor",
        SensorDeviceClass=types.SimpleNamespace(ENUM="enum"),
        SensorEntity=type("SensorEntity", (), {"enabled": True}),
    )
    monkeypatch.setattr(
        sys.modules["homeassistant.core"], "callback", lambda f: f, raising=False
    )
    fake("homeassistant.helpers.event", async_track_time_change=None)
    monkeypatch.setattr(
        sys.modules["homeassistant.helpers.update_coordinator"],
        "CoordinatorEntity",
        type("CoordinatorEntity", (), {}),
        raising=False,
    )
    sensor_module = importlib.import_module("kronoterm_fake.schedule_sensor")
    asked = []

    async def refresh(circuits):
        asked.append(circuits)

    sensor = object.__new__(sensor_module.KronotermScheduleSensor)
    sensor.coordinator = types.SimpleNamespace(async_refresh_schedules=refresh)
    sensor._circuit = "dhw"
    asyncio.run(sensor.async_update())
    assert asked == [("dhw",)]
