# Tasks

One implementation pull request, titled `feat: …`.

## 1. Option

- [ ] 1.1 `all_users` and `allowed_users` in `const.py`, the options flow in `config_flow.py` (design decision 1), texts
  in both translations, both options in `diagnostics.py`. Verify: tests in `test_config_flow.py` that the form offers
  exactly the accounts of "Users offered for the choice", opens with the switch off and nobody chosen, stores both,
  reloads the entry, keeps the list while the switch is on, and drops a deleted account; the translation test. The
  diagnostics give the number of chosen users, not their IDs.
- [ ] 1.2 `image.py`: the attributes `all_users_may_change` and `allowed_users`, the latter not recorded (design
  decision 3). Verify: a test with nobody and with one user chosen and with the switch on, and that both change after
  the options without a restart.

## 2. Rights

- [ ] 2.1 `access.py` and the wrapper for the three actions in `services.py` (design decision 2). Verify:
  `test_services.py` and `test_display_schedule.py` for a chosen user, another user with the switch off and on, a
  read-only user with the switch on, a user allowed for one of two frames, an automation, and each of the five actions
  that stay with administrators; no request reaches the fake frame on a refusal.
- [ ] 2.2 `websocket.py`: both commands use the same check. Verify: `test_websocket.py` for the same users.

## 3. Card

- [ ] 3.1 `model.js`: the three buttons follow administrator or attributes. Verify: `node --test` cases for a chosen
  user, another user with the switch off and on, missing attributes, in safe mode, and without a photo.
- [ ] 3.2 Try it in a Home Assistant test instance against the fake frame as a chosen user and as a guest account.
  Verify: the first can hide, choose a section and save a week; the second sees no buttons; with "All users" on, the
  second sees and can use them; the error in an open week plan after the right is withdrawn.

## 4. Documentation and checks

- [ ] 4.1 README: both options in the card's section, and the rights in the sections on photo and schedule actions. In
  the change `weekly-display-schedule`, name the exception in "Week plan on the card" and "Targets and rights of the
  schedule actions". Verify: `openspec validate` for both changes ends with exit 0 and without warnings.
- [ ] 4.2 `uv run ruff check`, `uv run ruff format --check`, `uv run pytest` and `node --test
  'tests/frontend/*.test.mjs'` are green.
