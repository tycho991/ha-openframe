"""The actions on the display schedule: read and replace the week, targets, rights and errors."""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError, Unauthorized
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from pytest_homeassistant_custom_component.common import MockConfigEntry, MockUser

from custom_components.openframe.const import DOMAIN
from tests.conftest import OTHER_ID, entity_id
from tests.fake_frame import FakeFrame, default_week
from tests.test_services import act, device_id

WORKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday")


def new_week() -> dict[str, Any]:
    """A week unlike the fake frame's default."""
    week = default_week()
    week["tuesday"] = {"windows": ["06:30-07:15", "16:00-22:30"], "dim": "21:00"}
    week["saturday"] = {"windows": ["09:00-24:00"], "dim": None}
    week["sunday"] = {"windows": ["00:00-01:00", "09:00-21:00"], "dim": None}
    return week


def patches(frame: FakeFrame) -> list[Any]:
    return [body for method, path, body in frame.bodies if (method, path) == ("PATCH", "/settings")]


# -- Reading the week ------------------------------------------------------------------------


async def test_one_frame(hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry) -> None:
    """display-schedule › Reading the week › One frame."""
    frame.settings["displaySchedule"]["week"] = new_week()
    response = await act(hass, "get_display_schedule", [device_id(hass)], response=True)
    assert response == {
        "frames": {
            device_id(hass): {"name": "Test frame", "enabled": False, "week": new_week()},
        }
    }


