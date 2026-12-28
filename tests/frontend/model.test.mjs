// The card's model against `hass` objects recorded from Home Assistant with the fake frame
// (`frame.json`), changed per scenario as the frame would change them.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  action,
  cardState,
  editorLabel,
  editorSchema,
  errorText,
  fill,
  findEntities,
  frameDevices,
  strings,
} from "../../custom_components/openframe/frontend/model.js";

const RECORDED = JSON.parse(readFileSync(new URL("./frame.json", import.meta.url), "utf8"));
const DEVICE = Object.keys(RECORDED.devices)[0];
const IMAGE = "image.dev_frame_photo_on_screen";
const CAPTION = "sensor.dev_frame_photo_on_screen";
const DISPLAY = "light.dev_frame_display";
const SLIDESHOW = "switch.dev_frame_slideshow";
const SAFE_MODE = "binary_sensor.dev_frame_safe_mode";

/** A copy of the recording; `change` edits its states, entities or language. */
function hass(change = () => {}) {
  const copy = structuredClone(RECORDED);
  change(copy);
  return copy;
}

function setState(h, entityId, state, attributes = {}) {
  h.states[entityId] = {
    ...h.states[entityId],
    state,
    attributes: { ...h.states[entityId].attributes, ...attributes },
  };
}

const config = { type: "custom:openframe-card", device_id: DEVICE };

test("finds the frame's entities by translation key", () => {
  assert.deepEqual(findEntities(hass(), DEVICE), {
    image: IMAGE,
    caption: CAPTION,
    display: DISPLAY,
    slideshow: SLIDESHOW,
    previous: "button.dev_frame_previous_photo",
    next: "button.dev_frame_next_photo",
    safeMode: SAFE_MODE,
  });
});

test("finds renamed entities by translation key", () => {
  const h = hass((c) => {
    const entry = c.entities[DISPLAY];
    delete c.entities[DISPLAY];
    c.entities["light.living_room_frame"] = { ...entry, entity_id: "light.living_room_frame" };
  });
  assert.equal(findEntities(h, DEVICE).display, "light.living_room_frame");
});

test("falls back to the entity ID within the domain without translation_key", () => {
  const h = hass((c) => {
    for (const entry of Object.values(c.entities)) {
      delete entry.translation_key;
    }
  });
  const found = findEntities(h, DEVICE);
  assert.equal(found.display, DISPLAY, "light, not the display schedule switch");
  assert.equal(found.image, IMAGE);
  assert.equal(found.caption, CAPTION);
  assert.equal(found.next, "button.dev_frame_next_photo");
  assert.equal(found.safeMode, SAFE_MODE);
});

test("Choosing the frame › Device of another integration", () => {
  const h = hass((c) => {
    c.devices.other = { id: "other", name: "Hue bridge" };
    c.entities["light.hue"] = { entity_id: "light.hue", device_id: "other", platform: "hue" };
  });
  assert.deepEqual(cardState(h, { ...config, device_id: "other" }), {
    error: "The chosen device is not an openframe frame.",
  });
  assert.match(cardState(h, { type: "custom:openframe-card" }).error, /Choose an openframe frame/);
});

test("Choosing the frame › Card from the picker: the first frame and the device name", () => {
  const h = hass();
  assert.deepEqual(frameDevices(h), [DEVICE]);
  assert.equal(cardState(h, config).title, "Dev frame");
  assert.equal(cardState(h, { ...config, title: "Hall" }).title, "Hall");
});

test("the card picker prefers a frame that answers", () => {
  const h = hass((c) => {
    c.devices.offline = { id: "offline", name: "Offline frame" };
    c.entities = {
      "binary_sensor.offline_safe_mode": {
        entity_id: "binary_sensor.offline_safe_mode",
        device_id: "offline",
        platform: "openframe",
        translation_key: "safe_mode",
      },
      ...c.entities,
    };
    c.states["binary_sensor.offline_safe_mode"] = { state: "unavailable", attributes: {} };
  });
  assert.deepEqual(frameDevices(h), [DEVICE, "offline"]);
});

