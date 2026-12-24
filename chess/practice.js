// "Practise my blunders": the mistakes from your own games as exercises, kept on this device.
// You get the board back from just before the mistake and look for a better move. What you solve by yourself comes back
// after 1, 3 and 8 days and is then learned; with help (or a wrong move first) it comes back tomorrow and starts again.
// One exercise: { id (the position), g (game id), t (when that game was), l (computer level), c (your side), i (move number in the list, from 0),
//   f (position before the opponent's last move), o (that move, '' when there is none: then f is the position itself),
//   u (what you played), s (the same in English SAN), e0 / e1 (what the engine found before and after your move: [score, mate, 'pv']),
//   q ('b' blunder, 'm' mistake, 'i' a quick mate you missed), k (kind, see LEARN in coach.js, or ''), r (the coach's reasons),
//   b (box: how often solved by yourself in a row), d (when it comes back, ms), v (2: engine results with whole example lines) }
import { Position, START_FEN } from './rules.js';
import { LEARN, QUICK_MATE, judgeTry } from './coach.js?v=17';   // the same URL as in app.js

const KEY = 'dddchess.practice';
export const DAYS = [1, 3, 8];
const MAX = 120, PER_GAME = 8, QUIET_MATES = 2;
const DAY = 864e5;

const FEN = /^[pnbrqkPNBRQK1-8/]+ [wb] (-|[KQkq]{1,4}) (-|[a-h][36]) \d+ \d+$/, MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const okEval = e => Array.isArray(e) && Number.isFinite(e[0]) && (e[1] === null || Number.isFinite(e[1])) && typeof e[2] === 'string';
const valid = x => !!x && typeof x === 'object' && typeof x.id === 'string' && !!x.id && typeof x.g === 'string' && Number.isFinite(x.t) && (x.c === 'w' || x.c === 'b') &&
  FEN.test(x.f) && (x.o === '' || MOVE.test(x.o)) && MOVE.test(x.u) && typeof x.s === 'string' && okEval(x.e0) && okEval(x.e1) && Array.isArray(x.r) &&
  Number.isInteger(x.b) && x.b >= 0 && Number.isFinite(x.d);

export function list() {
  let a;
  try { a = JSON.parse(localStorage.getItem(KEY)); } catch (e) { a = null; }
  return Array.isArray(a) ? a.filter(valid) : [];
}
function write(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; } }   // full, or a private window

const learned = x => x.b > DAYS.length;
// (a date far ahead comes from a clock that was wrong: then it is simply ready)
const isDue = (x, now) => !learned(x) && (x.d <= now || x.d > now + 30 * DAY);
const dayFrom = (now, n) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };   // the start of that day
const packEval = e => [e.score, e.mate === undefined ? null : e.mate, (e.pv && e.pv.length ? e.pv : e.move ? [e.move] : []).join(' ')];
const unpackEval = e => { const pv = e[2] ? e[2].split(' ') : []; return { score: e[0], mate: e[1], move: pv[0] || null, pv }; };

// Does this mistake also work as an exercise? Not when it was only wrong because of the moves before it (the same position for the
// third time is a draw; the exercise starts from the position alone), or when the move itself would be good enough.
function works(p, evals, pos) {
  if (pos[p.i + 1].status().kind === 'repetition') return false;
  const fen = pos[p.i].fen();
  return judgeTry({ fen, prev: p.i ? pos[p.i - 1].fen() : null, move: p.uci, e0: evals[p.i], e1: evals[p.i + 1], st: pos[p.i + 1].status() }).verdict !== 'good';
}
// the mistakes of a game that are worth practising: blunders, mistakes with a clear reason, and a quick mate you missed. pos[i]: the position after i moves.
function pick(A, evals, pos) {
  let out = [], quiet = [];
  for (const p of A.plies) {
    if (!p.mine || !p.best || p.best === p.uci) continue;
    const clear = !!p.learn && p.learn !== 'earlyQueen', mate = evals[p.i].mate;
    if (p.cat === 'blunder') out.push({ p, q: 'b', w: 2 + p.drop });
    else if (p.cat === 'mistake' && clear) out.push({ p, q: 'm', w: 1 + p.drop });
    else if ((p.learn === 'missedMate' || p.learn === 'missedBackrank') && mate > 0 && mate <= QUICK_MATE) quiet.push({ p, q: 'i', w: 1 + 0.1 / mate });
  }
  // far ahead you can miss a mate many moves in a row: only the quickest ones
  out = out.filter(x => works(x.p, evals, pos)); quiet = quiet.filter(x => works(x.p, evals, pos));
  quiet = quiet.sort((a, b) => b.w - a.w || a.p.i - b.p.i).slice(0, QUIET_MATES);
  return out.concat(quiet).sort((a, b) => b.w - a.w).slice(0, PER_GAME).sort((a, b) => a.p.i - b.p.i);
}

