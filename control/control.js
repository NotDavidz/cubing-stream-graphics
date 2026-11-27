// Operator control panel: the wiring.
//
// Each tab lives in its own file under tabs/ and exports
//   { id, title, render(), actions, top()?, preview()? }
// render() returns the HTML of the tab; actions are the functions its
// buttons run (data-act="name"). To add a tab, write the file and add it to
// TABS below. The markup helpers are in kit.js.

import { matchView } from "../shared/matches.js";
import { esc } from "../shared/ui.js";
import { S, setState, onRedraw, opened, store, btn, twoMatches, editingMatch, setEditing, asMatch } from "./kit.js";
import live from "./tabs/live.js";
import bracket from "./tabs/bracket.js";
import people from "./tabs/people.js";
import settings from "./tabs/settings.js";
import links from "./tabs/links.js";

const TABS = [live, bracket, people, settings, links];

const ACTIONS = {
  // data-arg='some.path=<json>' saves that value. Used by every switch.
  set(arg) {
    const at = arg.indexOf("=");
    store.set(arg.slice(0, at), JSON.parse(arg.slice(at + 1)));
  },
  // The Match 1 / Match 2 switch in the header.
  editMatch(n) {
    setEditing(n);
    render();
  },
};
for (const tab of TABS) {
  for (const [name, fn] of Object.entries(tab.actions || {})) {
    if (ACTIONS[name]) console.warn(`Two tabs define the action "${name}"; the one in "${tab.id}" wins.`);
    ACTIONS[name] = fn;
  }
}

const $ = (sel) => document.querySelector(sel);
const app = $("#app"), top = $("#top"), onair = $("#onair");
const frame = $("#preview iframe");
let tabId = location.hash.slice(1) || TABS[0].id;

// ---------- Saving and actions ----------

function readInput(el) {
  if (el.type === "checkbox") return el.checked;
  if (el.dataset.type === "number") return Number(el.value) || 0;
  if (el.dataset.type === "lines") return el.value.split("\n").map((s) => s.trim()).filter(Boolean);
  if (el.dataset.type === "csv") return el.value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return el.value;
}

// Inside a data-match="n" block (both matches shown at once) a button or
// field works on match n, whatever the header switch says.
const inMatchOf = (el, fn) => {
  const n = el.closest("[data-match]")?.dataset.match;
  return n ? asMatch(n, fn) : fn();
};
const run = (el) => inMatchOf(el, () => ACTIONS[el.dataset.act]?.(el.dataset.arg, el));

// Click feedback. A click usually redraws the panel, which replaces the very
// button that was pressed, so the flash is put on the pressed button now and
// again on its replacement after the redraw.
const selectorFor = (el) => {
  const n = el.closest("[data-match]")?.dataset.match;
  return `${n ? `[data-match="${n}"] ` : ""}button[data-act="${el.dataset.act}"][data-arg="${CSS.escape(el.dataset.arg || "")}"]`;
};
let flashed = null;                  // { selector, until }
function flash(el) {
  if (!el) return;
  el.classList.remove("hit");
  void el.offsetWidth;               // restart the animation if it is already running
  el.classList.add("hit");
}

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.act) return run(el);
  if (el.dataset.path) inMatchOf(el, () => store.set(el.dataset.path, readInput(el)));
});

document.addEventListener("click", (e) => {
  const tab = e.target.closest("button[data-tab]");
  if (tab) { tabId = tab.dataset.tab; location.hash = tabId; return render(); }
  const el = e.target.closest("button[data-act]");
  if (!el) return;
  flashed = { selector: selectorFor(el), until: Date.now() + 450 };
  flash(el);
  run(el);
});

// Back / forward, or a link to another tab of the panel.
addEventListener("hashchange", () => {
  const id = location.hash.slice(1);
  if (id && id !== tabId) { tabId = id; render(); }
});

// Enter in a text field saves it straight away.
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches("input[data-path]")) e.target.blur();
});

// <details> does not bubble its toggle event, so listen on the way down.
app.addEventListener("toggle", (e) => {
  const key = e.target.dataset?.fold;
  if (key) opened[e.target.open ? "add" : "delete"](key);
}, true);