test("Photo in the frame's shape › Landscape frame", () => {
  const state = cardState(hass(), config);
  assert.equal(state.ratio, "1024 / 600");
  const { entity_picture: picture } = RECORDED.states[IMAGE].attributes;
  assert.equal(state.photo, `${picture}&state=${encodeURIComponent(RECORDED.states[IMAGE].state)}`);
});

test("a new photo on the frame changes the card's photo URL while the token stays", () => {
  const before = cardState(hass(), config).photo;
  const after = cardState(hass((c) => setState(c, IMAGE, "2026-11-14T20:00:00.000000+00:00")), config).photo;
  assert.notEqual(after, before);
  assert.ok(after.startsWith(RECORDED.states[IMAGE].attributes.entity_picture));
});

test("Photo in the frame's shape › Portrait frame", () => {
  const h = hass((c) => setState(c, IMAGE, c.states[IMAGE].state, { screen_width: 600, screen_height: 1024 }));
  assert.equal(cardState(h, config).ratio, "600 / 1024");
});

test("no photo in an empty library", () => {
  const state = cardState(hass((c) => setState(c, IMAGE, "unknown")), config);
  assert.equal(state.photo, null);
  assert.equal(state.noPhoto, "No photo");
});

test("States on the card › Display off at night", () => {
  const h = hass((c) => setState(c, DISPLAY, "off", { brightness: null, cause: "schedule" }));
  const state = cardState(h, config);
  assert.equal(state.dimmed, true);
  assert.notEqual(state.photo, null, "the last photo stays");
  assert.deepEqual(state.badges, ["Display off"]);
});

test("States on the card › paused and safe mode", () => {
  const h = hass((c) => {
    setState(c, SLIDESHOW, "off");
    setState(c, SAFE_MODE, "on");
  });
  assert.deepEqual(cardState(h, config).badges, ["Paused", "Safe mode"]);
});

test("States on the card › Frame unreachable", () => {
  const h = hass((c) => {
    for (const id of Object.keys(c.states)) {
      setState(c, id, "unavailable");
    }
  });
  const state = cardState(h, config);
  assert.deepEqual(state.badges, ["Unavailable"]);
  assert.equal(state.buttons, null, "no controls");
  assert.equal(state.photo, null);
});

test("Controls on the card › Next at night", () => {
  const h = hass((c) => setState(c, DISPLAY, "off"));
  const { buttons } = cardState(h, config);
  assert.equal(buttons.previous.enabled, false);
  assert.equal(buttons.next.enabled, false);
  assert.equal(buttons.playPause.enabled, true);
  assert.equal(buttons.display.enabled, true);
  assert.equal(buttons.display.on, false);
  assert.equal(buttons.display.label, "Switch display on");
});

test("Controls on the card › the display button hides while the display light is unavailable", () => {
  const { buttons } = cardState(hass((c) => setState(c, DISPLAY, "unavailable")), config);
  assert.equal(buttons.display.shown, false);
  assert.equal(buttons.previous.shown, true);
  assert.equal(buttons.playPause.shown, true);
});

test("Controls on the card › the services the buttons call", () => {
  const { buttons } = cardState(hass(), config);
  assert.deepEqual(action("display", buttons), ["light", "toggle", DISPLAY]);
  assert.deepEqual(action("playPause", buttons), ["switch", "turn_off", SLIDESHOW]);
  assert.deepEqual(action("next", buttons), ["button", "press", "button.dev_frame_next_photo"]);
  const paused = cardState(hass((c) => setState(c, SLIDESHOW, "off")), config).buttons;
  assert.deepEqual(action("playPause", paused), ["switch", "turn_on", SLIDESHOW]);
});

test("Caption on the card › Photo with comment", () => {
  assert.deepEqual(cardState(hass(), config).caption, { name: "Summer 2025", album: "holiday/2025" });
});

