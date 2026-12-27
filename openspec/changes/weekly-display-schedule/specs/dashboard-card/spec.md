## ADDED Requirements

### Requirement: Week plan on the card
For administrators, the card SHALL offer a "Week plan" button that opens a dialog with the frame's week as a grid: a row for each day from Monday to Sunday, an axis from 00:00 to 24:00, the windows as blocks, and in dim mode `fixed` each day's dim time as a mark. Today's row and the current time SHALL be marked in the frame's time zone. The button SHALL be hidden for other users and while the frame is unavailable.

#### Scenario: Open the week plan
- **WHEN** an administrator presses "Week plan" and Tuesday holds `06:30-07:15` and `16:00-22:30`
- **THEN** the dialog shows two blocks on Tuesday, 06:30–07:15 and 16:00–22:30

#### Scenario: User without administrator rights
- **WHEN** a user without administrator rights opens a dashboard with the card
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
