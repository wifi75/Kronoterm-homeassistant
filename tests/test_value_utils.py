"""Decoding of the Modbus register values."""

import importlib.util
import pathlib

import pytest

COMPONENT = pathlib.Path(__file__).resolve().parent.parent / "custom_components/kronoterm"
_spec = importlib.util.spec_from_file_location("kronoterm_value_utils", COMPONENT / "value_utils.py")
utils = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(utils)


def test_counters_use_both_unsigned_words():
    assert utils.combine_u16_words(0, 19380) == 19380
    assert utils.combine_u16_words(0, 40000) == 40000  # was read as negative
    assert utils.combine_u16_words(16, 503) == 1049079


def test_manual_addresses_are_converted_once():
    assert utils.documented_to_modbus_address(2102) == 2101
    with pytest.raises(ValueError):
        utils.documented_to_modbus_address(0)


@pytest.mark.parametrize("raw", [4.63, 46.3, 463, 4630])
def test_cop_scale_depends_on_the_controller(raw):
    assert utils.normalize_performance_factor(raw) == 4.63


def test_cop_limits():
    assert utils.normalize_performance_factor(0) == 0.0
    assert utils.normalize_performance_factor(-1) is None


def test_temperature_spikes_are_not_plausible():
    assert utils.is_measured_temperature_plausible(-40.0)
    assert not utils.is_measured_temperature_plausible(204.8)


def test_fixed_transaction_id_is_replaced():
    normalize = utils.KronotermTcpPacketNormalizer()
    request = bytes.fromhex("1a3400000006140300000001")
    assert normalize(True, request) == request
    assert normalize(False, bytes.fromhex("0014000000051403021234")) == bytes.fromhex(
        "1a34000000051403021234"
    )
    assert normalize(False, b"\x00\x14") == b"\x00\x14"