test("Caption on the card › a photo outside albums has one line, and the caption can be off", () => {
  const h = hass((c) => setState(c, CAPTION, "IMG_0003.jpg", { album: null }));
  assert.deepEqual(cardState(h, config).caption, { name: "IMG_0003.jpg", album: null });
  assert.equal(cardState(hass(), { ...config, show_caption: false }).caption, null);
});

test("Languages and themes › German user", () => {
  const h = hass((c) => {
    c.locale.language = "de";
    setState(c, DISPLAY, "off");
  });
  assert.deepEqual(cardState(h, config).badges, ["Display aus"]);
  assert.equal(strings("fr").displayOff, "Display off");
  assert.equal(strings("de-AT").displayOff, "Display aus");
});

test("English and German have the same texts", () => {
  assert.deepEqual(Object.keys(strings("de")).sort(), Object.keys(strings("en")).sort());
});

test("the editor limits the device picker to openframe", () => {
  const [device, title, caption] = editorSchema();
  assert.deepEqual(device.selector, { device: { integration: "openframe" } });
  assert.equal(title.name, "title");
  assert.equal(caption.default, true);
  assert.equal(editorLabel("show_caption", "de"), "Bildunterschrift anzeigen");
});

// -- Crop editor not offered -----------------------------------------------------------------

const ADMIN = { id: "u1", name: "Admin", is_admin: true };

test("Crop editor not offered › Non-admin user: no crop button, but photo and controls", () => {
  const admin = cardState(hass((c) => (c.user = ADMIN)), config);
  assert.equal(admin.tools.crop.shown, true);
  assert.equal(admin.tools.crop.label, "Choose section");
  const user = cardState(hass((c) => (c.user = { ...ADMIN, is_admin: false })), config);
  assert.equal(user.tools.crop.shown, false);
  assert.ok(user.photo);
  assert.equal(user.buttons.next.shown, true);
  assert.equal(cardState(hass(), config).tools.crop.shown, false, "without a user");
});

test("Crop editor not offered: without a photo, in safe mode or while the frame is unavailable", () => {
  const noPhoto = hass((c) => {
    c.user = ADMIN;
    setState(c, IMAGE, "unknown");
  });
  assert.equal(cardState(noPhoto, config).tools.crop.shown, false);
  const safeMode = hass((c) => {
    c.user = ADMIN;
    setState(c, SAFE_MODE, "on");
  });
  assert.equal(cardState(safeMode, config).tools.crop.shown, false);
  const unavailable = hass((c) => {
    c.user = ADMIN;
    for (const entityId of Object.keys(c.states)) {
      setState(c, entityId, "unavailable");
    }
  });
  assert.equal(cardState(unavailable, config).tools.crop.shown, false);
});

test("the crop texts exist in both languages", () => {
  for (const key of ["crop", "cropTitle", "cropHint", "cropSave", "cropAutomatic", "cropCancel"]) {
    assert.ok(strings("en")[key], key);
    assert.ok(strings("de")[key], key);
  }
  assert.equal(strings("de").cropAutomatic, "Automatisch");
});

// -- Hiding the photo on screen from the card ------------------------------------------------

test("the hide button follows the crop button's visibility", () => {
  const cases = {
    admin: (c) => (c.user = ADMIN),
    nonAdmin: (c) => (c.user = { ...ADMIN, is_admin: false }),
    noPhoto: (c) => {
      c.user = ADMIN;
      setState(c, IMAGE, "unknown");
    },
    safeMode: (c) => {
      c.user = ADMIN;
      setState(c, SAFE_MODE, "on");
    },
  };
  for (const [name, change] of Object.entries(cases)) {
    const { tools } = cardState(hass(change), config);
    assert.equal(tools.hide.shown, tools.crop.shown, name);
    assert.equal(tools.hide.shown, name === "admin", name);
  }
  assert.equal(cardState(hass((c) => (c.user = ADMIN)), config).tools.hide.label, "Hide photo");
});

