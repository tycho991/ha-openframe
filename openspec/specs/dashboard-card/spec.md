# dashboard-card Specification

## Purpose

A dashboard card for one openframe frame that shows what the frame shows, in the frame's shape, and offers the controls used most: previous, play/pause, next and display on/off.

## Requirements

### Requirement: Card loads by itself
The integration SHALL serve the card and load it into Home Assistant's frontend by itself, without an entry under dashboard resources. After an update of the integration, the browser SHALL load the new card version after a reload of the page.

#### Scenario: Fresh install
- **WHEN** the integration is set up and the user edits a dashboard
- **THEN** "openframe" is offered in the card picker without adding a resource

#### Scenario: Integration updated
- **WHEN** the integration is updated to a new version and the user reloads the page
- **THEN** the dashboard uses the card of the new version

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

### Requirement: Photo in the frame's shape
The card SHALL show the photo on screen as the frame shows it, in a box of the frame's aspect ratio in its current orientation, with black where the frame shows black borders. It SHALL show the new photo within 15 seconds of a photo change on the frame.

#### Scenario: Landscape frame
- **WHEN** the frame has a 1024x600 screen in landscape
- **THEN** the card's photo box has the aspect ratio 1024:600

#### Scenario: Portrait frame
- **WHEN** the same frame is set to portrait
- **THEN** the card's photo box has the aspect ratio 600:1024

### Requirement: States on the card
While the display is off, the card SHALL show the photo dimmed with a "Display off" badge. It SHALL show a "Paused" badge while the slideshow is paused, a "Safe mode" badge in safe mode, and an "Unavailable" state without controls while the frame does not answer.

#### Scenario: Display off at night
- **WHEN** the frame's display is off by the schedule
- **THEN** the card shows the last photo dimmed with "Display off"

#### Scenario: Frame unreachable
- **WHEN** the frame does not answer
- **THEN** the card shows "Unavailable", and its buttons are hidden

### Requirement: Controls on the card
The card SHALL offer previous, play/pause and next, and a display button that toggles the frame's display light. Previous and next SHALL be disabled while the display is off. The display button SHALL be hidden while the display light is unavailable; a switch the frame refuses SHALL show the frame's message.

#### Scenario: Pause on the card
- **WHEN** the user presses play/pause on the card while the slideshow plays
- **THEN** the slideshow pauses and the card shows "Paused"

#### Scenario: Display on from the card
- **WHEN** the display is off and the user presses the display button
- **THEN** the display goes on and the photo is no longer dimmed

#### Scenario: Next at night
- **WHEN** the display is off
- **THEN** previous and next are disabled

#### Scenario: Display switch refused
- **WHEN** the frame may set its brightness but openframe is not a device administrator, and the user presses the display button
- **THEN** the card shows the message that openframe is not a device administrator, and the display stays as it was

### Requirement: Caption on the card
With the caption switched on, the card SHALL show the name of the photo on screen below the photo, as the sensor of the photo on screen names it, and its album in a second line. A long text SHALL end with an ellipsis instead of growing the card.

#### Scenario: Photo with comment
- **WHEN** the frame shows a photo with the comment "Summer 2025" in the album `holiday/2025`
- **THEN** the card shows "Summer 2025" and below it "holiday/2025"

### Requirement: Languages and themes
The card's texts SHALL be English and German, following the user's Home Assistant language, English for any other language. The card SHALL use the theme's colours and SHALL be legible in light and dark themes.

#### Scenario: German user
- **WHEN** the user's Home Assistant language is German
- **THEN** the badge reads "Display aus" instead of "Display off"

### Requirement: Card on a phone
The card SHALL fit a phone screen 360 pixels wide without horizontal scrolling, with buttons at least 44 pixels in size, and SHALL work in the sections view and the masonry view.

#### Scenario: Phone
- **WHEN** the dashboard with the card is opened on a phone 360 pixels wide
- **THEN** the photo and all buttons are visible without horizontal scrolling and each button is at least 44 pixels in size

### Requirement: Crop editor on the card
A crop button on the photo SHALL open an editor for the photo on screen at that moment. The editor SHALL show the whole photo behind a fixed frame of the frame's aspect ratio; dragging SHALL move the focus point, pinching, the mouse wheel and the minus and plus buttons SHALL zoom within the range the frame allows for this photo.

#### Scenario: Open the editor
- **WHEN** the user presses the crop button while the frame shows a portrait photo on a landscape frame
- **THEN** the editor shows that photo with the part the frame shows inside the frame's shape

#### Scenario: Photo changes while editing
- **WHEN** the frame changes to another photo while the editor is open
- **THEN** the editor keeps editing the photo it was opened for

