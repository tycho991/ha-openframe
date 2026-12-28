# Design

## Context

The integration polls each frame's `/state` and reads `/settings` again when `settingsVersion` changed
(`coordinator.py`), so `coordinator.data.settings` always holds the frame's `displaySchedule`. Today it exposes only
`enabled` (switch) and `dimLevel` (number). Photo actions are admin actions registered in `services.py` with
`SupportsResponse`, targeting frames as devices. The card is plain JavaScript without a build step; it reads the
photo through a websocket command (`openframe/photo`) and changes things with `callService`.

openframe's change `weekly-display-schedule` makes `displaySchedule.week` the schedule: seven days, each
`{ windows: ["HH:MM-HH:MM", …], dim }`, at most four windows a day (`api/fixtures/limits.json`,
`settings.displaySchedule.week.windows`), no window across midnight, at least one window in the week. A patch with a
day replaces that day. The owner's thermostat integration has the same pair of actions (`get_schedule`,
`set_schedule`) and a card with a week grid; this change follows both.

## Goals / Non-Goals

**Goals:**

- Automations read, write and copy a frame's week with the same format as openframe's API.
- The card edits the week with the interaction the owner knows from the thermostat card and the frame's web UI.

**Non-Goals:**

- Entities for the week (a sensor per day, a calendar). The actions and the card cover reading and writing.
- A local copy of the week in Home Assistant: the frame stores it and runs it without Home Assistant.

## Decisions

### 1. The actions pass openframe's format through

`week` in and out is exactly `displaySchedule.week`, so the frame's web UI, the API documentation and the actions
speak one format and no conversion can lose anything. `set_display_schedule` sends one `PATCH /settings` with
`displaySchedule.week` (all seven days) and, if given, `displaySchedule.enabled`, so week and switch change together
or not at all.

### 2. The rules are checked in Python before sending, with the contract's limit

A pure module (`schedule.py`) checks format, order, overlap, the limit per day, an empty week and the dim time, with
the limit as a constant in `const.py` and a test that it equals the value in `tests/contract/limits.json`. Checking before sending gives messages in the user's language that name the day, and keeps several targets
from ending half changed by a mistake in the week. The frame still validates; its 400 is shown as it comes.

`tools/update-contract.sh` also downloads `fixtures/limits.json`, and the file goes into `renovate-artifacts`'
allowlist, as the repository's rules ask for every new downloaded file.

### 3. The previous week is read before writing

As in the thermostat integration, the action reads each frame's week (from a fresh `GET /settings`, not the
coordinator, which may be one poll behind) before the patch and returns it under `previous`. A frame whose week
cannot be read is not written.

### 4. The card reads the week by a websocket subscription

`openframe/subscribe_display_schedule` (admin only) sends the frame's `enabled`, `dimMode`, `timeZone` and `week`
from the coordinator at once and again whenever a coordinator update changes them. The dialog then sees a change made
in the web UI within one polling interval without its own polling, and knows the frame's time zone for today's row
and the time line.

### 5. The grid is a port of the web UI's model, in plain JavaScript

`week-model.js` holds the same pure functions as openframe's `week.ts` (parse, rules, snap, move, resize, add,
delete, copy), tested with `node --test` on the same cases; `week-editor.js` draws the dialog and handles pointer and
key events. The card shows the button only for `hass.user.is_admin`, with `choose-card-users` also for the
users the frame's options allow, and while the frame is available. Save calls `openframe.set_display_schedule` through `callService` with the card's device as target.

A press becomes a drag from 4 pixels on, and `touch-action: pan-y` leaves vertical swipes to the dialog. Times that
give no block are kept as typed beside the week, not in it, so the edited week always holds valid windows. A change of
a time field redraws only the grid and the messages: browsers report a change after each typed digit, and a new field
would lose the place in it.

Hidden dim times, short blocks, keys and the fields' errors follow openframe's change `webadmin-review-fixes-2`, with its
`pressMode`, `keyAction` and `dropUnfitDims`. The rows get the pointer events instead of the blocks, because a press
beside a short block does not hit it. A refusal of the frame marks no field: Home Assistant's error names only the day.
The dialog stands at the top of the page: centered, it moved up when the selected block's fields appeared, and the second
tap of a double tap hit another day.

## Risks / Trade-offs

- [Two copies of the rules (Python and JavaScript) drift from openframe] → both use the contract's limit; their
  tests share the scenarios of openframe's spec; the contract update brings any change of the schema.
- [The dialog is large for a phone] → the same minimum touch sizes and time fields as the web UI, and a test at
  360 pixels.
- [Contract jumps from v0.6.0 to the new tag] → the update runs first, in its own commit, with the full test suite
  green before the new actions are added.

## Migration Plan

Merge the proposal now; implement after an openframe release carries `displaySchedule.week`. The update of the
contract to that tag is the first task.

## Open Questions

None.
