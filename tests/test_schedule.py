"""The rules of the week, checked before a week is sent (`schedule.py`)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from custom_components.openframe.const import WEEK_WINDOWS_MAX
from custom_components.openframe.schedule import DAYS, ScheduleError, check_week

LIMITS = Path(__file__).parent / "contract" / "limits.json"


def week(**days: dict[str, Any]) -> dict[str, Any]:
    """A valid week, 07:00 to 22:00 every day, with the given days replaced."""
    return {day: {"windows": ["07:00-22:00"], "dim": None} for day in DAYS} | days


def error_of(value: Any) -> ScheduleError:
    with pytest.raises(ScheduleError) as caught:
        check_week(value)
    return caught.value


def test_limit_equals_the_contract() -> None:
    limits = json.loads(LIMITS.read_text())
    assert limits["settings.displaySchedule.week.windows"]["max"] == WEEK_WINDOWS_MAX


def test_valid_week_is_passed_through() -> None:
    value = week(
        tuesday={"windows": ["06:30-07:15", "16:00-22:30"], "dim": "21:00"},
        friday={"windows": ["22:00-24:00"], "dim": None},
        saturday={"windows": ["00:00-01:00", "08:00-24:00"], "dim": None},
        sunday={"windows": [], "dim": None},
    )
    assert check_week(value) == value


def test_day_without_dim_gets_none() -> None:
    assert check_week(week(monday={"windows": ["07:00-08:00"]}))["monday"]["dim"] is None


def test_touching_windows_are_allowed() -> None:
    check_week(week(monday={"windows": ["06:00-09:00", "09:00-10:00"], "dim": None}))


def test_day_missing() -> None:
    """display-schedule › Week format of the actions › Day missing."""
    value = week()
    del value["sunday"]
    err = error_of(value)
    assert (err.translation_key, err.placeholders) == ("week_day_missing", {"day": "sunday"})


def test_unknown_day() -> None:
    err = error_of(week(holiday={"windows": [], "dim": None}))
    assert (err.translation_key, err.placeholders) == ("week_unknown_day", {"day": "holiday"})


@pytest.mark.parametrize("value", [None, [], "monday"])
def test_week_not_a_mapping(value: Any) -> None:
    assert error_of(value).translation_key == "week_format"


@pytest.mark.parametrize(
    "day", [{"windows": "07:00-08:00"}, {"dim": None}, ["07:00-08:00"], {"windows": [], "on": 1}]
)
def test_day_format(day: Any) -> None:
    err = error_of(week(wednesday=day))
    assert (err.translation_key, err.placeholders) == ("week_day_format", {"day": "wednesday"})


def test_overlapping_windows() -> None:
    """display-schedule › Checking the week before sending › Overlapping windows."""
    err = error_of(week(monday={"windows": ["06:00-09:00", "08:00-10:00"], "dim": None}))
    assert (err.translation_key, err.placeholders) == ("week_windows_overlap", {"day": "monday"})


def test_window_across_midnight() -> None:
    """display-schedule › Checking the week before sending › Window across midnight."""
    err = error_of(week(friday={"windows": ["22:00-01:00"], "dim": None}))
    assert err.translation_key == "week_window_across_midnight"
    assert err.placeholders == {
        "day": "friday",
        "window": "22:00-01:00",
        "start": "22:00",
        "end": "01:00",
    }


@pytest.mark.parametrize("window", ["7:00-8:00", "07:00-24:30", "24:00-24:00", "07:60-08:00", 7])
def test_window_format(window: Any) -> None:
    err = error_of(week(monday={"windows": [window], "dim": None}))
    assert err.translation_key == "week_window_format"
    assert err.placeholders["day"] == "monday"


def test_empty_window() -> None:
    err = error_of(week(monday={"windows": ["08:00-08:00"], "dim": None}))
    assert err.translation_key == "week_window_order"


def test_too_many_windows() -> None:
    windows = [f"{h:02d}:00-{h:02d}:30" for h in range(WEEK_WINDOWS_MAX + 1)]
    err = error_of(week(monday={"windows": windows, "dim": None}))
    assert (err.translation_key, err.placeholders) == (
        "week_too_many_windows",
        {"day": "monday", "max": str(WEEK_WINDOWS_MAX)},
    )


def test_week_without_window() -> None:
    err = error_of({day: {"windows": [], "dim": None} for day in DAYS})
    assert err.translation_key == "week_without_window"


@pytest.mark.parametrize("dim", ["06:59", "07:00", "22:00", "23:00"])
def test_dim_outside_window(dim: str) -> None:
    err = error_of(week(monday={"windows": ["07:00-22:00"], "dim": dim}))
    assert (err.translation_key, err.placeholders) == (
        "week_dim_outside_window",
        {"day": "monday", "dim": dim},
    )


def test_dim_in_the_second_window() -> None:
    check_week(week(monday={"windows": ["06:00-07:00", "18:00-23:00"], "dim": "21:00"}))


@pytest.mark.parametrize("dim", ["9:00", "24:00", 21])
def test_dim_format(dim: Any) -> None:
    assert error_of(week(monday={"windows": ["07:00-22:00"], "dim": dim})).translation_key == (
        "week_dim_format"
    )
