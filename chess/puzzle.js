// The daily puzzle and "More puzzles": which puzzle, your streak of days and your puzzle level (on this device).
import { PUZZLES } from './puzzles.js?v=15';

const KEY = 'dddchess.pz';
const DAY0 = Date.UTC(2026, 11, 22);   // day 0 of the daily puzzle
export const LEVEL = { easy: [0, 950], medium: [950, 1450], hard: [1450, 9999] };
export const START_RATING = 800;

// seen: ids of puzzles done (or tried); tried: the day of a daily puzzle you made a mistake in (that first try counts)
const blank = () => ({ streak: 0, best: 0, last: '', days: {}, r: START_RATING, n: 0, ok: 0, seen: [], tried: '' });
export function data() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d && typeof d === 'object' ? { ...blank(), ...d } : blank(); } catch (e) { return blank(); }
}
function save(d) {
  // keep it small: the last 400 puzzles seen and the last 400 days (a streak counts from the days)
  d.seen = d.seen.slice(-400);
  const keys = Object.keys(d.days).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 400))) delete d.days[k];
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
}

// days in your own time zone, as 'YYYY-MM-DD'
export function dayKey(t = Date.now()) { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const dayNum = key => { const [y, m, d] = key.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - DAY0) / 864e5); };
const keyOf = n => { const d = new Date(DAY0 + n * 864e5); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; };

const idOf = i => (PUZZLES[i] && (PUZZLES[i][4] || 'n' + i));
export const get = i => { const p = PUZZLES[i]; return p && { i, id: idOf(i), fen: p[0], line: p[1].split(' '), theme: p[2], r: p[3] }; };
export const count = () => PUZZLES.length;
export const levelOf = r => (r < LEVEL.easy[1] ? 'easy' : r < LEVEL.medium[1] ? 'medium' : 'hard');

// the puzzle of a day: easier at the start of the week, harder at the weekend; the same for everyone
const byLevel = {};
for (const k of Object.keys(LEVEL)) byLevel[k] = PUZZLES.map((p, i) => i).filter(i => levelOf(PUZZLES[i][3]) === k);
export function dailyIndex(key = dayKey()) {
  const n = dayNum(key), wd = new Date(DAY0 + n * 864e5).getUTCDay();   // 0 = Sunday
  const lv = wd === 1 || wd === 2 ? 'easy' : wd === 0 || wd === 6 ? 'hard' : 'medium';
  const list = byLevel[lv].length ? byLevel[lv] : PUZZLES.map((p, i) => i);
  // count the days of this level since day 0, so every day of a level gets the next puzzle of that level
  let k = 0;
  const weeks = Math.floor(n / 7), per = lv === 'medium' ? 3 : 2;
  k = weeks * per;
  for (let j = n - (n % 7 + 7) % 7; j < n; j++) {
    const w = new Date(DAY0 + j * 864e5).getUTCDay();
    if ((w === 1 || w === 2 ? 'easy' : w === 0 || w === 6 ? 'hard' : 'medium') === lv) k++;
  }
  // the k-th day of this level gets the k-th puzzle of the level; new puzzles go at the end of the list, so earlier days keep theirs
  return list[k >= 0 && k < list.length ? k : ((k % list.length) + list.length) % list.length];
}

// your streak: days in a row with the daily puzzle solved (yesterday counts until today is over)
export function streak(d = data(), today = dayKey()) {
  const n = dayNum(today);
  if (d.last !== today && d.last !== keyOf(n - 1)) return 0;
  return d.streak;
}
export const solvedToday = (d = data(), today = dayKey()) => (d.days[today] || 0) > 0;
export const shownToday = (d = data(), today = dayKey()) => d.days[today] === -1;
// is this try the first one (it changes your puzzle level)? daily: not done and not tried today
export function firstTry(i, daily, day = dayKey(), d = data()) { return daily ? !d.days[day] && d.tried !== day : !d.seen.includes(idOf(i)); }
// the last 7 days: 0 nothing, 1 solved, 2 solved by yourself (no mistake, no hint)
export function week(d = data(), today = dayKey()) {
  const n = dayNum(today), out = [];
  for (let j = n - 6; j <= n; j++) out.push({ key: keyOf(j), wd: new Date(DAY0 + j * 864e5).getUTCDay(), v: d.days[keyOf(j)] || 0 });
  return out;
}

