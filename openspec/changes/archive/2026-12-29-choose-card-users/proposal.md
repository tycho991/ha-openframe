# Proposal

## Why

The dashboard card shows "Choose section", "Hide photo" and "Week plan" to Home Assistant administrators only. In a
household where others look after the photos too, they see fewer buttons, and the only ways out are to make them
administrators of the whole Home Assistant or to pair each of their browsers with the frame.

## What Changes

- **Two options per frame** for who may change photos and the week plan besides administrators: a list of the accounts
  without administrator rights, to be ticked one by one, and a switch "All users". The list is empty and the switch off
  at first, so nothing changes with the update. Only administrators can change them, in the integration's options.
- An allowed user sees the three buttons on that frame's card and can use them. With the list, any other account, such
  as one for guests or a wall tablet, and every account added later, stays without them. With "All users" they get them
  too.
- The integration checks the same options for the calls behind the buttons: `openframe.set_photo_crop`,
  `openframe.set_photo_hidden`, `openframe.set_display_schedule`, and the card's reading of the photo and the week.
- Deleting, uploading and commenting photos, hiding albums and `openframe.get_display_schedule` stay with
  administrators.

### Out of scope

- Choosing single buttons: an allowed user gets all three functions.
- Recognizing guests automatically. To Home Assistant a guest's account is one like any other; to leave guests out, use
  the list.
- Other rights in Home Assistant. The frame's entities, such as display and pause, follow Home Assistant's rights as
  before.

## Capabilities

### New Capabilities

- `card-access`: who may use the card's functions that change photos and the week plan, and the options that decide it.

### Modified Capabilities

- `photo-actions`: "Photo actions for administrators" gets the exception for the two actions of the card.
- `dashboard-card`: "Crop editor not offered" names the option.

## Impact

- `custom_components/openframe/`: an options flow in `config_flow.py`, the check in `services.py` and `websocket.py`, an
  attribute of the current photo's image entity in `image.py`, `diagnostics.py`, translations.
- `custom_components/openframe/frontend/model.js`: visibility of the three buttons.
- README. No change to the frame, its API or the contract, and no new dependency.
- The active change `weekly-display-schedule` names administrators in two requirements; they get the same exception.
