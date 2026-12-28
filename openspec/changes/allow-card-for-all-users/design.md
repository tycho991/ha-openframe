# Design

## Context

- All eight actions are registered with Home Assistant's `async_register_admin_service`; the card's two WebSocket commands
  carry `require_admin`. The card decides the visibility of its buttons from `hass.user.is_admin`.
- The integration has no options flow yet. Home Assistant lets only administrators open one.
- A user without administrator rights cannot read a config entry or its options, so the card needs another way to learn
  about the option.
- Home Assistant also knows users who may only read. Its own interface does not create them.

## Goals / Non-Goals

**Goals:**

- One place decides who may do what, and the server enforces it; the card only follows.
- With the option off, every check behaves as today.

**Non-Goals:**

- Limiting an allowed user to the photo on screen. The action takes any photo ID, so such a user can also hide or show
  another photo of that frame whose ID they know.
- Hiding the buttons from read-only users while the option is on. They get the refusal as a message.

## Decisions

### 1. An option of the config entry, `allow_all_users`

`OptionsFlowWithReload` with one boolean. The reload makes the entities and the card follow at once and is the usual way
in Home Assistant; the frame's entities are unavailable for a moment. A missing value counts as off, so no migration is
needed. Alternative: a setting of the card. Rejected: whoever edits a dashboard would grant rights, and the server could
not check it.

### 2. The check is a function of its own

`access.py` holds `may_change(user, entry)`: true for an administrator; otherwise only if the option is on and the user has
Home Assistant's control permission for the frame's current photo entity. Actions and WebSocket commands use it.

The three actions of the card are registered as normal actions with a wrapper. A call without a user, from an automation
or a script, runs as before. For a user without administrator rights the wrapper resolves the targeted frames first and
raises `Unauthorized` unless `may_change` is true for all of them. It runs before the action checks its fields, so that
nothing about the frame reaches a user who is refused. The other five actions stay with `async_register_admin_service`.

The WebSocket commands replace `require_admin` by the same function and answer with Home Assistant's `unauthorized` error.
An unknown device gets that answer too for a user without administrator rights, as today.

### 3. The card reads an attribute of the current photo's image entity

`all_users_may_change: true | false`, next to `screen_width` and `screen_height`, which the card already reads there.
Alternatives: a WebSocket command, which would need a request per card and a way to notice changes; an own entity, which
would show an internal detail to everyone.

The image entity is unavailable in safe mode. An allowed user therefore has no "Week plan" button then, while an
administrator keeps it. This is accepted: safe mode is a state for administrators.

### 4. The scope of the actions stays as it is

`set_display_schedule` can also switch the schedule on or off. Every user can do that already with the frame's switch, so
the field needs no check of its own. `get_display_schedule` stays with administrators, since the card does not use it.

## Risks / Trade-offs

- [A guest account or a wall tablet gets the buttons as well] → off by default, the option's description says that it
  applies to every account; a hidden photo can be shown again in the frame's web UI.
- [An open week plan after the option is switched off] → saving is refused by the server; the dialog shows the error and
  keeps the edits.
- [Card from the browser's cache after the update] → it shows the buttons to administrators only, as before; the README
  already asks to reload the page once.
