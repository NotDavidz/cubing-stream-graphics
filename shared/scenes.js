// The list of frames. This is the one place a frame is registered: the
// Program source, the frame list page, the control panel's "On screen now"
// buttons and its link list are all built from it.
//
// To add a frame: create frames/<id>.html and add a line here. To give it
// its own controls on the Live tab, add an entry to PANELS in
// control/tabs/live.js.
//
//   kind      "solid" stands on its own, "hollow" goes over camera footage
//   note      one line shown next to the link
//   variants  extra ready-made links: [query string, name]
//   perMatch  it shows one match: ?match=2 shows the second one
//   both      with two matches at once, it shows both (unless ?match= names one)
//   needs     a setting that must be on for it to be offered

export const SCENES = [
  { id: "intermission", name: "Intermission", kind: "solid", note: "Starting soon, be right back, countdown", perMatch: true, both: true },
  { id: "versus", name: "Versus", kind: "solid", note: "Two sides and the match score. With two matches at once, both matchups", perMatch: true, both: true },
  { id: "pickban", name: "Pick & ban", kind: "solid", note: "Puzzle pool with bans, picks and the decider", perMatch: true },
  { id: "bracket", name: "Bracket", kind: "solid", note: "Single elimination, double elimination or Swiss" },
  { id: "competitor", name: "Competitor", kind: "solid", note: "One person. Add ?id=c1 to pin one person" },
  { id: "team", name: "Team", kind: "solid", note: "One team and its members. Add ?id=t1 to pin one team" },
  { id: "victory", name: "Champion", kind: "solid", note: "The team or person who won the event", perMatch: true },
  { id: "cam-versus", name: "Two cameras", kind: "hollow", note: "Head to head: two camera windows and the score bar", perMatch: true },
  { id: "cam-solo", name: "One camera", kind: "hollow", note: "Thin frame around one camera", perMatch: true,
    variants: [["?slot=a", "Camera A, pinned"], ["?slot=b", "Camera B, pinned"]] },
  { id: "scorebug", name: "Score bug", kind: "hollow", note: "Score bar only. With two matches at once, a bar for each", perMatch: true, both: true,
    variants: [["?pos=bottom", "Score bug, pinned to the bottom"]] },
  { id: "dual", name: "Two matches", kind: "hollow", note: "Split screen: a score bar for each of two matches", needs: "twoMatches", both: true },
];

// The scenes on offer with these settings.
export const scenesFor = (state) => SCENES.filter((s) => !s.needs || state?.settings?.[s.needs]);

export const DEFAULT_SCENE = "intermission";

export function sceneById(id) {
  return SCENES.find((s) => s.id === id) || SCENES.find((s) => s.id === DEFAULT_SCENE);
}