test("the card knows the ID of the photo it shows, for hiding exactly that one", () => {
  const h = hass((c) => setState(c, CAPTION, "Summer 2025", { photo_id: "local-abc" }));
  assert.equal(cardState(h, config).photoId, "local-abc");
  const gone = hass((c) => setState(c, CAPTION, "unavailable", { photo_id: "local-abc" }));
  assert.equal(cardState(gone, config).photoId, null);
});

test("the hide texts exist in both languages", () => {
  for (const key of ["hide", "hideConfirm", "hideYes", "hideNo", "hidden"]) {
    assert.ok(strings("en")[key], key);
    assert.ok(strings("de")[key], key);
  }
  assert.equal(strings("de").hidden, "Foto ausgeblendet");
});

// -- Link to the web UI ----------------------------------------------------------------------

test("Link to the web UI › Open the web UI: the URL from the device", () => {
  const { webUi } = cardState(hass(), config).buttons;
  assert.deepEqual(webUi, {
    shown: true,
    enabled: true,
    url: "http://192.168.100.215:8080/",
    label: "Open web UI",
  });
});

test("Link to the web UI › Address changed: a changed device entry changes the URL", () => {
  const h = hass((c) => (c.devices[DEVICE].configuration_url = "http://192.168.100.216:8080/"));
  assert.equal(cardState(h, config).buttons.webUi.url, "http://192.168.100.216:8080/");
});

test("Link to the web UI › User without administrator rights", () => {
  const h = hass((c) => (c.user = { id: "u2", name: "User", is_admin: false }));
  assert.equal(cardState(h, config).buttons.webUi.shown, true);
});

test("Link to the web UI › Frame unreachable: hidden with the other buttons", () => {
  const h = hass((c) => {
    for (const id of Object.keys(c.states)) {
      setState(c, id, "unavailable");
    }
  });
  assert.equal(cardState(h, config).buttons, null);
});

test("Link to the web UI › Option off", () => {
  const state = cardState(hass(), { ...config, show_web_ui_link: false });
  assert.equal(state.buttons.webUi.shown, false);
});

test("Link to the web UI: hidden without an HTTP address on the device", () => {
  for (const value of [undefined, null, "", "not a url", "javascript:alert(1)", "ftp://frame/"]) {
    const h = hass((c) => {
      if (value === undefined) {
        delete c.devices[DEVICE].configuration_url;
      } else {
        c.devices[DEVICE].configuration_url = value;
      }
    });
    const { webUi } = cardState(h, config).buttons;
    assert.equal(webUi.shown, false, String(value));
    assert.equal(webUi.url, null, String(value));
  }
});

test("Link to the web UI: an IPv6 address stays in brackets", () => {
  const h = hass((c) => (c.devices[DEVICE].configuration_url = "http://[fd00::215]:8080/"));
  assert.equal(cardState(h, config).buttons.webUi.url, "http://[fd00::215]:8080/");
});

test("Link to the web UI: the option and the texts in both languages", () => {
  const option = editorSchema().find((field) => field.name === "show_web_ui_link");
  assert.equal(option.default, true);
  assert.deepEqual(option.selector, { boolean: {} });
  assert.equal(editorLabel("show_web_ui_link", "en"), "Show link to the web UI");
  assert.equal(editorLabel("show_web_ui_link", "de"), "Link zur Weboberfläche anzeigen");
  assert.equal(strings("de").webUi, "Weboberfläche öffnen");
});

// -- Week plan on the card -------------------------------------------------------------------

test("Week plan on the card › the button for administrators only", () => {
  const admin = cardState(hass((c) => (c.user = ADMIN)), config).buttons.weekPlan;
  assert.deepEqual(admin, { shown: true, enabled: true, label: "Week plan" });
  const german = hass((c) => {
    c.user = ADMIN;
    c.locale = { ...c.locale, language: "de" };
  });
  assert.equal(cardState(german, config).buttons.weekPlan.label, "Wochenplan");
});

