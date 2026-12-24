"""Modbus coordinator and connection check against a simulated heat pump.

Home Assistant and pymodbus are replaced by fake modules: no real connection.
"""

import asyncio
import datetime
import importlib
import json
import pathlib
import sys
import types

import pytest

COMPONENT = pathlib.Path(__file__).resolve().parent.parent / "custom_components/kronoterm"
POLL_REGISTERS = {
    2001: 0, 2017: 2, 2101: 374, 2102: 481, 2103: 52, 2130: 350, 2327: 40,
    2325: 8, 2326: 15,
    2361: 0, 2362: 40000,  # electrical, low word above 32767
    2363: 33, 2364: 1312,  # thermal: 2164000 tenths of a kWh
    2371: 463, 2372: 541,
}  # fmt: skip


class UpdateFailed(Exception):
    pass


class FakeUpdateCoordinator:
    def __init__(self, hass, logger, *, update_interval, config_entry, **kwargs):
        self.hass, self.update_interval, self.data = hass, update_interval, None
        self.config_entry = config_entry
        self.refreshes = 0

    async def async_config_entry_first_refresh(self):
        # Like Home Assistant: the method of the class, not 'update_method'
        self.data = await self._async_update_data()

    async def async_request_refresh(self):
        self.refreshes += 1


class FakeStore:
    saved: dict = {}

    def __init__(self, hass, version, key):
        self.key = key

    async def async_load(self):
        return self.saved.get(self.key)

    async def async_save(self, data):
        self.saved[self.key] = data


class Pump:
    """The heat pump and the pymodbus clients created to reach it."""

    def __init__(self):
        self.registers = dict(POLL_REGISTERS)
        self.reads, self.writes, self.clients = [], [], []

    def client(self, kind):
        pump = self

        class Client:
            def __init__(self, **kwargs):
                if kind == "serial":
                    # pymodbus 3 refuses the old 'method' argument
                    unknown = set(kwargs) - {"port", "baudrate", "bytesize", "parity", "stopbits", "timeout"}
                    assert not unknown, unknown
                self.kind, self.kwargs, self.closed = kind, kwargs, False
                pump.clients.append(self)

            async def connect(self):
                return True

            def close(self):
                self.closed = True

            async def read_holding_registers(self, address, *, count, device_id):
                pump.reads.append((address, count))
                values = [pump.registers.get(address + 1 + i, 0) for i in range(count)]
                return types.SimpleNamespace(registers=values, isError=lambda: False)

            async def write_register(self, address, *, value, device_id):
                pump.writes.append((address, value))
                return types.SimpleNamespace(isError=lambda: False)

        return Client


@pytest.fixture
def env(monkeypatch):
    def fake(name, **attrs):
        module = types.ModuleType(name)
        module.__path__ = []
        module.__dict__.update(attrs)
        monkeypatch.setitem(sys.modules, name, module)
        return module

    pump = Pump()
    monkeypatch.setattr(FakeStore, "saved", {})
    fake("homeassistant")
    fake("homeassistant.core", HomeAssistant=object)
    fake("homeassistant.const", CONF_HOST="host", CONF_PORT="port")
    fake("homeassistant.helpers")
    fake("homeassistant.helpers.storage", Store=FakeStore)
    fake(
        "homeassistant.helpers.update_coordinator",
        DataUpdateCoordinator=FakeUpdateCoordinator,
        UpdateFailed=UpdateFailed,
    )
    fake("homeassistant.util", dt=types.SimpleNamespace(now=datetime.datetime.now))
    fake("pymodbus")
    fake(
        "pymodbus.client",
        AsyncModbusTcpClient=pump.client("tcp"),
        AsyncModbusSerialClient=pump.client("serial"),
    )
    fake("pymodbus.exceptions", ModbusException=type("ModbusException", (Exception,), {}))
    package = fake("kronoterm_modbus_fake")
    package.__path__ = [str(COMPONENT)]

    def load(name):
        return importlib.import_module(f"kronoterm_modbus_fake.{name}")

    yield types.SimpleNamespace(pump=pump, load=load)
    for name in [n for n in sys.modules if n.startswith("kronoterm_modbus_fake.")]:
        del sys.modules[name]


