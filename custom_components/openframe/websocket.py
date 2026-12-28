"""WebSocket commands of the card's crop editor and week plan.

``openframe/photo`` gives the editor what it needs to show exactly what the frame shows, fresh
when it opens: the photo on screen with its size, section and presentation, a signed URL of its
full size, the screen in its current orientation and the fill mode. It takes no photo ID: the card
opens the editor only for the photo on screen.

``openframe/subscribe_display_schedule`` sends the week plan the frame's display schedule: whether
it is on, the dim mode, the frame's time zone and the week, at once and again whenever a poll of
the frame changes them. The dialog sees a change made in the web UI without polling of its own.

Both are for administrators and the users the frame's options allow (`access.py`).
"""

from __future__ import annotations

import asyncio
from functools import wraps
from typing import Any

import probatio as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers import device_registry as dr

from .access import may_change
from .const import DOMAIN
from .coordinator import FrameData, OpenframeConfigEntry
from .entity import run_command
from .image import screen_size
from .image_proxy import photo_url

# The fields of the photo the editor reads
PHOTO_FIELDS = ("id", "album", "path", "width", "height", "version", "crop", "presentation")


@callback
def async_setup_websocket(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, websocket_photo)
    websocket_api.async_register_command(hass, websocket_subscribe_display_schedule)


def require_may_change(
    func: websocket_api.WebSocketCommandHandler,
) -> websocket_api.WebSocketCommandHandler:
    """Refuse a user who may not change the frame of the message's device; to such a user an
    unknown device looks the same."""

    @wraps(func)
    def with_check(
        hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
    ) -> None:
        user = connection.user
        if not user.is_admin:
            entry = _entry_of_device(hass, msg["device_id"])
            if entry is None or not may_change(hass, user, entry):
                raise Unauthorized
        func(hass, connection, msg)

    return with_check


@require_may_change
@websocket_api.websocket_command({vol.Required("type"): "openframe/photo", "device_id": str})
@websocket_api.async_response
async def websocket_photo(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """The photo on screen of a frame, for the crop editor."""
    entry = _entry_of_device(hass, msg["device_id"])
    if entry is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "No openframe frame")
        return
    coordinator = entry.runtime_data
    client = coordinator.client
    # Both fresh, as the last poll may be 15 seconds old; a refusal (safe mode) or no answer is
    # sent as the translated error of the entities
    slideshow, settings = await run_command(
        coordinator, asyncio.gather(client.get_slideshow(), client.get_settings())
    )
    photo = slideshow["photo"]
    width, height = screen_size(coordinator.data.info, settings)
    connection.send_result(
        msg["id"],
        {
            "photo": None
            if photo is None
            else {key: photo[key] for key in PHOTO_FIELDS}
            | {"url": photo_url(hass, entry.entry_id, photo, "full")},
            "screen": {"width": width, "height": height},
            "fillMode": settings["fillMode"],
        },
    )


@require_may_change
@websocket_api.websocket_command(
    {vol.Required("type"): "openframe/subscribe_display_schedule", "device_id": str}
)
@callback
def websocket_subscribe_display_schedule(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """The frame's display schedule, now and after every change."""
    entry = _entry_of_device(hass, msg["device_id"])
    if entry is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "No openframe frame")
        return
    coordinator = entry.runtime_data
    last: dict[str, Any] | None = None

    @callback
    def send() -> None:
        nonlocal last
        current = display_schedule(coordinator.data)
        if current != last:
            last = current
            connection.send_message(websocket_api.event_message(msg["id"], current))

    connection.subscriptions[msg["id"]] = coordinator.async_add_listener(send)
    connection.send_result(msg["id"])
    send()


def display_schedule(data: FrameData | None) -> dict[str, Any]:
    """What the week plan shows; the week is ``None`` before the first answer or on a frame
    before openframe's weekly schedule."""
    if data is None:
        return {"enabled": None, "dimMode": None, "timeZone": None, "week": None}
    schedule = data.settings["displaySchedule"]
    return {
        "enabled": schedule["enabled"],
        "dimMode": schedule.get("dimMode", "fixed"),
        "timeZone": data.state.get("timeZone"),
        "week": schedule.get("week"),
    }


def _entry_of_device(hass: HomeAssistant, device_id: str) -> OpenframeConfigEntry | None:
    device = dr.async_get(hass).async_get(device_id)
    if device is None:
        return None
    return next(
        (
            entry
            for entry in hass.config_entries.async_loaded_entries(DOMAIN)
            if entry.entry_id == device.config_entry_id
        ),
        None,
    )
