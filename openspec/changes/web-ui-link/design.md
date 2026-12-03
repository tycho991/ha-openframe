# Design

## Context

- The integration sets each frame's device `configuration_url` to `OpenframeClient.frame_url`, which is
  `http://<host>:<port>/`, with IPv6 hosts in brackets (`entity.py`, `api.py`). Reconfigure updates host and port and
  reloads the entry, so the device registry gets the new address.
- The frontend's `hass.devices` holds the full device registry entries, `configuration_url` included, for every user.
  `model.js` already reads `hass.devices` for the device name.
- `cardState` returns `buttons` (previous, play/pause, next, display), each with `shown`, `enabled` and `label`. While
  the frame is unavailable it returns `buttons: null` and the row is hidden.
- The card's buttons are 48 px, the row fits a 360 px phone with room to spare, and the spec asks for 44 px at least.

## Goals / Non-Goals

**Goals:**

- No backend change: the address comes from the device registry.
- The decision about the button lives in `model.js`, so `node --test` covers it without a browser.

**Non-Goals:**

- A link that pairs the browser (see the proposal).
- Checking whether the browser can reach the frame. A request from the dashboard's page to the frame would be blocked
  as mixed content on an HTTPS dashboard, and the frame rejects foreign origins anyway.

## Decisions

### 1. The address from `configuration_url`

`cardState` reads `hass.devices[deviceId]?.configuration_url` and offers the button only if it is an `http:` or
`https:` URL. This is the address Home Assistant itself uses and shows on the device page, and it follows Reconfigure.

Alternatives:

- A field in the `openframe/photo` websocket answer. Rejected: that call is made only when the crop editor opens, and
  a second call per card would add a round trip for a value the frontend already has.
- An attribute on the image entity. Rejected: it duplicates the registry, and every user can read entity attributes,
  just as they can read the registry.

### 2. A fifth button in the row of controls

`buttons.webUi = { shown, enabled: true, url, label }` sits at the end of the row, with the icon `mdi:open-in-new` and
the fallback `↗`. It is a link-styled `<a target="_blank" rel="noopener noreferrer">` with the button's look, not a
`<button>` with `window.open`, so middle-click, long press and the companion app's link handling behave as for any
link.

Alternative: the tools on the photo, next to crop and hide. Rejected: those 40 px buttons are for administrators and
are hidden without a photo, and the link belongs with what every user may do.

`shown` is false while the option is off or the address is missing. With five buttons the row needs 5 × 48 px plus
gaps and padding, about 270 px, so it still fits 360 px.

### 3. The option

`show_web_ui_link` joins `editorSchema` as a boolean selector with default `true`. A missing key counts as `true`, as
`show_caption` does, so existing cards show the button after the update.

## Risks / Trade-offs

- [A dashboard opened from outside the home network gets a link that does not load] → The README says the link works
  only where the browser reaches the frame. Users who mostly look from outside can switch the option off.
- [On an HTTPS dashboard the browser may warn about the plain-HTTP frame] → It is a top-level navigation in a new tab,
  which browsers allow. The frame's web UI is HTTP by design (openframe `admin-access`).
