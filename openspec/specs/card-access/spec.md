# card-access Specification

## Purpose
Decides which Home Assistant users may use the functions of a frame's card that change photos and the week plan, so that a household can share them without making its members administrators.

## Requirements

### Requirement: Chosen users
Each frame SHALL have an option in which an administrator chooses the users without administrator rights who may choose the photo section, hide the photo and edit the week plan. Nobody SHALL be chosen for new and for existing frames, only administrators SHALL be able to change the choice, and it SHALL take effect without a restart of Home Assistant.

#### Scenario: After the update
- **WHEN** the integration is updated and nobody opens its options
- **THEN** users without administrator rights see and may do exactly what they did before

#### Scenario: User chosen
- **WHEN** an administrator chooses a user for a frame
- **THEN** within 30 seconds the card of that frame shows "Choose section", "Hide photo" and "Week plan" to that user

#### Scenario: Guest account
- **WHEN** a user is chosen, "All users" is off, and someone opens the dashboard with a guest account that is not chosen
- **THEN** the card shows the guest account none of the three buttons

#### Scenario: Account added later
- **WHEN** "All users" is off and an account without administrator rights is added to Home Assistant after the choice
- **THEN** it may not use the three functions until an administrator chooses it

#### Scenario: Two frames
- **WHEN** a user is chosen for one of two frames
- **THEN** the user gets the three buttons on that frame's card only

### Requirement: All users
Each frame SHALL have a switch "All users" that allows the three functions to every user who may control the frame's entities, including accounts added later. It SHALL be off for new and for existing frames, only administrators SHALL be able to change it, and its description SHALL say that it includes guest accounts. The choice of single users SHALL be kept while it is on and SHALL apply again once it is off.

#### Scenario: Switched on
- **WHEN** an administrator switches "All users" on and nobody is chosen
- **THEN** within 30 seconds the card of that frame shows the three buttons to every user who may control the frame, also to a guest account

#### Scenario: Switched off again
- **WHEN** one user is chosen and an administrator switches "All users" on and later off
- **THEN** only the chosen user and administrators may still use the three functions

#### Scenario: Read-only user
- **WHEN** "All users" is on and a user who is not chosen and may only read the frame's entities calls `openframe.set_photo_hidden`
- **THEN** the call is refused as unauthorized and the photo stays visible

### Requirement: Users offered for the choice
The list SHALL offer by name the active accounts without administrator rights, and SHALL NOT offer administrators or accounts that Home Assistant made for itself. A chosen account that was deleted SHALL disappear from the choice when it is saved next.

#### Scenario: Open the option
- **WHEN** Home Assistant has one administrator, two other users and the account of its own cloud service
- **THEN** the list offers exactly the two users

### Requirement: Functions of the card for allowed users
A user who is chosen for a frame or allowed by its switch "All users" SHALL be able to choose and reset the photo section, hide the photo on screen, and read and save the week plan on the card, with the same results and messages as an administrator.

#### Scenario: Hide a photo
- **WHEN** an allowed user presses "Hide photo" and confirms
- **THEN** the photo on screen is hidden and the card shows "Photo hidden"

#### Scenario: Save the week plan
- **WHEN** an allowed user changes Saturday in the week plan and presses Save
- **THEN** the frame stores the week

### Requirement: Refusal of other users
The integration itself SHALL refuse these functions to a user who is neither an administrator nor allowed for the frame, whatever the card shows, before anything is sent to a frame. A call that targets several frames SHALL be refused as a whole if the user is not allowed for one of them.

#### Scenario: Call without the card
- **WHEN** a user who is not allowed calls `openframe.set_photo_hidden` from the developer tools
- **THEN** the call is refused as unauthorized and the photo stays visible

#### Scenario: Area with one allowed frame
- **WHEN** a user calls `openframe.set_display_schedule` for an area with two frames and is allowed for one of them
- **THEN** the call is refused as unauthorized and both frames keep their week

#### Scenario: Right withdrawn while the week plan is open
- **WHEN** a user loses the right while editing the week plan, and presses Save
- **THEN** the dialog shows an error, keeps the edits, and the frame keeps its week

### Requirement: Functions that stay with administrators
Neither option SHALL allow deleting, uploading or commenting photos, hiding albums, or `openframe.get_display_schedule`.

#### Scenario: Delete a photo
- **WHEN** "All users" is on and a user without administrator rights calls `openframe.delete_photo`
- **THEN** the call is refused as unauthorized and the photo stays
