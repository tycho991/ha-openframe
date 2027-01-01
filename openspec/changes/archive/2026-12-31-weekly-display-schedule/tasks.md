# Tasks

The implementation waits for an openframe release with `displaySchedule.week`. It goes into one pull request titled
`feat: …`.

## 1. Contract

- [x] 1.1 `tools/update-contract.sh` also downloads `fixtures/limits.json`; add it to `renovate-artifacts`' allowlist;
  run the script with the new openframe tag in its own commit. Verify: `uv run pytest` green on the new contract; the
  CI check of the copy passes.

## 2. Actions

- [x] 2.1 `schedule.py`: the rules of the week (design decision 2), with the limit in `const.py` and a test that it
  equals the contract's. Verify: tests for every scenario of "Checking the week before sending" and "Day missing".
- [x] 2.2 `services.py`, `services.yaml`, translations: `get_display_schedule` (response only) and
  `set_display_schedule` (week, optional `enabled`, optional response) as admin actions with device, area and entity
  targets (design decisions 1, 3). Verify: tests against the fake frame for "Reading the week", "Replacing the week",
  "Errors of the schedule actions", "Targets and rights of the schedule actions" and "Copy to another frame".

## 3. Card

- [x] 3.1 `websocket.py`: `openframe/subscribe_display_schedule` (design decision 4). Verify: a test that the
  subscription sends the week at once and again after the fake frame's week changed, and refuses a non-admin user.
- [x] 3.2 `week-model.js` with `node --test` cases from "Editing the week on the card"; `week-editor.js` and the
  "Week plan" button in `openframe-card.js`; strings in English and German in `model.js`. Verify:
  `node --test 'tests/frontend/*.test.mjs'`; in a Home Assistant test instance: open, drag, copy, save, discard, the
  notice after a change in the web UI, today's row in the frame's zone, and the dialog at 360 pixels.

- [x] 3.3 Drag threshold, swipe over a block, typed times that give no block and the last block's dim time, as openframe's
  change `unlisted-folders-and-week-grid-fixes` corrects them in the web UI. Verify: `node --test` cases for the model;
  in Chromium: every scenario of the three requirements, and a time typed digit by digit.

- [x] 3.4 Hidden dim times, short blocks, keys and the fields' errors, as openframe's change `webadmin-review-fixes-2`
  corrects them in the web UI. Verify: `node --test` cases for the model; in Chromium, Firefox and WebKit: every scenario
  of the four requirements.

- [x] 3.5 Both dialogs of the card keep clear of the phone's status bar, navigation bar and camera cutout. Verify:
  `node --test` measures both dialogs in an installed Chrome, on phones upright and on their side, a tablet and a computer.

## 4. Documentation and checks

- [x] 4.1 README: the two actions with a YAML example that copies one frame's week to another, and the week plan on
  the card.
- [x] 4.2 `uv run ruff check`, `uv run ruff format --check`, `uv run pytest`, `node --test 'tests/frontend/*.test.mjs'`
  are green, and `openspec validate weekly-display-schedule` ends with exit 0 and without warnings.
- [x] 4.3 Device row in the private device checklist: on the owner's Home Assistant, the card's week plan saves a week
  to a frame, and the frame switches by it.
