// The week plan's model: the cases of openframe's `webadmin/src/lib/week.test.ts` and the
// scenarios of the dashboard-card spec ("Week plan on the card", "Editing the week on the card",
// "Saving the week from the card", "Week changed elsewhere while editing").

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

import {
  WINDOWS_MAX,
  addBlock,
  applyKey,
  canSave,
  checkWeek,
  copyDay,
  dayNames,
  discard,
  keyAction,
  loadPending,
  localNow,
  moveBlock,
  openWeek,
  parseWindow,
  receiveWeek,
  refusedDay,
  removeBlock,
  resizeBlock,
  saved,
  setBlockTimes,
  unsaved,
} from "../../custom_components/openframe/frontend/week-model.js";

const LIMITS = JSON.parse(
  readFileSync(new URL("../contract/limits.json", import.meta.url), "utf8"),
);

const day = (windows, dim = null) => ({ windows, dim });
const empty = day([]);
const week = (days = {}) => ({
  monday: day(["07:00-22:00"]),
  tuesday: day(["07:00-22:00"]),
  wednesday: day(["07:00-22:00"]),
  thursday: day(["07:00-22:00"]),
  friday: day(["07:00-22:00"]),
  saturday: day(["08:00-23:00"]),
  sunday: day(["08:00-23:00"]),
  ...days,
});

test("the limit equals the contract's", () => {
  assert.equal(WINDOWS_MAX, LIMITS["settings.displaySchedule.week.windows"].max);
});

describe("windows", () => {
  test("parse within the day, up to 24:00", () => {
    assert.deepEqual(parseWindow("06:30-07:15"), { start: 390, end: 435 });
    assert.deepEqual(parseWindow("22:00-24:00"), { start: 1320, end: 1440 });
    assert.equal(parseWindow("22:00-01:00"), null);
    assert.equal(parseWindow("24:00-24:00"), null);
    assert.equal(parseWindow("7:00-08:00"), null);
  });
});

describe("Week plan on the card", () => {
  test("Open the week plan: two blocks on Tuesday", () => {
    const state = openWeek(week({ tuesday: day(["06:30-07:15", "16:00-22:30"]) }));
    assert.deepEqual(state.edited.tuesday.windows.map(parseWindow), [
      { start: 390, end: 435 },
      { start: 960, end: 1350 },
    ]);
    assert.equal(unsaved(state), false);
  });

  test("Frame in another time zone", () => {
    // Tuesday 01:00 in Tokyo is Monday 18:00 in Berlin
    const date = new Date("2026-10-19T16:00:00Z");
    assert.deepEqual(localNow(date, "Asia/Tokyo"), { day: "tuesday", minute: 60 });
    assert.deepEqual(localNow(date, "Europe/Berlin"), { day: "monday", minute: 18 * 60 });
  });

  test("midnight is minute 0, an unknown zone is the browser's", () => {
    assert.deepEqual(localNow(new Date("2026-10-18T22:00:00Z"), "Europe/Berlin"), {
      day: "monday",
      minute: 0,
    });
    assert.ok(localNow(new Date(), "Nowhere/Else").minute >= 0);
  });

  test("day names in the user's language", () => {
    assert.equal(dayNames("de").monday.long, "Montag");
    assert.equal(dayNames("en").sunday.long, "Sunday");
  });
});

