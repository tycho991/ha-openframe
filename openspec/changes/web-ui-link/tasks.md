# Tasks

## 1. Model

- [x] 1.1 `cardState`: `buttons.webUi` from `hass.devices[deviceId].configuration_url` (only `http:`/`https:`),
  shown unless `show_web_ui_link` is `false`; strings `webUi` and `showWebUiLink` in English ("Open web UI", "Show
  link to the web UI") and German ("Weboberfläche öffnen", "Link zur Weboberfläche anzeigen"); the option in
  `editorSchema` and `editorLabel` (design decisions 1 and 3). Verify: `node --test 'tests/frontend/*.test.mjs'` covers
  `dashboard-card` › Link to the web UI › Open the web UI (the URL from the device), › Address changed (a changed
  device entry changes the URL), › User without administrator rights, › Frame unreachable, › Option off, and a device
  without `configuration_url`; `tests/frontend/frame.json` gets the field.

## 2. Card

- [x] 2.1 `openframe-card.js`: the link-styled button at the end of the row of controls with `mdi:open-in-new` and the
  fallback `↗`, `target="_blank"` and `rel="noopener noreferrer"`, 48 px like the other buttons (design decision 2).
  Verify: in a Home Assistant test instance the button opens the fake frame's address in a new tab; at 360 px width the
  row has five buttons of at least 44 px without horizontal scrolling (`dashboard-card` › Card on a phone › Phone); the
  editor shows the switch, and `show_web_ui_link: false` in YAML hides the button (› Choosing the frame).

## 3. Documentation

- [x] 3.1 README, card section: the button in the description, the option `show_web_ui_link` in the YAML example's
  table, and that the link opens the frame's local address, where an unpaired browser pairs as usual, so it works only
  from the frame's network. Verify: the text reads correctly in the diff and uses only neutral addresses.

## 4. Checks

- [x] 4.1 Run `uv run ruff check`, `uv run ruff format --check`, `uv run pytest` and
  `node --test 'tests/frontend/*.test.mjs'`; run `openspec validate web-ui-link`. Verify: all are green and the
  validator reports no warning.

## 5. Real setup (only with the owner's consent)

- [ ] 5.1 After the release, on the owner's Home Assistant: the button opens the frame's web UI from a desktop browser
  and from the companion app on a phone in the home network, and a browser without a pairing shows the pairing dialog
  (`dashboard-card` › Link to the web UI › Open the web UI, › Browser not yet paired). Verify: the result is noted in
  the private findings list if anything differs, without addresses.

## Workflow follow-up

- Archive the change after 5.1.