async def test_read_from_the_frame_when_the_action_runs(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    """The coordinator's copy may be one poll behind; the action asks the frame."""
    frame.settings["displaySchedule"]["week"] = new_week()
    frame.reset_requests()
    response = await act(hass, "get_display_schedule", [device_id(hass)], response=True)
    assert response is not None
    assert response["frames"][device_id(hass)]["week"] == new_week()
    assert frame.requests == [("GET", "/settings")]


async def test_one_of_two_frames_offline(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, other: FakeFrame
) -> None:
    """display-schedule › Reading the week › One of two frames offline."""
    other.unreachable = True
    devices = [device_id(hass), device_id(hass, OTHER_ID)]
    response = await act(hass, "get_display_schedule", devices, response=True)
    assert response is not None
    assert list(response["frames"]) == [device_id(hass)]
    failed = response["failed"][device_id(hass, OTHER_ID)]
    assert failed["name"] == "Other frame"
    assert failed["error"]


async def test_no_frame_can_be_read(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    frame.unreachable = True
    with pytest.raises(HomeAssistantError) as caught:
        await act(hass, "get_display_schedule", [device_id(hass)], response=True)
    assert caught.value.translation_key == "get_display_schedule_failed"
    assert "Test frame" in caught.value.translation_placeholders["errors"]


async def test_frame_before_the_week(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    """A frame before openframe's weekly schedule is named, not misread."""
    frame.settings["displaySchedule"].pop("week")
    frame.contract_errors.clear()
    with pytest.raises(HomeAssistantError) as caught:
        await act(hass, "get_display_schedule", [device_id(hass)], response=True)
    assert caught.value.translation_key == "get_display_schedule_failed"
    frame.contract_errors.clear()


# -- Replacing the week ----------------------------------------------------------------------


async def test_week_written(hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry) -> None:
    """display-schedule › Replacing the week › Week written: the other settings stay."""
    schedule = dict(frame.settings["displaySchedule"])
    await act(hass, "set_display_schedule", [device_id(hass)], week=new_week())
    assert frame.settings["displaySchedule"] == schedule | {"week": new_week()}
    assert patches(frame) == [{"displaySchedule": {"week": new_week()}}]


async def test_previous_week_in_the_response(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    response = await act(
        hass, "set_display_schedule", [device_id(hass)], response=True, week=new_week()
    )
    assert response == {
        "previous": {
            device_id(hass): {"name": "Test frame", "enabled": False, "week": default_week()}
        }
    }


async def test_back_to_the_previous_week(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    """display-schedule › Replacing the week › Back to the previous week."""
    response = await act(
        hass, "set_display_schedule", [device_id(hass)], response=True, week=new_week()
    )
    assert response is not None
    former = response["previous"][device_id(hass)]["week"]
    await act(hass, "set_display_schedule", [device_id(hass)], week=former)
    assert frame.settings["displaySchedule"]["week"] == default_week()


async def test_switched_on_with_the_week(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    """display-schedule › Replacing the week › Switched on with the week."""
    await act(hass, "set_display_schedule", [device_id(hass)], week=new_week(), enabled=True)
    assert frame.settings["displaySchedule"]["enabled"] is True
    assert frame.settings["displaySchedule"]["week"] == new_week()
    assert patches(frame) == [{"displaySchedule": {"week": new_week(), "enabled": True}}]
    state = hass.states.get(entity_id(hass, "switch", "display_schedule"))
    assert state is not None and state.state == "on"


async def test_copy_to_another_frame(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, other: FakeFrame
) -> None:
    """display-schedule › Week format of the actions › Copy to another frame."""
    frame.settings["displaySchedule"]["week"] = new_week()
    response = await act(hass, "get_display_schedule", [device_id(hass)], response=True)
    assert response is not None
    week = response["frames"][device_id(hass)]["week"]
    await act(hass, "set_display_schedule", [device_id(hass, OTHER_ID)], week=week)
    assert other.settings["displaySchedule"]["week"] == new_week()


# -- Checking the week before sending --------------------------------------------------------


async def test_overlapping_windows(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, other: FakeFrame
) -> None:
    """display-schedule › Checking the week before sending › Overlapping windows."""
    week = new_week()
    week["monday"] = {"windows": ["06:00-09:00", "08:00-10:00"], "dim": None}
    frame.reset_requests()
    other.reset_requests()
    devices = [device_id(hass), device_id(hass, OTHER_ID)]
    with pytest.raises(ServiceValidationError) as caught:
        await act(hass, "set_display_schedule", devices, week=week)
    assert caught.value.translation_key == "week_windows_overlap"
    assert caught.value.translation_placeholders == {"day": "monday"}
    assert frame.requests == other.requests == []


async def test_window_across_midnight(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    """display-schedule › Checking the week before sending › Window across midnight."""
    week = new_week()
    week["friday"] = {"windows": ["22:00-01:00"], "dim": None}
    frame.reset_requests()
    with pytest.raises(ServiceValidationError) as caught:
        await act(hass, "set_display_schedule", [device_id(hass)], week=week)
    assert caught.value.translation_key == "week_window_across_midnight"
    assert str(caught.value) == (
        "The window 22:00-01:00 on friday ends before it starts. Midnight is crossed with "
        "22:00-24:00 on this day and 00:00-01:00 on the next"
    )
    assert frame.requests == []


async def test_day_missing(hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry) -> None:
    """display-schedule › Week format of the actions › Day missing."""
    week = new_week()
    del week["sunday"]
    frame.reset_requests()
    with pytest.raises(ServiceValidationError) as caught:
        await act(hass, "set_display_schedule", [device_id(hass)], week=week)
    assert caught.value.translation_key == "week_day_missing"
    assert "sunday" in str(caught.value)
    assert frame.requests == []


# -- Errors of the schedule actions ----------------------------------------------------------


async def test_not_a_device_administrator(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    """display-schedule › Errors of the schedule actions › Not a device administrator."""
    frame.display["available"] = False
    with pytest.raises(HomeAssistantError) as caught:
        await act(hass, "set_display_schedule", [device_id(hass)], week=new_week(), enabled=True)
    assert caught.value.translation_key == "set_display_schedule_failed"
    errors = caught.value.translation_placeholders["errors"]
    assert errors.startswith("Test frame: ")
    assert "openframe is not a device administrator." in errors
    assert frame.settings["displaySchedule"]["week"] == default_week()


async def test_frame_refuses_the_week(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, other: FakeFrame
) -> None:
    """A frame that refuses does not stop the other; with a response the action succeeds and
    names it under `failed`, with its week before."""
    other.display["available"] = False
    devices = [device_id(hass), device_id(hass, OTHER_ID)]
    response = await act(
        hass, "set_display_schedule", devices, response=True, week=new_week(), enabled=True
    )
    assert response is not None
    assert frame.settings["displaySchedule"]["week"] == new_week()
    assert other.settings["displaySchedule"]["week"] == default_week()
    assert list(response["previous"]) == [device_id(hass)]
    failed = response["failed"][device_id(hass, OTHER_ID)]
    assert failed["name"] == "Other frame"
    assert "openframe is not a device administrator." in failed["error"]
    assert failed["previous"]["week"] == default_week()


async def test_refused_day_is_named(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    """The frame's own 400 shows its message and names the day, for the card."""
    frame.week_refusal = ("displaySchedule.week.saturday.windows", "Not on this frame.")
    with pytest.raises(HomeAssistantError) as caught:
        await act(hass, "set_display_schedule", [device_id(hass)], week=new_week())
    assert caught.value.translation_placeholders == {
        "errors": "Test frame: The frame refused saturday: Not on this frame.",
        "day": "saturday",
    }
    assert frame.settings["displaySchedule"]["week"] == default_week()


async def test_frame_refuses_without_a_response(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, other: FakeFrame
) -> None:
    """Without a response a failed frame fails the action, after the other frame changed."""
    other.unreachable = True
    devices = [device_id(hass), device_id(hass, OTHER_ID)]
    with pytest.raises(HomeAssistantError) as caught:
        await act(hass, "set_display_schedule", devices, week=new_week())
    assert caught.value.translation_placeholders["errors"].startswith("Other frame: ")
    assert frame.settings["displaySchedule"]["week"] == new_week()


async def test_frame_not_read_is_not_written(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    frame.unreachable = True
    with pytest.raises(HomeAssistantError):
        await act(hass, "set_display_schedule", [device_id(hass)], week=new_week())
    frame.unreachable = False
    assert patches(frame) == []
    assert frame.settings["displaySchedule"]["week"] == default_week()


# -- Targets and rights of the schedule actions ----------------------------------------------


async def test_area_with_two_frames(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, other: FakeFrame
) -> None:
    """display-schedule › Targets and rights of the schedule actions › Area with two frames."""
    area = ar.async_get(hass).async_create("Hall")
    devices = dr.async_get(hass)
    for frame_id in (None, OTHER_ID):
        target = device_id(hass) if frame_id is None else device_id(hass, frame_id)
        devices.async_update_device(target, area_id=area.id)
    await hass.services.async_call(
        DOMAIN,
        "set_display_schedule",
        {"area_id": area.id, "week": new_week()},
        blocking=True,
    )
    assert frame.settings["displaySchedule"]["week"] == new_week()
    assert other.settings["displaySchedule"]["week"] == new_week()


async def test_target_by_entity(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    response = await hass.services.async_call(
        DOMAIN,
        "get_display_schedule",
        {"entity_id": entity_id(hass, "switch", "display_schedule")},
        blocking=True,
        return_response=True,
    )
    assert response is not None
    assert list(response["frames"]) == [device_id(hass)]


async def test_target_without_a_frame(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    with pytest.raises(ServiceValidationError) as caught:
        await act(hass, "get_display_schedule", [], response=True)
    assert caught.value.translation_key == "no_frame"


async def test_device_of_another_integration_is_ignored(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry
) -> None:
    foreign = MockConfigEntry(domain="demo")
    foreign.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=foreign.entry_id, identifiers={("demo", "lamp")}
    )
    response = await act(hass, "get_display_schedule", [device_id(hass), device.id], response=True)
    assert response is not None
    assert list(response["frames"]) == [device_id(hass)]
    assert "failed" not in response


async def test_non_admin_user(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, hass_read_only_user: MockUser
) -> None:
    """display-schedule › Targets and rights of the schedule actions › Non-admin user."""
    frame.reset_requests()
    context = Context(user_id=hass_read_only_user.id)
    with pytest.raises(Unauthorized):
        await act(hass, "get_display_schedule", [device_id(hass)], response=True, context=context)
    with pytest.raises(Unauthorized):
        await act(hass, "set_display_schedule", [device_id(hass)], context=context, week=new_week())
    assert frame.requests == []


async def test_admin_may_act(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, hass_admin_user: MockUser
) -> None:
    admin = Context(user_id=hass_admin_user.id)
    await act(hass, "set_display_schedule", [device_id(hass)], context=admin, week=new_week())
    assert frame.settings["displaySchedule"]["week"] == new_week()
    for day in WORKDAYS:
        assert frame.settings["displaySchedule"]["week"][day]["windows"]
