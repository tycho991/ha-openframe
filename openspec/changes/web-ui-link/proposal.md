# Proposal

## Why

The dashboard card covers the controls used most, but uploads, albums, sources and settings live in the frame's web
UI. To get there from a dashboard today, the user has to know the frame's address or find the device page under
Settings › Devices, which only administrators can open. The owner wants a link to the web UI right on the card.

## What Changes

- **A web UI button on the card.** The card's row of controls gets a button that opens the frame's web UI in a new
  browser tab or, in the companion app, in the browser. The address is the one Home Assistant uses for the frame, and
  it follows a changed address after Reconfigure.
- **A plain link (owner's decision).** The button opens the address and nothing more. A browser that is not yet
  paired with the frame shows the frame's pairing dialog, as it does today. No token, invitation or other secret goes
  into the link, so the button may be shown to every Home Assistant user.
- **An option to hide it.** `show_web_ui_link` (default on) in the card's editor and in YAML.
- **Shown while the frame answers.** The button is hidden while the card shows "Unavailable", like the other
  controls.
- README: the button, its option, and that it works only where the browser reaches the frame's network.

### Out of scope

- Opening the web UI already paired. The owner chose a plain link, because a link that pairs on its own would hand
  out full access to the frame.
- Reaching the frame from outside the home network. The link is the frame's local address, and openframe answers
  only on the local network.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dashboard-card`: the editor's options include the web UI link, and a new requirement for the web UI button.

## Impact

- `custom_components/openframe/frontend/model.js`: the button's state from `hass.devices[device_id].configuration_url`,
  the option in `editorSchema`, and English and German strings.
- `custom_components/openframe/frontend/openframe-card.js`: the button and opening the address.
- `tests/frontend/model.test.mjs`: the button's state.
- README: the card section.
- openframe: unaffected. The web UI and its pairing dialog exist, and the device's `configuration_url` is already the
  frame's address.
