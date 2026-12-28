## Purpose

Decides which Home Assistant users may use the functions of a frame's card that change photos and the week plan, so that a household can share them without making everyone an administrator.

## ADDED Requirements

### Requirement: Option for all users
Each frame SHALL have an option that allows all users to choose the photo section, hide the photo and edit the week plan. It SHALL be off for new and for existing frames, SHALL be changeable by administrators only, and SHALL take effect without a restart of Home Assistant.

#### Scenario: After the update
- **WHEN** the integration is updated and nobody opens its options
- **THEN** users without administrator rights see and may do exactly what they did before

#### Scenario: Switched on
- **WHEN** an administrator switches the option on for a frame
- **THEN** within 30 seconds the card of that frame shows "Choose section", "Hide photo" and "Week plan" to a user without administrator rights

#### Scenario: Two frames
- **WHEN** the option is on for one of two frames
- **THEN** a user without administrator rights gets the three buttons on that frame's card only

### Requirement: Functions of the card for all users
While the option is on for a frame, a user without administrator rights who may control the frame's entities SHALL be able to choose and reset the photo section, hide the photo on screen, and read and save the week plan on the card, with the same results and messages as an administrator.

#### Scenario: Hide a photo
- **WHEN** the option is on and such a user presses "Hide photo" and confirms
- **THEN** the photo on screen is hidden and the card shows "Photo hidden"

#### Scenario: Save the week plan
- **WHEN** the option is on and such a user changes Saturday in the week plan and presses Save
- **THEN** the frame stores the week

### Requirement: Refusal without the option
The integration itself SHALL refuse these functions to a user without administrator rights while the option is off, whatever the card shows, before anything is sent to a frame. A call that targets several frames SHALL be refused as a whole if one of them does not allow it. A user who may only read the frame's entities SHALL be refused also while the option is on.

#### Scenario: Call without the card
- **WHEN** the option is off and a user without administrator rights calls `openframe.set_photo_hidden` from the developer tools
- **THEN** the call is refused as unauthorized and the photo stays visible

#### Scenario: Area with one allowed frame
- **WHEN** such a user calls `openframe.set_display_schedule` for an area with two frames and the option is on for one of them
- **THEN** the call is refused as unauthorized and both frames keep their week

#### Scenario: Switched off while the week plan is open
- **WHEN** the option is switched off while such a user edits the week plan, and the user presses Save
- **THEN** the dialog shows an error, keeps the edits, and the frame keeps its week

### Requirement: Functions that stay with administrators
The option SHALL NOT allow deleting, uploading or commenting photos, hiding albums, or `openframe.get_display_schedule`.

#### Scenario: Delete a photo
- **WHEN** the option is on and a user without administrator rights calls `openframe.delete_photo`
- **THEN** the call is refused as unauthorized and the photo stays
