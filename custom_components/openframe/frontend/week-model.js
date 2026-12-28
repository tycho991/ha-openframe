// The week of the display schedule as the card's week plan edits it: pure functions on openframe's
// format, testable with `node --test`. The editing functions are a port of openframe's
// `webadmin/src/lib/week.ts`, so that the card and the frame's web UI edit the same way; the
// dialog's state (saved, edited, changed elsewhere) is at the end. week-editor.js draws it.

export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export const DAY_MINUTES = 24 * 60;
/** Dragging and the arrow keys move by this many minutes. */
export const SNAP = 15;
/** A new block's length. */
export const NEW_BLOCK = 60;
/** openframe's limit of windows per day (`settings.displaySchedule.week.windows` in its limits). */
export const WINDOWS_MAX = 4;

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const WINDOW = /^(([01]\d|2[0-3]):[0-5]\d)-(([01]\d|2[0-3]):[0-5]\d|24:00)$/;

/** Minutes of the day of `HH:MM`; `24:00` only where `end` allows it. `null` if it is no such time. */
export function parseTime(value, end = false) {
  if (end && value === "24:00") {
    return DAY_MINUTES;
  }
  const m = TIME.exec(value ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export function formatTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** A window `HH:MM-HH:MM` as minutes; `null` if it is not one within its day, start before end. */
export function parseWindow(window) {
  const m = WINDOW.exec(window ?? "");
  if (!m) {
    return null;
  }
  const start = parseTime(m[1]);
  const end = parseTime(m[3], true);
  return start < end ? { start, end } : null;
}

export function formatWindow(block) {
  return `${formatTime(block.start)}-${formatTime(block.end)}`;
}

const snapNearest = (minutes) => Math.round(minutes / SNAP) * SNAP;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function withBlock(day, index, block) {
  const windows = [...day.windows];
  windows[index] = formatWindow(block);
  return { ...day, windows };
}

/** The block moved by `delta` minutes, its start snapped to 15 minutes, its length kept, within the day. */
export function moveBlock(day, index, origin, delta) {
  const length = origin.end - origin.start;
  const start = clamp(snapNearest(origin.start + delta), 0, DAY_MINUTES - length);
  return withBlock(day, index, { start, end: start + length });
}

/** The block's start or end set to `minute`, snapped, at least 15 minutes long, within the day. */
export function resizeBlock(day, index, origin, edge, minute) {
  const m = snapNearest(minute);
  const block =
    edge === "start"
      ? { start: clamp(m, 0, origin.end - SNAP), end: origin.end }
      : { start: origin.start, end: clamp(m, origin.start + SNAP, DAY_MINUTES) };
  return withBlock(day, index, block);
}

/** The day with the block at the exact times of the time fields; `null` if they do not give a block. */
export function setBlockTimes(day, index, start, end) {
  const s = parseTime(start);
  const e = end === "00:00" ? DAY_MINUTES : parseTime(end, true);
  if (s === null || e === null || s >= e) {
    return null;
  }
  return withBlock(day, index, { start: s, end: e });
}

/**
 * A block of one hour: at `minute`, snapped down to 15 minutes, for a double click; otherwise in
 * the first free hour from 08:00, then from 00:00, and at 12:00 if the day has no free hour. The
 * new block is the last of the day.
 */
export function addBlock(day, minute) {
  let start;
  if (minute !== undefined) {
    start = clamp(Math.floor(minute / SNAP) * SNAP, 0, DAY_MINUTES - NEW_BLOCK);
  } else {
    const taken = day.windows.map(parseWindow).filter((b) => b !== null);
    const free = (s) => taken.every((b) => s + NEW_BLOCK <= b.start || s >= b.end);
    const from = (first) => {
      for (let s = first; s + NEW_BLOCK <= DAY_MINUTES; s += SNAP) {
        if (free(s)) {
          return s;
        }
      }
      return null;
    };
    start = from(8 * 60) ?? from(0) ?? 12 * 60;
  }
  const windows = [...day.windows, formatWindow({ start, end: start + NEW_BLOCK })];
  return { day: { ...day, windows }, index: windows.length - 1 };
}

/** The day without the block; without any block it has no dim time either, which could not lie in one. */
export function removeBlock(day, index) {
  const windows = day.windows.filter((_, i) => i !== index);
  return { windows, dim: windows.length > 0 ? day.dim : null };
}

/** `from`'s blocks and dim time on each day of `to`, replacing what they held. */
export function copyDay(week, from, to) {
  const next = { ...week };
  for (const day of to) {
    next[day] = { windows: [...week[from].windows], dim: week[from].dim };
  }
  return next;
}

/** Whether the day has no dim time, or one inside one of its blocks. */
function dimFits(day) {
  if (day.dim === null || day.dim === undefined) {
    return true;
  }
  const dim = parseTime(day.dim);
  return (
    dim !== null &&
    day.windows.map(parseWindow).some((b) => b !== null && dim > b.start && dim < b.end)
  );
}

/**
 * The week without the dim times that lie in no block of their day: the grid does not show them in
 * the dim mode `sun`, and the frame would refuse them.
 */
export function dropUnfitDims(week) {
  const next = { ...week };
  for (const key of DAYS) {
    if (!dimFits(week[key])) {
      next[key] = { ...week[key], dim: null };
    }
  }
  return next;
}

/**
 * openframe's rules of the week, as the frame checks them: per day the problems found
 * (`format`, `tooMany`, `overlap`, `dim`), and whether the week has no window at all. Without
 * `dims` the dim times are left out, for the dim mode that hides them.
 */
export function checkWeek(week, dims = true) {
  const days = {};
  for (const key of DAYS) {
    const day = week[key];
    const problems = [];
    const parsed = day.windows.map(parseWindow);
    if (parsed.some((b) => b === null)) {
      problems.push("format");
    }
    if (day.windows.length > WINDOWS_MAX) {
      problems.push("tooMany");
    }
    const sorted = parsed.filter((b) => b !== null).sort((a, b) => a.start - b.start);
    if (sorted.some((b, i) => i > 0 && b.start < sorted[i - 1].end)) {
      problems.push("overlap");
    }
    if (dims && !dimFits(day)) {
      problems.push("dim");
    }
    if (problems.length > 0) {
      days[key] = problems;
    }
  }
  return { days, empty: DAYS.every((d) => week[d].windows.length === 0) };
}

/** The weekday and minute of the day of `date` in `zone`; the browser's zone if it is null or unknown. */
export function localNow(date, zone) {
  const options = { weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-US", { ...options, timeZone: zone ?? undefined }).formatToParts(
      date,
    );
  } catch (error) {
    if (!(error instanceof RangeError)) {
      throw error;
    }
    parts = new Intl.DateTimeFormat("en-US", options).formatToParts(date);
  }
  const part = (type) => parts.find((p) => p.type === type)?.value ?? "0";
  return {
    day: part("weekday").toLowerCase(),
    minute: (Number(part("hour")) % 24) * 60 + Number(part("minute")),
  };
}

/**
 * What a keyboard event does to the focused block; `null` for other keys, for those of the
 * browser's shortcuts, and for a held Delete, which removes one block only.
 */
export function keyAction({ key, shiftKey, altKey, ctrlKey, metaKey, repeat }) {
  if (altKey || ctrlKey || metaKey) {
    return null;
  }
  if (key === "Delete" || key === "Backspace") {
    return repeat ? null : { kind: "delete" };
  }
  const delta = key === "ArrowRight" ? SNAP : key === "ArrowLeft" ? -SNAP : 0;
  if (delta === 0) {
    return null;
  }
  return shiftKey ? { kind: "end", delta } : { kind: "move", delta };
}

/** The block after a key's move or change of its end, within the day. */
export function applyKey(day, index, action) {
  const block = parseWindow(day.windows[index] ?? "");
  if (!block) {
    return day;
  }
  return action.kind === "move"
    ? moveBlock(day, index, block, action.delta)
    : resizeBlock(day, index, block, "end", block.end + action.delta);
}

/** Pixels at each end of a block that change its start or end instead of moving it. */
const EDGE = 10;
/** The smallest touch target. */
const TARGET = 44;

/**
 * What a press at `x` does to the block from `left` to `right`, all in pixels of a day's row that
 * is `row` wide: `"move"`, `"start"`, `"end"`, or `null` if the press is not the block's. With the
 * mouse every block has two ends and a middle. A finger needs more room: a block narrower than a
 * touch target also takes a press beside it, which moves its end on that side once it is
 * `selected`.
 */
export function pressMode(x, { left, right }, row, { touch, selected }) {
  const width = right - left;
  if (x >= left && x <= right) {
    const edge = touch ? (width > 3 * EDGE ? EDGE : 0) : Math.min(EDGE, width / 3);
    if (x - left < edge) {
      return "start";
    }
    return right - x < edge ? "end" : "move";
  }
  if (!touch || width >= TARGET) {
    return null;
  }
  const from = clamp((left + right - TARGET) / 2, 0, Math.max(0, row - TARGET));
  if (x < from || x > from + TARGET) {
    return null;
  }
  if (!selected) {
    return "move";
  }
  return x < left ? "start" : "end";
}

/** The day names in `language`, short and long, from a Monday (2026-10-19) onwards. */
export function dayNames(language) {
  const names = {};
  DAYS.forEach((key, i) => {
    const date = new Date(Date.UTC(2026, 9, 19 + i, 12));
    const format = (weekday) => {
      try {
        return new Intl.DateTimeFormat(language, { weekday, timeZone: "UTC" }).format(date);
      } catch {
        return new Intl.DateTimeFormat("en", { weekday, timeZone: "UTC" }).format(date);
      }
    };
    names[key] = { short: format("short"), long: format("long") };
  });
  return names;
}

// -- The dialog's state ---------------------------------------------------------------------

/** The week with every day as `{ windows, dim }`, as the frame stores it. */
function normalized(week) {
  return Object.fromEntries(
    DAYS.map((d) => [d, { windows: [...(week?.[d]?.windows ?? [])], dim: week?.[d]?.dim ?? null }]),
  );
}

export function sameWeek(a, b) {
  return JSON.stringify(normalized(a)) === JSON.stringify(normalized(b));
}

/**
 * The dialog's state when it opens with the frame's week: `saved` is the frame's week, `edited`
 * the one being edited, `pending` a week the frame got from elsewhere while there were edits.
 */
export function openWeek(week) {
  return { saved: normalized(week), edited: normalized(week), pending: null };
}

/** Whether the edits differ from the frame's week: Save and Discard are offered then. */
export function unsaved(state) {
  return !sameWeek(state.edited, state.saved);
}

/** Whether Save is possible: there are edits and no day breaks a rule; `dims` as for `checkWeek`. */
export function canSave(state, dims = true) {
  const check = checkWeek(state.edited, dims);
  return unsaved(state) && Object.keys(check.days).length === 0 && !check.empty;
}

/**
 * The state after the frame's week arrived (from the subscription): without edits, or when it
 * equals the edits, it is shown at once; with other edits they stay, and it waits as `pending`
 * for the notice.
 */
export function receiveWeek(state, week) {
  const incoming = normalized(week);
  if (!unsaved(state) || sameWeek(incoming, state.edited)) {
    return { saved: incoming, edited: normalized(incoming), pending: null };
  }
  if (sameWeek(incoming, state.saved)) {
    return state;
  }
  return { ...state, pending: incoming };
}

/** The state after the notice's "load": the edits go, the frame's new week is shown. */
export function loadPending(state) {
  return state.pending ? openWeek(state.pending) : state;
}

/** The state after Discard: the frame's week again, the newest one it reported. */
export function discard(state) {
  return openWeek(state.pending ?? state.saved);
}

/** The state after a successful Save: the saved week is the frame's, without pending changes. */
export function saved(state) {
  return { saved: normalized(state.edited), edited: normalized(state.edited), pending: null };
}

/** The day a refusal of the frame names, from the action's error; `null` if it names none. */
export function refusedDay(error) {
  const day = error?.translation_placeholders?.day;
  return DAYS.includes(day) ? day : null;
}
