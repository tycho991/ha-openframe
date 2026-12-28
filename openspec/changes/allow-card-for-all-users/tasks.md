# Tasks

One implementation pull request, titled `feat: …`.

## 1. Option

- [ ] 1.1 `allow_all_users` in `const.py`, the options flow in `config_flow.py` (design decision 1), texts in both
  translations, the option in `diagnostics.py`. Verify: tests in `test_config_flow.py` that the form opens with "off",
  stores the choice and reloads the entry; the translation test.
- [ ] 1.2 `image.py`: the attribute `all_users_may_change` (design decision 3). Verify: a test for both values, and that it
  changes after the option without a restart.

## 2. Rights

- [ ] 2.1 `access.py` and the wrapper for the three actions in `services.py` (design decision 2). Verify: `test_services.py`
  and `test_display_schedule.py` for a normal user with the option on and off, two frames of which one allows it, a
  read-only user, an automation, and each of the five actions that stay with administrators; no request reaches the
  fake frame on a refusal.
- [ ] 2.2 `websocket.py`: both commands use the same check. Verify: `test_websocket.py` for the same users.

## 3. Card

- [ ] 3.1 `model.js`: the three buttons follow administrator or attribute. Verify: `node --test` cases for a normal user with
  the attribute on, off and missing, in safe mode, and without a photo.
- [ ] 3.2 Try it in a Home Assistant test instance against the fake frame as a user without administrator rights. Verify:
  hide, choose a section and save a week with the option on; no buttons with it off; the error in an open week plan after
  it is switched off.

## 4. Documentation and checks

- [ ] 4.1 README: the option in the card's section, and the rights in the sections on photo and schedule actions. In the
  change `weekly-display-schedule`, name the exception in "Week plan on the card" and "Targets and rights of the schedule
  actions". Verify: `openspec validate` for both changes ends with exit 0 and without warnings.
- [ ] 4.2 `uv run ruff check`, `uv run ruff format --check`, `uv run pytest` and `node --test 'tests/frontend/*.test.mjs'` are
  green.
