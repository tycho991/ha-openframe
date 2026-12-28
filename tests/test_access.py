"""Who may use the card's functions that change photos and the week plan (`card-access`)."""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.auth.const import GROUP_ID_ADMIN, GROUP_ID_READ_ONLY, GROUP_ID_USER
from homeassistant.auth.models import Credentials
from homeassistant.core import Context, HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import Unauthorized, UnknownUser
from pytest_homeassistant_custom_component.common import MockConfigEntry, MockUser
from pytest_homeassistant_custom_component.typing import WebSocketGenerator

from custom_components.openframe.const import CONF_ALL_USERS, CONF_ALLOWED_USERS
from custom_components.openframe.diagnostics import async_get_config_entry_diagnostics
from tests.conftest import OTHER_ID, entity_id
from tests.fake_frame import FakeFrame, default_week
from tests.test_services import act, device_id

CARD_COMMANDS = ("openframe/photo", "openframe/subscribe_display_schedule")


async def add_user(
    hass: HomeAssistant, name: str, group: str = GROUP_ID_USER, **kwargs: Any
) -> MockUser:
    found = await hass.auth.async_get_group(group)
    assert found is not None
    return MockUser(name=name, groups=[found], **kwargs).add_to_hass(hass)


@pytest.fixture
async def alex(hass: HomeAssistant) -> MockUser:
    """The user the tests choose."""
    return await add_user(hass, "Alex")


@pytest.fixture
async def guest(hass: HomeAssistant) -> MockUser:
    """A guest's account: to Home Assistant one like any other."""
    return await add_user(hass, "Guest")


