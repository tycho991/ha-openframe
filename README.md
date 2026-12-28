# ha-openframe

Home Assistant integration for [openframe](https://github.com/tycho991/openframe) picture frames.
Each frame becomes one device whose entities show and control the display, the slideshow, the
photo on screen, the settings that are useful in automations, the library and the frame's health.
All traffic stays on the local network: Home Assistant polls the frame.

## Requirements

- Home Assistant 2026.10 or later.
- openframe 0.6.0 or later on the frame. Older frames lack the brightness of the display and
  are refused during setup; a frame that is already added gets a repair issue until it is
  updated. The week plan and the display schedule actions need openframe 0.22.0 or later.

## Installation

### Marketplace (Home Assistant 2026.11 and later)

Home Assistant 2026.11 replaced HACS with its built-in Marketplace.

1. Settings › Marketplace › Add from link, enter `tycho991/ha-openframe` and, if asked, choose
   the type Integration.
2. Open "openframe", install the latest version and restart Home Assistant.

New releases then appear under Settings › Updates.

### HACS (Home Assistant 2026.10)

1. In HACS, open the menu › Custom repositories, add `https://github.com/tycho991/ha-openframe`
   with the type Integration.
2. Download "openframe" and restart Home Assistant.

### By hand

Copy `custom_components/openframe` from a release into the `custom_components` folder of your
Home Assistant configuration and restart Home Assistant. A copy by hand gets no update entity;
installing through the Marketplace later replaces it in the same folder.

### Updating from 0.1.0

Since 0.2.0 the display is a light with brightness instead of a switch: `switch.<frame>_display`
is removed and `light.<frame>_display` takes its place, for example `light.photo_frame_display`.
Home Assistant cannot move an entity from one domain to another, so a name, area or icon given to
the switch does not carry over.

1. Update the frames to openframe 0.6.0 first, with the `app` update entity of 0.1.0 or in the
   frame's web UI.
2. Then update the integration (Settings › Updates; after a copy by hand, install it through the
   Marketplace) and restart Home Assistant.
3. Search your automations, scripts, scenes and dashboards for `switch.photo_frame_display` (with
   your frame's name) and replace it with `light.photo_frame_display`; the actions
   `switch.turn_on` and `switch.turn_off` become `light.turn_on` and `light.turn_off`.

## Adding a frame

1. Settings › Devices & services › Add integration › openframe.
2. Enter the frame's IP address or host name and its port (8080 unless changed).
3. The frame shows a six-digit pairing code. Type it into Home Assistant.

The frame lists Home Assistant as a paired device named "Home Assistant" in its web UI. If the
pairing is revoked there, Home Assistant asks to pair again. If the frame gets a new IP address,
use Reconfigure on the frame's entry; no new pairing is needed. Removing the frame from Home
Assistant revokes its pairing on the frame.

## Dashboard card

![The openframe card with the photo on screen, its caption and the controls](docs/card.png)

The integration brings a dashboard card along and loads it by itself; no resource needs to be
added. It shows the photo on screen in the frame's shape, dimmed with "Display off" while the
display is off, badges for "Paused", "Safe mode" and "Unavailable", the caption of the photo, and
buttons for previous, play/pause, next and the display, and a button that opens the frame's web UI
in a new tab. Previous and next are disabled while the display is off; the display button is hidden
while the frame can neither switch nor dim its display.

The web UI button opens the frame's local address, the one Home Assistant uses for it, and nothing
more: it carries no token. A browser that is not yet paired with the frame shows the frame's
pairing dialog, as when the address is typed in. The link works only where the browser reaches the
frame's network, not on a dashboard opened from outside the home.

Add it in a dashboard's edit mode with Add card › By card › openframe. Its editor offers the frame,
a title, whether to show the caption and whether to show the web UI button. In YAML:

```yaml
type: custom:openframe-card
device_id: 0123456789abcdef0123456789abcdef
title: Hall
show_caption: false
show_web_ui_link: false
```

| Option | Default | Meaning |
|---|---|---|
| `device_id` | the first frame | The frame's device; the editor fills it in, and the device page's URL ends with it. |
| `title` | the device's name | The card's title. |
| `show_caption` | `true` | Show the comment or file name of the photo and its album below the photo. |
| `show_web_ui_link` | `true` | Show the button that opens the frame's web UI. |

After an update of the integration, reload the page in the browser once to get the new card.

### Who sees the buttons that change the frame

"Choose section", "Hide photo" and "Week plan" are for Home Assistant administrators. To allow them
to others, open Settings › Devices & services › openframe and press the gear next to the frame; only
administrators can. Each frame has its own two options, and nobody is allowed at first:

- **Users**: tick the accounts that may use the three functions. Accounts without a tick, such as
  one for guests, and accounts added later do not get them.
- **All users**: every user who may control the frame, also guest accounts, wall tablets and
  accounts added later. The ticks are kept and apply again once this is off.

The right belongs to the account, so everyone who uses a shared account has it. The integration
checks it too, not only the card: the actions `openframe.set_photo_hidden`,
`openframe.set_photo_crop` and `openframe.set_display_schedule` are refused for everyone else.
Their other uses come with the right, such as hiding or showing another photo by its ID. In safe
mode only administrators see the "Week plan" button.

### Choosing the section and hiding the photo

![The crop editor: the whole photo behind the frame's shape, the shown part inside](docs/crop-editor.png)

For Home Assistant administrators and the users you allow, the card shows two buttons on the photo,
while a photo is on screen and the frame is not in safe mode; they need Home Assistant 2026.10 and
openframe 0.6.0 or later, like the integration.

- **Choose section** opens an editor for the photo on screen. The frame's shape stays fixed and the
  whole photo moves behind it: drag to move the section; pinch, the mouse wheel or − and + zoom,
  from the whole photo with black borders to four times the size that fills the screen; a small
  photo is enlarged beyond its own pixels, as the frame does. What is inside the shape is what the
  frame shows. "Save" stores the section, "Automatic" removes it so that the frame's fill mode
  applies again, "Cancel" closes without a change. The editor keeps the photo it was opened for,
  also when the frame moves on.
- **Hide photo** asks in the card first, then hides the photo the card shows; it does not appear in
  the slideshow again. Show it again in the frame's web UI or with `openframe.set_photo_hidden`.

### Week plan

For Home Assistant administrators and the users you allow, the card shows a **Week plan** button
while the frame answers. It opens the week of the frame's display schedule as a grid, as in the
frame's web UI: a row for each day from Monday to Sunday, the on windows as blocks, and in dim mode
`fixed` each day's dim time as a mark. Today's row and the current time follow the frame's time
zone, not the browser's.

- Drag a block to move it, its ends to change them; both snap to 15 minutes. The arrow keys move
  the selected block, Shift with an arrow changes its end, Delete removes it.
- A double click on a free spot or the day's "+" adds a block of one hour. The selected block's
  panel has exact times, the day's dim time, "Delete block" and copying the day to other days.
- A day that breaks a rule (overlapping blocks, more than four, a dim time outside the blocks) is
  marked with its message, and "Save" stays disabled until it is fixed.
- "Save" sends the whole week with `openframe.set_display_schedule`, "Discard" brings the frame's
  week back. A message of the frame appears in the dialog, the edits stay.
- When the week changes on the frame while there are unsaved edits, for example in its web UI, a
  notice offers to discard them and load the frame's week; without edits the new week shows at
  once.

## Media browser

![The album "samples" of a frame in Home Assistant's media browser](docs/media-browser.png)

With Home Assistant 2026.10 and openframe 0.6.0 or later, the media browser (Media in the
sidebar) has an entry "openframe" with a folder per frame; with one frame it opens that frame's
folder directly. A frame's folder lists "All photos" and its albums, an album its sub-albums and
the photos directly in it, newest first and titled by their comment or file name. Hidden photos and
albums are marked "(hidden)". A folder lists at most 500 photos and says so in its title, for
example "holiday (500 of 1200)". Opening a photo shows it whole, at most 2048 pixels on its longest
edge.

Photos go through Home Assistant, so they are only shown to signed-in users and through links
Home Assistant signed for an hour; the frame's address and token stay in Home Assistant. A folder
is read from the frame when it is opened; while the frame does not answer or is in safe mode, the
folder says so. A photo the frame cannot render is listed without a thumbnail.

## Entities

Entity IDs follow the frame's name, for example `light.photo_frame_display` for a frame named
"Photo frame". The key is the end of each entity's unique ID.

| Key | Platform | What it does |
|---|---|---|
| `display` | light | Display on or off and its brightness; attributes `cause` (`schedule`, `manual`, `wake`, `none`), `next_change`, `dimmed` (the display schedule dims now) and `auto` (Android's automatic brightness is on). A brightness outside a dim period becomes the frame's fixed level. Only on and off while openframe may not modify system settings; switching fails while openframe is not a device administrator; unavailable when neither is allowed. |
| `slideshow` | switch | On while the slideshow plays, off while it is paused. |
| `next_photo`, `previous_photo` | button | Step through the slideshow. Fails while the display is off. |
| `current_photo` | image | The photo as the frame shows it. |
| `current_photo` | sensor | Comment of the photo, or its file name; attributes `album`, `taken_at`, `place`, `photo_id`. |
| `interval` | number | Seconds per photo (5 to 86400). |
| `transition_duration` | number | Milliseconds (0 to 5000). |
| `order` | select | `shuffle`, `chronological`. |
| `transition` | select | `fade`, `slide`, `none`. |
| `fill_mode` | select | `auto`, `fill`, `fit`. |
| `orientation` | select | `landscape`, `portrait`. |
| `brightness_mode` | select | `system` (Android's setting), `manual` (a fixed level, set with the light), `auto` (Android's automatic brightness, only on a frame with a light sensor). |
| `dim_level` | number | Brightness in percent while the display schedule dims (1 to 100); the dim times are set in the web UI. |
| `clock` | switch | Clock on the frame on or off. |
| `display_schedule` | switch | Display schedule on or off; its times are set in the web UI. Unavailable while openframe is not a device administrator. |
| `auto_update_check` | switch | The frame checks for a new version by itself. |
| `photos`, `photos_visible`, `photos_hidden` | sensor | Photo totals (diagnostic). |
| `albums` | sensor | Number of albums. |
| `album_<name>` | switch | On while the album is shown, attribute `photos`. One per album; sub-albums are disabled by default. |
| `sync_<source>` | button | Start a sync of a remote source. |
| `last_sync_<source>` | sensor | Time of the last sync; attributes `added`, `updated`, `removed`. |
| `sync_problem_<source>` | binary_sensor | On while the last sync failed; attribute `error`. |
| `app` | update | "openframe app": installed and latest openframe version with release notes. Installing opens Android's installation dialog on the frame's screen; confirm it there within 10 minutes. After a dialog that was cancelled or not confirmed, the frame refuses requests from Home Assistant for 30 minutes; "Install update" in the frame menu installs at once. |
| `check_update` | button | Ask the frame to check for an update now (diagnostic). |
| `safe_mode` | binary_sensor | On while the frame runs in safe mode after repeated crashes. |
| `leave_safe_mode` | button | Start the frame normally again; available only in safe mode. |
| `transition_fallback` | binary_sensor | On while the frame changes photos instantly because its display could not keep up (diagnostic). |

A new album or source gets its entities within 15 seconds. The entities of a removed album or
source stay and are unavailable, so automations that use them do not break silently; delete them
on the device page when they are no longer needed.

## Photo actions

The integration adds actions that change a frame's photos and albums. They target frames as
devices: in the automation editor, pick the frame; in YAML, give its device ID, the last part of
the address of the frame's page under Settings › Devices & services › Devices. Administrators,
automations and scripts may run them, and users allowed in the frame's options may run
`set_photo_hidden` and `set_photo_crop`; for other users Home Assistant refuses them.

| Action | Fields | Response |
|---|---|---|
| `openframe.set_photo_hidden` | `photo_id` (optional), `hidden` | the photo |
| `openframe.set_photo_comment` | `photo_id` (optional), `comment` (empty removes it) | the photo |
| `openframe.set_photo_crop` | `photo_id` (optional), `x`, `y`, `zoom` or `reset: true` | the photo |
| `openframe.delete_photo` | `photo_id` (optional) | none |
| `openframe.upload_photo` | `file_path` (one or more), `album` (optional) | the new photos |
| `openframe.set_album_hidden` | `album`, `hidden` | none |

- Without `photo_id`, a photo action changes the photo each targeted frame shows at that moment.
  With `photo_id`, target exactly one frame. Photo IDs are in the responses of the actions.
- The section of `set_photo_crop` is a focus point (`x` and `y` from 0 to 1, left to right and top
  to bottom) and a `zoom`: 1 fills the screen, below 1 shows more of the photo with borders, above
  1 a detail, at most 4.
- `delete_photo` deletes only photos of the frame's own folder; photos of a Nextcloud share can only
  be hidden.
- `upload_photo` reads files only from folders Home Assistant may read: `/media` on Home Assistant
  OS and in Docker, other folders after adding them to
  [`allowlist_external_dirs`](https://www.home-assistant.io/integrations/homeassistant/#allowlist_external_dirs).
  The frame stores all files of a call or none of them.
- A response lists one entry per frame with `device_id`, `id`, `album`, `path`, `hidden`,
  `visible`, `comment` and `crop`; ask for it with `response_variable` in a script.

## Display schedule actions

Two actions read and write the week of a frame's display schedule, in the format of openframe's
API: the days `monday` to `sunday`, each with `windows`, a list of on windows as `HH:MM-HH:MM`, and
`dim`, the time from which the display dims in dim mode `fixed`, or `null`. The output of the first
is valid input for the second. They target frames as devices, also by area or by an entity of the
frame; administrators, automations and scripts may run them, and users allowed in the frame's
options may run `set_display_schedule` if every targeted frame allows them.

| Action | Fields | Response |
|---|---|---|
| `openframe.get_display_schedule` | none | per frame under `frames.<device_id>`: `name`, `enabled` and `week` |
| `openframe.set_display_schedule` | `week` (all seven days), `enabled` (optional) | per frame the week before the change under `previous.<device_id>` |

- A day holds at most four windows within the day; the end may be `24:00`, and windows may touch
  but not overlap. Midnight is crossed with a window to `24:00` and one from `00:00` on the next
  day; touching windows are one on period without switching. The week needs at least one window,
  and a dim time lies inside one of its day's windows.
- `set_display_schedule` checks the week by these rules before it sends anything and names the day
  and the rule; the frame checks again, and its message names the frame and the day.
- `set_display_schedule` replaces the whole week, and with `enabled` also switches the schedule on
  or off in the same change; the dim level, dim mode and other settings stay as they are.
- A frame that does not answer or refuses the week does not stop the others. With a response
  requested and at least one frame changed, the others are listed under `failed.<device_id>` with
  `name`, `error` and, where it was read, their week before under `previous`.

Copy one frame's week to another (replace the device IDs with your frames'):

```yaml
script:
  copy_frame_week:
    alias: Copy the week of one frame to another
    sequence:
      - action: openframe.get_display_schedule
        target:
          device_id: 0123456789abcdef0123456789abcdef
        response_variable: source
      - action: openframe.set_display_schedule
        target:
          device_id: fedcba9876543210fedcba9876543210
        data:
          week: "{{ source.frames['0123456789abcdef0123456789abcdef'].week }}"
```

A week as `set_display_schedule` takes it: on workdays on from 06:30 to 07:15 and from 16:00 to
22:30, on Friday and Saturday until 01:00 the next morning, dimmed from 21:00 on Tuesday:

```yaml
action: openframe.set_display_schedule
target:
  device_id: 0123456789abcdef0123456789abcdef
data:
  enabled: true
  week:
    monday: {windows: ["06:30-07:15", "16:00-22:30"], dim: null}
    tuesday: {windows: ["06:30-07:15", "16:00-22:30"], dim: "21:00"}
    wednesday: {windows: ["06:30-07:15", "16:00-22:30"], dim: null}
    thursday: {windows: ["06:30-07:15", "16:00-22:30"], dim: null}
    friday: {windows: ["06:30-07:15", "16:00-24:00"], dim: null}
    saturday: {windows: ["00:00-01:00", "08:00-24:00"], dim: null}
    sunday: {windows: ["00:00-01:00", "08:00-22:00"], dim: null}
```

## Automation examples

Display off when nobody is home, on again when someone comes back:

```yaml
automation:
  - alias: Frame off when away
    triggers:
      - trigger: state
        entity_id: zone.home
        to: "0"
    actions:
      - action: light.turn_off
        target:
          entity_id: light.photo_frame_display
  - alias: Frame on when back
    triggers:
      - trigger: numeric_state
        entity_id: zone.home
        above: 0
    actions:
      - action: light.turn_on
        target:
          entity_id: light.photo_frame_display
```

Dim the frame while a movie runs, and back to full brightness afterwards. `light.turn_on` also
switches a display that is off on, so the condition leaves a frame that is off alone. A brightness
from Home Assistant outside a dim period becomes the frame's fixed level; for dimming every
evening, set a dim time in the frame's web UI and the `dim_level` instead.

```yaml
automation:
  - alias: Dim the frame for the movie
    triggers:
      - trigger: state
        entity_id: media_player.tv
        to: playing
        id: start
      - trigger: state
        entity_id: media_player.tv
        from: playing
        id: end
    conditions:
      - condition: state
        entity_id: light.photo_frame_display
        state: "on"
    actions:
      - action: light.turn_on
        target:
          entity_id: light.photo_frame_display
        data:
          brightness_pct: "{{ 20 if trigger.id == 'start' else 100 }}"
```

Pause the slideshow while the TV runs:

```yaml
automation:
  - alias: Pause the frame while the TV runs
    triggers:
      - trigger: state
        entity_id: media_player.tv
    actions:
      - action: >-
          {{ 'switch.turn_off' if trigger.to_state.state == 'playing' else 'switch.turn_on' }}
        target:
          entity_id: switch.photo_frame_slideshow
```

Next photo with a button on the wall:

```yaml
automation:
  - alias: Next photo
    triggers:
      - trigger: event
        event_type: zha_event
        event_data:
          command: single
    actions:
      - action: button.press
        target:
          entity_id: button.photo_frame_next_photo
```

Hide the photo on screen with a double press of the button on the wall; it does not come back in
the slideshow (replace the device ID with your frame's):

```yaml
automation:
  - alias: Hide this photo
    triggers:
      - trigger: event
        event_type: zha_event
        event_data:
          command: double
    actions:
      - action: openframe.set_photo_hidden
        target:
          device_id: 0123456789abcdef0123456789abcdef
        data:
          hidden: true
```

Show who rang the doorbell on the frame, in the album `visitors`:

```yaml
automation:
  - alias: Doorbell snapshot to the frame
    triggers:
      - trigger: state
        entity_id: binary_sensor.doorbell
        to: "on"
    variables:
      snapshot: "/media/snapshots/door_{{ now().strftime('%Y%m%d_%H%M%S') }}.jpg"
    actions:
      - action: camera.snapshot
        target:
          entity_id: camera.doorbell
        data:
          filename: "{{ snapshot }}"
      - action: openframe.upload_photo
        target:
          device_id: 0123456789abcdef0123456789abcdef
        data:
          file_path: "{{ snapshot }}"
          album: visitors
```

## Development

```bash
mise trust && mise install
uv sync
uv run pytest
node --test 'tests/frontend/*.test.mjs'
```

[mise](https://mise.jdx.dev) pins Node, OpenSpec, Python and uv (`.mise.toml`). After Renovate
raises the OpenSpec version, run `mise run openspec-sync` on its branch and commit the
regenerated skills; the `openspec-drift` check fails until then.

The tests run Home Assistant against a fake frame (`tests/fake_frame.py`) that checks every
request and response against openframe's API contract in `tests/contract/`, pinned to the openframe
release in `tests/contract/OPENFRAME_VERSION`. `tools/update-contract.sh <tag>` downloads another
release's contract.

The dashboard card in `custom_components/openframe/frontend/` is plain JavaScript without a build
step: `model.js` computes what the card shows from Home Assistant's `hass` object, and
`tests/frontend/` tests it against `hass` objects recorded with the fake frame.

Changes follow OpenSpec: `/opsx:propose`, `openspec validate <change>`, `/opsx:apply`,
`/opsx:archive`.

## License

MIT, see [LICENSE](LICENSE).