// ---------- Drawing ----------

// Redraw the tab, keeping the cursor where it was if a field is being edited.
function render() {
  if (!S) return;
  const tab = TABS.find((t) => t.id === tabId) || TABS[0];
  tabId = tab.id;

  const active = document.activeElement;
  const key = active?.dataset?.path;
  const keepIn = active?.closest?.("[data-match]")?.dataset.match;
  const keep = key && { value: active.value, start: active.selectionStart, end: active.selectionEnd };
  const button = active?.tagName === "BUTTON" && active.dataset.act ? selectorFor(active) : "";
  // Replacing the contents must not move the page: the scroll position is put
  // back afterwards, and focus is returned without scrolling to it.
  const scroll = { left: scrollX, top: scrollY };

  $("#tabs").innerHTML = TABS.map((t) =>
    `<button data-tab="${t.id}" class="${t.id === tabId ? "on" : ""}">${t.title}</button>`).join("");
  const lost = store.online && store.status === "lost";
  $("#conn").textContent = lost ? "Connection lost: changes are not reaching the screens"
    : store.online ? "Connected" : "No server: this browser only";
  $("#conn").classList.toggle("off", lost || !store.online);

  put($("#matchsel"), matchSwitch());
  $("#matchsel").hidden = !twoMatches();
  document.body.classList.toggle("match2", editingMatch() === 2);

  onair.hidden = !tab.top;
  put(top, tab.top?.() || "");
  put(app, tab.render());
  showPreview(tab.preview?.());

  if (keep) {
    const el = document.querySelector(`${keepIn ? `[data-match="${keepIn}"] ` : ""}[data-path="${CSS.escape(key)}"]`);
    if (el && el.type !== "checkbox") {
      el.focus({ preventScroll: true });
      if (el.tagName !== "SELECT") {
        el.value = keep.value;
        try { el.setSelectionRange(keep.start, keep.end); } catch { /* number inputs */ }
      }
    }
  }
  if (button) document.querySelector(button)?.focus({ preventScroll: true });
  scrollTo(scroll);
  if (flashed && Date.now() < flashed.until) {
    const el = document.querySelector(flashed.selector);
    if (el && !el.classList.contains("hit")) flash(el);
  }
}

// Match 1 / Match 2, named by who is playing in each.
function matchSwitch() {
  if (!twoMatches()) return "";
  const full = store.state;
  const short = (id) => full.teams?.[id]?.tag || full.teams?.[id]?.name || full.competitors?.[id]?.name || "?";
  return `<span>Controls for</span>${[1, 2].map((n) => {
    const m = matchView(full, n).match || {};
    return btn(`Match ${n} <small>${esc(short(m.a))} v ${esc(short(m.b))}</small>`, "editMatch", n, editingMatch() === n ? "on" : "");
  }).join("")}`;
}

// Replace an element's contents only if they changed. Every change is drawn
// twice (once at the click, once when the server confirms it); the second
// time nothing differs, so the buttons stay put and their flash is not cut off.
function put(el, html) {
  if (el.__html === html) return;
  el.__html = html;
  el.innerHTML = html;
}

// The preview is a real frame, so it is only reloaded when it has to show
// something else. Leaving the tab unloads it.
function showPreview(view) {
  const url = view ? new URL(view.src, location.href) : null;
  // Preview the match being run; a page that shows both matches shows both.
  if (url && editingMatch() === 2 && !view.bothMatches) url.searchParams.set("match", "2");
  const src = url ? url.href : "about:blank";
  if (frame.dataset.src !== src) {
    frame.dataset.src = src;
    frame.src = src;
  }
  $("#preview").classList.toggle("live", Boolean(view?.live));
  $("#preview .cap").textContent = view?.caption || "";
}

// Drawn on the next tick so that, when you Tab out of a field, the focus has
// already landed on the next field and can be kept there.
let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  setTimeout(() => { queued = false; render(); }, 0);
}

onRedraw(schedule);
store.subscribe((state) => { setState(state); schedule(); });