async def choose(
    hass: HomeAssistant, entry: MockConfigEntry, *users: MockUser, all_users: bool = False
) -> None:
    """Save the options as an administrator does in the dialog."""
    form = await hass.config_entries.options.async_init(entry.entry_id)
    assert form["type"] is FlowResultType.FORM
    result = await hass.config_entries.options.async_configure(
        form["flow_id"],
        {CONF_ALL_USERS: all_users, CONF_ALLOWED_USERS: [user.id for user in users]},
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()


def week() -> dict[str, Any]:
    return default_week() | {"saturday": {"windows": ["09:00-24:00"], "dim": None}}


async def hide(hass: HomeAssistant, user: MockUser, *frame_ids: str) -> None:
    devices = [device_id(hass, frame_id) for frame_id in frame_ids] or [device_id(hass)]
    await act(hass, "set_photo_hidden", devices, context=Context(user_id=user.id), hidden=True)


async def command(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, user: MockUser, kind: str, device: str
) -> dict[str, Any]:
    credential = Credentials(
        auth_provider_type="homeassistant", auth_provider_id=None, data={}, is_new=False
    )
    user.credentials.append(credential)
    refresh = await hass.auth.async_create_refresh_token(
        user, "https://example.com/app", credential=credential
    )
    client = await hass_ws_client(hass, hass.auth.async_create_access_token(refresh))
    await client.send_json_auto_id({"type": kind, "device_id": device})
    return await client.receive_json()


def offered(form: dict[str, Any]) -> list[tuple[str, str]]:
    field = form["data_schema"].schema[CONF_ALLOWED_USERS]
    return [(option["value"], option["label"]) for option in field.config["options"]]


def suggested(form: dict[str, Any]) -> dict[str, Any]:
    return {
        str(key): (key.description or {}).get("suggested_value", key.default())
        for key in form["data_schema"].schema
    }


def attributes(hass: HomeAssistant) -> tuple[bool, list[str]]:
    state = hass.states.get(entity_id(hass, "image", "current_photo"))
    assert state is not None
    return state.attributes["all_users_may_change"], state.attributes["allowed_users"]


# -- The options -----------------------------------------------------------------------------


async def test_open_the_option(
    hass: HomeAssistant, entry: MockConfigEntry, guest: MockUser, alex: MockUser
) -> None:
    """card-access › Users offered for the choice › Open the option; nobody is chosen at first."""
    await add_user(hass, "Admin", GROUP_ID_ADMIN)
    await add_user(hass, "Cloud", system_generated=True)
    await add_user(hass, "Moved out", is_active=False)
    form = await hass.config_entries.options.async_init(entry.entry_id)
    assert offered(form) == [(alex.id, "Alex"), (guest.id, "Guest")]
    assert suggested(form) == {CONF_ALL_USERS: False, CONF_ALLOWED_USERS: []}
    assert form["description_placeholders"] == {"name": "Test frame"}


async def test_choice_is_stored_and_reaches_the_card(
    hass: HomeAssistant, entry: MockConfigEntry, alex: MockUser, guest: MockUser
) -> None:
    """card-access › Chosen users › User chosen: the entry reloads, so the card follows at once."""
    assert attributes(hass) == (False, [])
    before = entry.runtime_data
    await choose(hass, entry, alex)
    assert entry.runtime_data is not before
    assert attributes(hass) == (False, [alex.id])
    form = await hass.config_entries.options.async_init(entry.entry_id)
    assert suggested(form) == {CONF_ALL_USERS: False, CONF_ALLOWED_USERS: [alex.id]}
    await choose(hass, entry)
    assert attributes(hass) == (False, [])


async def test_deleted_account_leaves_the_choice(
    hass: HomeAssistant, entry: MockConfigEntry, alex: MockUser, guest: MockUser
) -> None:
    """card-access › Users offered for the choice."""
    await choose(hass, entry, alex, guest)
    await hass.auth.async_remove_user(guest)
    form = await hass.config_entries.options.async_init(entry.entry_id)
    assert suggested(form)[CONF_ALLOWED_USERS] == [alex.id]


async def test_chosen_users_are_not_recorded(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    state = hass.states.get(entity_id(hass, "image", "current_photo"))
    assert state is not None and state.state_info is not None
    assert "allowed_users" in state.state_info["unrecorded_attributes"]


async def test_diagnostics_count_the_chosen_users(
    hass: HomeAssistant, entry: MockConfigEntry, alex: MockUser
) -> None:
    await choose(hass, entry, alex)
    diagnostics = await async_get_config_entry_diagnostics(hass, entry)
    assert diagnostics["options"] == {CONF_ALL_USERS: False, CONF_ALLOWED_USERS: 1}
    assert alex.id not in str(diagnostics)


# -- The actions behind the card's buttons ---------------------------------------------------


async def test_chosen_user_may_use_the_card(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, alex: MockUser
) -> None:
    """card-access › Functions of the card for allowed users."""
    photo = frame.add_photo("a/1.jpg")
    await choose(hass, entry, alex)
    context = Context(user_id=alex.id)
    device = [device_id(hass)]
    await act(hass, "set_photo_crop", device, context=context, x=0.5, y=0.2, zoom=1)
    assert photo.crop == {"x": 0.5, "y": 0.2, "zoom": 1.0}
    await act(hass, "set_photo_crop", device, context=context, reset=True)
    assert photo.crop is None
    await act(hass, "set_display_schedule", device, context=context, week=week())
    assert frame.settings["displaySchedule"]["week"] == week()
    await hide(hass, alex)
    assert photo.hidden is True


@pytest.mark.parametrize("chosen", [False, True], ids=["nobody chosen", "another user chosen"])
async def test_other_user_is_refused(
    hass: HomeAssistant,
    frame: FakeFrame,
    entry: MockConfigEntry,
    alex: MockUser,
    guest: MockUser,
    chosen: bool,
) -> None:
    """card-access › Chosen users › After the update and Guest account; Refusal of other users ›
    Call without the card."""
    frame.add_photo("a/1.jpg")
    if chosen:
        await choose(hass, entry, alex)
    frame.reset_requests()
    context = Context(user_id=guest.id)
    for service, data in (
        ("set_photo_hidden", {"hidden": True}),
        ("set_photo_crop", {"reset": True}),
        # Refused before the fields are checked
        ("set_photo_crop", {}),
        ("set_display_schedule", {"week": week()}),
        ("set_display_schedule", {"week": "nonsense"}),
    ):
        with pytest.raises(Unauthorized):
            await act(hass, service, [device_id(hass)], context=context, **data)
    assert frame.requests == []


async def test_all_users_on_and_off_again(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, alex: MockUser, guest: MockUser
) -> None:
    """card-access › All users › Switched on and Switched off again; an account added later."""
    photo = frame.add_photo("a/1.jpg")
    await choose(hass, entry, alex, all_users=True)
    assert attributes(hass) == (True, [alex.id])
    for user in (guest, alex, await add_user(hass, "Later")):
        photo.hidden = False
        await hide(hass, user)
        assert photo.hidden is True
    photo.hidden = False
    await choose(hass, entry, alex)
    with pytest.raises(Unauthorized):
        await hide(hass, guest)
    assert photo.hidden is False
    await hide(hass, alex)
    assert photo.hidden is True


@pytest.mark.parametrize(
    ("group", "kwargs"),
    [
        (GROUP_ID_READ_ONLY, {}),
        (GROUP_ID_USER, {"system_generated": True}),
        (GROUP_ID_USER, {"is_active": False}),
    ],
    ids=["read-only", "system", "inactive"],
)
async def test_users_that_all_users_leaves_out(
    hass: HomeAssistant,
    frame: FakeFrame,
    entry: MockConfigEntry,
    group: str,
    kwargs: dict[str, bool],
) -> None:
    """card-access › All users › Read-only user."""
    photo = frame.add_photo("a/1.jpg")
    await choose(hass, entry, all_users=True)
    user = await add_user(hass, "Someone", group, **kwargs)
    frame.reset_requests()
    with pytest.raises(Unauthorized):
        await hide(hass, user)
    assert photo.hidden is False
    assert frame.requests == []


@pytest.mark.parametrize("all_users", [False, True])
async def test_two_frames(
    hass: HomeAssistant,
    frame: FakeFrame,
    entry: MockConfigEntry,
    other: FakeFrame,
    alex: MockUser,
    all_users: bool,
) -> None:
    """card-access › Refusal of other users › Area with one allowed frame: refused as a whole."""
    await choose(hass, entry, *([] if all_users else [alex]), all_users=all_users)
    context = Context(user_id=alex.id)
    both = [device_id(hass), device_id(hass, OTHER_ID)]
    frame.reset_requests()
    other.reset_requests()
    for devices in (both, both[1:], []):
        with pytest.raises(Unauthorized):
            await act(hass, "set_display_schedule", devices, context=context, week=week())
    assert frame.requests == other.requests == []
    await act(hass, "set_display_schedule", both[:1], context=context, week=week())
    assert frame.settings["displaySchedule"]["week"] == week()


async def test_frame_that_is_not_loaded_counts(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, other: FakeFrame, alex: MockUser
) -> None:
    """The frame could be back once the action looks it up."""
    await choose(hass, entry, alex)
    both = [device_id(hass), device_id(hass, OTHER_ID)]
    [second] = [e for e in hass.config_entries.async_entries("openframe") if e != entry]
    assert await hass.config_entries.async_unload(second.entry_id)
    with pytest.raises(Unauthorized):
        await act(hass, "set_display_schedule", both, context=Context(user_id=alex.id), week=week())


async def test_automation_admin_and_unknown_user(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, hass_admin_user: MockUser
) -> None:
    """Without any option set, automations and administrators run the actions as before."""
    photo = frame.add_photo("a/1.jpg")
    await act(hass, "set_photo_hidden", [device_id(hass)], hidden=True)
    assert photo.hidden is True
    photo.hidden = False
    await hide(hass, hass_admin_user)
    assert photo.hidden is True
    with pytest.raises(UnknownUser):
        await hide(hass, MockUser())


async def test_functions_that_stay_with_administrators(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, alex: MockUser
) -> None:
    """card-access › Functions that stay with administrators › Delete a photo."""
    photo = frame.add_photo("a/1.jpg")
    await choose(hass, entry, alex, all_users=True)
    frame.reset_requests()
    context = Context(user_id=alex.id)
    for service, data, response in (
        ("delete_photo", {}, False),
        ("set_photo_comment", {"comment": "x"}, False),
        ("upload_photo", {"file_path": ["/media/a.jpg"]}, False),
        ("set_album_hidden", {"album": "a", "hidden": True}, False),
        ("get_display_schedule", {}, True),
    ):
        with pytest.raises(Unauthorized):
            await act(hass, service, [device_id(hass)], context=context, response=response, **data)
    assert frame.photos == [photo]
    assert frame.requests == []


# -- The card's WebSocket commands -----------------------------------------------------------


@pytest.mark.parametrize("kind", CARD_COMMANDS)
async def test_commands_follow_the_options(
    hass: HomeAssistant,
    frame: FakeFrame,
    entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    alex: MockUser,
    guest: MockUser,
    kind: str,
) -> None:
    frame.add_photo("a/1.jpg")
    await choose(hass, entry, alex)
    device = device_id(hass)
    frame.reset_requests()
    refused = await command(hass, hass_ws_client, guest, kind, device)
    assert refused["error"]["code"] == "unauthorized"
    assert frame.requests == []
    assert (await command(hass, hass_ws_client, alex, kind, device))["success"]
    # An unknown device looks the same as one that is not allowed
    unknown = await command(hass, hass_ws_client, alex, kind, "nonexistent")
    assert unknown["error"]["code"] == "unauthorized"

    await choose(hass, entry, all_users=True)
    assert (await command(hass, hass_ws_client, guest, kind, device))["success"]
    reader = await add_user(hass, "Reader", GROUP_ID_READ_ONLY)
    refused = await command(hass, hass_ws_client, reader, kind, device)
    assert refused["error"]["code"] == "unauthorized"


async def test_right_withdrawn_while_the_week_plan_is_open(
    hass: HomeAssistant, frame: FakeFrame, entry: MockConfigEntry, alex: MockUser
) -> None:
    """card-access › Refusal of other users › Right withdrawn while the week plan is open."""
    await choose(hass, entry, alex)
    await choose(hass, entry)
    with pytest.raises(Unauthorized):
        await act(
            hass,
            "set_display_schedule",
            [device_id(hass)],
            context=Context(user_id=alex.id),
            week=week(),
        )
    assert frame.settings["displaySchedule"]["week"] == default_week()
