"""Logica pura per gli orari settimanali del Cloud Kronoterm.

Nessun import di Home Assistant: il modulo è testabile da solo.
Le fasce sono espresse in minuti da mezzanotte (``end`` escluso).
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any, NamedTuple

MODE_OFF = 0
MODE_NORMAL = 1
MODE_ECO = 2
MODE_COMFORT = 3
VALID_MODES = (MODE_OFF, MODE_NORMAL, MODE_ECO, MODE_COMFORT)

STEP_MINUTES = 15
DAY_MINUTES = 24 * 60


class Circuit(NamedTuple):
    subpage: int
    circle: int


CIRCUITS: dict[str, Circuit] = {
    "floor": Circuit(subpage=3, circle=1),
    "dhw": Circuit(subpage=7, circle=5),
}


class ScheduleError(ValueError):
    """Fasce non valide o non inviabili."""


@dataclass(frozen=True)
class Interval:
    start: int
    end: int
    mode: int


def _merge(intervals: list[Interval]) -> list[Interval]:
    merged: list[Interval] = []
    for item in intervals:
        if merged and merged[-1].mode == item.mode and merged[-1].end == item.start:
            merged[-1] = Interval(merged[-1].start, item.end, item.mode)
        else:
            merged.append(item)
    return merged


def parse_day(response: dict[str, Any]) -> tuple[list[Interval], int]:
    """Da risposta del portale a intervalli contigui 0-1440 e livello iniziale."""
    last_mode = int(response.get("LastSetIntervalMode") or 0)
    points = sorted(
        (int(p["hour"]) * 60 + int(p["minute"]), int(p["status"]))
        for p in response.get("ScheduleData") or []
    )
    intervals: list[Interval] = []
    start, mode = 0, last_mode
    for minute, new_mode in points:
        if minute > start:
            intervals.append(Interval(start, minute, mode))
        start, mode = minute, new_mode
    if start < DAY_MINUTES:
        intervals.append(Interval(start, DAY_MINUTES, mode))
    return _merge(intervals), last_mode


def fill_day(slots: list[Interval]) -> list[Interval]:
    """Dalle fasce dell'utente (i vuoti sono OFF) alla giornata intera."""
    for slot in slots:
        if slot.mode not in VALID_MODES:
            raise ScheduleError(f"Livello non valido: {slot.mode}")
        if slot.start % STEP_MINUTES or slot.end % STEP_MINUTES:
            raise ScheduleError("Gli orari devono essere multipli di 15 minuti")
        if not 0 <= slot.start < slot.end <= DAY_MINUTES:
            raise ScheduleError("Ogni fascia deve avere inizio < fine, entro le 24:00")
    ordered = sorted(slots, key=lambda i: i.start)
    for first, second in zip(ordered, ordered[1:]):
        if second.start < first.end:
            raise ScheduleError("Le fasce non possono sovrapporsi")
    day: list[Interval] = []
    cursor = 0
    for slot in ordered:
        if slot.start > cursor:
            day.append(Interval(cursor, slot.start, MODE_OFF))
        day.append(slot)
        cursor = slot.end
    if cursor < DAY_MINUTES:
        day.append(Interval(cursor, DAY_MINUTES, MODE_OFF))
    return _merge(day)


def mode_at(intervals: list[Interval], minute: int) -> int:
    for item in intervals:
        if item.start <= minute < item.end:
            return item.mode
    raise ScheduleError(f"Minuto fuori dalla giornata: {minute}")


def build_save_form(
    circuit: str,
    day: int,
    intervals: list[Interval],
    last_mode: int,
    max_changes: int,
) -> dict[str, str]:
    """Dati form per ``Action=2``: solo i punti di cambio, come il portale."""
    if circuit not in CIRCUITS:
        raise ScheduleError(f"Circuito sconosciuto: {circuit}")
    if not 0 <= day <= 6:
        raise ScheduleError(f"Giorno non valido: {day}")
    if (
        not intervals
        or intervals[0].start != 0
        or intervals[-1].end != DAY_MINUTES
        or any(a.end != b.start for a, b in zip(intervals, intervals[1:]))
    ):
        raise ScheduleError("Gli intervalli devono coprire l'intera giornata")

    changes: list[tuple[int, int]] = []
    for index, item in enumerate(intervals):
        if index == 0:
            if item.mode != last_mode:
                changes.append((0, item.mode))
        else:
            changes.append((item.start, item.mode))
    if len(changes) > max_changes:
        raise ScheduleError(
            f"Troppi cambi nella giornata: {len(changes)} (massimo {max_changes})"
        )

    points = [
        {
            "id": number,
            "hour": minute // 60,
            "minutes": "00" if minute % 60 == 0 else minute % 60,
            "mode": mode,
        }
        for number, (minute, mode) in enumerate(changes)
    ]
    return {
        "ScheduleData": json.dumps(
            {"schedule_intervals": points}, separators=(",", ":")
        ),
        "Circle": str(CIRCUITS[circuit].circle),
        "Day": str(day),
    }


def _query(circuit: str, action: int) -> dict[str, str]:
    if circuit not in CIRCUITS:
        raise ScheduleError(f"Circuito sconosciuto: {circuit}")
    return {
        "TopPage": "2",
        "Subpage": str(CIRCUITS[circuit].subpage),
        "Action": str(action),
    }


def read_query(circuit: str) -> dict[str, str]:
    return _query(circuit, 1)


def save_query(circuit: str) -> dict[str, str]:
    return _query(circuit, 2)


def read_form(day: int) -> dict[str, str]:
    if not 0 <= day <= 6:
        raise ScheduleError(f"Giorno non valido: {day}")
    return {"day": str(day)}
