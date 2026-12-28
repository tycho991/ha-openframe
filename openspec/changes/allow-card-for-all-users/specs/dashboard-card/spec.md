## MODIFIED Requirements

### Requirement: Crop editor not offered
The crop button SHALL NOT be shown while no photo is on screen, while the frame is unavailable or in safe mode, or while the user is neither an administrator of Home Assistant nor allowed by the frame's option for all users (`card-access`).

#### Scenario: Non-admin user
- **WHEN** a Home Assistant user without administrator rights opens the dashboard and the frame's option for all users is off
- **THEN** the card shows the photo and controls but no crop button
