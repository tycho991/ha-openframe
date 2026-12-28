## MODIFIED Requirements

### Requirement: Crop editor not offered
The crop button SHALL NOT be shown while no photo is on screen, while the frame is unavailable or in safe mode, or while the user is neither an administrator of Home Assistant nor allowed by this frame's options (`card-access`).

#### Scenario: Non-admin user
- **WHEN** a Home Assistant user who has no administrator rights and is not allowed by the frame's options opens the dashboard
- **THEN** the card shows the photo and controls but no crop button
