// Play a friend with a code: the connection to a chess room on the score server (ChessRoom, WebSocket).
// The room is the referee: it checks every move, keeps the clock and decides the result. This file only talks to it:
// it connects, comes back by itself after a lost connection (same player id, same colour), and passes the messages on.
import { apiBase, linkedName, keyFor } from './account.js?v=14';

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_RE = /^[A-HJ-NP-Z2-9]{5}$/;
// clocks: [minutes, seconds added per move]; the same list as CR_CLOCKS on the server (index = what is sent)
export const CLOCKS = [[0, 0], [3, 2], [5, 0], [10, 0], [15, 10], [30, 0]];
export const COUNT_PLIES = 6;          // shorter games don't count for the leaderboard (CR_COUNT_PLIES)
export const CLAIM_MS = 90000;         // the other is gone this long: you may claim the win (CR_CLAIM_MS)
const ROOM_KEY = 'dddchess.room';      // the room you are in: { code, at } (back to your game after closing the app)
const ROOM_KEEP = 20 * 3600 * 1000;    // the server keeps a room 24 hours after the last move

const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
const put = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window */ } };

// a code typed or pasted (also a whole link with ?room=)
export function cleanCode(s) {
  const str = String(s || '');
  const m = str.match(/[?&]room=([A-Za-z0-9]{5})/);
  const c = (m ? m[1] : str).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return CODE_RE.test(c) ? c : null;
}
// this device as a player (the room gives you your old place back with it)
export function playerId() {
  let p = get('dddchess.pid', '');
  if (!/^[a-z0-9]{10,24}$/.test(p)) {
    const r = new Uint8Array(12);
    try { crypto.getRandomValues(r); } catch (e) { for (let j = 0; j < 12; j++) r[j] = Math.random() * 256; }
    p = Array.from(r, x => '0123456789abcdefghijklmnopqrstuvwxyz'[x % 36]).join('');
    put('dddchess.pid', p);
  }
  return p;
}
export const savedRoom = () => { const r = get(ROOM_KEY, null); return r && CODE_RE.test(r.code) && Date.now() - r.at < ROOM_KEEP ? r : null; };
export const saveRoom = code => put(ROOM_KEY, code ? { code, at: Date.now() } : null);
export const roomLink = code => `${location.origin}${location.pathname}?room=${code}`;

