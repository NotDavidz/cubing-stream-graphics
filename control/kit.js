// Building blocks every tab of the control panel uses.
//
// The panel works on two conventions:
//   - an input with data-path="some.state.path" is saved when it changes
//   - a button (or select) with data-act="name" runs that action
// The helpers below produce that markup, so a tab is mostly a list of them.

import { store as sharedStore, getPath } from "../shared/store.js";
import { esc, puzzleName } from "../shared/ui.js";
import { PUZZLES } from "../shared/puzzles.js";
import { matchView, matchPath, twoMatchesOn } from "../shared/matches.js";

// ---------- Which match the panel is working on ----------
// With Settings > Two matches at once switched on, the header has a
// Match 1 / Match 2 switch. Every tab then reads and writes the chosen match
// without knowing it: S is that match's view of the state (shared/matches.js)
// and the store below saves "match.*" changes into that match. Each browser
// remembers its own choice, so two operators can run one match each.

const EDIT_KEY = "uwcc-edit-match";
let full = null;               // the whole state, as the server has it
let chosen = 1;
try { chosen = Number(localStorage.getItem(EDIT_KEY)) === 2 ? 2 : 1; } catch { /* private window */ }

export const twoMatches = () => twoMatchesOn(full);
let only = 0;                  // set while asMatch() runs
export const editingMatch = () => (twoMatches() ? (only || chosen) : 1);

// The latest state, as seen by the match being edited. Importers always see
// the current value.
export let S = null;
export function setState(next) { full = next; S = matchView(next, editingMatch()); }
export function setEditing(n) {
  chosen = Number(n) === 2 ? 2 : 1;
  try { localStorage.setItem(EDIT_KEY, String(chosen)); } catch { /* private window */ }
  if (full) setState(full);
}

// Draw or run something as match n, whatever the header switch says. Used
// where both matches are shown at once (the Versus controls, the bracket's
// Play buttons): markup made inside is wrapped in data-match="n", and
// control.js runs that markup's buttons and fields as match n again.
export function asMatch(n, fn) {
  const keep = [only, S];
  only = Number(n) === 2 ? 2 : 1;
  S = matchView(full, editingMatch());
  try { return fn(); } finally { [only, S] = keep; }
}
export const inMatch = (n, html) => `<div class="in-match" data-match="${n}">${html}</div>`;

// The store the tabs use: the same as shared/store.js, except that changes to
// the match, its cameras, round, puzzle and pick & ban go to the match being
// edited. rawStore saves paths exactly as given.
export const rawStore = sharedStore;
const forMatch = (ops) => ops.map((op) => ({ ...op, path: matchPath(op.path, editingMatch()) }));
export const store = {
  get state() { return sharedStore.state; },       // the whole state, never one match's view
  get online() { return sharedStore.online; },
  get status() { return sharedStore.status; },
  subscribe: (fn) => sharedStore.subscribe(fn),
  patch: (ops) => sharedStore.patch(forMatch(ops)),
  set: (path, value) => store.patch([{ path, value }]),
  replace: (next) => sharedStore.replace(next),
  reset: () => sharedStore.reset(),
};

// Tabs call redraw() after changing something that is not in the state
// (which scene's controls are open, for example).
let redrawFn = () => {};
export const redraw = () => redrawFn();
export function onRedraw(fn) { redrawFn = fn; }

// ---------- Markup ----------

export const val = (path) => getPath(S, path) ?? "";

export const field = (label, path, attrs = "") =>
  `<label>${label}<input data-path="${esc(path)}" value="${esc(val(path))}" ${attrs}></label>`;

export const number = (label, path, attrs = "") =>
  field(label, path, `type="number" data-type="number" min="0" ${attrs}`);

// options = [[value, text]]; "— choose —" is shown while nothing matches.
export function optionList(options, current) {
  current = String(current ?? "");
  const missing = options.some(([v]) => String(v) === current) ? "" : `<option value="" selected disabled>— choose —</option>`;
  return missing + options.map(([v, t]) =>
    `<option value="${esc(v)}" ${current === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("");
}

export const select = (label, path, options, attrs = "") =>
  `<label>${label}<select data-path="${esc(path)}" ${attrs}>${optionList(options, val(path))}</select></label>`;

// A select that runs an action instead of saving to a path.
export const picker = (label, act, arg, options, current) =>
  `<label>${label}<select data-act="${act}" data-arg="${esc(arg)}">${optionList(options, current)}</select></label>`;

export const btn = (text, act, arg = "", cls = "", attrs = "") =>
  `<button data-act="${act}" data-arg="${esc(arg)}" class="${cls}" ${attrs}>${text}</button>`;

// One-of-several switch that saves straight to a state path.
//   seg("Format", "bracket.format", [["single", "Single"], ["double", "Double"]])
export function seg(label, path, options, fallback) {
  const current = getPath(S, path) ?? fallback;
  return `<div class="switch"><span>${label}</span><div class="seg">${options.map(([v, t]) =>
    btn(esc(t), "set", `${path}=${JSON.stringify(v)}`, v === current ? "on" : "")).join("")}</div></div>`;
}

// The same look, for a switch that needs an action of its own.
export const segAct = (label, act, options, current) =>
  `<div class="switch"><span>${label}</span><div class="seg">${options.map(([v, t]) =>
    btn(esc(t), act, v, v === current ? "on" : "")).join("")}</div></div>`;

export const box = (title, body, cls = "") => `<section class="box ${cls}"><h2>${title}</h2>${body}</section>`;
export const row = (...parts) => `<div class="r">${parts.join("")}</div>`;
export const hint = (text) => `<p class="hint">${text}</p>`;

// A collapsible entry (one person, one team). Which ones are open is
// remembered here so they stay open while the panel redraws.
export const opened = new Set();
export const fold = (key, title, note, body) => `<details data-fold="${esc(key)}" ${opened.has(key) ? "open" : ""}>
    <summary><b>${esc(title)}</b><span>${esc(note)}</span></summary>${body}</details>`;

// ---------- Looking things up ----------

export const puzzleOptions = () => Object.keys(PUZZLES).map((id) => [id, puzzleName(id)]);
export const people = () => Object.entries(S.competitors || {});
export const teams = () => Object.entries(S.teams || {});
export const nameOf = (id) => S.teams?.[id]?.name || S.competitors?.[id]?.name || "—";
export const newId = (prefix) => prefix + Date.now().toString(36);

// Wipes both cameras' time and +2 / DNF, for a fresh match: a penalty from
// the last match must not still be on screen when the next one starts.
export const clearCameras = () => ["a", "b"].flatMap((slot) =>
  [{ path: `cameras.${slot}.time`, value: "" }, { path: `cameras.${slot}.status`, value: "none" }]);

// A match is team v team or player v player, never a mix (Settings > Match).
export const matchMode = () => S.match?.mode || (S.competitors?.[S.match?.a] ? "solo" : "team");
export const sideOptions = () => (matchMode() === "solo" ? people() : teams()).map(([id, x]) => [id, x.name]);

// The team or competitor with this exact name (brackets store names, not ids).
export function idByName(name) {
  const wanted = String(name || "").trim().toLowerCase();
  return [...teams(), ...people()].find(([, x]) => String(x.name).trim().toLowerCase() === wanted)?.[0] || "";
}
