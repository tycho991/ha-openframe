## MODIFIED Requirements

### Requirement: Photo actions for administrators
Photo and album actions SHALL be allowed for Home Assistant administrators and for automations and scripts, and SHALL be refused for a signed-in user without administrator rights. `openframe.set_photo_hidden` and `openframe.set_photo_crop` SHALL also be allowed for such a user where the frame's option for all users allows it (`card-access`).

#### Scenario: Non-admin user
- **WHEN** a user without administrator rights calls `openframe.delete_photo` from the developer tools
- **THEN** the action is refused as unauthorized and the photo stays

#### Scenario: Automation
- **WHEN** an automation calls `openframe.set_photo_hidden`
- **THEN** the action runs
