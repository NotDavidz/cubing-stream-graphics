// Pieces shared by the hollow (camera) frames.

import { esc, entity, avatar, puzzle, paint } from "./ui.js";
import { matchInfo, cameraSides } from "./match.js";
import { matchView } from "./matches.js";

// Everything the operator can flash on a camera. `tone` picks the look:
// "alert" = red glowing frame, "good" = bright yellow frame.
// Add a line here and it appears in the control panel automatically.
export const STATUSES = {
  none:  { label: "",     button: "Clear" },
  plus2: { label: "+2",   button: "+2",   tone: "alert" },
  dnf:   { label: "DNF",  button: "DNF",  tone: "alert" },
  dns:   { label: "DNS",  button: "DNS",  tone: "alert" },
  win:   { label: "WIN",  button: "Win",  tone: "good" },
  pb:    { label: "PB",   button: "PB",   tone: "good" },
};

// side: which side of the match this camera's solver is on ("a" or "b").
export function camInfo(state, slot) {
  const cam = state.cameras?.[slot] || {};
  const status = STATUSES[cam.status] || STATUSES.none;
  return { cam, status, who: entity(state, cam.competitor), side: cameraSides(state)[slot] };
}

// Class list for a .cam element. The colour follows the side, so a camera
// keeps its team's colour after "Swap sides".
export function camClass(state, slot) {
  const { status, side } = camInfo(state, slot);
  return `cam ${side} ${status.tone || ""}`;
}

export function burst(state, slot) {
  const { status } = camInfo(state, slot);
  return status.label ? `<div class="burst pop">${esc(status.label)}</div>` : "";
}

export function scoreBar(state) {
  const m = matchInfo(state), e = state.event || {};
  const show = m.showScore;
  // Once the match is won, the winner's half lights up and the other dims.
  // A +2 / DNF / DNS turns that side's half red the same way.
  const slots = cameraSides(state);
  const penalty = (side) => camInfo(state, slots[side]).status.tone === "alert";
  const team = (side) => `<div class="team ${side} ${m.cheer ? (m.cheer === side ? "won" : "lost") : ""} ${penalty(side) ? "penalty" : ""}">${
    avatar(m[side], 62)}<span data-fit="line">${esc(m[side].name)}</span></div>`;
  const num = (side, score) => (show
    ? `<div class="num ${side} ${m.cheer === side ? "won" : ""}" data-k="${side}" data-v="${score}">${score}</div>` : "<span></span>");
  return `
    ${team("a")}${num("a", m.scoreA)}
    <div class="mid">${puzzle(e.puzzle, 46)}<div><span data-fit="line">${esc(e.round || "")}</span><span data-fit="line">Best of ${m.bestOf}</span></div></div>
    ${num("b", m.scoreB)}${team("b")}`;
}

// The plate under one side of a score bar. It shows whichever camera has
// that side's solver (camera A for side A, unless sides were swapped). In a
// team match it names the solver; in a player match the bar already does,
// so it holds only the time and the status.
export function solverPlate(state, side, named) {
  const { cam, who, status } = camInfo(state, cameraSides(state)[side]);
  const showName = named && who.kind !== "none";
  const parts = [
    showName ? `<span class="nm">${esc(who.name)}</span>` : "",
    cam.time ? `<span class="time" data-k="time" data-v="${esc(cam.time)}">${esc(cam.time)}</span>` : "",
    status.label ? `<span class="st" data-k="st" data-v="${esc(status.label)}">${esc(status.label)}</span>` : "",
  ].join("");
  return parts ? `<div class="solver ${side} ${status.tone || ""} ${showName ? "named" : ""}">${parts}</div>` : "";
}

// Two matches at once: a score bar for each match, one on each half of the
// picture, with the solvers' plates under them. duoMarkup() is put on the
// page once; paintDuo() fills it in on every change.
export const duoMarkup = () => [1, 2].map((n) => `
  <div class="duo-half m${n} rise" ${n === 2 ? `style="animation-delay:.08s"` : ""}>
    <div class="strip"></div><div class="scorebar" id="duo-bar${n}"></div>
    <div class="under"><div id="duo-${n}a"></div><div id="duo-${n}b"></div></div>
  </div>`).join("");

export function paintDuo(full) {
  for (const n of [1, 2]) {
    const state = matchView(full, n);
    // In a team match the plates name the solvers, as on the score bug.
    const named = matchInfo(state).a.kind === "team" && full.program?.bugSolvers !== false;
    paint(`#duo-bar${n}`, scoreBar(state));
    paint(`#duo-${n}a`, solverPlate(state, "a", named));
    paint(`#duo-${n}b`, solverPlate(state, "b", named));
  }
}

// The patterned backdrop with rectangular holes cut out for the cameras.
// holes = [{ x, y, w, h }] in canvas pixels.
export function backdrop(holes) {
  const cut = holes.map((r) => `M${r.x} ${r.y}v${r.h}h${r.w}v${-r.h}z`).join("");
  return `<svg width="1920" height="1080" viewBox="0 0 1920 1080" style="position:absolute;left:0;top:0">
    <defs><pattern id="tri" width="170" height="270" patternUnits="userSpaceOnUse">
      <rect width="170" height="270" fill="#1b1b1b"/>
      <path d="M12 10h56l-28 50z M97 195h56l-28-50z" fill="#2a2a2a"/></pattern></defs>
    <path fill="url(#tri)" fill-rule="evenodd" d="M0 0h1920v1080H0z${cut}"/>
    <path d="M0 138v22L320 0h-44z" fill="#fae203"/><path d="M0 172v34L412 0h-68z" fill="#ecc13c"/>
    <g transform="translate(1500 870)"><path d="M420 38V4L8 210h68z" fill="#ecc13c"/><path d="M420 72V50L100 210h44z" fill="#eae6a3"/></g>
  </svg>`;
}