def make(env, *, options=None, **data):
    async def executor(job, *args):
        return job(*args)

    entry = types.SimpleNamespace(
        entry_id="abc",
        data={"connection_type": "modbus", "host": "pump.invalid", **data},
        options=options or {},
    )
    hass = types.SimpleNamespace(async_add_executor_job=executor)
    return env.load("modbus_coordinator").ModbusCoordinator(hass, entry)


def by_name(coordinator):
    return {reg["name"]: reg["value"] for reg in coordinator.data["main"]["ModbusReg"]}


def poll(coordinator):
    asyncio.run(coordinator.async_config_entry_first_refresh())
    return by_name(coordinator)


def test_rtu_client_is_created_without_the_removed_argument(env):
    coordinator = make(env, transport="rtu", serial_port="/dev/fake")
    asyncio.run(coordinator.async_initialize())
    (client,) = env.pump.clients
    assert client.kind == "serial"
    assert client.kwargs["port"] == "/dev/fake" and client.kwargs["baudrate"] == 19200
    assert by_name(coordinator)["temperature_outside"] == 5.2


@pytest.mark.parametrize("transport", ["tcp", "rtu"])
def test_connection_check_reads_a_known_register_and_closes(env, transport):
    flow = env.load("config_flow_modbus")
    data = {"transport": transport, "host": "pump.invalid", "serial_port": "/dev/fake"}
    assert asyncio.run(flow.validate_modbus_connection(data)) is None
    (client,) = env.pump.clients
    assert client.closed
    assert env.pump.reads == [(2101, 1)]
    assert ("trace_packet" in client.kwargs) is (transport == "tcp")


def test_registers_have_the_right_meaning(env):
    coordinator = make(env, options={"thermal_energy_multiplier": "0.1"})
    asyncio.run(coordinator.async_initialize())
    values = by_name(coordinator)
    assert values["electrical_energy_heating_dhw"] == 40000
    assert values["heating_energy_heating_dhw"] == 216400.0
    assert values["cop_value"] == 4.63 and values["scop_value"] == 5.41
    assert values["heating_system_pressure"] == 1.5
    assert values["system_pressure_setting"] == 0.8
    assert coordinator.last_update_error is None
    assert coordinator.last_successful_update is not None
    assert not coordinator.pool_installed


def test_thermal_total_is_hidden_until_the_multiplier_is_known_then_saved(env):
    coordinator = make(env)
    asyncio.run(coordinator.async_initialize())
    assert "heating_energy_heating_dhw" not in by_name(coordinator)
    assert by_name(coordinator)["electrical_energy_heating_dhw"] == 40000
    assert coordinator.thermal_scale_diagnostics["status"] == "pending"
    assert "heating_energy_heating_dhw" not in poll(coordinator)
    assert poll(coordinator)["heating_energy_heating_dhw"] == 216400.0
    assert coordinator.thermal_scale_diagnostics["multiplier"] == 0.1

    # After a restart the saved choice is used at once, for the same pump only.
    restarted = make(env)
    asyncio.run(restarted.async_initialize())
    assert by_name(restarted)["heating_energy_heating_dhw"] == 216400.0
    other = make(env, host="other.invalid")
    asyncio.run(other.async_initialize())
    assert "heating_energy_heating_dhw" not in by_name(other)


def test_multiplier_not_saved_is_not_published(env, monkeypatch):
    coordinator = make(env)
    asyncio.run(coordinator.async_initialize())
    poll(coordinator)

    async def full_disk(self, data):
        raise OSError("disk full")

    monkeypatch.setattr(FakeStore, "async_save", full_disk)
    with pytest.raises(UpdateFailed):
        poll(coordinator)
    assert coordinator.last_update_error == "UpdateFailed"
    assert coordinator.thermal_scale_diagnostics["multiplier"] is None


