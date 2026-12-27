"""The rules of the display schedule's week, checked before a week is sent to a frame.

The week has openframe's format: the keys ``monday`` to ``sunday``, each with ``windows``, a list
of ``"HH:MM-HH:MM"`` within the day (the end may be ``24:00``), and ``dim``, a time or ``None``.
The frame checks the same rules; checking first gives messages that name the day and keeps a
mistake from reaching some of several frames. The module has no Home Assistant imports.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from itertools import pairwise
from typing import Any

from .const import WEEK_WINDOWS_MAX

DAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")

_TIME = r"(?:[01][0-9]|2[0-3]):[0-5][0-9]"
WINDOW_PATTERN = re.compile(rf"^({_TIME})-({_TIME}|24:00)$")
DIM_PATTERN = re.compile(rf"^{_TIME}$")


class ScheduleError(ValueError):
    """A week that breaks a rule; ``translation_key`` and ``placeholders`` match the exceptions
    in translations/*.json."""

    def __init__(self, translation_key: str, **placeholders: str) -> None:
        details = ", ".join(f"{key}={value}" for key, value in placeholders.items())
        super().__init__(f"{translation_key} ({details})" if details else translation_key)
        self.translation_key = translation_key
        self.placeholders = placeholders


def minutes(time: str) -> int:
    """Minutes since midnight of ``HH:MM``; ``24:00`` is 1440."""
    hours, mins = time.split(":")
    return int(hours) * 60 + int(mins)


def parse_window(day: str, window: Any) -> tuple[int, int]:
    """Start and end of a window in minutes of its day."""
    if not isinstance(window, str):
        raise ScheduleError("week_window_format", day=day, window=str(window))
    match = WINDOW_PATTERN.match(window)
    if match is None:
        raise ScheduleError("week_window_format", day=day, window=window)
    start, end = minutes(match[1]), minutes(match[2])
    if start > end:
        # A window across midnight is two windows: to 24:00 and from 00:00 on the next day
        raise ScheduleError(
            "week_window_across_midnight", day=day, window=window, start=match[1], end=match[2]
        )
    if start == end:
        raise ScheduleError("week_window_order", day=day, window=window)
    return start, end


def check_week(week: Any) -> dict[str, dict[str, Any]]:
    """The week as it is sent to the frame, or a ``ScheduleError`` for the first broken rule.

    A day without ``dim`` gets ``None``, as openframe does.
    """
    if not isinstance(week, Mapping):
        raise ScheduleError("week_format")
    for day in week:
        if day not in DAYS:
            raise ScheduleError("week_unknown_day", day=str(day))
    checked: dict[str, dict[str, Any]] = {}
    for day in DAYS:
        if day not in week:
            raise ScheduleError("week_day_missing", day=day)
        checked[day] = _check_day(day, week[day])
    if not any(checked[day]["windows"] for day in DAYS):
        raise ScheduleError("week_without_window")
    return checked


def _check_day(day: str, value: Any) -> dict[str, Any]:
    if not isinstance(value, Mapping) or not set(value) <= {"windows", "dim"}:
        raise ScheduleError("week_day_format", day=day)
    windows = value.get("windows")
    if not isinstance(windows, list):
        raise ScheduleError("week_day_format", day=day)
    if len(windows) > WEEK_WINDOWS_MAX:
        raise ScheduleError("week_too_many_windows", day=day, max=str(WEEK_WINDOWS_MAX))
    spans = [parse_window(day, window) for window in windows]
    # Windows may touch, not overlap
    if any(a[1] > b[0] for a, b in pairwise(sorted(spans))):
        raise ScheduleError("week_windows_overlap", day=day)
    dim = value.get("dim")
    if dim is not None:
        if not isinstance(dim, str) or DIM_PATTERN.match(dim) is None:
            raise ScheduleError("week_dim_format", day=day, dim=str(dim))
        at = minutes(dim)
        if not any(start < at < end for start, end in spans):
            raise ScheduleError("week_dim_outside_window", day=day, dim=dim)
    return {"windows": list(windows), "dim": dim}