// Add the mistakes of an analysed game (g: a game from games.js, A: analyseGame, evals: the engine results). Returns how many are new, or -1 when they could not be kept.
export function collect(g, A, evals) {
  const a = list(), byId = new Map(a.map(x => [x.id, x]));
  const pos = [new Position(START_FEN)], moves = g.m.split(' ');
  for (const u of moves) { const p = pos[pos.length - 1].clone(); p.make(p.parse(u)); pos.push(p); }
  let n = 0;
  for (const { p, q } of pick(A, evals, pos)) {
    const id = pos[p.i].fen().split(' ').slice(0, 4).join(' '), old = byId.get(id);
    if (old && (old.g === g.id || old.t >= g.t)) continue;   // known already
    const x = {
      id, g: g.id, t: g.t, l: g.l, c: g.c, i: p.i, f: pos[Math.max(0, p.i - 1)].fen(), o: p.i ? moves[p.i - 1] : '',
      u: p.uci, s: p.san, e0: packEval(evals[p.i]), e1: packEval(evals[p.i + 1]), q, k: LEARN[p.learn] ? p.learn : '', r: p.reasons, b: 0, d: 0, v: 2,
    };
    if (old) a.splice(a.indexOf(old), 1);   // the same mistake in a new game: start again
    a.push(x); byId.set(id, x); n++;
  }
  // too many: first the learned ones go, then the oldest
  while (a.length > MAX) { const old = a.reduce((x, y) => (learned(y) !== learned(x) ? (learned(y) ? y : x) : y.t < x.t ? y : x)); a.splice(a.indexOf(old), 1); }
  return !n || write(a) ? n : -1;
}

// how many are ready now, come back later, or are learned; next: when the next one comes back (days from today)
export function counts(now = Date.now()) {
  const a = list(), due = a.filter(x => isDue(x, now)).length, done = a.filter(learned).length;
  const later = a.filter(x => !learned(x) && !isDue(x, now)).map(x => x.d);
  return { due, later: later.length, learned: done, next: later.length ? Math.max(1, Math.round((Math.min(...later) - dayFrom(now, 0)) / DAY)) : 0 };
}
// the next exercises: first what comes back today, then new ones from your latest game. extra: also what is not ready yet.
export function next(n, { extra = false, not = [], now = Date.now() } = {}) {
  const a = list().filter(x => (extra ? !isDue(x, now) : isDue(x, now)) && !not.includes(x.id));
  const isNew = x => x.d === 0;
  a.sort((x, y) => (extra ? learned(x) - learned(y) || x.d - y.d : isNew(x) - isNew(y) || x.d - y.d) || y.t - x.t || x.i - y.i);
  return a.slice(0, n).map(x => x.id);
}
export const ofGame = gid => list().filter(x => x.g === gid).sort((x, y) => x.i - y.i).map(x => x.id);
// what kind of mistakes you make most: [[kind, how many], ...]
export function kinds() {
  const n = new Map();
  for (const x of list()) if (x.k) n.set(x.k, (n.get(x.k) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]);
}

// an exercise ready to play: { ...x, fen (the position to solve), prev (the position before the opponent's last move, or null), e0, e1 }. null when it doesn't fit.
export function open(id) {
  const x = list().find(y => y.id === id);
  if (!x) return null;
  try {
    const p = new Position(x.f);
    if (x.o) { const m = p.parse(x.o); if (!m || !p.make(m)) return null; }
    const e0 = unpackEval(x.e0), e1 = unpackEval(x.e1);
    if ((p.turn === 0 ? 'w' : 'b') !== x.c || !p.parse(x.u) || !e0.move || !p.parse(e0.move)) return null;
    return { ...x, fen: p.fen(), prev: x.o ? x.f : null, e0, e1 };
  } catch (e) { return null; }
}

// newer engine results for an exercise (older ones often had an example line of one move)
export function refresh(id, e0, e1) {
  const a = list(), x = a.find(y => y.id === id);
  if (!x) return false;
  x.e0 = packEval(e0);
  if (e1) x.e1 = packEval(e1);
  x.v = 2;   // done: not again, also when the new line is short (a move that ends the game)
  return write(a);
}

export function drop(id) { write(list().filter(x => x.id !== id)); }
// the exercises that came from games you delete
export function dropGames(gids) {
  const a = list(), left = a.filter(x => !gids.includes(x.g));
  return left.length === a.length || write(left);
}

// Solved (own: by yourself, without help or a wrong move) or not. Returns when it comes back: days from today, 0 = learned, null = no change.
export function grade(id, own, now = Date.now()) {
  const a = list(), x = a.find(y => y.id === id);
  if (!x) return null;
  let days = null;
  if (!own) { days = 1; x.b = 0; }
  else if (!isDue(x, now)) return null;   // extra practice: the plan stays as it was
  else { days = x.b < DAYS.length ? DAYS[x.b] : 0; x.b++; }
  x.d = days ? dayFrom(now, days) : now;
  write(a);
  return days;
}
