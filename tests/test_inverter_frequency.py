"""Frequenza dell'inverter: dalla serie V27 delle tendenze alle entità."""

import importlib
import importlib.util
import json
import pathlib
import sys
import types
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
COMPONENT = ROOT / "custom_components/kronoterm"
DAYS = json.loads((ROOT / "tests/fixtures/trend_frequency_days.json").read_text("utf-8"))
ROME = ZoneInfo("Europe/Rome")
NOW = datetime(2026, 12, 26, 12, 2, tzinfo=ROME)
KEYS = (
    "estimated_load",
    "compressor_cycles_24h",
    "compressor_avg_cycle_minutes_24h",
    "compressor_hours_high_24h",
    "compressor_hours_medium_24h",
    "compressor_hours_low_24h",
)


def _load(name):
    spec = importlib.util.spec_from_file_location(f"kt_hz_{name}", COMPONENT / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


R, D = _load("regs"), _load("cloud_data")
SENSORS = {d.key: d for d in D.SENSORS}
ALERTS = {d.key: d for d in D.BINARY_SENSORS}


def _midnight(day):
    return datetime.fromisoformat(day).replace(tzinfo=ROME).timestamp()


def _points(day):
    return R.frequency_points(DAYS[day], _midnight(day))


def _page(x, hertz):
    return {"trend_data": {"type": "day", "x": x, "V27": hertz}}


def _series(*values, start=0, step=300):
    """Points every 5 minutes; None = no value."""
    return [(start + n * step, v) for n, v in enumerate(values) if v is not None]


def _cycles(*values):
    points = _series(*values)
    return R.frequency_cycles(R.frequency_spans(points, 10**9))


def _history(now=NOW, live=None, days=tuple(DAYS)):
    return R.frequency_history({date.fromisoformat(d): _points(d) for d in days}, now, live)


# --- punti ---------------------------------------------------------------


def test_points_of_a_day_skip_the_nulls_and_keep_the_zeros():
    points = _points("2026-12-25")
    assert len(points) == 288 - 3 - 24
    assert points[0] == (_midnight("2026-12-25"), 0)
    assert points[-1] == (_midnight("2026-12-25") + 1435 * 60, 60)
    # Nessuna divisione per 10
    assert max(hertz for _, hertz in _points("2026-12-26")) == 100


def test_offsets_in_minutes_or_in_seconds_give_the_same_times():
    expected = [(1000, 0), (1300, 50), (1600, 60)]
    assert R.frequency_points(_page([0, 5, 10], [0, 50, 60]), 1000) == expected
    assert R.frequency_points(_page([0, 300, 600], [0, 50, 60]), 1000) == expected


@pytest.mark.parametrize(
    "page",
    [None, {}, {"result": "failure"}, {"trend_data": {}}, _page(None, [1]), _page([0], None),
     _page([0, 5], [1]), {"trend_data": {"x": [0], "V27": {"ts": []}}}],
)
def test_page_without_a_valid_series(page):
    assert R.frequency_points(page, 0) is None


def test_malformed_points_are_ignored():
    page = _page([0, 5, None, 15, "x", 25, 1440], [None, "50", 3, -1, 4, "nan", 9])
    assert R.frequency_points(page, 0) == [(300, 50)]
    assert R.frequency_points(_page([], []), 0) == []
    assert R.frequency_points(_page([0, 5], [None, None]), 0) == []


# --- cicli ---------------------------------------------------------------


def test_cycle_has_start_end_duration_mean_and_max():
    assert _cycles(0, 40, 60, 80, 0) == [
        {"start": 300, "end": 1200, "duration": 900, "mean": 60.0, "max": 80, "short": False}
    ]


def test_a_cycle_is_short_only_if_seen_whole_and_under_ten_minutes():
    assert [c["short"] for c in _cycles(0, 40, 0)] == [True]  # 5 minuti
    assert [c["short"] for c in _cycles(0, 40, 40, 0)] == [False]  # 10 minuti giusti
    assert [c["short"] for c in _cycles(0, 40)] == [False]  # ancora in corso
    assert [c["short"] for c in _cycles(40, 0)] == [False]  # inizio non visto
    hole = [None] * 8
    assert [c["short"] for c in _cycles(0, 40, *hole, 0)] == [False]  # fine non vista


def test_threshold_nulls_and_long_holes():
    assert _cycles(0, 0.9, 0) == []
    assert len(_cycles(0, 1, 1, 0)) == 1
    # Un punto senza valore non interrompe il ciclo...
    assert [c["duration"] for c in _cycles(0, 50, None, None, 50, 0)] == [1200]
    # ...fino a 30 minuti; oltre, sono due
    assert len(_cycles(50, *[None] * 5, 50)) == 1
    assert [c["duration"] for c in _cycles(50, *[None] * 6, 50)] == [300, 300]
    assert R.frequency_cycles([]) == []


def test_cycles_of_the_fixture_days():
    def durations(day):
        spans = R.frequency_spans(_points(day), _midnight(day) + 86400)
        return [(c["duration"] / 60, c["short"]) for c in R.frequency_cycles(spans)]

    # 120 minuti con un buco di 15; uno breve; 240 minuti con un buco di 2 ore = due
    assert durations("2026-12-25") == [
        (120, False), (5, True), (120, False), (60, False), (60, False), (30, False)
    ]
    assert durations("2026-12-24") == []


# --- ore per fascia ------------------------------------------------------


def test_band_limits():
    spans = R.frequency_spans(_series(0, 0.9, 1, 40, 40.1, 70, 70.1, 100, step=900), 10**9)
    # L'ultimo punto vale per i suoi 5 minuti, gli altri per 15
    assert R.band_hours(spans, 0, 10**9) == {
        "stopped": 0.5, "low": 0.5, "medium": 0.5, "high": 0.33
    }
    assert R.band_hours(spans, 0, 900)["stopped"] == 0.25
    assert R.band_hours([], 0, 1) == {"stopped": 0, "low": 0, "medium": 0, "high": 0}


def test_unknown_time_is_not_counted():
    day = "2026-12-25"
    start = _midnight(day)
    hours = R.band_hours(R.frequency_spans(_points(day), start + 86400), start, start + 86400)
    assert sum(hours.values()) == pytest.approx(22, abs=0.02)  # 2 ore senza dati


# --- carico stimato e valore attuale -------------------------------------


def test_estimated_load():
    assert R.estimated_load(50, []) == 50
    assert R.estimated_load(50, [(0, 80)]) == 50  # riferimento minimo 100 Hz
    assert R.estimated_load(60, [(0, 120), (1, 30)]) == 50
    assert R.estimated_load(125, [(0, 120)]) == 100
    assert R.estimated_load(33.4, []) == 33
    assert R.estimated_load(0, []) == 0
    assert R.estimated_load(None, [(0, 120)]) is None


def test_current_frequency_is_recent_or_unknown():
    assert R.current_frequency([(0, 10), (300, 62)], 300 + 1800) == 62
    assert R.current_frequency([(300, 62)], 300 + 1801) is None
    assert R.current_frequency([], 0) is None


# --- avvisi --------------------------------------------------------------


def _high(points, now):
    return R.high_load_seconds(R.frequency_spans(points, now), now)


def test_high_load_needs_a_run_without_a_break():
    run = _series(*[91] * 36)
    assert _high(run, 36 * 300) == R.HIGH_LOAD_SECONDS
    assert _high(run, 36 * 300 - 1) < R.HIGH_LOAD_SECONDS
    broken = _series(*[95] * 30, 90, *[95] * 6)  # 90 Hz giusti interrompono
    assert _high(broken, 37 * 300) == 1800
    assert _high(_series(*[95] * 40, 50), 41 * 300) == 0
    hole = _series(*[95] * 30, *[None] * 7, *[95] * 6)
    assert _high(hole, 43 * 300) == 1800
    assert _high(run, 10**6) is None and _high([], 0) is None


def _short_day(count):
    midnight = _midnight("2026-12-26")
    values = [0, 40] * count + [0] * (144 - 2 * count)
    return {
        date(2026, 12, 26): _series(*values, start=midnight),
        date(2026, 12, 25): _series(*[0] * 288, start=midnight - 86400),
    }


def test_short_cycles_alert_threshold_and_window():
    for count, alert in ((5, False), (6, True)):
        result = R.frequency_history(_short_day(count), NOW)
        assert (result["cycles_24h"], result["short_cycles"]) == (count, alert)
    # Il giorno dopo i cicli sono fuori dalle 24 ore
    days = _short_day(6)
    days[date(2026, 12, 27)] = _series(*[0] * 144, start=_midnight("2026-12-27"))
    assert R.frequency_history(days, NOW + timedelta(days=1))["short_cycles"] is False


# --- storico -------------------------------------------------------------


def test_slot_averages():
    points = _series(0, 60, 61, None, None, None, 50, None, None, 51)
    # Un buco di 15 minuti resta vuoto, uno o due punti persi tengono l'ultimo valore
    assert R.slot_averages(points, 0) == [0, 60, 61, None, None, None, 50, 50, 50, 51]
    assert R.slot_averages(_series(None, 40), 0) == [None, 40]  # niente da tenere
    assert R.slot_averages([], 0) == []


def test_slot_averages_with_points_not_exactly_5_minutes_apart():
    # 299 e 601 s: due punti nel primo intervallo, nessuno nel secondo
    assert R.slot_averages([(0, 40), (299, 51), (601, 60)], 0) == [46, 46, 60]


def test_history_of_the_last_24_hours():
    result = _history()
    assert result["timeline"]["current"] == 100
    assert result["estimated_load"] == 100
    # Dopo le 12:02 di ieri: 720-840, 1410-120 a cavallo di mezzanotte, uno breve, l'ultimo.
    # Il ciclo di ieri dalle 13:00 comincia dopo il buco: 60 minuti
    assert result["cycles_24h"] == 4
    assert result["avg_cycle_minutes_24h"] == round((60 + 150 + 5 + 482) / 4)
    assert result["hours_high_24h"] == pytest.approx(1 + 482 / 60, abs=0.01)
    assert result["hours_medium_24h"] == 2.5
    assert result["hours_low_24h"] == pytest.approx(5 / 60, abs=0.01)
    assert result["high_load"] is True and result["short_cycles"] is False


def test_history_has_one_row_per_day():
    rows = _history()["timeline"]["days"]
    assert [row["date"] for row in rows] == [f"2026-12-{day}" for day in range(21, 27)]
    assert rows[0] == {
        "date": "2026-12-21", "hz": None, "cycles": None,
        "hours_low": None, "hours_medium": None, "hours_high": None,
    }
    stopped, nulls, today = rows[3:]
    assert stopped["hz"] == [0] * 288
    assert (stopped["cycles"], stopped["hours_high"]) == (0, 0)
    assert len(nulls["hz"]) == 288 and nulls["hz"][132:156] == [None] * 24
    # Il ciclo a cavallo di mezzanotte conta in tutti e due i giorni
    assert (nulls["cycles"], today["cycles"]) == (6, 3)
    assert len(today["hz"]) == 145 and today["hz"][-1] == 100


def test_compressor_never_running_has_zeros_and_no_average():
    now = datetime(2026, 12, 26, 0, 3, tzinfo=ROME)
    midnight = _midnight("2026-12-26")
    days = {
        now.date(): [(midnight, 0)],
        date(2026, 12, 25): _series(*[0] * 288, start=midnight - 86400),
    }
    result = R.frequency_history(days, now)
    assert result["cycles_24h"] == result["hours_high_24h"] == result["estimated_load"] == 0
    assert result["avg_cycle_minutes_24h"] is None
    assert result["high_load"] is False and result["short_cycles"] is False


def test_24_hour_values_wait_for_yesterday_but_the_rest_does_not():
    result = _history(days=("2026-12-26",))
    assert result["cycles_24h"] is result["hours_low_24h"] is result["short_cycles"] is None
    assert result["estimated_load"] == 100 and result["high_load"] is True


def test_live_value_wins_and_old_points_are_not_current():
    assert _history(live=50)["estimated_load"] == 50
    late = _history(now=NOW + timedelta(hours=1))
    assert late["timeline"]["current"] is late["estimated_load"] is late["high_load"] is None
    assert late["cycles_24h"] is not None


# --- entità --------------------------------------------------------------


def test_entity_values():
    data = {"inverter_history": _history()}
    assert [D.read(SENSORS[key], data) for key in KEYS] == [
        (True, 100), (True, 4), (True, 174), (True, 9.03), (True, 2.5), (True, 0.08)
    ]
    history = SENSORS["inverter_history"]
    assert D.read(history, data) == (True, 100)
    assert set(D.attributes(history, data)) == {"days"}
    assert D.read(ALERTS["compressor_high_load_alert"], data) == (True, True)
    assert D.read(ALERTS["compressor_short_cycles_alert"], data) == (True, False)
    for key in ("compressor_high_load_alert", "compressor_short_cycles_alert"):
        assert ALERTS[key].device_class == "problem"
    assert {SENSORS[key].state_class for key in KEYS} == {"measurement"}


def test_average_cycle_is_in_minutes():
    average = SENSORS["compressor_avg_cycle_minutes_24h"]
    assert (average.unit, average.device_class) == ("min", "duration")


def test_entities_without_data():
    every = [*(SENSORS[key] for key in KEYS), SENSORS["inverter_history"], *(
        ALERTS[key] for key in ("compressor_high_load_alert", "compressor_short_cycles_alert")
    )]
    for definition in every:
        # Lettura fallita: l'entità nasce e aspetta. Pompa senza la serie: non nasce
        for page, published in ((None, True), ({}, False)):
            data = {"inverter_history": page}
            assert D.read(definition, data) == (False, None)
            assert D.is_published(definition, types.SimpleNamespace(data=data)) is published
    assert D.attributes(SENSORS["inverter_history"], {"inverter_history": {}}) == {}
    old = {"inverter_history": {"timeline": {"current": None, "days": []}}}
    assert D.read(SENSORS["inverter_history"], old) == (True, None)


def test_names_in_every_language():
    for language in ("en", "it", "de", "sl"):
        path = COMPONENT / f"translations/{language}.json"
        entity = json.loads(path.read_text("utf-8"))["entity"]
        assert all(entity["sensor"][key]["name"] for key in (*KEYS, "inverter_history"))
        assert entity["binary_sensor"]["compressor_high_load_alert"]["name"]
        assert entity["binary_sensor"]["compressor_short_cycles_alert"]["name"]
        if language == "it":
            assert "stimato" in entity["sensor"]["estimated_load"]["name"]


def test_real_entities():
    pytest.importorskip("homeassistant")
    pytest.importorskip("sqlalchemy")
    sys.path.insert(0, str(ROOT))
    try:
        sensor = importlib.import_module("custom_components.kronoterm.sensor")
        binary = importlib.import_module("custom_components.kronoterm.binary_sensor")
    finally:
        sys.path.remove(str(ROOT))
    coordinator = types.SimpleNamespace(
        data={"inverter_history": _history()},
        last_update_success=True,
        config_entry=types.SimpleNamespace(entry_id="e"),
    )
    history = sensor.KronotermCloudValueSensor(coordinator, {}, SENSORS["inverter_history"])
    assert history.native_value == 100 and len(history.extra_state_attributes["days"]) == 6
    assert "days" in history._Entity__combined_unrecorded_attributes
    for key in KEYS:
        entity = sensor.KronotermCloudValueSensor(coordinator, {}, SENSORS[key])
        assert entity.available and entity.native_value is not None
        if key == "compressor_avg_cycle_minutes_24h":
            assert entity.native_unit_of_measurement == "min"
            assert entity.device_class == "duration"
    alert = binary.KronotermCloudValueBinarySensor(
        coordinator, {}, ALERTS["compressor_high_load_alert"]
    )
    assert alert.is_on is True and alert.device_class == "problem"
    assert alert.entity_registry_enabled_default


def test_fixture_has_no_personal_data():
    text = json.dumps(DAYS).lower()
    for word in ("device", "hp_id", "@", "location", "user", "name"):
        assert word not in text