#### Scenario: Zoom limits
- **WHEN** the user zooms out as far as the editor allows
- **THEN** the whole photo is visible inside the frame's shape with black borders, and zooming out further changes nothing

### Requirement: Saving a section from the card
The editor SHALL save the section with "Save", remove it with "Automatic" and close without a change with "Cancel". What the editor shows SHALL be what the frame shows after saving, within the rounding of one screen pixel.

#### Scenario: Save
- **WHEN** the user moves the focus point to the upper part and presses "Save"
- **THEN** the photo has the new section, and the frame shows the same part as the editor did when the photo appears next

#### Scenario: Automatic
- **WHEN** the user presses "Automatic" on a photo with a section
- **THEN** the photo has no section and the editor closes

### Requirement: Crop editor not offered
The crop button SHALL NOT be shown while no photo is on screen, while the frame is unavailable or in safe mode, or while the user is neither an administrator of Home Assistant nor allowed by this frame's options (`card-access`).

#### Scenario: Non-admin user
- **WHEN** a Home Assistant user who has no administrator rights and is not allowed by the frame's options opens the dashboard
- **THEN** the card shows the photo and controls but no crop button

### Requirement: Hiding the photo on screen from the card
A hide button on the card SHALL hide the photo on screen after a confirmation in the card, and the card SHALL say that the photo will not appear again. It SHALL follow the same visibility rules as the crop button.

#### Scenario: Hide from the card
- **WHEN** the user presses the hide button and confirms
- **THEN** the photo on screen is hidden and the card shows "Photo hidden"

#### Scenario: Cancel
- **WHEN** the user presses the hide button and cancels
- **THEN** nothing changes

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

### Requirement: Week plan on the card
For administrators and users the frame's options allow (`card-access`), the card SHALL offer a "Week plan" button that opens a dialog with the frame's week as a grid: a row for each day from Monday to Sunday, an axis from 00:00 to 24:00, the windows as blocks, and in dim mode `fixed` each day's dim time as a mark. Today's row and the current time SHALL be marked in the frame's time zone. The button SHALL be hidden for other users and while the frame is unavailable.

#### Scenario: Open the week plan
- **WHEN** an administrator presses "Week plan" and Tuesday holds `06:30-07:15` and `16:00-22:30`
- **THEN** the dialog shows two blocks on Tuesday, 06:30–07:15 and 16:00–22:30

#### Scenario: User without administrator rights
- **WHEN** a user without administrator rights whom the frame's options do not allow opens a dashboard with the card
- **THEN** the card shows no "Week plan" button

#### Scenario: Frame in another time zone
- **WHEN** the frame is in `Asia/Tokyo`, Home Assistant in `Europe/Berlin`, and it is Tuesday 01:00 in Tokyo
- **THEN** the row of Tuesday is highlighted and the time line stands at 01:00

### Requirement: Editing the week on the card
In the dialog a block SHALL be movable and resizable by mouse, touch and keyboard, snapping to 15 minutes within its day, with exact times in fields for the selected block. A double click or the day's "+" SHALL add a one-hour block; Delete SHALL remove the selected block; a day SHALL be copyable to chosen days; the selected day SHALL offer its dim time. The dialog SHALL check the rules after each change and block saving while a day breaks one.

#### Scenario: Copy Monday to the workdays
- **WHEN** Monday holds `06:30-07:15` and `16:00-22:30` and is copied to Tuesday to Friday
- **THEN** Tuesday to Friday hold exactly these blocks

#### Scenario: Overlap blocks saving
- **WHEN** a block on Monday is moved over the other one
- **THEN** Monday is marked with a message about overlapping windows and Save is disabled

#### Scenario: Phone
- **WHEN** the dialog opens on a phone 360 pixels wide
- **THEN** the grid fits without horizontal scrolling and every block can be selected

### Requirement: Pressing and dragging a block on the card
A press on a block SHALL become a drag only from 4 pixels of sideways movement; below that, and when the pointer returns there or the browser takes it, the day SHALL keep its times from before. A vertical swipe that begins on a block SHALL scroll the dialog.

#### Scenario: Select with a slight movement
- **WHEN** a block from 06:40 to 08:10 is pressed and the pointer moves 2 pixels before it is released
- **THEN** the block is selected and still reads 06:40 to 08:10

#### Scenario: Swipe over a block
- **WHEN** a finger swipes up from a block on a phone
- **THEN** the dialog scrolls and the block keeps its times

### Requirement: Typed times that give no block
Typing in a time field SHALL keep the place in the field. While the typed start and end give no block, the fields SHALL keep them with a message, the block SHALL stay as it was, Save SHALL be disabled and Discard SHALL be offered; as soon as both give a block, it SHALL be applied.

