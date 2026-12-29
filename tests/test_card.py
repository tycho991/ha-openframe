"""Serving the dashboard card (`dashboard-card` › Card loads by itself)."""

from __future__ import annotations

import json
import re
from pathlib import Path
from urllib.parse import urljoin

from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry
from pytest_homeassistant_custom_component.typing import ClientSessionGenerator

from tests.conftest import mock_entry
from tests.fake_frame import FRAME_ID, FakeFrame

INTEGRATION = Path(__file__).parent.parent / "custom_components/openframe"
MANIFEST = INTEGRATION / "manifest.json"
FRONTEND = INTEGRATION / "frontend"


async def test_card_registered_once_with_the_version(
    hass: HomeAssistant,
    frontend: list[tuple[str, str]],
    hass_client: ClientSessionGenerator,
    socket_enabled: None,
) -> None:
    """dashboard-card › Card loads by itself › Fresh install and Integration updated: one module
    URL per Home Assistant start, with the manifest's version, also with two frames."""
    version = json.loads(MANIFEST.read_text())["version"]
    frames = [FakeFrame(), FakeFrame()]
    frames[1].info["id"] = f"{FRAME_ID}-2"
    for frame in frames:
        await frame.start()
    try:
        for frame in frames:
            entry = mock_entry(frame)
            entry = MockConfigEntry(
                domain=entry.domain,
                title=entry.title,
                unique_id=frame.info["id"],
                data=entry.data,
                minor_version=2,
            )
            entry.add_to_hass(hass)
            assert await hass.config_entries.async_setup(entry.entry_id)
            await hass.async_block_till_done()
        assert len(hass.config_entries.async_loaded_entries("openframe")) == 2
    finally:
        for frame in frames:
            await frame.stop()

    base = f"/openframe_static/{version}/"
    assert frontend == [("added", f"{base}openframe-card.js")]

    # Every module the card imports has the version in its address as well: a browser that still
    # holds a module of the version before must not combine it with the new card
    client = await hass_client()
    urls = [f"{base}openframe-card.js"]
    for url in urls:
        assert url.startswith(base)
        response = await client.get(url)
        assert response.status == 200, url
        assert "javascript" in response.headers["Content-Type"]
        for path in re.findall(
            r'^(?:import|\} from|import .* from) "(.+)";$', await response.text(), re.M
        ):
            if (imported := urljoin(url, path)) not in urls:
                urls.append(imported)
    assert {url.removeprefix(base) for url in urls} == {path.name for path in FRONTEND.iterdir()}