// a puzzle is done. daily: counts for the streak (if not with the solution shown). clean: no mistake and no hint.
// Returns what changed, for the text after the puzzle.
export function done(i, { daily = false, clean = false, shown = false, first = true, day = dayKey() } = {}) {
  const d = data(), today = day;
  const out = { before: d.r, after: d.r, streak: streak(d, today), newBest: false, counted: false };
  if (first) {
    // your puzzle level: like a rating, against the rating of the puzzle
    const p = PUZZLES[i], exp = 1 / (1 + Math.pow(10, (p[3] - d.r) / 400));
    const k = d.n < 10 ? 60 : d.n < 30 ? 36 : 24;
    d.r = Math.max(100, Math.round(d.r + k * ((clean ? 1 : 0) - exp)));
    d.n++; if (clean) d.ok++;
    if (!d.seen.includes(idOf(i))) d.seen.push(idOf(i));
    out.after = d.r;
  }
  if (daily && !shown && !d.days[today]) {
    const yesterday = keyOf(dayNum(today) - 1);
    d.streak = d.last === yesterday ? d.streak + 1 : d.last === today ? d.streak : 1;
    d.last = today;
    d.days[today] = clean ? 2 : 1;
    if (d.streak > d.best) { d.best = d.streak; out.newBest = d.streak > 1; }
    out.counted = true;
  } else if (daily && shown && !d.days[today]) {
    d.days[today] = -1;   // looked at the solution: no streak today, but you did it
  }
  out.streak = streak(d, today);
  save(d);
  return out;
}

// the first mistake, hint or solution of a first try: counts at once as not solved by yourself (leaving and trying again doesn't help)
export function fail(i, { daily = false, day = dayKey() } = {}) {
  const d = data();
  if (!firstTry(i, daily, day, d)) return;
  const p = PUZZLES[i], exp = 1 / (1 + Math.pow(10, (p[3] - d.r) / 400));
  const k = d.n < 10 ? 60 : d.n < 30 ? 36 : 24;
  d.r = Math.max(100, Math.round(d.r - k * exp));
  d.n++;
  if (!d.seen.includes(idOf(i))) d.seen.push(idOf(i));
  if (daily) d.tried = day;
  save(d);
}

// ---- the same streak and level on every device (name + name code, see account.js syncPuzzles) ----
export function forSync(d = data()) { return { days: d.days, seen: d.seen, r: d.r, n: d.n, ok: d.ok, best: d.best, tried: d.tried }; }
// a real day, not after tomorrow (a phone with a wrong clock must not stop the streak everywhere)
const okDay = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && keyOf(dayNum(k)) === k && k <= dayKey(Date.now() + 864e5);
// merge what the server sent; true if something changed here
export function fromSync(p, d = data()) {
  if (!p || typeof p !== 'object') return false;
  const before = JSON.stringify(d);
  for (const [k, v] of Object.entries(p.days || {})) if (okDay(k) && [-1, 1, 2].includes(v)) d.days[k] = Math.max(d.days[k] || -9, v);
  for (const k of Object.keys(d.days)) if (!okDay(k)) delete d.days[k];
  if (okDay(p.tried) && p.tried > (d.tried || '')) d.tried = p.tried;   // a first try on the other device counts here too
  for (const id of p.seen || []) if (typeof id === 'string' && !d.seen.includes(id)) d.seen.push(id);
  if (Number.isInteger(p.n) && p.n > d.n && Number.isInteger(p.r)) { d.r = p.r; d.n = p.n; d.ok = Number.isInteger(p.ok) ? p.ok : d.ok; }
  // the streak again from the days (the days of both devices together)
  const solved = Object.keys(d.days).filter(k => d.days[k] > 0).sort();
  if (solved.length) {
    const last = solved[solved.length - 1];
    let n = 0;
    for (let j = dayNum(last); (d.days[keyOf(j)] || 0) > 0; j--) n++;
    d.streak = d.last === last ? Math.max(d.streak, n) : n;   // a streak longer than the days kept stays
    d.last = last;
  }
  d.best = Math.max(d.best, Number.isInteger(p.best) ? p.best : 0, d.streak);
  if (JSON.stringify(d) === before) return false;
  save(d);
  return true;
}

// the next puzzle for "More puzzles": one you haven't seen, close to the level you chose (or your own level)
export function next(level = 'mine', not = []) {
  const d = data(), seen = new Set([...d.seen, ...not.map(idOf), idOf(dailyIndex())]);
  const target = level === 'mine' ? d.r : { easy: 700, medium: 1150, hard: 1650 }[level] || d.r;
  const [lo, hi] = level === 'mine' ? [d.r - 250, d.r + 250] : LEVEL[level];
  let pool = PUZZLES.map((p, i) => i).filter(i => !seen.has(idOf(i)) && PUZZLES[i][3] >= lo && PUZZLES[i][3] < hi);
  if (!pool.length) pool = PUZZLES.map((p, i) => i).filter(i => !seen.has(idOf(i)));
  if (!pool.length) pool = PUZZLES.map((p, i) => i);
  // a bit of chance among the closest ones
  pool.sort((a, b) => Math.abs(PUZZLES[a][3] - target) - Math.abs(PUZZLES[b][3] - target));
  return pool[Math.floor(Math.random() * Math.min(8, pool.length))];
}