test("Week plan on the card › User without administrator rights", () => {
  const user = cardState(hass((c) => (c.user = { ...ADMIN, is_admin: false })), config);
  assert.equal(user.buttons.weekPlan.shown, false);
  assert.equal(cardState(hass(), config).buttons.weekPlan.shown, false, "without a user");
});

test("Week plan on the card › hidden while the frame is unavailable", () => {
  const unavailable = hass((c) => {
    c.user = ADMIN;
    for (const entityId of Object.keys(c.states)) {
      setState(c, entityId, "unavailable");
    }
  });
  assert.equal(cardState(unavailable, config).buttons, null);
});

test("texts fill their placeholders", () => {
  assert.equal(fill("{day}, {start} to {end}", { day: "Monday", start: "06:30", end: "07:15" }), "Monday, 06:30 to 07:15");
  assert.equal(fill("{unknown}", {}), "{unknown}");
});

// -- Users the frame's options allow ---------------------------------------------------------

const ALEX = { id: "u2", name: "Alex", is_admin: false };

/** The three buttons of the card for a user, with these attributes of the photo's entity. */
function shownFor(user, attributes, change = () => {}) {
  const h = hass((c) => {
    c.user = user;
    setState(c, IMAGE, c.states[IMAGE].state, attributes);
    change(c);
  });
  const { tools, buttons } = cardState(h, config);
  return [tools.crop.shown, tools.hide.shown, buttons.weekPlan.shown];
}

test("Chosen users › the three buttons for the chosen user, none for a guest account", () => {
  const chosen = { all_users_may_change: false, allowed_users: ["u2"] };
  assert.deepEqual(shownFor(ALEX, chosen), [true, true, true]);
  assert.deepEqual(shownFor({ ...ALEX, id: "u3" }, chosen), [false, false, false]);
  assert.deepEqual(shownFor(ADMIN, chosen), [true, true, true]);
  assert.deepEqual(shownFor(undefined, chosen), [false, false, false], "without a user");
});

test("All users › the three buttons for every user, also with nobody chosen", () => {
  const all = { all_users_may_change: true, allowed_users: [] };
  assert.deepEqual(shownFor(ALEX, all), [true, true, true]);
  assert.deepEqual(shownFor(undefined, all), [false, false, false], "without a user");
});

test("no buttons for other users with an integration that does not name the allowed users", () => {
  assert.deepEqual(shownFor(ALEX, {}), [false, false, false]);
  assert.deepEqual(shownFor(ALEX, { allowed_users: "u2" }), [false, false, false]);
});

test("a chosen user without a photo and in safe mode", () => {
  const chosen = { all_users_may_change: false, allowed_users: ["u2"] };
  const noPhoto = shownFor(ALEX, chosen, (c) => setState(c, IMAGE, "unknown", chosen));
  assert.deepEqual(noPhoto, [false, false, true]);
  // The photo's entity is unavailable then and tells nothing about the users
  const safeMode = (c) => {
    setState(c, SAFE_MODE, "on");
    c.states[IMAGE] = { ...c.states[IMAGE], state: "unavailable", attributes: {} };
  };
  assert.deepEqual(shownFor(ALEX, chosen, safeMode), [false, false, false]);
  assert.deepEqual(shownFor(ADMIN, chosen, safeMode), [false, false, true]);
});

test("a refused user reads what it means, other errors keep the integration's message", () => {
  const refusal = { code: "unauthorized", message: "Unauthorized" };
  assert.match(errorText(refusal, strings("en")), /^You may not change this frame/);
  assert.match(errorText(refusal, strings("de")), /^Du darfst diesen Rahmen nicht ändern/);
  // An action's refusal has the code of any error
  const action = { code: "home_assistant_error", message: "Unauthorized" };
  assert.equal(errorText(action, strings("en")), strings("en").notAllowed);
  const failed = { code: "home_assistant_error", message: "The frame is in safe mode" };
  assert.equal(errorText(failed, strings("de")), "The frame is in safe mode");
  assert.equal(errorText("lost", strings("en")), "lost");
});
