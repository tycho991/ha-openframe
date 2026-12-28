# Design

## Context

- All eight actions are registered with Home Assistant's `async_register_admin_service`; the card's two WebSocket
  commands carry `require_admin`. The card decides the visibility of its buttons from `hass.user.is_admin`.
- The integration has no options flow yet. Home Assistant lets only administrators open one.
- A user without administrator rights cannot read a config entry or its options, so the card needs another way to learn
  about the option.
- Home Assistant has no kind of account for guests. It marks accounts it made for itself (`system_generated`) and
  inactive ones, nothing more.

## Goals / Non-Goals

**Goals:**

- One place decides who may do what, and the server enforces it; the card only follows.
- With nobody chosen and "All users" off, every check behaves as today.

**Non-Goals:**

- Limiting an allowed user to the photo on screen. The action takes any photo ID, so such a user can also hide or show
  another photo of that frame whose ID they know.

## Decisions

### 1. Two options of the config entry, `all_users` and `allowed_users`

`OptionsFlowWithReload` with one form: the switch `all_users` and the list of user IDs `allowed_users`. The list offers
the active accounts that are neither administrators nor `system_generated`, with their names, as a multiple choice.
Saving stores only IDs that are offered, so deleted accounts go. While the switch is on, the list is stored but has no
effect. Missing values count as off and empty, so no migration is needed. The reload is the usual way in Home Assistant;
the frame's entities are unavailable for a moment.

The owner wants both: the list leaves guest accounts and wall tablets out, the switch saves ticking where everyone may.

Alternatives: an entry "All users" inside the list, which could be ticked together with single users and would need an
ID that no account has; a rule such as "has a person" or "may log in from outside", which guesses and changes when
someone edits an account for another reason; a setting of the card, with which whoever edits a dashboard would grant
rights and which the server could not check.

### 2. The check is a function of its own

`access.py` holds `may_change(user, entry)`: true for an administrator, for a user whose ID is in `allowed_users`, and,
while `all_users` is on, for every user who is not `system_generated` and has Home Assistant's control permission for
the frame's current photo entity. Actions and WebSocket commands use it.

The three actions of the card are registered as normal actions with a wrapper. A call without a user, from an automation
or a script, runs as before. For a user without administrator rights the wrapper resolves the targeted frames first and
raises `Unauthorized` unless `may_change` is true for all of them. It runs before the action checks its fields, so that
nothing about the frame reaches a user who is refused. The other five actions stay with `async_register_admin_service`.

The WebSocket commands replace `require_admin` by the same function and answer with Home Assistant's `unauthorized`
error. An unknown device gets that answer too for a user without administrator rights, as today.

### 3. The card reads two attributes of the current photo's image entity

`all_users_may_change` (true or false) and `allowed_users`, the list of chosen user IDs, next to `screen_width` and
`screen_height`, which the card already reads there. The card shows the buttons if the first is true or `hass.user.id`
is in the second. `allowed_users` is left out of the recorder. Everyone who can read the entity sees the IDs. They are
no secret: Home Assistant shows them on its person entities as well, and they grant nothing. Alternative: a WebSocket
command that answers for the asking user. Rejected: a request per card, and the card would need a way to notice a
change.

The image entity is unavailable in safe mode. An allowed user therefore has no "Week plan" button then, while an
administrator keeps it. This is accepted: safe mode is a state for administrators.

Home Assistant reports the refusal of a user only as "Unauthorized". The card shows a text of its own in the user's
language instead.

### 4. The scope of the actions stays as it is

`set_display_schedule` can also switch the schedule on or off. Every user can do that already with the frame's switch,
so the field needs no check of its own. `get_display_schedule` stays with administrators, since the card does not use
it.

## Risks / Trade-offs

- [With "All users", a guest account or a wall tablet gets the buttons too] → off by default, and the switch's
  description says so.
- [With "All users", a read-only user sees the buttons] → pressing one gives the refusal as a message. Home Assistant's
  own interface does not create such users.
- [Several people share a chosen account, for example on a wall tablet] → the rights go with the account; the option's
  description says so. A hidden photo can be shown again in the frame's web UI.
- [An open week plan after a user loses the right] → saving is refused by the server; the dialog shows the error and
  keeps the edits.
- [Card from the browser's cache after the update] → it shows the buttons to administrators only, as before; the README
  already asks to reload the page once.
