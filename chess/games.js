// Your games against the computer, kept on this device so you can look back at them.
// The last RECENT games stay by themselves; a game with a star stays until you take the star off.
// One game: { id, t (when, ms), l (computer level, or 'friend'), o (the friend's name), c (your side 'w' | 'b'), m ('e2e4 e7e5 ...'),
//   s (1 won, 0.5 draw, 0 lost, null not finished), k (1 = star), acc (accuracy in %, once analysed),
//   b (1 = your mistakes in it are already exercises, see practice.js), e (when it counted for your level: its id in the level's history) }
export const RECENT = 10;
// gamesAn2: the engine now keeps its whole example line; analyses from before (often a line of one move) are done again
const KEY = 'dddchess.games', KEY_AN = 'dddchess.gamesAn2';
try { localStorage.removeItem('dddchess.gamesAn'); } catch (e) {}
const AN_MAX = 60;   // analyses kept (about 5 kB each), so they can never fill the storage

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const readAn = () => { const x = read(KEY_AN, {}); return typeof x === 'object' && !Array.isArray(x) ? x : {}; };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };   // full, or a private window

const MOVES = /^[a-h][1-8][a-h][1-8][qrbn]?( [a-h][1-8][a-h][1-8][qrbn]?)*$/;
const valid = g => !!g && typeof g === 'object' && typeof g.id === 'string' && !!g.id && Number.isFinite(g.t) && (g.c === 'w' || g.c === 'b') &&
  typeof g.l === 'string' && typeof g.m === 'string' && MOVES.test(g.m) && [0, 0.5, 1, null].includes(g.s);

// all kept games, the newest first
export function list() {
  const a = read(KEY, []);
  return Array.isArray(a) ? a.filter(valid).sort((x, y) => y.t - x.t) : [];
}
export const find = id => list().find(g => g.id === id) || null;

// Add a game, or update it when it is already there. Only a new game pushes out an old one.
export function record({ id, t, l, c, m, s, o, e }) {
  let a = list();
  const old = a.find(g => g.id === id);
  const add = typeof o === 'string' && o ? { o } : {};
  if (typeof e === 'string' && e) add.e = e;
  if (old) {
    if (old.m !== m) { if (old.acc !== undefined) dropAnalysis([id]); delete old.acc; delete old.b; }
    Object.assign(old, { t, l, c, m, s }, add);
  } else {
    a = [{ id, t, l, c, m, s, ...add }, ...a].sort((x, y) => y.t - x.t);
    const out = a.filter((g, i) => i >= RECENT && !g.k && g.id !== id);
    if (out.length) { a = a.filter(g => !out.includes(g)); dropAnalysis(out.map(g => g.id)); }
  }
  return write(KEY, a);
}

// Which of these games count for your level: a Map of game id -> its entry in the level's history (hist, see rating.js).
// Games from before 'e' was kept are found by the same level, side and result at the same moment.
export function counted(a, hist) {
  const out = new Map(), used = new Set(), pairs = [];
  for (const g of a) { const h = g.e && hist.find(x => x.id === g.e); if (h && !used.has(h)) { out.set(g.id, h); used.add(h); } }
  for (const g of a) {
    if (g.e || g.l === 'friend' || g.s === null) continue;
    for (const h of hist) {
      const dt = Math.abs(h.t - g.t);
      if (!used.has(h) && h.l === g.l && h.c === g.c && h.s === g.s && dt < 6e4) pairs.push([dt, g.id, h]);
    }
  }
  for (const [, id, h] of pairs.sort((x, y) => x[0] - y[0])) if (!out.has(id) && !used.has(h)) { out.set(id, h); used.add(h); }
  return out;
}

// a star on or off; an older game without a star stays until the next new game
export function star(id, on) {
  const a = list(), g = a.find(x => x.id === id);
  if (!g) return false;
  if (on) g.k = 1; else delete g.k;
  return write(KEY, a);
}

// delete games for good, also the ones with a star. Returns false when that could not be kept.
export function remove(ids) {
  const a = list(), left = a.filter(g => !ids.includes(g.id));
  if (left.length === a.length) return true;
  if (!write(KEY, left)) return false;
  dropAnalysis(ids);
  return true;
}

// your mistakes in this game (with these moves) are now exercises
export function collected(id, m) {
  const a = list(), g = a.find(x => x.id === id);
  if (!g || g.m !== m) return false;
  g.b = 1;
  return write(KEY, a);
}

// ---------- what the engine found, so an analysis is there at once the next time ----------
// per game: [[score, mate, 'pv as uci moves'], ...], one for every position
function dropAnalysis(ids) {
  const an = readAn();
  let n = 0;
  for (const id of ids) if (an[id]) { delete an[id]; n++; }
  if (n) write(KEY_AN, an);
}
export function keepAnalysis(id, m, acc, evals) {
  const a = list(), g = a.find(x => x.id === id);
  if (!g || g.m !== m) return false;   // played on since then
  g.acc = acc;
  const an = readAn();
  delete an[id];                       // the newest analysis goes last
  an[id] = evals.map(e => [e.score, e.mate === undefined ? null : e.mate, (e.pv && e.pv.length ? e.pv : e.move ? [e.move] : []).join(' ')]);
  const ids = Object.keys(an);
  for (const old of ids.slice(0, Math.max(0, ids.length - AN_MAX))) delete an[old];
  write(KEY_AN, an);
  return write(KEY, a);
}
// the engine results of a game, or null when they are not (completely) there
export function analysisOf(id) {
  const g = find(id), e = readAn()[id];
  if (!g || g.acc === undefined || !Array.isArray(e) || e.length !== g.m.split(' ').length + 1) return null;
  if (!e.every(x => Array.isArray(x) && Number.isFinite(x[0]) && (x[1] === null || Number.isFinite(x[1])) && typeof x[2] === 'string')) return null;
  return e.map(x => { const pv = x[2] ? x[2].split(' ') : []; return { score: x[0], mate: x[1], move: pv[0] || null, pv }; });
}