#### Scenario: Move a block later by its fields
- **WHEN** a block from 06:40 to 12:10 gets the start 13:00 and then the end 15:00
- **THEN** after the first time the field reads 13:00 with a message, and after the second the block runs from 13:00 to 15:00

### Requirement: Deleting a day's last block on the card
When the last block of a day is deleted, the dialog SHALL also clear the day's dim time, so that the day without windows can be saved.

#### Scenario: Day off
- **WHEN** Tuesday holds one block and the dim time 07:30, and the block is deleted
- **THEN** Tuesday has no window and no dim time, and Save is enabled

### Requirement: Hidden dim times on the card
In the dim mode `sun` a dim time that the grid hides SHALL NOT block saving. Save SHALL leave out the dim times that lie in no block of their day and keep the others.

#### Scenario: Block shortened past a hidden dim time
- **WHEN** Monday has the dim time 21:00, the dim mode is `sun`, and the user shortens Monday's block to end at 20:00 and saves
- **THEN** no message appears, and the card sends the block and no dim time for Monday

### Requirement: Short blocks on the card
Every block SHALL be resizable by dragging its ends, down to 15 minutes, with the mouse and, once it is selected, with a finger; the selected block SHALL show where. A block narrower than 44 px SHALL take a touch in an area of 44 × 44 px around it within its day. A touch on a block SHALL belong to that block; between two blocks the nearer one SHALL take it.

#### Scenario: One hour with the mouse
- **WHEN** a new block lies at 08:00–09:00 and the user drags its right end one hour to the right
- **THEN** the block lies at 08:00–10:00

#### Scenario: Finger beside a block of 15 minutes
- **WHEN** the dialog is 360 px wide and the user taps 15 px beside the middle of the block 12:00–12:15
- **THEN** the block is selected and no block is added

#### Scenario: Double tap on a block
- **WHEN** no block is selected and the user taps a block twice in quick succession
- **THEN** the block is selected, the rows stay in place, and no day gets a new block

### Requirement: Keys in the week plan
One press of the Delete key SHALL remove one block, also while the key is held; afterwards the focus SHALL be on the "+" of the same day. A key pressed together with Alt, Ctrl or Meta SHALL NOT change the week and SHALL keep its meaning in the browser.

#### Scenario: Delete held down
- **WHEN** Monday has three blocks and the user holds Delete on the first one
- **THEN** two blocks remain and the focus is on Monday's "+"

#### Scenario: Back in the history
- **WHEN** a block has the focus and the user presses Alt and the left arrow
- **THEN** the block keeps its times

### Requirement: Errors of the week plan's fields
The start, end and dim fields SHALL be marked as invalid while the day breaks a rule about them, and SHALL refer to that message.

#### Scenario: Dim time outside the block
- **WHEN** the user sets Wednesday's dim time to 23:00 with a block until 22:00
- **THEN** the dim field is marked as invalid, and its description is the message at Wednesday

### Requirement: Saving the week from the card
While the edited week differs from the frame's, the dialog SHALL offer Save and Discard. Save SHALL call `openframe.set_display_schedule` with all seven days for the card's frame; Discard SHALL restore the frame's week. A refusal SHALL show the frame's message in the dialog and keep the edits.

#### Scenario: Save
- **WHEN** the user changes Saturday and presses Save
- **THEN** the card calls `openframe.set_display_schedule` with the full week, and the dialog then shows the saved week without pending changes

#### Scenario: Refused by the frame
- **WHEN** the frame answers Save with 400
- **THEN** the dialog shows the frame's message at the day it names and keeps the edits

### Requirement: Week changed elsewhere while editing
If the frame's week changes while the dialog has unsaved edits, the dialog SHALL keep the edits and show a notice that offers to load the new week. Without unsaved edits it SHALL show the new week at once.

#### Scenario: Changed in the web UI
- **WHEN** the dialog has unsaved edits and someone saves another week in the frame's web UI
- **THEN** the edits stay, and a notice offers to discard them and load the frame's week

### Requirement: Dialogs clear of the system bars
The week plan and the crop editor SHALL keep clear of the space that Home Assistant's page reserves for the phone's status bar, navigation bar and camera cutout, on every side and in both orientations. A dialog higher than the remaining space SHALL scroll inside it.

#### Scenario: Week plan in the app
- **WHEN** a user opens the week plan in Home Assistant's app on a phone whose status bar lies over the page
- **THEN** the dialog's title is below the status bar

#### Scenario: Phone on its side
- **WHEN** the phone is on its side, with the camera cutout on the left, and the user opens the crop editor
- **THEN** the whole dialog is right of the cutout and between the bars, and its content scrolls
