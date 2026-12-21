// Your level on every device: the name and name code are shared with the other DDD games on this site
// (localStorage 'polderdash.': name, key, keys, claimed). The score server keeps the level per name and
// computes it from the games (same rules as rating.js), so a phone and a PC show the same level.

let API = 'https://polder-dash-scores.dddgames.workers.dev';
// testing with a local server: localStorage 'ddd.devapi' (only on localhost)
try { if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) && localStorage.getItem('ddd.devapi')) API = localStorage.getItem('ddd.devapi'); } catch (e) { /* */ }
export const apiBase = () => API;

const shared = {
  get(k, d) { try { const v = localStorage.getItem('polderdash.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('polderdash.' + k, JSON.stringify(v)); } catch (e) { /* private window */ } },
};

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function cleanKey(k) { const c = String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-HJ-NP-Z2-9]{8}$/.test(c) ? c : null; }
export const fmtKey = k => k.slice(0, 4) + '-' + k.slice(4);
// this device's own code (made once, like in the other games)
function myKey() {
  let k = cleanKey(shared.get('key', ''));
  if (!k) {
    const r = new Uint8Array(8);
    try { crypto.getRandomValues(r); } catch (e) { for (let j = 0; j < 8; j++) r[j] = Math.random() * 256; }
    k = Array.from(r, x => ABC[x % 32]).join('');
    shared.set('key', k);
  }
  return k;
}
export function keyFor(name) {
  const keys = shared.get('keys', {});
  const k = keys && typeof keys === 'object' ? cleanKey(keys[String(name || '').toLowerCase()]) : null;
  return k || myKey();
}
function remember(name, key) {
  let keys = shared.get('keys', {});
  if (!keys || typeof keys !== 'object') keys = {};
  keys[String(name).toLowerCase()] = key;
  shared.set('keys', keys);
  shared.set('name', name);
  shared.set('claimed', true);
}
// the name that really belongs to this device (claimed with its code), or ''
export function linkedName() {
  const n = shared.get('name', '');
  return shared.get('claimed', false) === true && typeof n === 'string' ? n : '';
}

// Does the score server know /chess yet (GET /chess)? null = not known (no connection yet), true, or false (an older server:
// then the app hides linking and keeps the games here until it does).
let live = null;
export const isLive = () => live;
export async function serverLive() {
  if (live !== null) return live;
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 8000) : 0;
  try {
    const r = await fetch(API + '/chess', { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
    const j = await r.json().catch(() => ({}));
    if (j && j.ok === true && j.game === 'chess') live = true;
    else if (r.status === 404) live = false;   // an older server
  } catch (e) { /* no connection: ask again later */ } finally { clearTimeout(timer); }
  return live;
}

// a random id per game, so the server never counts a game twice
export function gameId() {
  const r = new Uint8Array(10);
  try { crypto.getRandomValues(r); } catch (e) { for (let j = 0; j < 10; j++) r[j] = Math.random() * 256; }
  return Array.from(r, x => '0123456789abcdefghijklmnopqrstuvwxyz'[x % 36]).join('') + Date.now().toString(36).slice(-4);
}

/**
 * Send games (may be empty) and get the level that belongs to the name. code: a name code typed in (else this device's).
 * Returns the server's answer ({ ok, name, elo } or { ok: false, error }), or { ok: false, error: 'offline' }.
 * On success the name becomes this device's name for all DDD games.
 */
export async function syncLevel(name, games, code = null) {
  name = String(name || '').trim();
  const key = code ? cleanKey(code) : keyFor(name);
  if (!key) return { ok: false, error: 'key' };
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 8000) : 0;
  try {
    const r = await fetch(API + '/chess', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
      body: JSON.stringify({ name, key, games }),
    });
    const j = await r.json().catch(() => ({}));
    j.status = r.status;
    if (r.status === 404 && !j.ok && j.error === 'not found') { live = false; return { ok: false, error: 'old' }; }
    if (j.ok || j.error === 'name' || j.error === 'key' || j.error === 'taken') live = true;
    if (j.ok && j.elo && typeof j.name === 'string') remember(j.name, key);
    else if (j.ok) return { ok: false, error: 'server' };
    else if (!j.error) j.error = r.status === 429 ? 'slow down' : 'server';
    return j;
  } catch (e) {
    return { ok: false, error: 'offline' };
  } finally { clearTimeout(timer); }
}

// The daily puzzle on every device: send what this device knows, get everything back merged (only for a linked name).
export async function syncPuzzles(name, pz) {
  name = String(name || '').trim();
  if (!name) return { ok: false, error: 'name' };
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 8000) : 0;
  try {
    const r = await fetch(API + '/chess/pz', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
      body: JSON.stringify({ name, key: keyFor(name), pz }),
    });
    const j = await r.json().catch(() => ({}));
    return j && j.ok && j.pz ? j : { ok: false, error: (j && j.error) || 'server' };
  } catch (e) {
    return { ok: false, error: 'offline' };
  } finally { clearTimeout(timer); }
}
