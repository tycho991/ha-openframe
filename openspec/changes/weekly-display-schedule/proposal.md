# Proposal

## Why

openframe's change `weekly-display-schedule` replaces the display schedule's two windows (weekdays, weekend) with a
week: seven days, up to four on windows a day, one dim time a day. The owner edits a thermostat's weekly plan from
Home Assistant with actions and a week grid on a card, and wants the frame's week to work the same way: read and
write it from automations and scripts, copy it from one frame to another, and edit it on the dashboard without
opening the frame's web UI.

## What Changes

- **Two actions.** `openframe.get_display_schedule` returns, per targeted frame, its name, whether the schedule is on
  and the week in openframe's format (seven days, each with `windows` as `"HH:MM-HH:MM"` and `dim`).
  `openframe.set_display_schedule` replaces the whole week of each targeted frame, optionally also switches the
  schedule on or off, and returns each frame's previous week. The output of the first is valid input for the second.
- **Rules before sending.** The integration checks a week against openframe's rules before any request and names the
  day and the rule; the frame's own 400 still shows its message.
- **Partial results.** With several frames, one that fails does not stop the others; the response lists it under
  `failed` with its error.
- **A week grid on the card.** The dashboard card gets a "Week plan" button for administrators that opens a dialog
  with the week grid known from the frame's web UI and the thermostat card: blocks to drag (15 minutes), exact times,
  "+" and Delete, copy a day, a dim time per day in dim mode `fixed`, today's row and the current time in the frame's
  time zone, Save and Discard, and a notice when the week changed on the frame while editing.
- The contract moves to the openframe release that carries the week, and the limits fixture is downloaded with it.

### Out of scope

- A sensor or calendar entity for the schedule's periods.
- Editing the week for users without administrator rights; the change `choose-card-users` adds it.

## Capabilities

### New Capabilities

- `display-schedule`: the actions `get_display_schedule` and `set_display_schedule`, their rules, targets, responses
  and errors.

### Modified Capabilities

- `dashboard-card`: new requirements "Week plan on the card", "Editing the week on the card", "Saving the week from
  the card", "Week changed elsewhere while editing", "Hidden dim times on the card", "Short blocks on the card", "Keys in
  the week plan" and "Errors of the week plan's fields".

## Impact

- `custom_components/openframe/`: `services.py` and `services.yaml` (two admin actions), a pure module for the rules
  of the week, `websocket.py` (reading the week for the card), translations.
- `custom_components/openframe/frontend/`: a week grid model (`week-model.js`, pure) and the dialog
  (`week-editor.js`), wired into `openframe-card.js`; plain JavaScript without a build step.
- `tests/contract/`: the new openframe tag; `tools/update-contract.sh` also downloads `fixtures/limits.json`, and
  `renovate-artifacts` gets the file in its allowlist.
- Blocked until an openframe release carries `displaySchedule.week`; this proposal can be merged before that.
