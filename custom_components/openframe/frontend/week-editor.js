// The week plan: a dialog over the dashboard that edits the week of a frame's display schedule as
// a grid, as the frame's web UI does. The logic is in week-model.js; this element draws it and
// sends the input. It reads the week through `openframe/subscribe_display_schedule`, so a change
// made elsewhere reaches it within one poll, and saves it with `openframe.set_display_schedule`.

import { CLEAR_OF_BARS } from "./dialog.js";
import { errorText, fill } from "./model.js";
import {
  DAYS,
  DAY_MINUTES,
  WINDOWS_MAX,
  addBlock,
  applyKey,
  canSave,
  checkWeek,
  copyDay,
  dayNames,
  discard,
  dropUnfitDims,
  formatTime,
  keyAction,
  loadPending,
  localNow,
  moveBlock,
  openWeek,
  parseTime,
  parseWindow,
  pressMode,
  receiveWeek,
  refusedDay,
  removeBlock,
  resizeBlock,
  saved,
  setBlockTimes,
  unsaved,
} from "./week-model.js";

// Pixels to the side from which a press on a block becomes a drag
const DRAG_MIN = 4;

const STYLE = `
  [hidden] { display: none !important; }
  /* At the top, not centered: it grows when a block is selected, and the rows must stay in place */
  dialog {${CLEAR_OF_BARS}
    margin: 40px auto auto; border: 0; border-radius: 12px; padding: 16px; box-sizing: border-box;
    width: min(900px, calc(var(--room-width) - 16px)); max-width: calc(var(--room-width) - 16px);
    max-height: calc(var(--room-height) - 80px);
    background: var(--card-background-color, #fff); color: var(--primary-text-color, #000);
    --accent: var(--primary-color, #03a9f4); --outline: var(--divider-color, #ccc);
    --danger: var(--error-color, #db4437); --muted: var(--secondary-text-color, #666);
  }
  dialog::backdrop { background: rgba(0, 0, 0, 0.6); }
  @media (max-width: 600px) {
    dialog {
      margin-top: 8px; padding: 8px;
      width: calc(var(--room-width) - 8px); max-width: calc(var(--room-width) - 8px);
      max-height: calc(var(--room-height) - 16px);
    }
  }
  h2 { margin: 0 0 8px; font-size: 1.2em; font-weight: 500; }
  .content { display: grid; gap: 8px; min-width: 0; }
  .head { display: flex; flex-wrap: wrap; gap: 4px 16px; align-items: baseline; }
  .now { font-weight: 600; }
  .hint, .error, .notice p { margin: 0; font-size: 0.9em; }
  .hint { color: var(--muted); }
  .error { color: var(--danger); }
  .notice {
    display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 8px 12px;
    border-radius: 8px; background: color-mix(in srgb, var(--accent) 14%, transparent);
  }
  .notice p { flex: 1 1 12em; }
  .grid { display: grid; gap: 4px; }
  .axis {
    position: relative; height: 18px; margin: 0 48px 0 40px; font-size: 0.8em; color: var(--muted);
  }
  .axis span { position: absolute; transform: translateX(-50%); }
  .axis span:first-child { transform: none; }
  .axis span:last-child { transform: translateX(-100%); }
  .row {
    display: grid; grid-template-columns: 36px minmax(0, 1fr) 44px; gap: 4px; align-items: center;
    border-radius: 6px;
  }
  .row.today { background: color-mix(in srgb, var(--accent) 14%, transparent); }
  .row.today .label { font-weight: 700; }
  .label { font-size: 0.9em; overflow: hidden; text-overflow: ellipsis; }
  .track {
    position: relative; height: 44px; min-width: 0; border: 1px solid var(--outline);
    border-radius: 6px; box-sizing: border-box;
    background: repeating-linear-gradient(to right, transparent 0, transparent calc(25% - 1px),
      var(--outline) calc(25% - 1px), var(--outline) 25%);
    /* As for the blocks: a finger beside a short one drags it, a vertical swipe scrolls */
    touch-action: pan-y;
  }
  .row.invalid .track { border-color: var(--danger); }
  .inactive .block { opacity: 0.55; }
  .block {
    position: absolute; top: 4px; bottom: 4px; min-width: 12px; min-height: 0; padding: 0; margin: 0;
    border: 1px solid var(--accent); border-radius: 6px; cursor: grab; touch-action: pan-y;
    background: color-mix(in srgb, var(--accent) 45%, transparent);
  }
  .block.selected {
    background: var(--accent); outline: 2px solid var(--primary-text-color, #000); outline-offset: 1px;
  }
  /* The ends that can be dragged */
  .block.selected::before, .block.selected::after {
    content: ""; position: absolute; top: 50%; left: -4px; width: 6px; height: 16px;
    transform: translateY(-50%); border-radius: 3px; background: var(--primary-text-color, #000);
  }
  .block.selected::after { right: -4px; left: auto; }
  .dim {
    position: absolute; top: 0; bottom: 0; width: 3px; transform: translateX(-50%);
    background: var(--primary-text-color, #000); pointer-events: none;
  }
  .line {
    position: absolute; top: -2px; bottom: -2px; width: 1px; opacity: 0.35; pointer-events: none;
    background: var(--primary-text-color, #000);
  }
  .line.strong { width: 2px; opacity: 1; }
  .day-error { margin: 0 0 4px 40px; }
  .panel { display: grid; gap: 10px; justify-items: start; }
  .panel-title { font-weight: 600; }
  .fields {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px; width: 100%;
  }
  .field { display: grid; gap: 4px; }
  .field input { min-height: 40px; font: inherit; }
  fieldset {
    display: grid; gap: 8px; margin: 0; padding: 8px 12px; min-width: 0;
    border: 1px solid var(--outline); border-radius: 6px;
  }
  .copy-days { display: flex; flex-wrap: wrap; gap: 4px 12px; }
  .copy-days label { display: flex; align-items: center; gap: 4px; min-height: 44px; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
  button {
    min-width: 44px; min-height: 44px; padding: 0 14px; border-radius: 22px; cursor: pointer;
    border: 1px solid var(--outline); background: none; font: inherit;
    color: var(--primary-text-color, #000);
  }
  button.add { width: 44px; height: 44px; padding: 0; font-size: 1.25em; border-radius: 50%; }
  button.primary { background: var(--accent); border-color: var(--accent); color: var(--text-primary-color, #fff); }
  button:disabled { opacity: 0.4; cursor: default; }
  button:focus-visible { outline: 2px solid var(--accent); }
`;

