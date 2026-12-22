// The opening trainer: which lines there are (per level and colour), and when each line comes back
// (like a flash card: right without a mistake = later, a mistake = soon again). Saved on this device.
import { COURSES, OP_LEVELS } from './openings.js?v=16';

const KEY = 'dddchess.op';
export const DAYS = [1, 3, 7, 16, 35];   // after 1, 2, 3 ... times right in a row
export const LEARNED = 3;                // this many times right in a row: "learned" (it still comes back, rarely)
const DAY = 864e5;

const blank = () => ({ level: 'beginner', color: 'both', off: [], lines: {} });
export function data() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d && typeof d === 'object' ? { ...blank(), ...d, lines: d.lines || {} } : blank(); } catch (e) { return blank(); }
}
export function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
export function setOpt(k, v) { const d = data(); d[k] = v; save(d); }

// the lines of a course at a level: cut to the level's length, ending with a move of the trainee; the same line only once
export function linesOf(course, level) {
  const n = OP_LEVELS[level] || 99, out = [], seen = new Set();
  for (const [label, moves] of course.lines) {
    const a = moves.split(' ').slice(0, n);
    if ((a.length % 2 === 1) !== (course.side === 'w')) a.pop();
    const k = a.join(' ');
    if (!a.length || seen.has(k)) continue;
    seen.add(k);
    // the name of the line: when lines are cut, more lines become one; then the name of the course is clearer
    const same = course.lines.filter(([, m]) => m.split(' ').slice(0, a.length).join(' ') === k);
    out.push({ id: course.id + ':' + k, course, moves: a, label: same.length > 1 ? '' : label });
  }
  return out;
}
export const courses = (color = 'both') => COURSES.filter(c => color === 'both' || c.side === color);
// all lines that are on (colour, level, courses not switched off)
export function allLines(d = data()) {
  return courses(d.color).filter(c => !d.off.includes(c.id)).flatMap(c => linesOf(c, d.level));
}
export const stateOf = (id, d = data()) => d.lines[id] || null;   // { n: right in a row, due, seen }

export function counts(d = data(), now = Date.now(), list = allLines(d)) {
  let fresh = 0, due = 0, learned = 0, going = 0, next = Infinity;
  for (const l of list) {
    const s = d.lines[l.id];
    if (!s) fresh++;
    else {
      if (s.n >= LEARNED) learned++; else if (s.n > 0) going++;
      if (s.due <= now) due++; else next = Math.min(next, s.due);
    }
  }
  return { all: list.length, fresh, due, learned, going, next };
}
export function courseCounts(course, d = data(), now = Date.now()) { return counts(d, now, linesOf(course, d.level)); }

// a set to train: lines that are due first (the longest waiting first), then new ones in the order of the course
export function pick(n = 5, { fresh = true, due = true, any = false } = {}, d = data(), now = Date.now()) {
  const list = allLines(d);
  const dueL = due ? list.filter(l => d.lines[l.id] && d.lines[l.id].due <= now).sort((a, b) => d.lines[a.id].due - d.lines[b.id].due) : [];
  const newL = fresh ? list.filter(l => !d.lines[l.id]) : [];
  let out = [...dueL, ...newL].slice(0, n);
  if (any && !out.length) {
    // everything is learned and nothing is due: some at random (the least sure first)
    out = list.slice().sort((a, b) => ((d.lines[a.id] || {}).n || 0) - ((d.lines[b.id] || {}).n || 0) || Math.random() - 0.5).slice(0, n);
  }
  return out;
}

// the start of a day in your own time zone: 0 today, 1 tomorrow ...
export function dayStart(days = 0, now = Date.now()) { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d.getTime(); }
// do you know the start of this line already (from an easier level)?
export function knowsStart(line, d = data()) {
  const pre = line.course.id + ':';
  return Object.keys(d.lines).some(k => k.startsWith(pre) && d.lines[k].n > 0 && (line.moves.join(' ') + ' ').startsWith(k.slice(pre.length) + ' '));
}

// a line was played. ok: all moves right the first time (after learning it with arrows, the first time from memory counts).
// Played again before it was due (Again, Practise anyway): a mistake still counts, but right doesn't move it further.
export function done(id, ok, now = Date.now()) {
  const d = data(), had = d.lines[id], s = had || { n: 0, due: now, seen: 0 };
  s.seen++;
  if (ok && had && s.due > now) { save(d); return s; }
  if (ok) { s.n++; s.due = dayStart(DAYS[Math.min(s.n, DAYS.length) - 1], now); }   // from the start of that day
  else { s.n = 0; s.due = now + 10 * 60000; }   // a mistake: again in 10 minutes (and again in this set)
  d.lines[id] = s;
  save(d);
  return s;
}
