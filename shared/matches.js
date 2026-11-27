// Two matches at once (Settings > Two matches at once).
//
// Match 1 lives where the one match always has: state.match, state.cameras,
// state.event.round / puzzle and state.pickban. Match 2 has its own copy of
// just those parts under state.second:
//
//   state.second = {
//     match:   { mode, a, b, scoreA, scoreB, bestOf, solves, ... },
//     cameras: { a: {...}, b: {...} },
//     event:   { round, puzzle },
//     pickban: { sequence, actions },      the puzzle pool stays shared
//   }
//
// matchView() hands match 2 out in the same shape as match 1, so every frame
// and every control works on either match without knowing which it is.
// With the setting off, it always returns match 1: nothing changes.

// The state paths that belong to one match. Everything else is shared.
const PER_MATCH = ["match", "cameras", "event.round", "event.puzzle", "pickban.actions", "pickban.sequence"];

export const twoMatchesOn = (state) => Boolean(state?.settings?.twoMatches);

// The state as seen by match n (1 or 2).
export function matchView(state, n) {
  if (!state || Number(n) !== 2 || !twoMatchesOn(state)) return state;
  const second = state.second || {};
  return {
    ...state,
    match: second.match || {},
    cameras: second.cameras || {},
    event: { ...state.event, ...second.event },
    pickban: { ...state.pickban, ...second.pickban },
  };
}

// Where a change to match n is saved: "match.scoreA" -> "second.match.scoreA".
export function matchPath(path, n) {
  if (Number(n) !== 2) return path;
  return PER_MATCH.some((key) => path === key || path.startsWith(`${key}.`)) ? `second.${path}` : path;
}

// A frame follows the match named in its link (?match=2), or match 1.
export const thisMatch = (state) => matchView(state, new URLSearchParams(location.search).get("match"));

// A fresh match 2, set up next to match 1 when the setting is first switched
// on: the next two teams (or players) not already playing in match 1.
export function newSecondMatch(state) {
  const first = state.match || {};
  const solo = first.mode === "solo";
  const pool = Object.keys((solo ? state.competitors : state.teams) || {});
  const free = pool.filter((id) => id !== first.a && id !== first.b);
  const [a = pool[0] || "", b = pool.find((id) => id !== a) || ""] = free;
  const camera = (who) => ({ competitor: solo ? who : "", status: "none", time: "" });
  return {
    match: { mode: solo ? "solo" : "team", a, b, scoreA: 0, scoreB: 0, bestOf: first.bestOf || 5,
             show: true, celebrate: true, solves: [] },
    cameras: { a: camera(a), b: camera(b) },
    event: { round: state.event?.round || "", puzzle: state.event?.puzzle || "333" },
    pickban: { actions: [] },
  };
}
