"""The WebSocket commands of the card: `openframe/photo` and
`openframe/subscribe_display_schedule`."""

from __future__ import annotations

from typing import Any

from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from pytest_homeassistant_custom_component.common import MockConfigEntry
from pytest_homeassistant_custom_component.typing import (
    ClientSessionGenerator,
    WebSocketGenerator,
)

from custom_components.openframe.const import DOMAIN
from tests.conftest import tick
from tests.fake_frame import FRAME_ID, FakeFrame, default_week


def device_id(hass: HomeAssistant, entry: MockConfigEntry) -> str:
    device = dr.async_get(hass).async_get_device_by_identifier((DOMAIN, FRAME_ID), entry.entry_id)
    assert device is not None
    return device.id


async def ask(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, device: str, token: str | None = None
) -> dict[str, Any]:
    client = await (hass_ws_client(hass) if token is None else hass_ws_client(hass, token))
    await client.send_json_auto_id({"type": "openframe/photo", "device_id": device})
    return await client.receive_json()


async def test_photo_on_screen(
    hass: HomeAssistant,
    frame: FakeFrame,
    entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_client_no_auth: ClientSessionGenerator,
) -> None:
    """The photo on the wall when the editor opens, not the one of the last poll, with what the
    presentation formula needs and a signed URL of the full size."""
    frame.add_photo("a/1.jpg")
    photo = frame.add_photo("a/2.jpg", crop={"x": 0.5, "y": 0.2, "zoom": 1.0}, version=3)
    frame.settings["orientation"] = "portrait"
    frame.current = 1
    answer = await ask(hass, hass_ws_client, device_id(hass, entry))
    assert answer["success"], answer
    result = answer["result"]
    url = result["photo"].pop("url")
    assert result == {
        "photo": {
            "id": photo.id,
            "album": "a",
            "path": "a/2.jpg",
            "width": 4000,
            "height": 3000,
            "version": 3,
            "crop": {"x": 0.5, "y": 0.2, "zoom": 1.0},
            "presentation": {"x": 0.0, "y": 0.0, "width": 1.0, "height": 1.0, "zoom": 1.0},
        },
        # The settings when the editor opens: portrait since the last poll
        "screen": {"width": 600, "height": 1024},
        "fillMode": "auto",
    }
    assert url.startswith(f"/api/openframe/{entry.entry_id}/photos/{photo.id}/full?v=3&authSig=")
    response = await (await hass_client_no_auth()).get(url)
    assert response.status == 200


async def test_no_photo_on_screen(
    hass: HomeAssistant,
    frame: FakeFrame,
    entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    answer = await ask(hass, hass_ws_client, device_id(hass, entry))
    assert answer["success"], answer
    assert answer["result"]["photo"] is None


async def test_safe_mode(
    hass: HomeAssistant,
    frame: FakeFrame,
    entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    frame.add_photo("a/1.jpg")
    frame.safe_mode = True
    answer = await ask(hass, hass_ws_client, device_id(hass, entry))
    assert answer["success"] is False
    assert answer["error"]["translation_key"] == "safe_mode"
    assert answer["error"]["message"] == "The frame is in safe mode"


async def test_refused_for_a_non_admin_user(
    hass: HomeAssistant,
    frame: FakeFrame,
    entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    frame.add_photo("a/1.jpg")
    frame.reset_requests()
    answer = await ask(hass, hass_ws_client, device_id(hass, entry), hass_read_only_access_token)
    assert answer["success"] is False
    assert answer["error"]["code"] == "unauthorized"
    assert frame.requests == []


async def test_unknown_device(
    hass: HomeAssistant, entry: MockConfigEntry, hass_ws_client: WebSocketGenerator
) -> None:
    answer = await ask(hass, hass_ws_client, "nonexistent")
    assert answer["success"] is False
    assert answer["error"]["code"] == "not_found"


# -- The week plan's subscription ------------------------------------------------------------


async def subscribe(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, device: str, token: str | None = None
) -> tuple[Any, dict[str, Any]]:
    client = await (hass_ws_client(hass) if token is None else hass_ws_client(hass, token))
    await client.send_json_auto_id(
        {"type": "openframe/subscribe_display_schedule", "device_id": device}
    )
    return client, await client.receive_json()


async def test_week_at_once_and_after_a_change(
    hass: HomeAssistant,
    frame: FakeFrame,
    entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    freezer: FrozenDateTimeFactory,
) -> None:
    """The dialog gets the week when it opens and again after the week changed on the frame."""
    frame.time_zone = "Asia/Tokyo"
    await tick(hass, freezer)
    client, answer = await subscribe(hass, hass_ws_client, device_id(hass, entry))
    assert answer["success"], answer
    event = (await client.receive_json())["event"]
    assert event == {
        "enabled": False,
        "dimMode": "fixed",
        "timeZone": "Asia/Tokyo",
        "week": default_week(),
    }
    # Someone saves another week in the frame's web UI
    frame.settings["displaySchedule"]["week"]["saturday"] = {
        "windows": ["09:00-24:00"],
        "dim": None,
    }
    frame.settings_version += 1
    await tick(hass, freezer)
    event = (await client.receive_json())["event"]
    assert event["week"]["saturday"] == {"windows": ["09:00-24:00"], "dim": None}


async def test_no_event_without_a_change(
    hass: HomeAssistant,
    frame: FakeFrame,
    entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    freezer: FrozenDateTimeFactory,
) -> None:
    client, _ = await subscribe(hass, hass_ws_client, device_id(hass, entry))
    await client.receive_json()
    frame.settings["intervalSeconds"] = 60
    frame.settings_version += 1
    await tick(hass, freezer)
    frame.settings["displaySchedule"]["enabled"] = True
    frame.settings_version += 1
    await tick(hass, freezer)
    # The next event is the switch, not the change of the interval
    event = (await client.receive_json())["event"]
    assert event["enabled"] is True


async def test_subscription_refused_for_a_non_admin_user(
    hass: HomeAssistant,
    frame: FakeFrame,
    entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    _, answer = await subscribe(
        hass, hass_ws_client, device_id(hass, entry), hass_read_only_access_token
    )
    assert answer["success"] is False
    assert answer["error"]["code"] == "unauthorized"


async def test_subscription_to_an_unknown_device(
    hass: HomeAssistant, entry: MockConfigEntry, hass_ws_client: WebSocketGenerator
) -> None:
    _, answer = await subscribe(hass, hass_ws_client, "nonexistent")
    assert answer["success"] is False
    assert answer["error"]["code"] == "not_found"