const percent = (minutes) => `${(minutes / DAY_MINUTES) * 100}%`;
// `24:00` cannot stand in a time field; there it is `00:00`, which reads back as the end of the day
const fieldTime = (minutes) => formatTime(minutes % DAY_MINUTES);
// The message at a day in the grid, which the fields of the panel refer to
const dayErrorId = (day) => `w-error-${day}`;

class OpenframeWeekEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._state = null;
    this._info = null;
    this._selected = null;
    this._copyTo = [];
    this._drag = null;
    // Whether the last press on a row belonged to a block
    this._pressed = false;
    // The times as typed while they give no block, see _draft
    this._typed = null;
    this._error = null;
    this._saving = false;
  }

  /** Opens the week plan of the frame `deviceId`; the element removes itself when it closes. */
  open({ hass, deviceId, text, language }) {
    this._hass = hass;
    this._deviceId = deviceId;
    this._text = text;
    this._names = dayNames(language);
    this._build();
    this._dialog.showModal();
    this._render();
    this._tick();
    this._unsubscribe = hass.connection
      .subscribeMessage((info) => this._receive(info), {
        type: "openframe/subscribe_display_schedule",
        device_id: deviceId,
      })
      .catch((err) => {
        this._error = { day: null, message: errorText(err, this._text) };
        this._render();
        return null;
      });
  }

  _build() {
    const text = this._text;
    this.shadowRoot.innerHTML = `
      <style>${STYLE}</style>
      <dialog aria-label="${text.weekTitle}">
        <h2>${text.weekTitle}</h2>
        <div class="content"></div>
        <div class="actions">
          <button type="button" data-action="discard">${text.weekDiscard}</button>
          <button type="button" class="primary" data-action="save">${text.weekSave}</button>
          <button type="button" data-action="close">${text.weekClose}</button>
        </div>
      </dialog>`;
    this._dialog = this.shadowRoot.querySelector("dialog");
    this._content = this.shadowRoot.querySelector(".content");
    const press = {
      discard: () => this._change(discard(this._state), { clearError: true }),
      save: () => this._save(),
      close: () => this._dialog.close(),
    };
    for (const button of this.shadowRoot.querySelectorAll(".actions button")) {
      button.addEventListener("click", press[button.dataset.action]);
    }
    this._dialog.addEventListener("close", () => this._closed());
    document.addEventListener("visibilitychange", (this._visible = () => this._tick()));
  }

  _closed() {
    clearTimeout(this._timer);
    document.removeEventListener("visibilitychange", this._visible);
    Promise.resolve(this._unsubscribe).then((unsubscribe) => unsubscribe?.());
    this.remove();
  }

  /** The current time, moved on after each full minute and when the page is shown again. */
  _tick() {
    clearTimeout(this._timer);
    const now = new Date();
    this._now = now;
    this._renderNow();
    this._timer = setTimeout(() => this._tick(), 60_000 - (now.getTime() % 60_000) + 50);
  }

  _receive(info) {
    this._info = info;
    if (info.week) {
      this._state = this._state ? receiveWeek(this._state, info.week) : openWeek(info.week);
    }
    this._render();
  }

  _change(state, { clearError = false } = {}) {
    this._state = state;
    this._typed = null;
    if (clearError) {
      this._error = null;
    }
    this._render();
  }

  _setDay(day, next) {
    this._state = { ...this._state, edited: { ...this._state.edited, [day]: next } };
  }

  /**
   * The typed start and end that give no block, for the selected block; any other change of the
   * block or the selection makes them void.
   */
  _draft() {
    const typed = this._typed;
    const selected = this._selected;
    return typed &&
      selected?.day === typed.day &&
      selected.index === typed.index &&
      this._state.edited[typed.day].windows[typed.index] === typed.window
      ? typed
      : null;
  }

  // -- Drawing --------------------------------------------------------------------------------

  /**
   * Draws the dialog. With `keepFields` the time fields stay as they are: browsers report a change
   * after each typed digit, and a new field would lose the place in it.
   */
  _render({ keepFields = false } = {}) {
    const text = this._text;
    const content = this._content;
    const state = this._state;
    const save = this.shadowRoot.querySelector('[data-action="save"]');
    const discardButton = this.shadowRoot.querySelector('[data-action="discard"]');
    if (!state) {
      const message = this._info && !this._info.week ? text.weekUnsupported : text.weekLoading;
      content.innerHTML = "";
      const p = document.createElement("p");
      p.className = this._info ? "error" : "hint";
      p.textContent = this._error?.message ?? message;
      content.append(p);
      save.hidden = discardButton.hidden = true;
      return;
    }
    const draft = this._draft();
    this._typed = draft;
    save.hidden = discardButton.hidden = !unsaved(state) && !draft;
    save.disabled = this._saving || !canSave(state, this._showDim()) || draft !== null;
    discardButton.disabled = this._saving;

    const focused = this.shadowRoot.activeElement;
    const focusKey = focused?.dataset?.focusKey;
    const panel = keepFields ? content.querySelector(".panel") : null;
    if (!panel) {
      this._renderFrame(content);
    }
    const notice = content.querySelector(".notice");
    notice.hidden = !state.pending;
    content.querySelector(".inactive-hint").textContent =
      this._info?.enabled === false ? text.weekInactive : "";
    this._renderGrid(content.querySelector(".grid"));
    const check = checkWeek(state.edited, this._showDim());
    const weekError = content.querySelector(".week-error");
    const general = this._error && !this._error.day ? this._error.message : null;
    weekError.textContent = [check.empty ? text.weekEmpty : null, general].filter(Boolean).join(" ");
    weekError.hidden = !weekError.textContent;
    if (!panel) {
      this._renderPanel(content.querySelector(".panel"));
    }
    this._renderTimes();
    this._renderFieldErrors(check);
    this._renderNow();
    if (focusKey && !focused.isConnected) {
      this.shadowRoot.querySelector(`[data-focus-key="${focusKey}"]`)?.focus();
    }
  }

  /** The parts of the dialog that `_render` fills. */
  _renderFrame(content) {
    const text = this._text;
    content.innerHTML = `
      <div class="head"><span class="now"></span><span class="hint inactive-hint"></span></div>
      <div class="notice" role="status" hidden>
        <p></p><button type="button" data-action="load"></button>
      </div>
      <div class="grid" role="group"></div>
      <p class="error week-error" role="alert" hidden></p>
      <p class="hint">${text.weekHint}</p>
      <div class="panel"></div>`;
    const notice = content.querySelector(".notice");
    notice.querySelector("p").textContent = text.weekChanged;
    const load = notice.querySelector("button");
    load.textContent = text.weekLoad;
    load.addEventListener("click", () => this._change(loadPending(this._state), { clearError: true }));
    content.querySelector(".grid").setAttribute("aria-label", text.weekTitle);
  }

  /** The dim mode `sun` hides the days' dim times. */
  _showDim() {
    return (this._info?.dimMode ?? "fixed") === "fixed";
  }

  _dayMessages(key, check) {
    const text = this._text;
    const problems = {
      format: text.weekProblemFormat,
      tooMany: fill(text.weekProblemTooMany, { max: WINDOWS_MAX }),
      overlap: text.weekProblemOverlap,
      dim: text.weekProblemDim,
    };
    const own = (check.days[key] ?? []).map((p) => problems[p]);
    const frame = this._error?.day === key ? [this._error.message] : [];
    return [...own, ...frame];
  }

  _renderGrid(grid) {
    const state = this._state;
    const check = checkWeek(state.edited, this._showDim());
    grid.replaceChildren();
    const axis = document.createElement("div");
    axis.className = "axis";
    axis.setAttribute("aria-hidden", "true");
    for (const hour of [0, 6, 12, 18, 24]) {
      const span = document.createElement("span");
      span.style.left = percent(hour * 60);
      span.textContent = String(hour).padStart(2, "0");
      axis.append(span);
    }
    grid.append(axis);
    for (const key of DAYS) {
      const messages = this._dayMessages(key, check);
      const row = document.createElement("div");
      row.className = "row";
      row.dataset.day = key;
      row.classList.toggle("invalid", messages.length > 0);
      const label = document.createElement("span");
      label.className = "label";
      label.title = this._names[key].long;
      label.textContent = this._names[key].short;
      const track = document.createElement("div");
      track.className = "track";
      track.addEventListener("dblclick", (e) => this._addAt(e, key));
      track.addEventListener("pointerdown", (e) => this._pointerDown(e, key));
      track.addEventListener("pointermove", (e) => this._pointerMove(e));
      track.addEventListener("pointerup", () => this._pointerUp());
      track.addEventListener("pointercancel", () => this._pointerCancel());
      state.edited[key].windows.forEach((window, index) => {
        const block = parseWindow(window);
        if (block) {
          track.append(this._block(key, index, block));
        }
      });
      const line = document.createElement("span");
      line.className = "line";
      line.setAttribute("aria-hidden", "true");
      track.append(line);
      const add = document.createElement("button");
      add.type = "button";
      add.className = "add";
      add.textContent = "+";
      add.dataset.focusKey = `add-${key}`;
      add.setAttribute("aria-label", fill(this._text.weekAdd, { day: this._names[key].long }));
      add.addEventListener("click", () => this._add(key));
      row.append(label, track, add);
      grid.append(row);
      if (messages.length > 0) {
        const error = document.createElement("p");
        error.className = "error day-error";
        error.id = dayErrorId(key);
        error.setAttribute("role", "alert");
        error.textContent = `${this._names[key].long}: ${messages.join(" ")}`;
        grid.append(error);
      }
    }
  }

  _block(key, index, block) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "block";
    button.dataset.focusKey = `block-${key}-${index}`;
    button.dataset.index = index;
    const isSelected = this._selected?.day === key && this._selected.index === index;
    button.classList.toggle("selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
    this._placeBlock(button, key, block);
    button.addEventListener("focus", () => {
      if (!isSelected && !this._drag) {
        this._select(key, index);
      }
    });
    button.addEventListener("keydown", (e) => this._keyDown(e, key, index));
    return button;
  }

  _placeBlock(button, key, block) {
    button.style.left = percent(block.start);
    button.style.width = percent(block.end - block.start);
    button.setAttribute(
      "aria-label",
      fill(this._text.weekBlock, {
        day: this._names[key].long,
        start: formatTime(block.start),
        end: formatTime(block.end),
      }),
    );
    button.replaceChildren();
    const dim = parseTime(this._state.edited[key].dim ?? "");
    if (this._showDim() && dim !== null && dim > block.start && dim < block.end) {
      const mark = document.createElement("span");
      mark.className = "dim";
      mark.style.left = `${((dim - block.start) / (block.end - block.start)) * 100}%`;
      mark.title = formatTime(dim);
      button.append(mark);
    }
  }

  _renderNow() {
    if (!this._content || !this._now) {
      return;
    }
    const zone = this._info?.timeZone ?? null;
    const today = localNow(this._now, zone);
    let time;
    try {
      time = new Intl.DateTimeFormat(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: zone ?? undefined,
      }).format(this._now);
    } catch {
      time = formatTime(today.minute);
    }
    const now = this._content.querySelector(".now");
    if (now) {
      now.textContent = fill(this._text.weekNow, { time });
    }
    for (const row of this._content.querySelectorAll(".row")) {
      const isToday = row.dataset.day === today.day;
      row.classList.toggle("today", isToday);
      const label = row.querySelector(".label");
      if (isToday) {
        label.setAttribute("aria-current", "date");
      } else {
        label.removeAttribute("aria-current");
      }
      const line = row.querySelector(".line");
      line.style.left = percent(today.minute);
      line.classList.toggle("strong", isToday);
    }
    this._content.querySelector(".grid")?.classList.toggle("inactive", this._info?.enabled === false);
  }

  _renderPanel(panel) {
    const text = this._text;
    const selected = this._selected;
    const block = selected
      ? parseWindow(this._state.edited[selected.day].windows[selected.index] ?? "")
      : null;
    if (!selected || !block) {
      const hint = document.createElement("p");
      hint.className = "hint";
      hint.textContent = text.weekSelectHint;
      panel.replaceChildren(hint);
      return;
    }
    const { day, index } = selected;
    const name = this._names[day].long;
    const title = document.createElement("span");
    title.className = "panel-title";
    const fields = document.createElement("div");
    fields.className = "fields";
    const field = (id, label, value, onChange) => {
      const wrap = document.createElement("div");
      wrap.className = "field";
      const labelElement = document.createElement("label");
      labelElement.htmlFor = id;
      labelElement.textContent = label;
      const input = document.createElement("input");
      input.id = id;
      input.type = "time";
      input.value = value;
      input.dataset.focusKey = id;
      input.addEventListener("change", () => onChange(input.value));
      wrap.append(labelElement, input);
      fields.append(wrap);
    };
    const draft = this._draft();
    const typeTime = () =>
      this._typeTime(day, index, panel.querySelector("#w-start").value, panel.querySelector("#w-end").value);
    field("w-start", text.weekStart, draft?.start ?? fieldTime(block.start), typeTime);
    field("w-end", text.weekEnd, draft?.end ?? fieldTime(block.end), typeTime);
    const timesError = document.createElement("p");
    timesError.id = "w-times-error";
    timesError.className = "error times-error";
    timesError.setAttribute("role", "alert");
    if (this._showDim()) {
      field("w-dim", fill(text.weekDim, { day: name }), this._state.edited[day].dim ?? "", (value) => {
        // Empty for no dimming: the frame stores null
        this._setDay(day, { ...this._state.edited[day], dim: value || null });
        this._render({ keepFields: true });
      });
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.dataset.focusKey = "delete";
    remove.textContent = text.weekDelete;
    remove.addEventListener("click", () => this._remove(day, index));

    const copy = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = fill(text.weekCopy, { day: name });
    const days = document.createElement("div");
    days.className = "copy-days";
    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.dataset.focusKey = "copy";
    copyButton.textContent = text.weekCopyButton;
    copyButton.disabled = this._copyTo.length === 0;
    for (const target of DAYS.filter((d) => d !== day)) {
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.value = target;
      box.checked = this._copyTo.includes(target);
      box.dataset.focusKey = `copy-${target}`;
      box.addEventListener("change", () => {
        this._copyTo = box.checked
          ? [...this._copyTo, target]
          : this._copyTo.filter((d) => d !== target);
        copyButton.disabled = this._copyTo.length === 0;
      });
      const span = document.createElement("span");
      span.textContent = this._names[target].short;
      label.append(box, span);
      days.append(label);
    }
    copyButton.addEventListener("click", () => {
      if (this._copyTo.length === 0) {
        return;
      }
      const edited = copyDay(this._state.edited, day, this._copyTo);
      this._copyTo = [];
      this._change({ ...this._state, edited });
    });
    copy.append(legend, days, copyButton);
    panel.replaceChildren(title, fields, timesError, remove, copy);
  }

  /** The selected block's title, and the message at its time fields while they give no block. */
  _renderTimes() {
    const title = this._content.querySelector(".panel-title");
    if (!title) {
      return;
    }
    const { day, index } = this._selected;
    const block = parseWindow(this._state.edited[day].windows[index]);
    title.textContent = fill(this._text.weekBlock, {
      day: this._names[day].long,
      start: formatTime(block.start),
      end: formatTime(block.end),
    });
    const draft = this._draft();
    const error = this._content.querySelector(".times-error");
    error.hidden = !draft;
    error.textContent = draft ? this._text.weekProblemTimes : "";
  }

  /** Marks the panel's fields whose value a message is about, and points them to that message. */
  _renderFieldErrors(check) {
    if (!this._content.querySelector(".panel-title")) {
      return;
    }
    const { day } = this._selected;
    const problems = check.days[day] ?? [];
    const windows = problems.includes("format") || problems.includes("overlap");
    const times = this._draft() ? "w-times-error" : windows ? dayErrorId(day) : null;
    const errors = {
      "w-start": times,
      "w-end": times,
      "w-dim": problems.includes("dim") ? dayErrorId(day) : null,
    };
    for (const [id, error] of Object.entries(errors)) {
      const input = this._content.querySelector(`#${id}`);
      if (error) {
        input?.setAttribute("aria-invalid", "true");
        input?.setAttribute("aria-describedby", error);
      } else {
        input?.removeAttribute("aria-invalid");
        input?.removeAttribute("aria-describedby");
      }
    }
  }

  // -- Editing --------------------------------------------------------------------------------

  _select(day, index) {
    if (this._selected?.day !== day) {
      this._copyTo = [];
    }
    this._selected = { day, index };
    this._render();
  }

  /**
   * The block of `track` that a press belongs to, and what it does to it: the pressed one, or for a
   * finger the nearest one whose touch target it hits.
   */
  _pressedBlock(event, day, track) {
    const row = track.getBoundingClientRect();
    const x = event.clientX - row.left;
    const touch = event.pointerType !== "mouse";
    const own = event.target.closest(".block");
    let best = null;
    for (const button of own ? [own] : track.querySelectorAll(".block")) {
      const rect = button.getBoundingClientRect();
      const place = { left: rect.left - row.left, right: rect.right - row.left };
      const index = Number(button.dataset.index);
      const selected = this._selected?.day === day && this._selected.index === index;
      const mode = (at) => pressMode(at, place, row.width, { touch, selected });
      // The grips of the selected block stick out of it a little; a press there is one on its end
      const inside = Math.min(place.right, Math.max(place.left, x));
      const found = mode(x) ?? (own ? mode(inside) : null);
      const distance = Math.max(place.left - x, x - place.right, 0);
      if (found && (!best || distance < best.distance)) {
        best = { button, index, mode: found, distance, width: row.width };
      }
    }
    return best;
  }

  _pointerDown(event, day) {
    if (event.button !== 0) {
      return;
    }
    const pressed = this._pressedBlock(event, day, event.currentTarget);
    this._pressed = pressed !== null;
    if (!pressed) {
      return;
    }
    const { button: target, index, mode, width } = pressed;
    this._drag = {
      day,
      index,
      button: target,
      origin: parseWindow(this._state.edited[day].windows[index]),
      before: this._state.edited[day],
      moved: false,
      x: event.clientX,
      width,
      mode,
    };
    if (this._selected?.day !== day || this._selected.index !== index) {
      if (this._selected?.day !== day) {
        this._copyTo = [];
      }
      this._selected = { day, index };
      // Only the marks change, so the pressed element and its pointer capture stay
      for (const other of this._content.querySelectorAll(".block")) {
        const isSelected = other === target;
        other.classList.toggle("selected", isSelected);
        other.setAttribute("aria-pressed", String(isSelected));
      }
    }
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      // A pointer the browser no longer knows as active: the drag works within the block
    }
  }

  _pointerMove(event) {
    const drag = this._drag;
    if (!drag || drag.width === 0) {
      return;
    }
    if (Math.abs(event.clientX - drag.x) < DRAG_MIN) {
      // Back where it began: the times from before, which need not lie on a quarter hour
      if (drag.moved) {
        this._setDay(drag.day, drag.before);
        this._placeBlock(drag.button, drag.day, drag.origin);
      }
      return;
    }
    drag.moved = true;
    const delta = ((event.clientX - drag.x) / drag.width) * DAY_MINUTES;
    const day = this._state.edited[drag.day];
    const next =
      drag.mode === "move"
        ? moveBlock(day, drag.index, drag.origin, delta)
        : resizeBlock(day, drag.index, drag.origin, drag.mode, drag.origin[drag.mode] + delta);
    this._setDay(drag.day, next);
    this._placeBlock(drag.button, drag.day, parseWindow(next.windows[drag.index]));
  }

  /** The browser ends the pointer capture by itself. */
  _pointerUp() {
    if (!this._drag) {
      return;
    }
    this._drag = null;
    this._render();
  }

  /** The browser took the pointer, for example to scroll the dialog: the drag did not happen. */
  _pointerCancel() {
    if (!this._drag) {
      return;
    }
    if (this._drag.moved) {
      this._setDay(this._drag.day, this._drag.before);
    }
    this._drag = null;
    this._render();
  }

  /** A time field changed: both give a block, or both stay as typed with a message. */
  _typeTime(day, index, start, end) {
    const current = this._state.edited[day];
    const next = setBlockTimes(current, index, start, end);
    this._typed = next ? null : { day, index, window: current.windows[index], start, end };
    if (next) {
      this._setDay(day, next);
    }
    this._render({ keepFields: true });
  }

  _keyDown(event, day, index) {
    const action = keyAction(event);
    if (!action) {
      return;
    }
    event.preventDefault();
    if (action.kind === "delete") {
      this._remove(day, index);
    } else {
      this._setDay(day, applyKey(this._state.edited[day], index, action));
      this._render();
    }
  }

  _add(day, minute) {
    const added = addBlock(this._state.edited[day], minute);
    this._setDay(day, added.day);
    this._select(day, added.index);
  }

  _addAt(event, day) {
    const track = event.currentTarget;
    // A double tap beside a short block belongs to that block
    if (event.target !== track || this._pressed) {
      return;
    }
    const rect = track.getBoundingClientRect();
    this._add(day, ((event.clientX - rect.left) / rect.width) * DAY_MINUTES);
  }

  /** The focus goes to the day's "+": it would stay on the next block, or get lost with the button. */
  _remove(day, index) {
    this.shadowRoot.querySelector(`[data-focus-key="add-${day}"]`)?.focus();
    this._setDay(day, removeBlock(this._state.edited[day], index));
    this._selected = null;
    this._render();
  }

  async _save() {
    const dims = this._showDim();
    if (!canSave(this._state, dims) || this._draft()) {
      return;
    }
    this._saving = true;
    this._error = null;
    this._render();
    // Hidden dim times that lie in no block any more would be refused
    const week = dims ? this._state.edited : dropUnfitDims(this._state.edited);
    try {
      await this._hass.callService(
        "openframe",
        "set_display_schedule",
        { week },
        { device_id: this._deviceId },
      );
      // The subscription may have brought the saved week already
      this._state = saved({ ...this._state, edited: week });
    } catch (err) {
      // The integration's translated message, at the day the frame names; the edits stay
      this._error = { day: refusedDay(err), message: errorText(err, this._text) };
    }
    this._saving = false;
    this._render();
  }
}

if (!customElements.get("openframe-week-editor")) {
  customElements.define("openframe-week-editor", OpenframeWeekEditor);
}
