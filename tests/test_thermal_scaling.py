"""Choice of the thermal energy multiplier from the lifetime SCOP."""

import importlib.util
import pathlib

import pytest

COMPONENT = pathlib.Path(__file__).resolve().parent.parent / "custom_components/kronoterm"
_spec = importlib.util.spec_from_file_location("kronoterm_thermal_scaling", COMPONENT / "thermal_scaling.py")
scaling = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(scaling)


@pytest.mark.parametrize(
    ("electrical", "thermal", "scop", "expected"),
    [(19782, 1442039, 7.289, 0.1), (19420, 1049284, 5.403, 0.1), (112, 608, 5.42, 1.0)],
)
def test_reported_controllers_need_three_matching_samples(electrical, thermal, scop, expected):
    selector = scaling.ThermalScaleSelector()
    assert [selector.observe(electrical, thermal, scop) for _ in range(3)] == [None, None, expected]


@pytest.mark.parametrize(
    "sample",
    [
        (0, 608, 5.42), (1, 6, 5.42), (112, 0, 5.42), (112, 608, 0), (None, 608, 5.42),
        (112, 608, float("nan")), (112, float("inf"), 5.42), (112, 608, 2), (-112, 608, 5.42),
    ],
)
def test_invalid_or_unmatched_samples_never_select(sample):
    selector = scaling.ThermalScaleSelector()
    assert all(selector.observe(*sample) is None for _ in range(5))


def test_interrupted_evidence_starts_again():
    selector = scaling.ThermalScaleSelector()
    selector.observe(112, 608, 5.42)
    selector.observe(112, 608, 5.42)
    selector.observe(None, None, None)
    assert [selector.observe(112, 608, 5.42) for _ in range(3)] == [None, None, 1.0]


def test_saved_choice_never_changes():
    for scale in (0.1, 1.0):
        selector = scaling.ThermalScaleSelector(scale)
        for sample in ((0, 0, 0), (112, 608, 5.42), (19782, 1442039, 7.289)):
            assert selector.observe(*sample) == scale
    for invalid in (True, "1.0", 10, float("nan")):
        assert scaling.ThermalScaleSelector(invalid).selected is None
