// Your games against the computer, kept on this device so you can look back at them.
// The last RECENT games stay by themselves; a game with a star stays until you take the star off.
// One game: { id (for a game against a friend see friendId), t (when, ms), l (computer level, or 'friend'), o (the friend's name), c (your side 'w' | 'b'), m ('e2e4 e7e5 ...'),
//   s (1 won, 0.5 draw, 0 lost, null not finished), k (1 = star), acc (accuracy in %, once analysed),
//   b (1 = your mistakes in it are already exercises, see practice.js), e (when it counted for your level: its id in the level's history),
//   w (help that made it not count: 'H' hint, 'U' undo, 'L' look ahead, 'A' analysis), bl (your blunders, once analysed) }
export const RECENT = 10;
// gamesAn2: the engine now keeps its whole example line; analyses from before (often a line of one move) are done again
const KEY = 'dddchess.games', KEY_AN = 'dddchess.gamesAn2';
try { localStorage.removeItem('dddchess.gamesAn'); } catch (e) {}
// per finished, analysed game how many blunders you made: this stays when the game itself has gone from the list
const KEY_PR = 'dddchess.progress', PR_MAX = 200, PR_MOVES = 5;   // games with fewer of your own moves say nothing
const KEY_GONE = 'dddchess.gone';   // games against a friend that you deleted ({ id, m }): the room still knows them, but they stay away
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
export function record({ id, t, l, c, m, s, o, e, w }) {
  let a = list();
  if (gone().some(x => x.id === id)) return true;
  const old = a.find(g => g.id === id);
  const add = typeof o === 'string' && o ? { o } : {};
  if (typeof e === 'string' && e) add.e = e;
  if (typeof w === 'string' && w) add.w = w; else if (old) delete old.w;
  if (old) {
    if (old.m !== m) { if (old.acc !== undefined) dropAnalysis([id]); delete old.acc; delete old.b; delete old.bl; dropProgress([id]); }
    Object.assign(old, { t, l, c, m, s }, add);
  } else {
    a = [{ id, t, l, c, m, s, ...add }, ...a].sort((x, y) => y.t - x.t);
    const out = a.filter((g, i) => i >= RECENT && !g.k && g.id !== id);
    if (out.length) { keepProgress(out); a = a.filter(g => !out.includes(g)); dropAnalysis(out.map(g => g.id)); }
  }
  return write(KEY, a);
}

// Which of these games count for your level: a Map of game id -> its entry in the level's history (hist, see rating.js).
// Games from before 'e' was kept are found by the same level, side and result at the same moment. After that the games you took back
// after the end and played on: these counted with the first result, and ended again too soon after that to be a new game.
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
  const take = L => { for (const [, id, h] of L.sort((x, y) => x[0] - y[0])) if (!out.has(id) && !used.has(h)) { out.set(id, h); used.add(h); } };
  take(pairs);
  const on = [];
  for (const g of a) {
    if (g.e || g.w || g.l === 'friend' || g.s === null || out.has(g.id)) continue;   // (w: a newer game that did not count)
    for (const h of hist) if (!used.has(h) && h.l === g.l && h.c === g.c && g.t >= h.t && g.t - h.t < Math.min(6e5, own(g) * 2000)) on.push([g.t - h.t, g.id, h]);
  }
  take(on);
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
  dropAnalysis(ids); dropProgress(ids);
  const fr = a.filter(g => ids.includes(g.id) && g.l === 'friend').map(g => ({ id: g.id, m: g.m }));
  if (fr.length) write(KEY_GONE, [...gone(), ...fr].slice(-50));
  return true;
}
const gone = () => { const a = read(KEY_GONE, []); return Array.isArray(a) ? a.filter(x => x && typeof x.id === 'string' && typeof x.m === 'string') : []; };

// The id of a game against a friend, the same one each time you come back to the room: 'fr.<room>.<round>'. A room that was not used
// for a day starts again at round 1: another game then gets '.2', '.3' ... behind it. Only the newest number can still be this game.
// c: your side, m: the moves so far ('' at the start)
const ROOM_DAY = 24 * 3600e3;
export function friendId(code, round, c, m, now = Date.now()) {
  const a = list(), del = gone(), recent = g => Math.abs(now - g.t) < ROOM_DAY, base = `fr.${code}.${round}`;
  const nr = id => (id === base ? 1 : id.startsWith(base + '.') ? +id.slice(base.length + 1) || 0 : 0);
  const top = Math.max(0, ...[...a, ...del].map(x => nr(x.id)));
  if (!top) {   // maybe a game from before these ids
    const old = m && (a.find(x => x.l === 'friend' && !x.id.startsWith('fr.') && x.c === c && x.m === m && recent(x)) || del.find(x => !x.id.startsWith('fr.') && x.m === m));
    return old ? old.id : base;
  }
  const id = top > 1 ? `${base}.${top}` : base, g = a.find(x => x.id === id), d = del.find(x => x.id === id);
  const same = d ? m.startsWith(d.m) : g ? g.m === m || (g.s === null && (recent(g) || (!!m && m.startsWith(g.m)))) : false;
  return same ? id : `${base}.${top + 1}`;
}

// ---------- your progress: blunders per game ----------
const own = g => { const n = g.m.split(' ').length; return g.c === 'w' ? Math.ceil(n / 2) : Math.floor(n / 2); };
const readPr = () => { const a = read(KEY_PR, []); return Array.isArray(a) ? a.filter(x => x && typeof x.id === 'string' && Number.isFinite(x.t) && Number.isInteger(x.bl) && x.bl >= 0) : []; };
function keepProgress(L) {
  const a = readPr(), has = new Set(a.map(x => x.id));
  const add = L.filter(g => Number.isInteger(g.bl) && g.s !== null && !has.has(g.id) && own(g) >= PR_MOVES)
    .map(g => ({ id: g.id, t: g.t, l: g.l, c: g.c, s: g.s, bl: g.bl, acc: g.acc, ...(g.o ? { o: g.o } : {}) }));
  if (!add.length) return a;
  const all = a.concat(add).sort((x, y) => x.t - y.t).slice(-PR_MAX);
  write(KEY_PR, all);
  return all;
}
function dropProgress(ids) { const a = readPr(), left = a.filter(x => !ids.includes(x.id)); if (left.length !== a.length) write(KEY_PR, left); }
// the finished, analysed games, the oldest first: [{ id, t, l, c, s, o, bl, acc }, ...]
export const progress = () => keepProgress(list()).slice().sort((x, y) => x.t - y.t);
// the analysis of this game (with these moves) found bl blunders
export function blunders(id, m, bl) {
  const a = list(), g = a.find(x => x.id === id);
  if (!g || g.m !== m) return false;
  if (g.bl !== bl) { g.bl = bl; if (!write(KEY, a)) return false; dropProgress([id]); }
  keepProgress([g]);
  return true;
}
// Fewer blunders lately? The last k games (at most 5) against the k before them: { k, a (now), b (before) }, null with too few games.
export function trend(P) {
  const k = Math.min(5, Math.floor(P.length / 2));
  if (k < 2) return null;
  const avg = L => Math.round(10 * L.reduce((s, x) => s + x.bl, 0) / L.length) / 10;
  return { k, a: avg(P.slice(-k)), b: avg(P.slice(-2 * k, -k)) };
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
