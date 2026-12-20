// The player's level: an Elo-style rating from games against the computer (an estimate, like on chess sites; not an official FIDE rating).
// Each computer level has a fixed rating (measured by letting the levels play each other, see LEVELS in lessons.js).
// Only free games without hint, undo or a peek at the analysis count.

export const START = 400;      // the rating before the first game
export const FLOOR = 100;
export const KEEP = 300;       // games kept in the history

// chance to score against an opponent (0..1)
export const expected = (r, opp) => 1 / (1 + Math.pow(10, (opp - r) / 400));

// big steps while the rating is still new, smaller once it has settled
export const kFactor = n => (n < 5 ? 60 : n < 15 ? 40 : 24);

/**
 * Add one game. state: { r, n, hist } (or empty); opp: the computer's rating; score: 1 win, 0.5 draw, 0 loss.
 * extra: what to remember with the game ({ l: level, c: colour }). Returns { r0, r1, d } and updates state.
 */
export function addGame(state, opp, score, extra = {}) {
  const r0 = typeof state.r === 'number' ? state.r : START;
  const n = state.n || 0;
  const r1 = Math.max(FLOOR, Math.round(r0 + kFactor(n) * (score - expected(r0, opp))));
  state.r = r1; state.n = n + 1;
  state.hist = (state.hist || []).concat([{ r: r1, d: r1 - r0, s: score, o: opp, t: Date.now(), ...extra }]).slice(-KEEP);
  return { r0, r1, d: r1 - r0 };
}

// the level that suits a rating best: the strongest one you can be expected to beat about 3 times out of 10
export function suggest(r, levels) {
  const list = Object.entries(levels).sort((a, b) => a[1].rating - b[1].rating);
  let best = list[0][0];
  for (const [k, L] of list) if (L.rating <= r + 150) best = k;
  return best;
}

export const signed = d => (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d);
