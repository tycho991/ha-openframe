# Spec Delta

## ADDED Requirements

### Requirement: Link to the web UI
The card's row of controls SHALL offer a button that opens the frame's web UI at the address Home Assistant uses for
the frame, in a new browser tab. The link SHALL hold the address only, with no token or other secret. The button SHALL
be shown to every user, and hidden while the card shows "Unavailable" or the option `show_web_ui_link` is off.

#### Scenario: Open the web UI
- **WHEN** Home Assistant reaches the frame at `http://192.168.100.215:8080/` and the user presses the web UI button
- **THEN** a new tab opens `http://192.168.100.215:8080/`, and the dashboard stays open in its own tab

#### Scenario: Browser not yet paired
- **WHEN** a browser that was never paired with the frame opens the web UI through the button
- **THEN** it shows the frame's pairing dialog, and the frame's list of paired devices is unchanged

#### Scenario: Address changed
- **WHEN** the frame got a new address and the user ran Reconfigure on its entry with `192.168.100.216`
- **THEN** the button opens `http://192.168.100.216:8080/`

#### Scenario: User without administrator rights
- **WHEN** a Home Assistant user without administrator rights opens the dashboard
- **THEN** the card shows the web UI button

#### Scenario: Frame unreachable
- **WHEN** the frame does not answer
- **THEN** the web UI button is hidden with the other buttons

#### Scenario: Option off
- **WHEN** the card is configured with `show_web_ui_link: false`
- **THEN** the card shows no web UI button

## MODIFIED Requirements

### Requirement: Choosing the frame
The card SHALL show one frame, chosen by its device. Its editor SHALL offer a device picker limited to openframe frames, an optional title (the device name by default), whether to show the caption (on by default) and whether to show the link to the web UI (on by default). The same options SHALL work in YAML.

#### Scenario: Card from the picker
- **WHEN** the user adds the card from the card picker in a Home Assistant with one frame
- **THEN** the card shows that frame without further input

#### Scenario: YAML
- **WHEN** the card is configured as `type: custom:openframe-card` with `device_id` of a frame and `show_caption: false`
- **THEN** it shows that frame without a caption

#### Scenario: Device of another integration
- **WHEN** `device_id` names a device that is not an openframe frame
- **THEN** the card shows an error naming the problem instead of the photo