def test_options_apply_without_a_reload(env):
    coordinator = make(env)
    asyncio.run(coordinator.async_apply_options())
    assert coordinator.refreshes == 0  # nothing changed
    coordinator.config_entry.options = {
        "scan_interval_seconds": 30,
        "thermal_energy_multiplier": "1.0",
    }
    asyncio.run(coordinator.async_apply_options())
    assert coordinator.update_interval == datetime.timedelta(seconds=30)
    assert coordinator.thermal_scale_mode == "1.0"
    assert coordinator.refreshes == 1


@pytest.mark.parametrize(
    ("registers", "installed"),
    [
        ({2109: 125}, True), ({2080: 250}, True), ({2081: 2}, True),
        ({}, False), ({2109: -400}, False), ({2109: -600}, False), ({2080: 5000}, False),
    ],
)  # fmt: skip
def test_pool_is_detected_from_real_readings(env, registers, installed):
    env.pump.registers.update({address: value & 0xFFFF for address, value in registers.items()})
    coordinator = make(env)
    asyncio.run(coordinator.async_initialize())
    assert coordinator.pool_installed is installed


def test_pool_page_writes_its_registers(env):
    coordinator = make(env)
    asyncio.run(coordinator.async_initialize())

    async def write():
        assert await coordinator.async_set_temperature(10, 26.5)
        assert await coordinator.async_set_offset(10, "circle_eco_offset", -2)
        assert await coordinator.async_set_offset(10, "circle_comfort_offset", 1.5)
        assert await coordinator.async_set_loop_mode_by_page(10, 2)

    asyncio.run(write())
    # On the wire the addresses are one less than in the manual.
    assert env.pump.writes == [(2078, 265), (2085, 65516), (2086, 15), (2080, 2)]


def test_compact_controller_uses_its_own_map(env, monkeypatch):
    detect = env.load("modbus_coordinator").ModbusCoordinator._detect_register_set

    async def compact(self):
        await detect(self)
        self.register_set = "tt3000"

    monkeypatch.setattr(env.load("modbus_coordinator").ModbusCoordinator, "_detect_register_set", compact)
    env.pump.registers[2020] = 1  # pool enable exists only on this controller
    coordinator = make(env)
    asyncio.run(coordinator.async_initialize())
    values = by_name(coordinator)
    assert values["temperature_outside"] == 5.2
    assert "heating_energy_heating_dhw" not in values
    assert coordinator.pool_installed


def test_names_are_unique_among_the_measures():
    registers = json.loads((COMPONENT / "kronoterm.json").read_text(encoding="utf-8"))["registers"]
    names = {reg["address"]: reg["name_en"] for reg in registers}
    assert names[2361] == "electrical_energy_heating_dhw"
    assert names[2363] == "heating_energy_heating_dhw"
    assert (names[2325], names[2326]) == ("system_pressure_setting", "heating_system_pressure")


def test_modbus_texts_exist_in_every_language():
    steps = {"modbus_transport", "modbus_tcp", "modbus_rtu"}
    steps |= {f"reconfigure_{step}" for step in steps}
    for name in ("strings.json", *(f"translations/{x}.json" for x in ("en", "it", "de", "sl"))):
        texts = json.loads((COMPONENT / name).read_text(encoding="utf-8"))
        assert steps <= set(texts["config"]["step"]), name
        options = texts["options"]["step"]["init"]["data"]
        # scan_interval is still the field of the Cloud form
        assert {"scan_interval", "scan_interval_seconds", "thermal_energy_multiplier"} <= set(options)
        if "entity" in texts:
            assert {"alarm", "notice"} <= set(texts["entity"]["sensor"]["error_warning"]["state"])
            assert texts["entity"]["climate"]["pool_temperature"]["name"]