async function getJson(path, ms = 8000) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), ms) : 0;
  try {
    const r = await fetch(apiBase() + path, { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
    if (!r.ok) return { error: r.status === 404 ? 'old' : 'server', status: r.status };
    return await r.json();
  } catch (e) { return { error: 'offline' }; } finally { clearTimeout(timer); }
}
export async function newCode() {
  const j = await getJson('/chessroom/new');
  if (j && CODE_RE.test(j.code)) return { code: j.code };
  // an older server has no chess rooms yet
  return { error: j && j.error === 'old' ? 'old' : (j && j.error) || 'server' };
}
// does the server have chess rooms? true (yes), false (an older server), null (no connection: try anyway)
export async function serverHasRooms(code) {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 8000) : 0;
  try {
    const r = await fetch(apiBase() + '/chessroom/' + code, { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
    return r.status === 426 ? true : r.status === 404 ? false : null;
  } catch (e) { return null; } finally { clearTimeout(timer); }
}
// the friends leaderboard: most wins and longest streak, plus your own row
export const friendTop = me => getJson('/top?game=chessfriend' + (me ? '&me=' + encodeURIComponent(me) : ''));
// a made-up code (only for tests)
export const randomCode = () => Array.from({ length: 5 }, () => ABC[Math.floor(Math.random() * 32)]).join('');

/**
 * One room. on(type, fn) for: 'room', 'game', 'move', 'offer', 'end', 'bad', 'full', 'state' (connection: 'connecting' | 'open' | 'lost' | 'closed').
 * The connection comes back by itself (after 1, 2, 4 … 15 s, and at once when the page is shown again).
 */
export class Room {
  constructor(code, { name = '' } = {}) {
    this.code = code;
    this.name = name;
    this.fns = {};
    this.ws = null;
    this.state = 'closed';
    this.left = false;      // you left the room: don't come back
    this.tries = 0;
    this.timer = 0;
    this.ping = 0;
    this.info = null;       // last 'room' message
    this.pongAt = 0;        // last sign of life from the room (a 'pong' or a message)
    // shown again (or back online): reconnect, or check at once that the connection still works
    this.onShow = () => {
      if (document.visibilityState !== 'visible' || this.left) return;
      if (!this.ws || this.ws.readyState > 1) this.connect();
      else this.check();
    };
    document.addEventListener('visibilitychange', this.onShow);
    window.addEventListener('online', this.onShow);
  }
  on(type, fn) { (this.fns[type] = this.fns[type] || []).push(fn); return this; }
  emit(type, m) { for (const fn of this.fns[type] || []) { try { fn(m); } catch (e) { console.warn(e); } } }
  setState(s) { if (this.state !== s) { this.state = s; this.emit('state', s); } }
  connect() {
    if (this.left) return;
    clearTimeout(this.timer);
    if (this.ws && this.ws.readyState <= 1) return;
    this.setState('connecting');
    let ws;
    try { ws = new WebSocket(apiBase().replace(/^http/, 'ws') + `/chessroom/${this.code}?pid=${playerId()}`); } catch (e) { this.retry(); return; }
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.tries = 0;
      this.setState('open');
      // your name; with a name code the game counts for the leaderboard
      const me = linkedName();
      this.send({ t: 'hi', name: me || this.name || '', key: me ? keyFor(me) : undefined });
      clearInterval(this.ping);
      this.pongAt = Date.now();
      this.ping = setInterval(() => {
        // no answer to the pings for 25 s: the connection is dead (but the phone didn't notice): start again
        if (Date.now() - this.pongAt > 25000) { this.drop(); return; }
        try { if (ws.readyState === 1) ws.send('ping'); } catch (e) { /* */ }
      }, 10000);
    };
    ws.onmessage = e => {
      if (this.ws !== ws) return;
      this.pongAt = Date.now();
      if (e.data === 'pong') return;
      let m;
      try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t === 'room') this.info = m;
      // full: this room is not yours (forget it); replaced: you opened it again somewhere else (that one goes on)
      if (m.t === 'full' || m.t === 'replaced') { this.left = true; if (m.t === 'full' && savedRoom() && savedRoom().code === this.code) saveRoom(null); }
      this.emit(m.t, m);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      clearInterval(this.ping);
      this.ws = null;
      if (this.left) { this.setState('closed'); return; }
      this.setState('lost');
      this.retry();
    };
    ws.onerror = () => { /* onclose follows */ };
  }
  // is the connection still alive? a ping now; no answer within 4 s: start again (then the room sends the whole game).
  // sync: also when it is alive, ask for the whole game (a move that was not confirmed)
  check(sync = false) {
    const ws = this.ws;
    if (!ws || ws.readyState !== 1) { if (!this.left) this.connect(); return; }
    const at = Date.now();
    try { ws.send('ping'); } catch (e) { /* */ }
    setTimeout(() => { if (this.ws === ws && this.pongAt < at) this.drop(); else if (this.ws === ws && sync) this.resync(); }, 4000);
  }
  // close a dead connection and connect again at once
  drop() {
    const ws = this.ws;
    if (!ws) return;
    clearInterval(this.ping);
    this.ws = null;
    try { ws.close(); } catch (e) { /* */ }
    if (this.left) return;
    this.setState('lost');
    this.connect();
  }
  retry() {
    clearTimeout(this.timer);
    if (this.left) return;
    const wait = Math.min(15000, 1000 * Math.pow(2, this.tries++));
    this.timer = setTimeout(() => this.connect(), wait);
  }
  // reconnect now (the room then sends the whole game again)
  resync() { if (this.ws) { try { this.ws.close(); } catch (e) { /* */ } } else this.connect(); }
  send(o) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    try { this.ws.send(JSON.stringify(o)); return true; } catch (e) { return false; }
  }
  leave() {
    this.left = true;
    clearTimeout(this.timer); clearInterval(this.ping);
    document.removeEventListener('visibilitychange', this.onShow);
    window.removeEventListener('online', this.onShow);
    if (this.ws) { try { this.ws.close(1000, 'bye'); } catch (e) { /* */ } }
    this.ws = null;
    this.setState('closed');
  }
}

// ---------- your results against each friend (on this device) ----------
// { lname: { n: name, w, d, l, t } }; every game once (key: room code + round)
const FR_KEY = 'dddchess.friends', SEEN_KEY = 'dddchess.friendSeen';
export function friends() {
  const f = get(FR_KEY, {});
  if (!f || typeof f !== 'object' || Array.isArray(f)) return [];
  return Object.values(f).filter(x => x && typeof x.n === 'string' && [x.w, x.d, x.l].every(Number.isInteger)).sort((a, b) => b.t - a.t);
}
export function addFriendGame(key, name, s) {
  const seen = get(SEEN_KEY, []);
  const list = Array.isArray(seen) ? seen : [];
  if (list.includes(key) || !name) return false;
  put(SEEN_KEY, list.concat([key]).slice(-200));
  let f = get(FR_KEY, {});
  if (!f || typeof f !== 'object' || Array.isArray(f)) f = {};
  const k = name.toLowerCase();
  const x = f[k] && typeof f[k] === 'object' ? f[k] : { n: name, w: 0, d: 0, l: 0, t: 0 };
  x.n = name; x.t = Date.now();
  if (s === 1) x.w = (x.w | 0) + 1; else if (s === 0) x.l = (x.l | 0) + 1; else x.d = (x.d | 0) + 1;
  f[k] = x;
  put(FR_KEY, f);
  return true;
}
