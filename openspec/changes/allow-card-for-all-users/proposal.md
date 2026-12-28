# Proposal

## Why

The dashboard card shows "Choose section", "Hide photo" and "Week plan" to Home Assistant administrators only. In a
household where others look after the photos too, they see fewer buttons, and the only ways out are to make them
administrators of the whole Home Assistant or to pair each of their browsers with the frame.

## What Changes

- **An option per frame**, "Allow all users to change photos and the week plan". It is off by default, so nothing changes
  with the update. Only administrators can change it, in the integration's options.
- While it is on, every user who may control the frame in Home Assistant sees the three buttons on that frame's card and
  can use them.
- The integration checks the same option for the calls behind the buttons: `openframe.set_photo_crop`,
  `openframe.set_photo_hidden`, `openframe.set_display_schedule`, and the card's reading of the photo and the week.
- Deleting, uploading and commenting photos, hiding albums and `openframe.get_display_schedule` stay with administrators.

### Out of scope

- Choosing single users or single buttons; the owner decided on one switch for everyone and all three functions.
- Other rights in Home Assistant. The frame's entities, such as display and pause, follow Home Assistant's rights as
  before.

## Capabilities

### New Capabilities

- `card-access`: who may use the card's functions that change photos and the week plan, and the option that decides it.

### Modified Capabilities

- `photo-actions`: "Photo actions for administrators" gets the exception for the two actions of the card.
- `dashboard-card`: "Crop editor not offered" names the option.

## Impact

- `custom_components/openframe/`: an options flow in `config_flow.py`, the check in `services.py` and `websocket.py`, an
  attribute of the current photo's image entity in `image.py`, `diagnostics.py`, translations.
- `custom_components/openframe/frontend/model.js`: visibility of the three buttons.
- README. No change to the frame, its API or the contract, and no new dependency.
- The active change `weekly-display-schedule` names administrators in two requirements; they get the same exception.
