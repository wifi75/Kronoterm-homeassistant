"""Saved form of the day trends (defrosts and inverter frequency).

Pure module: coordinator.py keeps the days in memory, this one turns them into
JSON and back, so a restart does not have to ask the cloud for them again.
"""

from __future__ import annotations

import math
from datetime import date, datetime, timedelta
from typing import Any

# Defrosts and frequency points of a day (None: the cloud does not have that series)
DaySeries = tuple[list | None, list | None]

_MAX_DAY_SECONDS = 25 * 3600  # the day when summer time ends


def _midnight(day: date, now: datetime) -> float:
    return datetime.combine(day, datetime.min.time(), tzinfo=now.tzinfo).timestamp()


def _compact(value: float) -> float:
    """Write 300 and not 300.0."""
    return int(value) if value == int(value) else value


def dump_days(days: dict[date, DaySeries], complete: set[date], now: datetime) -> dict[str, Any]:
    """Return the JSON of the days. The points have the seconds from midnight."""
    saved = []
    for day in sorted(days):
        defrosts, points = days[day]
        start = _midnight(day, now)
        saved.append(
            {
                "date": day.isoformat(),
                "complete": day in complete,
                "defrosts": None
                if defrosts is None
                else [[episode["start"], episode["end"]] for episode in defrosts],
                "seconds": None
                if points is None
                else [_compact(round(time - start, 3)) for time, _ in points],
                "hz": None if points is None else [_compact(hertz) for _, hertz in points],
            }
        )
    return {"saved_at": now.isoformat(), "days": saved}


def _finite(value: Any) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValueError(f"not a number: {value!r}")
    return value


def _load_day(raw: dict[str, Any], start: float) -> DaySeries:
    """Return the series of a saved day; an error if anything is not as expected."""
    defrosts = points = None
    if raw["defrosts"] is not None:
        defrosts = [
            {"start": _finite(begin), "end": None if end is None else _finite(end)}
            for begin, end in raw["defrosts"]
        ]
    if raw["hz"] is not None:
        points = [
            (start + _finite(seconds), _finite(hertz))
            for seconds, hertz in zip(raw["seconds"], raw["hz"], strict=True)
        ]
        times = [time - start for time, _ in points]
        if times != sorted(times) or any(not 0 <= time < _MAX_DAY_SECONDS for time in times):
            raise ValueError("times out of the day")
        if any(hertz < 0 for _, hertz in points):
            raise ValueError("negative frequency")
    if defrosts is None and points is None:
        raise ValueError("day without data")
    return defrosts, points


def load_days(saved: Any, now: datetime, max_days: int) -> dict[date, DaySeries]:
    """Return the complete days of the `max_days` before today.

    A day that was saved before its end is left out: its counts would be too low,
    so the coordinator has to read it again like a missing one. The same for a
    day that is not valid.
    """
    entries = saved.get("days") if isinstance(saved, dict) else None
    today = now.date()
    days: dict[date, DaySeries] = {}
    for raw in entries if isinstance(entries, list) else []:
        try:
            day = date.fromisoformat(raw["date"])
            if raw["complete"] is True and today - timedelta(days=max_days) <= day < today:
                days[day] = _load_day(raw, _midnight(day, now))
        except (KeyError, TypeError, ValueError, OverflowError):
            continue
    return days
