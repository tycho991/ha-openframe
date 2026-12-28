"""Who may use the functions of a frame's card that change photos and the week plan.

Administrators always may. The options of a frame allow them to chosen users, or to all users who
may control the frame. The actions behind the card's buttons and the card's WebSocket commands ask
here; the card only follows (`card-access`).
"""

from __future__ import annotations

from homeassistant.auth.models import User
from homeassistant.auth.permissions.const import POLICY_CONTROL
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er

from .const import CONF_ALL_USERS, CONF_ALLOWED_USERS, DOMAIN


@callback
def may_change(hass: HomeAssistant, user: User, entry: ConfigEntry) -> bool:
    """Whether the user may choose the section, hide photos and edit the week of this frame."""
    if user.is_admin:
        return True
    if not is_choosable(user):
        return False
    if user.id in entry.options.get(CONF_ALLOWED_USERS, ()):
        return True
    if not entry.options.get(CONF_ALL_USERS, False):
        return False
    # Home Assistant also knows users who may only read
    photo = er.async_get(hass).async_get_entity_id(
        Platform.IMAGE, DOMAIN, f"{entry.unique_id}_current_photo"
    )
    return photo is not None and user.permissions.check_entity(photo, POLICY_CONTROL)


def is_choosable(user: User) -> bool:
    """An account the options can be about: active, no administrator, not made by Home Assistant
    for itself."""
    return user.is_active and not user.is_admin and not user.system_generated
