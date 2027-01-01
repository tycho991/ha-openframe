# display-schedule Specification

## Purpose
Lets Home Assistant read and replace the weekly display schedule of a frame through two actions: the format of the week, the checks before it is sent, the errors, and who may use the actions on which frame.

## Requirements

### Requirement: Week format of the actions
The actions SHALL use openframe's week format: the keys `monday` to `sunday`, each with `windows`, a list of `"HH:MM-HH:MM"`, and `dim`, a time or `null`. Writing SHALL require all seven days. The output of `openframe.get_display_schedule` SHALL be valid input for `openframe.set_display_schedule` without change.

#### Scenario: Copy to another frame
- **WHEN** the `week` from `openframe.get_display_schedule` for one frame is passed unchanged to `openframe.set_display_schedule` for another
- **THEN** the other frame has the same week afterwards

#### Scenario: Day missing
- **WHEN** `openframe.set_display_schedule` gets a week without `sunday`
- **THEN** the action fails with a message naming Sunday, and nothing is sent

### Requirement: Checking the week before sending
`openframe.set_display_schedule` SHALL check the week by openframe's rules before any request: the window format with an end up to `24:00` after the start, at most the number of windows per day from the contract's limits, no overlap, at least one window in the week, and a dim time inside one of its day's windows. A week that breaks a rule SHALL fail with a message naming the day and the rule, and nothing SHALL be sent.

#### Scenario: Overlapping windows
- **WHEN** Monday holds `06:00-09:00` and `08:00-10:00`
- **THEN** the action fails with a message about overlapping windows on Monday, and no frame changes

#### Scenario: Window across midnight
- **WHEN** Friday holds `22:00-01:00`
- **THEN** the action fails with a message that a window ends before it starts and that midnight is crossed with `22:00-24:00` and `00:00-01:00`

### Requirement: Reading the week
`openframe.get_display_schedule` SHALL return, for each targeted frame under `frames.<device_id>`, its `name`, `enabled` and `week`, read from the frame when the action runs. Frames that cannot be read SHALL appear under `failed.<device_id>` with `name` and `error`; if none can be read, the action SHALL fail naming them.

#### Scenario: One frame
- **WHEN** an automation calls `openframe.get_display_schedule` with `response_variable` and a frame as target
- **THEN** the variable contains the frame's `name`, `enabled` and all seven days

#### Scenario: One of two frames offline
- **WHEN** the action targets two frames and one does not answer
- **THEN** the response holds the other frame under `frames` and the offline one under `failed`

### Requirement: Replacing the week
`openframe.set_display_schedule` SHALL replace the whole week of each targeted frame and, if `enabled` is given, switch the schedule on or off in the same change. The other settings of the frame SHALL stay unchanged. The response SHALL hold each frame's week before the change under `previous.<device_id>`.

#### Scenario: Week written
- **WHEN** the action runs with a valid week for a frame
- **THEN** the frame's web UI shows this week, and the dim level, dim mode and minutes after waking are unchanged

#### Scenario: Back to the previous week
- **WHEN** the `week` under `previous.<device_id>` is passed to the action again
- **THEN** the frame has its former week again

#### Scenario: Switched on with the week
- **WHEN** the action runs with `enabled: true` on a frame whose schedule is off
- **THEN** the schedule is on with the new week

### Requirement: Errors of the schedule actions
A frame that refuses the week or does not answer SHALL NOT stop the action for the other targets; the frame's message SHALL appear in Home Assistant, naming the frame. With a response requested and at least one frame changed, failed frames SHALL appear under `failed.<device_id>`, with their previous week where it was read.

#### Scenario: Not a device administrator
- **WHEN** the action runs with `enabled: true` on a frame on which openframe is not a device administrator
- **THEN** the action fails for that frame with the frame's message, and its week stays unchanged

### Requirement: Targets and rights of the schedule actions
Both actions SHALL target openframe frames as devices, also by area or by an entity of the frame, and SHALL ignore devices of other integrations in the target. A target without a frame SHALL fail. Both actions SHALL be allowed for administrators, automations and scripts, and refused for users without administrator rights, except `set_display_schedule` where the frames' options allow it (`card-access`).

#### Scenario: Area with two frames
- **WHEN** `openframe.set_display_schedule` targets an area with two frames
- **THEN** both frames get the week

#### Scenario: Non-admin user
- **WHEN** a user without administrator rights calls `openframe.get_display_schedule` from the developer tools
- **THEN** the action is refused as unauthorized