describe("Editing the week on the card", () => {
  test("Move", () => {
    const d = day(["06:00-08:00"]);
    assert.deepEqual(moveBlock(d, 0, { start: 360, end: 480 }, 37).windows, ["06:30-08:30"]);
  });

  test("Edge of the day", () => {
    const d = day(["22:00-23:30"]);
    assert.deepEqual(moveBlock(d, 0, { start: 1320, end: 1410 }, 120).windows, ["22:30-24:00"]);
    assert.deepEqual(moveBlock(d, 0, { start: 1320, end: 1410 }, -2000).windows, ["00:00-01:30"]);
  });

  test("Resize snaps and keeps a quarter hour", () => {
    const d = day(["06:00-08:00"]);
    const origin = { start: 360, end: 480 };
    assert.deepEqual(resizeBlock(d, 0, origin, "end", 548).windows, ["06:00-09:15"]);
    assert.deepEqual(resizeBlock(d, 0, origin, "start", 500).windows, ["07:45-08:00"]);
    assert.deepEqual(resizeBlock(d, 0, origin, "end", 2000).windows, ["06:00-24:00"]);
  });

  test("Exact time", () => {
    const d = day(["06:00-08:00", "17:00-22:00"]);
    assert.deepEqual(setBlockTimes(d, 0, "06:40", "08:00").windows, ["06:40-08:00", "17:00-22:00"]);
    assert.deepEqual(setBlockTimes(d, 1, "22:00", "00:00").windows, ["06:00-08:00", "22:00-24:00"]);
    assert.equal(setBlockTimes(d, 0, "09:00", "08:00"), null);
    assert.equal(setBlockTimes(d, 0, "", "08:00"), null);
  });

  test("New block by double click", () => {
    const added = addBlock(empty, 13 * 60 + 20);
    assert.deepEqual(added.day.windows, ["13:15-14:15"]);
    assert.equal(added.index, 0);
  });

  test("New block by +", () => {
    assert.deepEqual(addBlock(empty).day.windows, ["08:00-09:00"]);
    assert.deepEqual(addBlock(day(["07:00-22:00"])).day.windows, ["07:00-22:00", "22:00-23:00"]);
    assert.deepEqual(addBlock(day(["00:00-24:00"])).day.windows, ["00:00-24:00", "12:00-13:00"]);
  });

  test("Delete", () => {
    assert.deepEqual(removeBlock(day(["06:00-08:00", "17:00-22:00"]), 0).windows, ["17:00-22:00"]);
  });

  test("The last block takes the dim time with it", () => {
    const d = { windows: ["06:00-08:00", "17:00-22:00"], dim: "20:00" };
    assert.deepEqual(removeBlock(d, 0), { windows: ["17:00-22:00"], dim: "20:00" });
    assert.deepEqual(removeBlock(removeBlock(d, 0), 0), { windows: [], dim: null });
  });

  test("Keyboard", () => {
    const d = day(["06:00-08:00"]);
    assert.deepEqual(applyKey(d, 0, keyAction("ArrowRight", false)).windows, ["06:15-08:15"]);
    assert.deepEqual(applyKey(d, 0, keyAction("ArrowLeft", true)).windows, ["06:00-07:45"]);
    assert.deepEqual(keyAction("Delete", false), { kind: "delete" });
    assert.equal(keyAction("a", false), null);
  });

  test("Copy Monday to the workdays", () => {
    const monday = day(["06:30-07:15", "16:00-22:30"]);
    const workdays = ["tuesday", "wednesday", "thursday", "friday"];
    const copied = copyDay(week({ monday }), "monday", workdays);
    for (const d of workdays) {
      assert.deepEqual(copied[d], monday);
    }
    assert.deepEqual(copied.saturday, day(["08:00-23:00"]));
  });

  test("Overlap blocks saving", () => {
    const state = openWeek(week());
    // A block on Monday moved over the other one
    const edited = { ...state, edited: week({ monday: day(["06:00-08:00", "07:00-09:00"]) }) };
    assert.deepEqual(checkWeek(edited.edited).days, { monday: ["overlap"] });
    assert.equal(unsaved(edited), true);
    assert.equal(canSave(edited), false);
  });

  test("Touching blocks", () => {
    assert.deepEqual(checkWeek(week({ monday: day(["06:00-08:00", "08:00-10:00"]) })).days, {});
  });

  test("Fifth block", () => {
    const thursday = day(["01:00-02:00", "03:00-04:00", "05:00-06:00", "07:00-08:00", "09:00-10:00"]);
    assert.deepEqual(checkWeek(week({ thursday })).days, { thursday: ["tooMany"] });
  });

  test("Empty week", () => {
    const none = { monday: empty, tuesday: empty, wednesday: empty, thursday: empty, friday: empty };
    assert.equal(checkWeek(week({ ...none, saturday: empty, sunday: empty })).empty, true);
    assert.equal(checkWeek(week(none)).empty, false);
    const state = { ...openWeek(week()), edited: week({ ...none, saturday: empty, sunday: empty }) };
    assert.equal(canSave(state), false);
  });

  test("Dim time left outside", () => {
    assert.deepEqual(checkWeek(week({ wednesday: day(["07:00-20:00"], "21:00") })).days, {
      wednesday: ["dim"],
    });
    assert.deepEqual(checkWeek(week({ wednesday: day(["07:00-22:00"], "07:00") })).days, {
      wednesday: ["dim"],
    });
    assert.deepEqual(
      checkWeek(week({ tuesday: day(["06:30-07:15", "16:00-22:30"], "21:00") })).days,
      {},
    );
    assert.deepEqual(checkWeek(week({ sunday: day([], "21:00") })).days, { sunday: ["dim"] });
  });
});

describe("Saving the week from the card", () => {
  test("Save: the saved week without pending changes", () => {
    const state = openWeek(week());
    const edited = { ...state, edited: week({ saturday: day(["09:00-24:00"]) }) };
    assert.equal(canSave(edited), true);
    const after = saved(edited);
    assert.equal(unsaved(after), false);
    assert.deepEqual(after.saved.saturday, day(["09:00-24:00"]));
    // The frame then reports the saved week: no notice
    assert.deepEqual(receiveWeek(after, after.saved), after);
  });

  test("Discard restores the frame's week", () => {
    const state = openWeek(week());
    const edited = { ...state, edited: week({ saturday: day(["09:00-24:00"]) }) };
    assert.deepEqual(discard(edited), state);
  });

  test("Refused by the frame: the day it names", () => {
    assert.equal(refusedDay({ translation_placeholders: { day: "saturday", errors: "x" } }), "saturday");
    assert.equal(refusedDay({ message: "no answer" }), null);
    assert.equal(refusedDay(undefined), null);
  });

  test("days without dim get null", () => {
    const state = openWeek({ ...week(), monday: { windows: ["07:00-22:00"] } });
    assert.equal(state.edited.monday.dim, null);
  });
});

describe("Week changed elsewhere while editing", () => {
  test("Changed in the web UI: the edits stay, a notice offers the frame's week", () => {
    const state = openWeek(week());
    const edited = { ...state, edited: week({ saturday: day(["09:00-24:00"]) }) };
    const elsewhere = week({ sunday: day(["10:00-20:00"]) });
    const after = receiveWeek(edited, elsewhere);
    assert.deepEqual(after.edited, edited.edited);
    assert.deepEqual(after.pending, elsewhere);
    const loaded = loadPending(after);
    assert.deepEqual(loaded.edited, elsewhere);
    assert.equal(loaded.pending, null);
    assert.equal(unsaved(loaded), false);
  });

  test("without edits the new week shows at once", () => {
    const elsewhere = week({ sunday: day(["10:00-20:00"]) });
    const after = receiveWeek(openWeek(week()), elsewhere);
    assert.deepEqual(after.edited, elsewhere);
    assert.equal(after.pending, null);
  });

  test("the same week again changes nothing", () => {
    const state = openWeek(week());
    const edited = { ...state, edited: week({ saturday: day(["09:00-24:00"]) }) };
    assert.equal(receiveWeek(edited, week()), edited);
  });
});
