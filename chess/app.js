// Dddothraki 3D-Chess: menus, lessons, challenges and games against the computer.
import { Position, sqParse, sqName, mFrom, mTo, mPromo, WHITE, BLACK, START_FEN } from './rules.js';
// lessons.js, i18n.js and lang-*.js carry ?v=: steps are matched by number, so they must always be the same version.
// Same URL for lessons.js here and in i18n.js, or the browser loads it twice.
import { LESSONS, CHAPTERS, CHALLENGES, LEVELS } from './lessons.js?v=17';
import { t, san, lang, setLang, onLang, applyPage } from './i18n.js?v=17';
import { analyseGame, tipFor, isMistake, dangerFor, lookAhead, judgeTry, tipForTry, lineLen, LEARN, QUICK_MATE } from './coach.js?v=20';   // keep ?v= the same as V
import { addGame, suggest, signed, START } from './rating.js?v=20';
import { syncLevel, syncPuzzles, linkedName, keyFor, fmtKey, gameId, serverLive, isLive } from './account.js?v=20';
import * as games from './games.js?v=20';
import * as practice from './practice.js?v=20';
import * as online from './online.js?v=20';
import * as puzzle from './puzzle.js?v=20';
import * as optrain from './optrain.js?v=20';
import { noteFor } from './opnotes.js?v=20';

const V = '20';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const strip = s => s.replace(/[+#!?]/g, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
// a coach reason { k, v } as text: moves in the notation of the language, pieces and colours as words
function say(r) {
  if (!r) return '';
  const v = {}, src = r.v || {};
  for (const k in src) {
    const x = src[k];
    if (k === 'm') v.m = x ? san(x) : '';
    else if (k === 'l') v.l = (x || []).map(san).join(' ');
    else if (k === 'th') v.th = x ? san(x) : '';   // a move the opponent threatens
    else if (k === 'y') v.y = t('pY' + x);
    else if (k === 'a') v.a = t('pA' + x);
    else if (k === 'c') v.c = t(x === 'w' ? 'white' : 'black');
    else v[k] = x;
  }
  return t(r.k, v);
}

// ---------- saved progress ----------
const KEY = 'dddchess.v1';
// your level as saved here or sent by the server: odd data counts as "no games yet"
function cleanElo(e) {
  const hist = e && Array.isArray(e.hist) ? e.hist.filter(g => g && typeof g === 'object' && Number.isFinite(g.r) && Number.isFinite(g.d)) : [];
  if (!hist.length || !Number.isFinite(e.r)) return { r: null, n: 0, hist: [] };
  return { r: Math.round(e.r), n: Math.max(hist.length, Number.isInteger(e.n) ? e.n : 0), hist };
}
const QUIT_LOSS = 5;   // leaving a game that counts, after this many of your moves, is a loss
const store = (() => {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { d = {}; }
  d.lessons = d.lessons || {}; d.ch = d.ch || {}; d.free = d.free || { w: 0, l: 0, d: 0 };
  d.elo = cleanElo(d.elo);   // your level (rating.js)
  // games the score server has not confirmed yet (account.js)
  d.eloOut = Array.isArray(d.eloOut) ? d.eloOut.filter(g => g && typeof g.id === 'string' && LEVELS[g.l] && [0, 0.5, 1].includes(g.s) && (g.nm === undefined || typeof g.nm === 'string')) : [];
  return {
    d,
    save() { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} },
  };
})();
const get = (k, def) => { try { const v = localStorage.getItem('dddchess.' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } };
const put = (k, v) => { try { localStorage.setItem('dddchess.' + k, JSON.stringify(v)); } catch (e) {} };

// ---------- sound (made in the browser, no files) ----------
// Wooden knocks for moves (filtered noise + a short low thump), soft marimba-like notes for right, wrong and win, a little room echo.
const sound = (() => {
  let ctx = null, bus = null;
  let muted = get('muted', false);
  const noiseOf = new WeakMap();
  function noise(ac) {
    let b = noiseOf.get(ac);
    if (!b) {
      b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      noiseOf.set(ac, b);
    }
    return b;
  }
  // master volume with a gentle limiter, plus a short room echo
  function makeBus(ac) {
    const master = ac.createGain(); master.gain.value = 0.9;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4;
    master.connect(comp).connect(ac.destination);
    const len = Math.floor(ac.sampleRate * 1.1), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    const verb = ac.createConvolver(); verb.buffer = ir;
    const wet = ac.createGain(); wet.gain.value = 0.22;
    verb.connect(wet).connect(master);
    return { dry: master, verb };
  }
  function env(g, t, vol, attack, dur) {   // quick rise, smooth fall
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  // a piece set down on the board: a short filtered tick plus a low knock of the wood
  function knock(ac, b, t, { pitch = 1, vol = 1, verb = 0.08 } = {}) {
    const j = 0.94 + Math.random() * 0.12;   // never twice exactly the same
    const src = ac.createBufferSource(); src.buffer = noise(ac);
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700 * pitch * j; bp.Q.value = 2.5;
    const g = ac.createGain(); env(g, t, 1.0 * vol, 0.001, 0.055);
    src.connect(bp).connect(g); g.connect(b.dry);
    const s = ac.createGain(); s.gain.value = verb; g.connect(s).connect(b.verb);
    src.start(t, Math.random() * 0.5); src.stop(t + 0.08);
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(210 * pitch * j, t); o.frequency.exponentialRampToValueAtTime(95 * pitch, t + 0.07);
    const g2 = ac.createGain(); env(g2, t, 0.5 * vol, 0.002, 0.1);
    o.connect(g2).connect(b.dry); o.start(t); o.stop(t + 0.12);
  }
  // a soft mallet note: the tone plus quick overtones, like a marimba
  function mallet(ac, b, t, freq, { vol = 0.3, dur = 0.6, verb = 0.5 } = {}) {
    const out = ac.createGain(); out.connect(b.dry);
    const s = ac.createGain(); s.gain.value = verb; out.connect(s).connect(b.verb);
    for (const [mul, v, d] of [[1, 1, dur], [3.98, 0.22, dur * 0.25], [9.2, 0.05, dur * 0.08]]) {
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = freq * mul;
      const g = ac.createGain(); env(g, t, vol * v, 0.004, d);
      o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.05);
    }
  }
  const voices = {
    move(ac, b, t) { knock(ac, b, t); },
    capture(ac, b, t) { knock(ac, b, t, { pitch: 1.45, vol: 0.55 }); knock(ac, b, t + 0.045, { pitch: 0.9, vol: 0.9 }); },
    check(ac, b, t) { knock(ac, b, t); mallet(ac, b, t + 0.06, 784, { vol: 0.16, dur: 0.5 }); mallet(ac, b, t + 0.06, 1175, { vol: 0.08, dur: 0.4 }); },
    good(ac, b, t) { mallet(ac, b, t, 659, { vol: 0.24, dur: 0.5 }); mallet(ac, b, t + 0.11, 988, { vol: 0.22, dur: 0.7 }); },
    bad(ac, b, t) { mallet(ac, b, t, 392, { vol: 0.2, dur: 0.35, verb: 0.3 }); mallet(ac, b, t + 0.14, 330, { vol: 0.18, dur: 0.5, verb: 0.3 }); },
    win(ac, b, t) {
      [523, 659, 784, 1047].forEach((f, i) => mallet(ac, b, t + i * 0.12, f, { vol: 0.22, dur: 0.8 }));
      [523, 659, 784].forEach(f => mallet(ac, b, t + 0.55, f, { vol: 0.12, dur: 1.4 }));
    },
  };
  function play(name) {
    if (muted) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== 'running') ctx.resume();
      bus = bus || makeBus(ctx);
      voices[name](ctx, bus, ctx.currentTime + 0.01);
    } catch (e) {}
  }
  return {
    move: () => play('move'), capture: () => play('capture'), check: () => play('check'),
    good: () => play('good'), bad: () => play('bad'), win: () => play('win'),
    voices, makeBus,   // lets a test render the sounds offline
    get muted() { return muted; },
    toggle() { muted = !muted; put('muted', muted); return muted; },
  };
})();

// ---------- the computer (web worker, or the main thread if workers don't work) ----------
const ai = (() => {
  let worker = null, n = 0, local = null;
  const waiting = new Map();
  function start() {
    try {
      worker = new Worker(new URL('./ai-worker.js?v=' + V, import.meta.url), { type: 'module' });
      worker.onmessage = e => { const w = waiting.get(e.data.id); if (w) { waiting.delete(e.data.id); w.resolve(e.data); } };
      worker.onerror = () => fallback();
    } catch (e) { fallback(); }
  }
  function fallback() {
    if (!local) local = import('./ai-worker.js?v=' + V);
    if (worker) { try { worker.terminate(); } catch (e) {} }
    worker = null;
    for (const [id, w] of waiting) { waiting.delete(id); run(w.msg).then(w.resolve); }
  }
  async function run(msg) {
    const mod = await local;
    await sleep(30);   // let the page draw "thinking" first
    return mod.handle(msg);
  }
  start();
  return {
    // stop the work for a screen that is gone (its answers would be thrown away anyway)
    reset() {
      if (!worker || !waiting.size) return;
      worker.terminate(); worker = null;
      for (const [id, w] of waiting) { waiting.delete(id); w.resolve({ id, error: 'cancelled' }); }
      start();
    },
    ask(type, fen, moves, opts) {
      const msg = { id: ++n, type, fen, moves, opts };
      return new Promise(resolve => {
        if (worker) { waiting.set(msg.id, { msg, resolve }); worker.postMessage(msg); }
        else { if (!local) local = import('./ai-worker.js?v=' + V); run(msg).then(resolve); }
      });
    },
  };
})();

// ---------- board ----------
let board = null;
async function makeBoard() {
  const host = $('stage');
  const onSquare = sq => clickSquare(sq);
  let forced2d = /[?&]2d\b/.test(location.search) || get('flat', false);
  if (!forced2d) {
    try {
      const c = document.createElement('canvas');
      if (!(c.getContext('webgl2') || c.getContext('webgl'))) throw new Error('no webgl');
      const { Board3D } = await import('./board3d.js?v=' + V);
      board = new Board3D(host, { onSquare });
      board.renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); });
      board.renderer.domElement.addEventListener('webglcontextrestored', () => { board.resize(); board.render(); });
      return;
    } catch (e) { console.warn('3D board not available, using the flat board', e); }
  }
  const { Board2D } = await import('./board2d.js?v=' + V);
  board = new Board2D(host, { onSquare });
  document.body.classList.add('flat');
}

// ---------- screens ----------
const SCREENS = ['menu', 'lessons', 'challenges', 'free', 'games', 'practice', 'friend', 'puzzles', 'openings', 'game'];
function show(id) {
  for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
  if (id !== 'game') setCtrl(null);
  counting++;   // stops countBlunders of the screen before
  if (id === 'menu') renderMenu();
  if (id === 'lessons') renderLessonList();
  if (id === 'challenges') renderChallengeList();
  if (id === 'free') { if (!link.open) link.msg = ''; drawFree(); renderFree(); checkServer({ quiet: true }); }
  if (id === 'games') { gmPick = null; gmNote = ''; renderGames(); countBlunders(() => { if (!gmPick) renderGames(); }); }
  if (id === 'friend') { renderFriend(); if (!fr.room) frLoadTop(); }
  if (id === 'puzzles') renderPuzzles();
  if (id === 'openings') renderOpenings();
  search = null;   // stops looking for blunders in your games
  if (id === 'practice') { prNote = null; pgSel = ''; collectGames(); renderPractice(); countBlunders(renderPractice); }
  if (id === 'game' && board) { board.resize(); }
}
let counting = 0;    // countBlunders: a higher number stops the one that is running
let search = null;   // looking for blunders in your games (findBlunders): how far it is
let promoResolve = null;
function closeOverlays() {
  for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
  if (promoResolve) { const r = promoResolve; promoResolve = null; r(0); }
}

function nextLessonIndex() { const i = LESSONS.findIndex(l => !store.d.lessons[l.id]); return i < 0 ? -1 : i; }
function totalStars() { return Object.values(store.d.ch).reduce((a, b) => a + b, 0); }

function renderMenu() {
  const done = LESSONS.filter(l => store.d.lessons[l.id]).length;
  $('mLessons').textContent = t('menuLessons', { n: LESSONS.length, d: done });
  $('mChallenges').textContent = t('menuChallenges', { n: CHALLENGES.length, s: totalStars(), m: CHALLENGES.length * 3 });
  const f = store.d.free;
  $('mFree').textContent = store.d.elo.n ? t('menuFreeLevel', { r: store.d.elo.r, w: f.w, l: f.l, d: f.d }) : f.w + f.l + f.d ? t('menuFreeStats', f) : t('menuFreeSub');
  const sr = online.savedRoom();
  $('mFriend').textContent = sr ? t('frMenuBack', { c: sr.code }) : t('frMenuSub');
  const pd = puzzle.data(), ps = puzzle.streak(pd);
  $('mPuzzle').textContent = !puzzle.count() ? '' : puzzle.solvedToday(pd) ? t('pzMenuDone', { n: ps }) : puzzle.shownToday(pd) ? t('pzMenuSeen') : ps ? t('pzMenuKeep', { n: ps }) : t('pzMenuNew');
  const oc = optrain.counts();
  $('mOpenings').textContent = oc.due ? t('opMenuDue', { n: oc.due }) : oc.learned ? t('opMenuLearned', { a: oc.learned, b: oc.all }) : t('opMenuNew');
  const pc = practice.counts();
  $('mPractice').textContent = pc.due ? t('bpMenuDue', { n: pc.due }) : pc.later ? nextBack(pc.next) : t('bpMenuNew');
  const ni = nextLessonIndex();
  const cont = $('continue');
  if (ni >= 0) { cont.innerHTML = `${esc(t(ni === 0 ? 'startFirst' : 'cont'))}<small>${ni + 1}. ${esc(LESSONS[ni].title)}</small>`; cont.onclick = () => openLesson(ni); }
  else { cont.innerHTML = `${esc(t('allDone'))}<small>${esc(t('allDoneSub'))}</small>`; cont.onclick = () => show('challenges'); }
}

function renderLessonList() {
  const ni = nextLessonIndex();
  let h = '';
  for (const c of CHAPTERS) {
    h += `<div class="chap"><div class="chapT">${esc(t('chapter', { n: c.n, t: c.title }))}</div><div class="chapS">${esc(c.sub)}</div></div>`;
    LESSONS.forEach((l, i) => {
      if (l.ch !== c.n) return;
      const done = store.d.lessons[l.id];
      h += `<button class="item${done ? ' done' : ''}${i === ni ? ' next' : ''}" data-i="${i}"><span class="num">${done ? '✓' : i + 1}</span><span class="it"><b>${esc(l.title)}</b><small>${esc(i === ni ? t('upNext') : done ? t('doneTag') : countTries(l))}</small></span></button>`;
    });
  }
  $('lessonList').innerHTML = h;
  for (const b of $('lessonList').querySelectorAll('button')) b.onclick = () => openLesson(+b.dataset.i);
  const nb = $('lessonList').querySelector('.next');
  if (nb) setTimeout(() => nb.scrollIntoView({ block: 'center' }), 0);
}
function countTries(l) { const n = l.steps.filter(s => s.type === 'try').length; return t('countTries', { e: l.steps.length - n, t: n }); }

function renderChallengeList() {
  let h = '';
  CHALLENGES.forEach((c, i) => {
    const st = store.d.ch[c.id] || 0;
    h += `<button class="item${st ? ' done' : ''}" data-i="${i}"><span class="num">${i + 1}</span><span class="it"><b>${esc(c.title)}</b><small>${esc(c.text)}</small></span><span class="stars">${'★'.repeat(st)}<i>${'★'.repeat(3 - st)}</i></span></button>`;
  });
  $('challengeList').innerHTML = h;
  for (const b of $('challengeList').querySelectorAll('button')) b.onclick = () => openChallenge(+b.dataset.i);
}

// ---------- the panel next to the board ----------
function panel({ title, sub, body, ctl = [], dots = null }) {
  $('pTitle').textContent = title; $('pSub').textContent = sub || '';
  $('pDots').innerHTML = dots ? dots.map(d => `<i class="${d}"></i>`).join('') : '';
  $('pBody').innerHTML = body;
  $('pBody').scrollTop = 0;
  setCtl(ctl);
  msg('');
}
// after a switch to other buttons in the same place, the second tap of a double tap must not press one of them
let ctlGuard = 0;
const guardCtl = () => { ctlGuard = performance.now() + 450; };
function setCtl(ctl) {
  const box = $('pCtl'), had = box.contains(document.activeElement) ? document.activeElement.id : '';
  box.innerHTML = '';
  for (const c of ctl) {
    if (!c) continue;
    const b = document.createElement('button');
    b.className = c.cls || '';
    b.innerHTML = c.label;
    b.disabled = !!c.disabled;
    if (c.id) b.id = c.id;
    if (c.aria) { b.setAttribute('aria-label', c.aria); b.title = c.aria; }
    b.onclick = e => { if (e.detail > 0 && performance.now() < ctlGuard) return; c.fn(e); };   // keyboard: detail 0
    box.appendChild(b);
  }
  // keep the keyboard focus on the same button
  const f = had && $(had);
  if (f && box.contains(f)) (f.disabled && $('laPlay') ? $('laPlay') : f).focus();
}
function msg(text, kind = '') { const m = $('pMsg'); m.innerHTML = text ? fmt(text) : ''; m.className = kind; m.classList.toggle('hidden', !text); }

// ---------- shared move input ----------
// The active controller decides whether the player may move: ctrl.canMove(), ctrl.pos, ctrl.userMove(m), ctrl.baseMarks()
let ctrl = null;
let sel = -1;
// switch to another screen, step or game: forget the selection, close dialogs, stop old computer work
function setCtrl(c) { ctrl = c; sel = -1; closeOverlays(); ai.reset(); }

function parseArrows(list) { return (list || []).map(a => { const [sq, c] = a.split(':'); return { from: sqParse(sq.slice(0, 2)), to: sqParse(sq.slice(2, 4)), color: c || 'g' }; }); }
function parseMarks(list) { return (list || []).map(a => { const [sq, c] = a.split(':'); return { sq: sqParse(sq), kind: c || 'y' }; }); }

function stdMarks(pos, last) {
  const out = [];
  if (last) out.push({ sq: mFrom(last), kind: 'last' }, { sq: mTo(last), kind: 'last' });
  if (pos.inCheck()) out.push({ sq: pos.kings[pos.turn >> 3], kind: 'check' });
  return out;
}
function refreshMarks() {
  if (!ctrl || !board) return;
  const marks = ctrl.baseMarks();
  if (sel >= 0) {
    marks.push({ sq: sel, kind: 'sel' });
    for (const m of ctrl.pos.legal()) if (mFrom(m) === sel) marks.push({ sq: mTo(m), kind: ctrl.pos.b[mTo(m)] || ((m >> 20) & 15) === 2 ? 'ring' : 'dot' });
  }
  board.setMarks(marks);
}

let sideMsg = '';   // the "not your piece" note, while it is showing
function clickSquare(sq) {
  if (!ctrl || !ctrl.canMove()) { if (ctrl && ctrl.onBlockedClick) ctrl.onBlockedClick(); return; }
  const pos = ctrl.pos, p = pos.b[sq];
  if (sel >= 0 && sq !== sel) {
    const cands = pos.legal().filter(m => mFrom(m) === sel && mTo(m) === sq);
    if (cands.length) {
      const from = sel; sel = -1;
      if (cands.length > 1) pickPromotion(pos.turn).then(t => { const m = cands.find(x => mPromo(x) === t); if (m) ctrl.userMove(m); else refreshMarks(); });
      else ctrl.userMove(cands[0]);
      return;
    }
  }
  // a piece of the other side (and no capture): say so, and tell how to turn the board back if it is turned around
  if (p && (p & 8) !== pos.turn) {
    sel = -1; refreshMarks();
    sideMsg = t('notYours', { c: t(pos.turn === WHITE ? 'whiteL' : 'blackL') }) + (board && board.turned ? ' ' + t('turned') : '');
    msg(sideMsg, 'hint');
    return;
  }
  if (sideMsg) { const m = $('pMsg'); if (!m.classList.contains('hidden') && m.textContent === sideMsg) msg(''); sideMsg = ''; }
  if (p && sq !== sel) sel = sq; else sel = -1;
  refreshMarks();
}

function pickPromotion(turn) {
  return new Promise(resolve => {
    const o = $('promo');
    const black = turn === BLACK;
    promoResolve = resolve;
    const done = t => { promoResolve = null; o.classList.add('hidden'); resolve(t); };
    // ignore a tap's leftover click that arrives right after the dialog opened (keyboard clicks have detail 0)
    const opened = performance.now();
    const stray = e => e.detail > 0 && performance.now() - opened < 450;
    o.querySelectorAll('button').forEach(b => {
      b.textContent = { 5: '♛', 4: '♜', 3: '♝', 2: '♞' }[b.dataset.t];
      b.classList.toggle('bl', black);
      b.onclick = e => { if (!stray(e)) done(+b.dataset.t); };
    });
    o.onclick = e => { if (e.target === o && !stray(e)) done(0); };
    o.classList.remove('hidden');
    o.querySelector('button').focus();
  });
}

function playSound(pos, m, captured) {
  if (pos.inCheck()) sound.check(); else if (captured) sound.capture(); else sound.move();
}

// make a move on the controller's position and animate it
async function doMove(c, m, speed = 1) {
  const pos = c.pos;
  const captured = !!pos.b[mTo(m)] || ((m >> 20) & 15) === 2;
  const moveSan = pos.san(m);
  pos.make(m);
  c.last = m;
  sel = -1;
  playSound(pos, m, captured);
  refreshMarks();
  await board.playMove(m, pos, speed);
  refreshMarks();
  return moveSan;
}

// a tip in steps: 1 an idea in words, 2 which piece (or what the opponent wants), 3 the move with a blue arrow
function showTip(c) {
  const d = c.tip.data, s = c.tip.step;
  c.extra = []; board.setArrows([]);
  if (s === 1) msg(say(d.s1) + t('tMore'), 'hint');
  else if (s === 2) {
    if (d.s2.sq !== undefined) c.extra = [{ sq: d.s2.sq, kind: 'hint' }];
    if (d.s2.arrow) board.setArrows([d.s2.arrow]);
    msg(say(d.s1) + ' ' + say(d.s2) + t('tMore'), 'hint');
  } else {
    board.setArrows([d.s3.arrow]);
    msg(say(d.s3) + (d.s3.why ? ' ' + say(d.s3.why) : ''), 'hint');
  }
  refreshMarks();
}

// =====================================================================================
// LESSONS
// =====================================================================================
function openLesson(i, k = 0) {
  const lesson = LESSONS[i];
  if (!lesson) return show('lessons');
  const steps = [{ type: 'intro' }, ...lesson.steps, { type: 'done' }];
  show('game');
  runLessonStep({ lesson, i, steps, k });
}

function lessonDots(L) { return L.steps.map((s, j) => (j < L.k ? 'on' : j === L.k ? 'cur' : '') + (s.type === 'try' ? ' t' : '')); }
function lessonSub(L) { return t('lessonSub', { n: L.i + 1, c: CHAPTERS[L.lesson.ch - 1].title }); }
function goStep(L, k) { L.k = Math.max(0, Math.min(L.steps.length - 1, k)); runLessonStep(L); }

function runLessonStep(L) {
  board.finish();
  board.setArrows([]);
  const st = L.steps[L.k];
  if (st.type === 'intro') return lessonIntro(L);
  if (st.type === 'show') return lessonShow(L, st);
  if (st.type === 'try') return lessonTry(L, st);
  return lessonDone(L);
}

function lessonIntro(L) {
  const first = L.lesson.steps[0];
  const pos = new Position(first.fen);
  setCtrl({ pos, last: 0, canMove: () => false, baseMarks: () => [] });
  board.sync(pos); board.setSide(first.side || 'w'); board.setMarks([]);
  panel({
    title: L.lesson.title, sub: lessonSub(L), dots: lessonDots(L),
    body: L.lesson.intro.map(p => `<p>${fmt(p)}</p>`).join(''),
    ctl: [{ label: t('bLessons'), cls: 'ghost', fn: () => show('lessons') }, { label: t('bStart'), cls: 'go', fn: () => goStep(L, 1) }],
  });
}

function lessonShow(L, st) {
  const c = { pos: new Position(st.fen), last: 0, played: 0, canMove: () => false, baseMarks: () => [...stdMarks(c.pos, c.last), ...c.marks], marks: [] };
  c.onBlockedClick = () => msg(t('exBlocked'));
  setCtrl(c);
  board.sync(c.pos); board.setSide(st.side || (c.pos.turn === WHITE ? 'w' : 'b'));
  const setDecor = () => {
    const item = c.played > 0 ? st.line[c.played - 1] : null;
    c.marks = parseMarks(item ? item.marks : st.marks);
    board.setArrows(parseArrows(item ? item.arrows : st.arrows));
    refreshMarks();
  };
  const notes = () => {
    let h = `<p>${fmt(st.text)}</p>`;
    if (c.played) {
      h += '<ol class="notes">';
      const p = new Position(st.fen);
      for (let j = 0; j < c.played; j++) {
        const it = st.line[j];
        const num = p.full + (p.turn === BLACK ? '...' : '.');
        h += `<li class="${j === c.played - 1 ? 'cur' : ''}"><span class="mv">${num} ${esc(san(it.m))}</span> ${fmt(it.t || '')}</li>`;
        p.make(p.parse(it.m));
      }
      h += '</ol>';
    }
    return h;
  };
  let busy = false;
  const draw = () => {
    const end = c.played >= st.line.length;
    panel({
      title: L.lesson.title, sub: t('exampleSub', { s: lessonSub(L) }), dots: lessonDots(L), body: notes(),
      ctl: [
        { label: '◀', cls: 'ghost sq', fn: () => back(), disabled: c.played === 0 && L.k === 0 },
        { label: '↺', cls: 'ghost sq', fn: () => replay(), disabled: c.played === 0 },
        end ? { label: t('bContinue'), cls: 'go', fn: () => goStep(L, L.k + 1) } : { label: t(c.played ? 'bNextMove' : 'bShowMe'), cls: 'go', id: 'nextMove', fn: () => next() },
      ],
    });
    const cur = $('pBody').querySelector('li.cur');
    if (cur) cur.scrollIntoView({ block: 'nearest' });
  };
  const next = async () => {
    if (busy || c.played >= st.line.length) return;
    busy = true;
    const m = c.pos.parse(st.line[c.played].m);
    c.played++;
    board.setArrows([]);
    draw();
    await doMove(c, m);
    if (ctrl !== c) return;
    setDecor();
    busy = false;
  };
  const rebuild = n => {
    c.pos = new Position(st.fen); c.last = 0;
    for (let j = 0; j < n; j++) { const m = c.pos.parse(st.line[j].m); c.pos.make(m); c.last = m; }
    c.played = n;
    board.finish(); board.sync(c.pos); setDecor(); draw();
  };
  const back = () => { if (busy) return; if (c.played === 0) return goStep(L, L.k - 1); rebuild(c.played - 1); };
  const replay = () => { if (!busy) rebuild(0); };
  c.keyNext = () => (c.played >= st.line.length ? goStep(L, L.k + 1) : next());
  c.keyPrev = back;
  setDecor(); draw();
}

function lessonTry(L, st) {
  const side = st.side || 'w';
  const userTurn = side === 'b' ? BLACK : WHITE;
  const c = {
    pos: new Position(st.fen), last: 0, idx: 0, moves: [], solved: false, shown: false, busy: false, off: false, wrong: 0, hint: 0, userMoves: 0,
    canMove: () => !c.solved && !c.busy && c.pos.turn === userTurn,
    baseMarks: () => [...stdMarks(c.pos, c.last), ...c.extra],
    extra: [],
  };
  c.onBlockedClick = () => { if (c.solved) msg(t('solvedBlocked'), 'good'); };
  setCtrl(c);
  board.sync(c.pos); board.setSide(side);
  refreshMarks();
  const total = st.line.length;
  const userMovesNeeded = Math.ceil(total / 2);
  const taskLine = st.mateIn ? `<p class="goal">${esc(t('mateIn', { n: st.mateIn }))}</p>` : '';
  const draw = () => {
    panel({
      title: L.lesson.title, sub: t('yourTurnSub', { s: lessonSub(L) }), dots: lessonDots(L),
      body: `${taskLine}<p class="task">${fmt(st.task)}</p><p class="small">${esc((st.saysSide ? '' : t('youPlay', { c: t(side === 'w' ? 'whiteL' : 'blackL') })) + t('tapHow'))}</p>`,
      ctl: ctlButtons(),
    });
  };
  const ctlButtons = () => c.solved
    ? [{ label: '◀', cls: 'ghost sq', fn: () => goStep(L, L.k - 1) }, { label: t('bAgain'), cls: 'ghost', fn: () => runLessonStep(L) }, { label: t('bNext'), cls: 'go', id: 'nextBtn', fn: () => goStep(L, L.k + 1) }]
    : [{ label: '◀', cls: 'ghost sq', fn: () => goStep(L, L.k - 1) }, { label: t('bHint'), cls: 'ghost', id: 'hintBtn', fn: () => hint() }, { label: t('bSolution'), cls: 'ghost', fn: () => showSolution() }, { label: t('bSkip'), cls: 'ghost', fn: () => goStep(L, L.k + 1) }];

  const solved = text => {
    c.solved = true; c.busy = false;
    c.extra = [];
    board.setArrows([]);
    sound.good();
    setCtl(ctlButtons());
    msg(`✅ ${text || st.done || t('wellDone')}`, 'good');
    refreshMarks();
  };
  const reject = async (m, text) => {
    c.busy = true;
    sound.bad();
    const before = c.pos.clone();
    const lastBefore = c.last;
    await doMove(c, m);
    if (ctrl !== c) return;
    msg(text, 'bad');
    await sleep(750);
    if (ctrl !== c) return;
    c.pos = before; c.last = lastBefore;
    board.sync(c.pos); refreshMarks();
    c.busy = false;
    c.wrong++;
    if (c.wrong >= 2 && c.hint === 0) $('hintBtn') && $('hintBtn').classList.add('pulse');
  };
  const opponent = async m => {
    c.busy = true;
    await sleep(380);
    if (ctrl !== c) return;
    c.moves.push(c.pos.uci(m));
    await doMove(c, m);
    if (ctrl !== c) return;
    c.busy = false;
  };
  // off the script: the computer answers with its best move
  const reply = async () => {
    c.busy = true;
    const r = await ai.ask('think', st.fen, c.moves, { timeMs: 700 });
    if (ctrl !== c) return false;
    c.busy = false;
    if (!r.move) return false;
    await opponent(c.pos.parse(r.move));
    return ctrl === c;
  };
  const accept = async (m, scripted) => {
    c.busy = true;
    c.extra = []; board.setArrows([]); c.hint = 0;
    c.moves.push(c.pos.uci(m));
    c.userMoves++;
    await doMove(c, m);
    if (ctrl !== c) return false;
    if (scripted) c.idx++;
    else c.off = true;
    c.busy = false;
    return true;
  };

  c.userMove = async m => {
    if (c.busy) return;
    const mySan = c.pos.san(m);
    const expected = !c.off ? st.line[c.idx] : null;
    msg('');
    // 1. the scripted move
    if (expected && strip(mySan) === strip(expected)) {
      if (!(await accept(m, true))) return;
      if (c.idx >= total) return solved();
      // scripted reply
      const r = c.pos.parse(st.line[c.idx]);
      if (st.mateIn && c.pos.status().over) return solved();
      await opponent(r);
      if (ctrl !== c) return;
      c.idx++;
      if (c.idx >= total) return solved();
      msg(t('keepGoing'), 'good');
      return;
    }
    // 2. any mate is fine
    const test = c.pos.clone(); test.make(m);
    const status = test.status();
    if ((st.anyMate || st.mateIn) && status.kind === 'mate') { if (await accept(m, false)) solved(); return; }
    if (status.kind === 'stalemate') return reject(m, t('stalemate', { c: t(userTurn === WHITE ? 'black' : 'white') }));
    // 3. mate in N: does the move still force mate in time?
    if (st.mateIn) {
      const left = st.mateIn - c.userMoves - 1;
      if (left <= 0) return reject(m, t('notMate'));
      c.busy = true; msg(t('checking'));
      // a node limit instead of a time limit, so a slow phone gets the same answer
      const r = await ai.ask('think', st.fen, [...c.moves, c.pos.uci(m)], { maxDepth: 2 * left + 1, timeMs: 20000, nodeLimit: 3000000 });
      if (ctrl !== c) return;
      c.busy = false; msg('');
      if (r.mate !== null && r.mate < 0 && -r.mate <= left) {
        if (!(await accept(m, false))) return;
        await opponent(c.pos.parse(r.move));
        if (ctrl !== c) return;
        msg(t('keepGoing'), 'good');
        return;
      }
      return reject(m, t('noForce', { n: st.mateIn }));
    }
    // 4. an accepted alternative
    const alt = c.idx === 0 && st.also && Object.keys(st.also).find(k => strip(k) === strip(mySan));
    if (alt) { if (await accept(m, false)) solved(st.also[alt]); return; }
    // 5. any good move (checked by the computer)
    if (st.good) {
      c.busy = true; msg(t('checkingMove'));
      const r = await ai.ask('judge', st.fen, c.moves, { depth: 4 });
      if (ctrl !== c) return;
      c.busy = false; msg('');
      if (!r.list) return;
      const best = r.list[0].score, mine = r.list.find(x => x.uci === c.pos.uci(m));
      if (mine && mine.score >= best - st.good) {
        const want = c.off ? null : st.line[c.idx];
        if (!(await accept(m, false))) return;
        if (c.userMoves >= userMovesNeeded) return solved(want ? t('altSolved', { m: san(want) }) : t('altAllGood'));
        if (!(await reply())) return;
        msg(t('altKeep'), 'good');
        return;
      }
      return reject(m, t('notGood'));
    }
    reject(m, t(c.wrong >= 1 ? 'tryHint' : 'notQuite'));
  };

  const hint = async () => {
    if (c.solved || c.busy) return;
    $('hintBtn') && $('hintBtn').classList.remove('pulse');
    let mv = 0;
    if (!c.off && st.line[c.idx]) mv = c.pos.parse(st.line[c.idx]);
    else {
      c.busy = true; msg(t('thinking'));
      const left = (st.mateIn || 3) - c.userMoves;
      const r = await ai.ask('think', st.fen, c.moves, { maxDepth: 2 * left + 1, timeMs: 2500 });
      c.busy = false;
      if (ctrl !== c) return;
      mv = r.move ? c.pos.parse(r.move) : 0;
    }
    if (!mv) return;
    c.hint++;
    if (c.hint === 1) {
      c.extra = [{ sq: mFrom(mv), kind: 'hint' }];
      msg(`💡 ${st.hint && c.idx === 0 ? st.hint : t('hintPiece')}`, 'hint');
    } else {
      board.setArrows([{ from: mFrom(mv), to: mTo(mv), color: 'b' }]);
      c.extra = [{ sq: mFrom(mv), kind: 'hint' }];
      msg(t('hintArrow'), 'hint');
    }
    refreshMarks();
  };

  const showSolution = async () => {
    if (c.busy) return;
    c.busy = true; c.shown = true;
    c.pos = new Position(st.fen); c.last = 0; c.extra = []; c.idx = 0; c.moves = []; c.off = false;
    board.sync(c.pos); board.setArrows([]); refreshMarks();
    msg(t('watch'), 'hint');
    await sleep(500);
    for (const s of st.line) {
      if (ctrl !== c) return;
      const m = c.pos.parse(s);
      await doMove(c, m);
      await sleep(550);
    }
    if (ctrl !== c) return;
    c.solved = true; c.busy = false;
    setCtl(ctlButtons());
    msg(t('solShown', { done: st.done || '' }), 'hint');
  };
  c.keyNext = () => { if (c.solved) goStep(L, L.k + 1); };
  draw();
}

function lessonDone(L) {
  store.d.lessons[L.lesson.id] = 1; store.save();
  const pos = new Position(L.lesson.steps[L.lesson.steps.length - 1].fen);
  setCtrl({ pos, last: 0, canMove: () => false, baseMarks: () => [] });
  board.sync(pos); board.setMarks([]); board.setArrows([]);
  sound.win();
  const next = LESSONS[L.i + 1];
  const ch = CHALLENGES.find(c => c.lesson === L.lesson.id);
  panel({
    title: t('lessonComplete'), sub: lessonSub(L), dots: lessonDots(L),
    body: `<p>${t('finished', { t: esc(L.lesson.title) })}</p>` + (ch ? `<p>${t('practise', { t: esc(ch.title) })}</p>` : '')
      + (next ? `<p class="small">${esc(t('nextLesson', { t: next.title }))}</p>` : `<p>${esc(t('lastLesson'))}</p>`),
    ctl: [
      { label: t('bLessons'), cls: 'ghost', fn: () => show('lessons') },
      ch ? { label: t('bChallenge'), cls: 'ghost', fn: () => openChallenge(CHALLENGES.indexOf(ch)) } : null,
      next ? { label: t('bNextLesson'), cls: 'go', fn: () => openLesson(L.i + 1) } : { label: t('bChallenges'), cls: 'go', fn: () => show('challenges') },
    ],
  });
}

// =====================================================================================
// GAMES: challenges and free play
// =====================================================================================
function openChallenge(i) {
  const ch = CHALLENGES[i];
  if (!ch) return show('challenges');
  show('game');
  startGame({ kind: 'challenge', i, ch, fen: ch.fen, side: ch.side, aiOpts: ch.ai, title: ch.title });
}
function openFree(level, color, look = false) {
  const side = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
  put('level', level); put('color', color);
  show('game');
  startGame({ kind: 'free', level, color, look, fen: START_FEN, side, aiOpts: LEVELS[level].ai, title: t('gameTitle', { l: LEVELS[level].label }) });
}

// the level in a sentence: small letter, but German nouns keep their capital
const lvlName = l => (lang() === 'de' ? LEVELS[l].label : LEVELS[l].label.toLowerCase());

function startGame(cfg) {
  const userTurn = cfg.side === 'b' ? BLACK : WHITE;
  const c = {
    cfg, pos: new Position(cfg.fen), last: 0, moves: [], sans: [], over: false, thinking: false, token: 0, hints: 0, undone: false, peeked: false,
    gid: gameId(), kept: null,   // under "My games": its id there, and null (not yet), 'part' (not finished) or 'done'
    look: !!cfg.look, looked: !!cfg.look, view: null, prep: null,   // look ahead: on or off, ever used, the move you are looking at, what the engine knows
    canMove: () => !c.over && !c.thinking && !c.animating && !c.view && c.pos.turn === userTurn,
    baseMarks: () => { const x = c.view || c; return [...stdMarks(x.pos, x.last), ...c.extra]; }, extra: [],
  };
  c.onBlockedClick = () => { if (c.view) { if (!c.view.busy) showView(t('laChoose')); } else if (c.thinking) msg(t('waitThinking')); };
  setCtrl(c);
  board.finish(); board.sync(c.pos); board.setArrows([]); board.setSide(cfg.side);
  refreshMarks();
  c.firstTurn = c.pos.turn === WHITE ? 0 : 1;   // 0: white moved first in the move list
  const myMoves = () => { let n = 0; for (let j = 0; j < c.sans.length; j++) { const whiteMove = (j + c.firstTurn) % 2 === 0; if (whiteMove === (userTurn === WHITE)) n++; } return n; };

  const moveList = () => {
    if (!c.sans.length) return `<p class="small">${esc(t('noMoves'))}</p>`;
    let h = '<div class="moves">', num = new Position(cfg.fen).full, j = 0;
    if (c.firstTurn === 1) { h += `<span class="n">${num}.</span><span>…</span><span>${esc(san(c.sans[0]))}</span>`; j = 1; num++; }
    for (; j < c.sans.length; j += 2, num++) h += `<span class="n">${num}.</span><span>${esc(san(c.sans[j]))}</span><span>${c.sans[j + 1] ? esc(san(c.sans[j + 1])) : ''}</span>`;
    return h + '</div>';
  };
  const starsLine = () => {
    if (cfg.kind !== 'challenge') return '';
    const s = cfg.ch.stars, best = store.d.ch[cfg.ch.id] || 0;
    return `<p class="small">${esc(t('starsLine', { a: s[0], b: s[1] }) + (best ? t('yourBest', { s: '★'.repeat(best) }) : ''))}</p>`;
  };
  const draw = () => {
    const col = t(cfg.side === 'w' ? 'whiteL' : 'blackL');
    const goal = cfg.kind === 'challenge' ? `<p class="task">${fmt(cfg.ch.text)}</p>${starsLine()}` : `<p class="task">${esc(t('freeGoal', { l: lvlName(cfg.level), c: col }))}</p>`;
    panel({
      title: cfg.kind === 'challenge' ? cfg.ch.title : t('gameTitle', { l: LEVELS[cfg.level].label }), sub: cfg.kind === 'challenge' ? t('chSub', { n: cfg.i + 1, m: CHALLENGES.length, c: col }) : t('freeSub'),
      body: `${goal}${cfg.kind === 'free' ? '<p class="small" id="gRated"></p>' : ''}<div class="statusRow"><span id="gStatus"></span><span id="gCount"></span></div><div id="gMoves">${moveList()}</div>` +
        `<p class="minis"><button id="gLook" class="mini"></button><button id="gAna" class="mini hidden">${esc(t('bAnalyzeNow'))}</button></p>`,
      ctl: ctlNow(),
    });
    $('gLook').onclick = () => setLook(!c.look);
    $('gAna').onclick = () => { if (!c.over) c.peeked = true; openAnalysis(gameInfo()); };
    status();
  };
  // the buttons under the panel: during the game, or after it (then the analysis takes the place of hint and undo)
  const ctlNow = () => [
    { label: '←', cls: 'ghost sq', fn: () => quit(() => show(cfg.kind === 'challenge' ? 'challenges' : 'free')) },
    c.over ? { label: t('bAnalyze'), cls: 'go', fn: () => openAnalysis(gameInfo()) } : { label: t('bHint'), cls: 'ghost', id: 'hintBtn', fn: () => hint() },
    c.over ? null : { label: t('bUndo'), cls: 'ghost', id: 'undoBtn', fn: () => undo() },
    { label: t('bRestart'), cls: 'ghost', fn: () => quit(() => startGame(cfg)) },
  ];
  const status = () => {
    const s = $('gStatus'); if (!s) return;
    let k = '';
    if (c.over) k = 'sOver';
    else if (c.view) k = 'sLook';
    else if (c.thinking) k = 'sThinking';
    else if (c.pos.turn === userTurn) k = c.pos.inCheck() ? 'sCheck' : 'sYour';
    s.textContent = k ? t(k) : '…';
    $('gCount').textContent = t('sMoves', { n: myMoves() });
    $('gMoves').innerHTML = moveList();
    const pb = $('pBody'); if (c.sans.length) pb.scrollTop = pb.scrollHeight;
    if ($('undoBtn')) $('undoBtn').disabled = !c.moves.length;
    // a free game counts for your level without hint, undo or a look at the analysis
    if ($('gRated')) $('gRated').textContent = c.over ? '' : t(c.levelCounted ? 'rtCounted' : !rated() ? (c.look && !c.hints && !c.undone && !c.peeked ? 'rtNoCountLook' : 'rtNoCount') : myMoves() >= QUIT_LOSS ? 'rtCountsQuit' : 'rtCounts');
    // a free game can be stopped and analysed half way
    if ($('gAna')) $('gAna').classList.toggle('hidden', c.over || c.view || cfg.kind !== 'free' || myMoves() < 3);
    const lb = $('gLook');
    if (lb) { lb.textContent = t(c.look ? 'laOn' : 'laOff'); lb.setAttribute('aria-pressed', c.look); lb.classList.toggle('on', c.look); lb.classList.toggle('hidden', c.over || !!c.view); }
  };
  // keep a free game under "My games": s = the result, null while you are still playing (then only once there is something to see).
  // After undo in a finished game, that result stays until the game is finished again.
  const keepGame = s => {
    if (cfg.kind !== 'free' || !c.moves.length || (s === null && (c.kept === 'done' || (!c.kept && myMoves() < QUIT_LOSS)))) return;
    const m = c.moves.join(' ');
    if (c.kept === 'done') { const g = games.find(c.gid); if (g && g.k && g.m !== m) { c.gid = gameId(); c.eloId = ''; } }   // a finished game with a star stays as it was
    games.record({ id: c.gid, t: Date.now(), l: cfg.level, c: cfg.side, m, s, e: c.eloId, w: c.hints ? 'H' : c.undone ? 'U' : c.looked ? 'L' : c.peeked ? 'A' : '' });
    c.kept = s === null ? 'part' : 'done';
  };
  const rated = () => cfg.kind === 'free' && !c.hints && !c.undone && !c.peeked && !c.looked;
  // one game for your level (finished, or stopped half way = a loss); also to the score server
  const countGame = s => {
    const g = { id: gameId(), l: cfg.level, s, c: cfg.side, t: Date.now(), nm: linkedName().toLowerCase() };   // nm: '' = no name yet
    const r = addGame(store.d.elo, LEVELS[cfg.level].rating, s, g);
    store.d.eloOut = store.d.eloOut.concat([g]).slice(-300);
    c.levelCounted = true; c.eloId = g.id;
    return r;
  };
  // leaving a game that counts, after a few of your moves, is a loss (like resigning): ask first
  const atStake = () => cfg.kind === 'free' && !c.over && !c.counted && !c.pos.status().over && rated() && myMoves() >= QUIT_LOSS;
  const quit = go => {
    if (!atStake()) return go();
    endDialog({
      title: t('rtQuitT'), text: t('rtQuit'), stars: -1,
      buttons: [
        { label: esc(t('rtKeep')), cls: 'go', fn: () => {} },
        { label: esc(t('rtResign')), cls: 'ghost', fn: () => {
          if (ctrl === c && atStake()) {
            c.over = true; c.thinking = false; c.token++;
            store.d.free.l++;
            countGame(0);
            keepGame(0);
            c.counted = true;
            store.save();
            levelSync();
          }
          go();
        } },
      ],
    });
  };
  // what the analysis needs; it can bring you back to this game
  const gameInfo = () => ({
    fen: cfg.fen, moves: c.moves.slice(), side: cfg.side, kind: cfg.kind, over: c.over || c.pos.status().over,
    cache: c.analysis && c.analysis.key === c.moves.join(' ') ? c.analysis : null,
    keep: a => { c.analysis = a; if (cfg.kind === 'free') games.keepAnalysis(c.gid, a.key, a.data.summary.acc, a.evals); },
    id: cfg.kind === 'free' ? c.gid : null,
    back: () => resume(),
  });
  const resume = () => {
    show('game');
    setCtrl(c);
    c.token++; c.thinking = false; c.animating = false; c.extra = []; c.tip = null; c.view = null;
    board.finish(); board.sync(c.pos); board.setArrows([]); board.setSide(cfg.side);
    refreshMarks();
    draw();
    const st = c.pos.status();
    if (!c.over && st.over) return finish(st);
    if (!c.over && c.pos.turn !== userTurn) computer(); else watchOut();
  };
  // returns false if the game was undone / restarted / left during the animation; shown: the board already shows this move
  const play = async (m, shown = false) => {
    const tok = c.token;
    c.extra = []; board.setArrows([]); msg('');
    c.moves.push(c.pos.uci(m)); c.sans.push(c.pos.san(m));
    const q = c.pos.clone(); q.make(m);   // if this move ends the game, keep the result now: you may leave while it is still moving
    const st = q.status();
    keepGame(!st.over ? null : st.kind !== 'mate' ? 0.5 : st.winner === cfg.side ? 1 : 0);
    c.animating = true;
    if (shown) { c.pos.make(m); c.last = m; sel = -1; board.sync(c.pos); refreshMarks(); }
    else await doMove(c, m);
    if (ctrl !== c || tok !== c.token) return false;
    c.animating = false;
    status();
    return true;
  };
  const after = async () => {
    const st = c.pos.status();
    if (st.over) return finish(st);
    if (c.pos.turn !== userTurn) await computer();
  };
  const computer = async () => {
    const tok = ++c.token;
    c.thinking = true; status();
    const t0 = performance.now();
    const r = await ai.ask('think', cfg.fen, c.moves, cfg.aiOpts);
    const wait = 420 - (performance.now() - t0);
    if (wait > 0) await sleep(wait);
    if (ctrl !== c || tok !== c.token) return;
    c.thinking = false;
    if (!r.move) { status(); return; }
    if (!(await play(c.pos.parse(r.move)))) return;
    const st = c.pos.status();
    if (st.over) return finish(st);
    status();
    watchOut();
  };
  c.userMove = async m => {
    if (!c.canMove()) return;
    if (c.look) return tryMove(m);
    c.token++;
    if (!(await play(m))) return;
    await after();
  };

  // ---------- look ahead: first see what the opponent wants and what your move leads to, then decide ----------
  const setLook = on => {
    if (c.over || c.view) return;
    c.look = cfg.look = on;
    if (cfg.kind === 'free') put('look', on);
    if (on) { c.looked = true; c.tip = null; }
    else if (!myMoves() && !c.viewed) c.looked = false;   // switched off before it was used
    c.extra = []; board.setArrows([]); msg(''); refreshMarks();
    status();
    watchOut();
  };
  // what the engine thinks of the position before your move (once per position, in the background)
  const prepare = () => {
    const key = c.moves.join(' ');
    if (c.prep && c.prep.key === key) return c.prep;
    const p = { key, fen: c.pos.fen(), e0: null, danger: null };
    p.ready = (async () => {
      // without the moves before it: the engine treats a position that was seen once before as a draw
      const e0 = await ai.ask('think', p.fen, [], { timeMs: 800 });
      const threat = e0 && e0.move ? await ai.ask('threat', p.fen, [], { timeMs: 500 }) : null;
      if (!threat || threat.error) { if (c.prep === p) c.prep = null; return false; }
      try { p.danger = dangerFor({ fen: p.fen, threat }); } catch (e) { console.warn(e); p.danger = { kind: 'hint', reasons: [{ k: 'laCalm' }] }; }
      p.e0 = e0;
      return true;
    })();
    return (c.prep = p);
  };
  // your turn: is there something to watch out for?
  const watchOut = async () => {
    if (!c.look || c.over || c.thinking || c.view || c.pos.turn !== userTurn) return;
    const p = prepare();
    if (!p.e0) msg(t('laWait'), 'hint');
    if (!(await p.ready)) return;
    if (ctrl !== c || c.prep !== p || !c.look || c.over || c.thinking || c.view || (c.tip && c.tip.key === p.key) || c.moves.join(' ') !== p.key) return;
    const d = p.danger;
    c.extra = d.sq !== undefined ? [{ sq: d.sq, kind: 'r' }] : [];
    board.setArrows(d.arrow ? [d.arrow] : []);
    msg(d.reasons.map(say).join(' '), d.kind);
    refreshMarks();
  };
  // you picked a move: show it on the board, but it is not played yet
  const tryMove = async m => {
    const tok = ++c.token, p = prepare(), uci = c.pos.uci(m), name = san(c.pos.san(m));
    const v = c.view = { m, uci, name, pos: c.pos.clone(), last: c.last, k: 0, busy: true, info: null, line: [] };
    const gone = () => ctrl !== c || tok !== c.token || c.view !== v;
    c.extra = []; c.tip = null; c.viewed = true; board.setArrows([]);
    guardCtl(); setCtl(viewCtl()); status();
    msg(t('laThinking', { m: name }), 'hint');
    await doMove(v, m);
    if (gone()) return;
    const st = v.pos.status(), ok = await p.ready;
    if (gone()) return;
    const e1 = !ok ? null : st.over ? { score: 0, mate: null, pv: [] } : await ai.ask('think', v.pos.fen(), [], { timeMs: 800 });
    if (gone()) return;
    v.busy = false;
    if (ok && e1 && !e1.error) {
      let prev = null;
      if (c.moves.length) { const q = new Position(cfg.fen); for (const u of c.moves.slice(0, -1)) q.make(q.parse(u)); prev = q.fen(); }
      try { v.info = lookAhead({ fen: p.fen, prev, move: uci, e0: p.e0, e1, st }); v.line = v.info.line; } catch (e) { console.warn(e); }
    }
    showView();
  };
  // the position after your move and the first k moves of what can happen next
  const viewAt = k => { const q = c.pos.clone(); let last = c.view.m; q.make(last); for (const u of c.view.line.slice(0, k)) { last = q.parse(u); q.make(last); } return { pos: q, last }; };
  const showView = (extra = '') => {
    const v = c.view, n = v.line.length, opp = t(cfg.side === 'w' ? 'black' : 'white'), more = extra && ' ' + extra;
    setCtl(viewCtl());
    if (!v.info) return msg(t('laFail', { m: v.name }) + more, 'hint');
    if (v.k === 0) {
      const r = v.info.reply && v.pos.parse(v.info.reply);
      board.setArrows(r ? [{ from: mFrom(r), to: mTo(r), color: 'r' }] : []);
      return msg(v.info.reasons.map(say).join(' ') + (more || (n ? ' ' + t('laMore') : '')), v.info.kind);
    }
    board.setArrows([]);
    const name = san(viewAt(v.k - 1).pos.san(viewAt(v.k).last));
    msg(t(v.k % 2 ? 'laStepOpp' : 'laStepYou', { a: v.k, b: n, c: opp, m: name }) + (v.k === n && v.info.sum ? ' ' + say(v.info.sum) : '') + more, v.k === n ? v.info.kind : 'hint');
  };
  const step = async d => {
    const v = c.view;
    if (!v || v.busy || v.k + d < 0 || v.k + d > v.line.length) return;
    board.finish();
    v.k += d;
    if (d > 0) { const done = doMove(v, v.pos.parse(v.line[v.k - 1])); showView(); await done; }
    else { Object.assign(v, viewAt(v.k)); board.sync(v.pos); refreshMarks(); showView(); }
  };
  const otherMove = () => {
    if (!c.view) return;
    c.token++; c.view = null; c.extra = [];
    board.finish(); board.sync(c.pos); board.setArrows([]); refreshMarks();
    guardCtl(); setCtl(ctlNow()); msg(''); status();
    watchOut();
  };
  const playIt = async () => {
    const v = c.view;
    if (!v) return;
    c.token++; c.view = null;
    if (v.busy) ai.reset();   // don't wait for an answer nobody needs any more
    board.finish();
    if (v.k) board.sync(c.pos);
    guardCtl(); setCtl(ctlNow());
    if (!(await play(v.m, v.k === 0))) return;
    await after();
  };
  const viewCtl = () => {
    const v = c.view;
    return [
      { label: esc(t('laOther')), cls: 'ghost', id: 'laOther', fn: otherMove },
      { label: '◀', cls: 'ghost sq', id: 'laPrev', aria: t('laPrev'), disabled: v.busy || v.k <= 0, fn: () => step(-1) },
      { label: '▶', cls: 'ghost sq', id: 'laNext', aria: t('laNext'), disabled: v.busy || v.k >= v.line.length, fn: () => step(1) },
      { label: esc(t('laPlay')), cls: 'go', id: 'laPlay', fn: playIt },
    ];
  };
  c.keyNext = () => step(1);
  c.keyPrev = () => step(-1);
  const hint = async () => {
    if (!c.canMove()) return;
    const key = c.moves.join(' ');
    if (c.tip && c.tip.key === key) { c.tip.step = Math.min(3, c.tip.step + 1); showTip(c); return; }
    const tok = c.token;
    msg(t('hintThinking'), 'hint');
    c.thinking = true; status();
    const best = await ai.ask('think', cfg.fen, c.moves, { timeMs: 900 });
    const threat = best && best.move ? await ai.ask('threat', cfg.fen, c.moves, { timeMs: 600 }) : null;
    if (ctrl !== c || tok !== c.token) return;
    c.thinking = false;
    status();
    let data = null;
    try { data = best && best.move ? tipFor({ fen: cfg.fen, moves: c.moves, best, threat: threat && !threat.error ? threat : null }) : null; } catch (e) { console.warn(e); }
    if (!data) return msg('');
    c.hints++;   // one tip per position counts as one hint
    c.tip = { key, step: 1, data };
    status();    // the game no longer counts for your level
    showTip(c);
  };
  const undo = () => {
    if (!c.moves.length) return;
    if (myMoves() > 0) c.undone = true;
    c.token++;
    c.thinking = false; c.over = false; c.animating = false; c.view = null; c.prep = null;
    sel = -1;
    closeOverlays(); ai.reset(); board.finish();
    // take back to the last position where it was the player's turn, at least one of the player's moves
    let n = c.moves.length;
    const turnAt = k => ((c.firstTurn + k) % 2 === 0 ? WHITE : BLACK);
    do { n--; } while (n > 0 && turnAt(n) !== userTurn);
    if (turnAt(n) !== userTurn) n = 0;
    c.moves = c.moves.slice(0, n); c.sans = c.sans.slice(0, n);
    if (c.kept === 'part') keepGame(null);   // without the moves you took back
    c.pos = new Position(cfg.fen); c.last = 0;
    for (const u of c.moves) { const m = c.pos.parse(u); c.pos.make(m); c.last = m; }
    c.extra = []; c.tip = null; board.finish(); board.sync(c.pos); board.setArrows([]); refreshMarks();
    setCtl(ctlNow());
    msg('');
    status();
    if (c.pos.turn !== userTurn) computer(); else watchOut();
  };
  const finish = st => {
    c.over = true; c.thinking = false; setCtl(ctlNow()); status();
    const won = st.kind === 'mate' && st.winner === cfg.side;
    const lost = st.kind === 'mate' && !won;
    const why = { stalemate: t('whyStalemate'), repetition: t('whyRepetition'), fifty: t('whyFifty'), material: t('whyMaterial') }[st.kind] || '';
    let title, text, stars = 0;
    const n = myMoves();
    if (won) {
      sound.win();
      title = t('won');
      if (cfg.kind === 'challenge') {
        const s = cfg.ch.stars;
        stars = n <= s[0] ? 3 : n <= s[1] ? 2 : 1;
        const prev = store.d.ch[cfg.ch.id] || 0;
        if (stars > prev) { store.d.ch[cfg.ch.id] = stars; }
        text = t('needed', { n }) + (c.hints ? t('hintsUsed', { n: c.hints }) : '') + (stars < 3 ? t('forThree', { n: s[0] }) : t('perfect'));
      } else { if (!c.counted) store.d.free.w++; text = t('beatComputer', { l: lvlName(cfg.level), n }); }
    } else if (lost) {
      sound.bad();
      title = t('lost');
      text = t('lostText');
      if (cfg.kind === 'free' && !c.counted) store.d.free.l++;
    } else {
      sound.bad();
      title = t('draw');
      text = `${why} ${cfg.kind === 'challenge' ? t('mustWin') : ''}`;
      if (cfg.kind === 'free' && !c.counted) store.d.free.d++;
    }
    // your level: a finished free game without hint, undo or analysis, once
    let rate = '', rateDim = false, sendLevel = false;
    if (cfg.kind === 'free' && !c.counted) {
      if (rated()) {
        const r = countGame(won ? 1 : lost ? 0 : 0.5);
        rate = t('rtEnd', { a: r.r0, b: r.r1, d: signed(r.d) });
        sendLevel = true;
      } else { rate = t('rtEndNo'); rateDim = true; }
    } else if (cfg.kind === 'free' && c.levelCounted) {   // taken back after the end and played on
      const h = store.d.elo.hist.find(x => x.id === c.eloId);
      rate = h ? t('rtCountedAs', { s: h.s }) : t('rtCounted'); rateDim = true;
    }
    c.counted = true;   // a game counts once in the statistics, also after undo
    keepGame(won ? 1 : lost ? 0 : 0.5);
    store.save();
    if (sendLevel) levelSync();   // to the score server, if this device has a name
    const nextCh = cfg.kind === 'challenge' && CHALLENGES[cfg.i + 1];
    endDialog({
      title, text, rate, rateDim, stars: won && cfg.kind === 'challenge' ? stars : -1,
      buttons: [
        won && nextCh ? { label: t('bNextCh'), cls: 'go', fn: () => openChallenge(cfg.i + 1) } : null,
        { label: t('bAnalyze'), cls: won && nextCh ? 'ghost' : 'go', fn: () => openAnalysis(gameInfo()) },
        { label: t(won ? 'bPlayAgain' : 'bTryAgain'), cls: 'ghost', fn: () => startGame(cfg) },
        !won ? { label: t('bUndoLast'), cls: 'ghost', fn: () => undo() } : null,
        cfg.kind === 'free' && games.find(c.gid) ? starButton(c.gid) : null,
        { label: t('bLook'), cls: 'ghost', fn: () => closeOverlays() },
        { label: t('bMenu'), cls: 'ghost', fn: () => show('menu') },
      ],
    });
  };
  c.firstTurn = c.pos.turn === WHITE ? 0 : 1;
  draw();
  if (c.pos.turn !== userTurn) computer(); else watchOut();
}

function endDialog({ title, text, rate = '', rateDim = false, stars, buttons }) {
  $('endTitle').textContent = title;
  $('endText').textContent = text;
  $('endRate').textContent = rate;
  $('endRate').classList.toggle('hidden', !rate);
  $('endRate').classList.toggle('dim', rateDim);
  $('endStars').innerHTML = stars >= 0 ? `${'★'.repeat(stars)}<i>${'★'.repeat(3 - stars)}</i>` : '';
  const box = $('endBtns'); box.innerHTML = '';
  for (const b of buttons) {
    if (!b) continue;
    const el = document.createElement('button'); el.className = b.cls; el.innerHTML = b.label; el.onclick = () => { closeOverlays(); b.fn(); };
    if (b.wire) b.wire(el);   // a button that keeps the dialog open
    box.appendChild(el);
  }
  $('end').classList.remove('hidden');
  const first = box.querySelector('button'); if (first) first.focus();
}

// =====================================================================================
// ANALYSIS: the coach goes through a game and says what was good, what went wrong and what was better
// =====================================================================================
const CAT_CLS = { great: 'cGreat', best: 'cBest', good: 'cGood', inacc: 'cInacc', mistake: 'cMistake', blunder: 'cBlunder' };
const CAT_ARROW = { great: 'g', best: 'g', good: 'g', inacc: 'y', mistake: 'r', blunder: 'r' };
const AN_OPTS = { timeMs: 8000, nodeLimit: 120000, maxDepth: 14 };

// The engine looks at every position of a game, each without the moves before it (it treats a position that was seen once before as a draw).
// step(i): how far it is; returns false to stop. Returns the engine results, or null when it was stopped or did not work.
async function engineResults(before, step) {
  const evals = [];
  for (let i = 0; i < before.length; i++) {
    if (step(i) === false) return null;
    const r = await ai.ask('think', before[i].fen(), [], AN_OPTS);
    if (!r || r.error) return null;
    evals.push(r);
  }
  return evals;
}

// game: { id (under "My games"), fen, moves (uci), side, cache, evals (kept engine results), old (from "My games"), keep(analysis), back() }
// Did you play your opening (from the opening trainer)? Only the courses of your colour you have started.
// Returns { k: 'left' | 'they' | 'all', ply, course, book } or null.
function bookCheck(game, P) {
  if (game.fen !== START_FEN || !P.length) return null;
  const d = optrain.data();
  const mine = optrain.courses(game.side).filter(c => !d.off.includes(c.id) && Object.keys(d.lines).some(k => k.startsWith(c.id + ':')));
  if (!mine.length) return null;
  // the lines as far as you learn them (your level), not the whole line
  let live = [];
  for (const c of mine) for (const l of optrain.linesOf(c, d.level)) live.push({ c, mv: l.moves.map(strip) });
  let last = -1;
  for (let i = 0; i < P.length; i++) {
    const here = live.filter(x => x.mv.length > i);
    if (!here.length) break;   // past the end of every line: all good
    const s = strip(P[i].san), on = here.filter(x => x.mv[i] === s);
    if (on.length) { live = on; last = i; continue; }
    if (P[i].mine) return { k: 'left', ply: i, course: here[0].c, book: here[0].mv[i] };
    return i >= 2 ? { k: 'they', ply: i, course: here[0].c } : null;
  }
  return last >= 1 ? { k: 'all', ply: last, course: live[0].c } : null;
}

async function openAnalysis(game) {
  const start = new Position(game.fen);
  const userTurn = game.side === 'b' ? BLACK : WHITE;
  const c = {
    pos: start.clone(), last: 0, extra: [], token: 0,
    canMove: () => false,
    baseMarks: () => [...stdMarks(c.pos, c.last), ...c.extra],
  };
  setCtrl(c);
  show('game');
  board.finish(); board.sync(c.pos); board.setArrows([]); board.setSide(game.side);
  refreshMarks();
  const sub = t('anSub', { c: t(game.side === 'w' ? 'whiteL' : 'blackL') });
  const leave = () => { c.token++; game.back(); };
  const back = { label: '←', cls: 'ghost sq', fn: leave };
  const turnAt = i => ((start.turn === WHITE ? 0 : 1) + i) % 2 === 0 ? WHITE : BLACK;
  if (!game.moves.some((u, i) => turnAt(i) === userTurn)) {
    panel({ title: t('anTitle'), sub, body: `<p class="task">${esc(t('anNone'))}</p>`, ctl: [back] });
    return;
  }

  const before = [start.clone()];   // before[i]: the position before move i
  for (let i = 0; i < game.moves.length; i++) { const p = before[i].clone(); p.make(p.parse(game.moves[i])); before.push(p); }

  // 1. the engine looks at every position (takes a while: show how far it is)
  let A = game.cache && game.cache.data;
  if (!A && game.evals) {
    try { A = analyseGame({ fen: game.fen, moves: game.moves, evals: game.evals, userSide: game.side }); } catch (e) { console.warn(e); A = null; }
  }
  if (!A) {
    const n = game.moves.length;
    panel({ title: t('anTitle'), sub, body: `<p class="task" id="anProg"></p><div class="bar"><i id="anBar"></i></div>`, ctl: [back] });
    const evals = await engineResults(before, i => {
      if (ctrl !== c) return false;
      $('anProg').textContent = t('anWorking', { a: i, b: n });
      $('anBar').style.width = Math.round(100 * i / (n + 1)) + '%';
    });
    if (ctrl !== c) return;
    if (!evals) { $('anProg').textContent = t('anFail'); return; }
    try { A = analyseGame({ fen: game.fen, moves: game.moves, evals, userSide: game.side }); }
    catch (e) { console.warn(e); $('anProg').textContent = t('anFail'); return; }
    game.keep({ key: game.moves.join(' '), data: A, evals });
  }

  if (game.id) { collectGame(game.id); games.blunders(game.id, game.moves.join(' '), A.summary.counts.blunder); }   // your mistakes become exercises
  const P = A.plies, S = A.summary;
  let cur = -1;                      // -1: the summary; 0..n-1: looking at move cur; n: the end position
  const vt = cat => `<span class="vt ${CAT_CLS[cat]}">${esc(t(CAT_CLS[cat]))}</span>`;

  const moveList = () => {
    let h = '<div class="moves ana">', num = start.full, j = 0;
    const cell = i => `<button class="mv ${CAT_CLS[P[i].cat]}${P[i].mine ? ' mine' : ''}${i === cur ? ' on' : ''}" data-ply="${i}">${esc(san(P[i].san))}</button>`;
    if (start.turn === BLACK) { h += `<span class="n">${num}.</span><span>…</span>${cell(0)}`; j = 1; num++; }
    for (; j < P.length; j += 2, num++) h += `<span class="n">${num}.</span>${cell(j)}${P[j + 1] ? cell(j + 1) : '<span></span>'}`;
    return h + '</div>';
  };
  const wire = () => {
    for (const b of $('pBody').querySelectorAll('[data-ply]')) b.onclick = () => goto(+b.dataset.ply);
    for (const b of $('pBody').querySelectorAll('[data-lesson]')) b.onclick = () => openLesson(+b.dataset.lesson);
    const on = $('pBody').querySelector('.mv.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  };
  const showPos = i => {
    c.token++; board.finish();
    c.pos = before[i].clone(); c.last = i > 0 ? before[i - 1].parse(game.moves[i - 1]) : 0; c.extra = [];
    board.sync(c.pos); board.setArrows([]); refreshMarks();
  };

  // 2. the summary: accuracy, strong points, learning points with a lesson, and the move list
  const summary = () => {
    cur = -1;
    showPos(P.length);
    const chips = ['great', 'best', 'good', 'inacc', 'mistake', 'blunder'].filter(k => S.counts[k]).map(k => `<span class="vt ${CAT_CLS[k]}">${S.counts[k]}× ${esc(t(CAT_CLS[k]))}</span>`).join('');
    const learn = S.learn.map(l => {
      const li = l.lesson ? LESSONS.findIndex(L => L.id === l.lesson) : -1;
      const acts = (l.ply !== undefined ? `<button class="mini" data-ply="${l.ply}">${esc(t('bSeeMove'))}</button>` : '') +
        (li >= 0 ? `<button class="mini" data-lesson="${li}">${esc(t('bToLesson', { t: LESSONS[li].title }))}</button>` : '');
      const text = say(l.k === 'lNone' && game.kind === 'challenge' ? { k: 'lNoneCh' } : l);
      return `<li>${fmt(text)}${acts ? `<div class="acts">${acts}</div>` : ''}</li>`;
    }).join('');
    const bk = bookCheck(game, P);
    const book = bk ? `<div class="anH">📖 ${esc(t('anOpening'))}</div><ul class="pts"><li>${fmt(t(bk.k === 'left' ? 'anBookLeft' : bk.k === 'they' ? 'anBookThey' : 'anBookAll',
      { n: Math.floor(bk.ply / 2) + 1, o: opName(bk.course), m: bk.book ? san(bk.book) : '' }))}` +
      `<div class="acts"><button class="mini" data-ply="${bk.ply}">${esc(t('bSeeMove'))}</button></div></li></ul>` : '';
    const todo = game.id ? practice.ofGame(game.id) : [];
    const practise = () => startPractice(todo, { from: 'analysis', back: () => openAnalysis({ ...game, cache: { data: A } }) });
    panel({
      title: t('anTitle'), sub,
      body: `<div class="acc">${esc(t('anAcc', { n: S.acc }))}</div><div class="chips">${chips}</div>` +
        `<div class="anH">${esc(t('anStrong'))}</div><ul class="pts">${S.strong.map(s => `<li>${fmt(say(s))}</li>`).join('')}</ul>` +
        (learn ? `<div class="anH">${esc(t('anLearn'))}</div><ul class="pts">${learn}</ul>` : '') + book + moveList(),
      ctl: [back, todo.length ? { label: esc(t('bpShort', { n: todo.length })), cls: 'ghost gold', id: 'anPractise', aria: t('bpFromGame', { n: todo.length }), fn: practise } : null, { label: t('bSteps'), cls: 'go', fn: () => goto(firstMine()) }],
    });
    wire();
  };
  const firstMine = () => Math.max(0, P.findIndex(p => p.mine));
  const nextMistake = () => P.findIndex((p, j) => j > cur && p.mine && isMistake(p.cat));

  // 3. move by move: the position before the move, the move played (coloured by how good it was) and the better move in blue
  const goto = async (i, animate = false) => {
    i = Math.max(0, Math.min(P.length, i));
    const from = cur, wasLine = c.line;
    cur = i; c.line = false;
    if (animate && i === from + 1 && from >= 0 && !wasLine) {
      // play the move on the board (from its own position, also when the last animation is still running), then talk about the next one
      showPos(from);
      const tok = c.token;
      await doMove(c, c.pos.parse(game.moves[from]));
      if (ctrl !== c || tok !== c.token) return;
    }
    showPos(cur);
    const nb = nextMistake();
    const ctl = [
      { label: '←', cls: 'ghost sq', fn: summary },
      { label: '◀', cls: 'ghost sq', disabled: cur <= 0, fn: () => goto(cur - 1) },
      { label: '▶', cls: 'go sq', disabled: cur >= P.length, fn: () => goto(cur + 1, true) },
      { label: t('bNextMistake'), cls: 'ghost', disabled: nb < 0, fn: () => goto(nextMistake()) },
    ];
    if (cur >= P.length) {
      panel({ title: t('anTitle'), sub, body: `<p class="task">${esc(t(game.over ? 'sOver' : game.old ? 'gmStopped' : 'anStopped'))}</p><p><button class="mini" id="anSum">${esc(t('bSummary'))}</button></p>${moveList()}`, ctl });
      $('anSum').onclick = summary;
      wire();
      return;
    }
    const p = P[cur];
    const arrows = [{ from: mFrom(before[cur].parse(p.uci)), to: mTo(before[cur].parse(p.uci)), color: CAT_ARROW[p.cat] }];
    const showBetter = isMistake(p.cat) && p.best && p.best !== p.uci;
    if (showBetter) { const bm = before[cur].parse(p.best); arrows.push({ from: mFrom(bm), to: mTo(bm), color: 'b' }); }
    board.setArrows(arrows);
    const col = t(p.side === 'w' ? 'white' : 'black');
    const who = p.mine ? t('anYouPlayed', { m: san(p.san) }) : t('anTheyPlayed', { c: col, m: san(p.san) });
    panel({
      title: t('anTitle'), sub,
      body: `<p class="task">${vt(p.cat)}${fmt(who)}</p>` +
        (showBetter && p.pv.length ? `<p><button class="mini" id="anLine">${esc(t('bShowLine'))}</button></p>` : '') + moveList(),
      ctl,
    });
    // the coach's words: everything for your own moves; for the opponent only a mate or a mistake (the texts talk to "you")
    let text = '', kind = 'good';
    if (p.mine) {
      text = p.reasons.map(say).join(' ');
      kind = p.cat === 'mistake' || p.cat === 'blunder' ? 'bad' : p.cat === 'inacc' ? 'hint' : 'good';
    } else if (p.reasons.some(r => r.k === 'rMate')) { text = t('anTheyMate', { c: col }); kind = 'bad'; }
    else if (isMistake(p.cat)) {
      text = t(p.cat === 'inacc' ? 'anOppInacc' : 'anOppMistake', { c: col }) + (p.bestSan ? ' ' + say({ k: 'rBetter', v: { m: p.bestSan, l: p.line } }) : '');
      kind = 'hint';
    }
    msg(text, kind);
    if ($('anLine')) $('anLine').onclick = () => (c.line ? goto(cur) : showLine(p));
    wire();
  };
  // play the better line on the board
  const showLine = async p => {
    showPos(cur);
    c.line = true;
    const tok = c.token;
    $('anLine').textContent = t('bStopLine');
    for (const u of p.pv) {
      const m = c.pos.parse(u);
      if (!m) break;
      await doMove(c, m);
      if (ctrl !== c || tok !== c.token) return;
      await sleep(450);
      if (ctrl !== c || tok !== c.token) return;
    }
  };
  c.keyNext = () => (cur < 0 ? goto(firstMine()) : cur < P.length && goto(cur + 1, true));
  c.keyPrev = () => (cur > 0 ? goto(cur - 1) : cur === 0 ? summary() : null);
  summary();
}

// =====================================================================================
// MY GAMES: look back at your last games against the computer (games.js), a star keeps a game for good
// =====================================================================================
const resOf = g => t(g.s === 1 ? 'rsW' : g.s === 0 ? 'rsL' : g.s === null ? 'gmOpen' : 'rsD');
// a game that counted: with the first result, also when you took moves back after the end and played on
const countText = (g, h) => t(h.s === g.s ? 'gmCounts' : 'gmCountsAs', { d: signed(h.d), s: h.s });
const gameName = g => resOf(g) + (g.l === 'friend' ? ' · ' + t('frVs', { n: g.o || t('frFriend') }) : Object.keys(LEVELS).includes(g.l) ? ' · ' + LEVELS[g.l].label : '');
function gameDate(ms) {
  const d = new Date(ms), o = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
  if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
  return d.toLocaleString(lang(), o);
}
// a star button that shows and switches the star of one game (text: with words, else only the star)
function wireStar(el, id, text = true, name = '') {
  let last = 0;
  const draw = () => {
    const on = !!(games.find(id) || {}).k;
    el.textContent = (on ? '★' : '☆') + (text ? ' ' + t(on ? 'gmKept' : 'gmKeep') : '');
    el.classList.toggle('on', on);
    el.setAttribute('aria-pressed', on);
    if (!text) { el.setAttribute('aria-label', t('gmKeep') + ': ' + name); el.title = t(on ? 'gmKept' : 'gmKeep'); }
  };
  el.onclick = e => {
    if (e.detail > 0 && performance.now() - last < 400) return;   // a double tap must not switch it off again
    last = performance.now();
    games.star(id, !(games.find(id) || {}).k); draw();
  };
  draw();
}
const starButton = id => ({ label: '', cls: 'ghost star', fn: () => {}, wire: el => wireStar(el, id) });

const WHY = { H: 'gmNoH', U: 'gmNoU', L: 'gmNoL', A: 'gmNoA' };   // the help that made a game not count
let gmPick = null;   // the games ticked to delete (a Set of ids), null when you are not choosing
let gmNote = '';     // what just happened ("2 games deleted")

// ask first, then delete these games with their exercises; done: what to do after that
function askDelete(ids, done) {
  const n = ids.length, x = ids.reduce((s, id) => s + practice.ofGame(id).length, 0);
  endDialog({
    title: t('gmDelT', { n }), text: t('gmDelX', { n, x }), stars: -1,
    buttons: [
      { label: esc(t('gmDelNo')), cls: 'go', fn: () => {} },
      { label: '🗑 ' + esc(t('gmDelYes')), cls: 'ghost', fn: () => { if (games.remove(ids)) { practice.dropGames(ids); done(t('gmGone', { n })); } },
        // the second tap of a double tap must not land here
        wire: el => { const go = el.onclick, at = performance.now(); el.onclick = () => { if (performance.now() - at > 500) go(); }; } },
    ],
  });
}

function renderGames() {
  const L = games.list(), cnt = games.counted(L, store.d.elo.hist);
  if (!L.length) gmPick = null;
  if (gmPick) gmPick = new Set([...gmPick].filter(id => L.some(g => g.id === id)));
  $('gmMsg').textContent = gmNote;
  $('gamesInfo').textContent = t(gmPick ? 'gmPickInfo' : L.length ? 'gmInfo' : 'gmNone', { n: games.RECENT });
  $('gmCnt').textContent = L.length && !gmPick ? t('gmCnt', { a: cnt.size, n: L.length, b: Math.max(0, store.d.elo.n - cnt.size) }) : '';   // b: at the bottom (gmOut)
  // games that count but are not in this list: the latest ones, so you can see which
  const seen = new Set(cnt.values()), out = store.d.elo.hist.filter(h => !seen.has(h) && Number.isFinite(h.t)).sort((x, y) => y.t - x.t);
  const nOut = Math.max(0, store.d.elo.n - cnt.size);
  $('gmOut').innerHTML = !out.length || !L.length || gmPick ? '' : `<b>${esc(t('gmOut', { n: nOut }))}</b>` +
    out.slice(0, 5).map(h => `<span>${esc(`${gameDate(h.t)} · ${gameName({ s: h.s, l: h.l })} (${signed(h.d)})`)}</span>`).join('') +
    (nOut > 5 ? `<span>${esc(t('gmOutMore', { n: nOut - Math.min(5, out.length) }))}</span>` : '') + `<span>${esc(t('gmOutWhy'))}</span>`;
  $('gmChoose').classList.toggle('hidden', !L.length || !!gmPick);
  $('gmBar').classList.toggle('hidden', !gmPick);
  const bar = () => { $('gmDel').textContent = '🗑 ' + t('gmDelN', { n: gmPick.size }); $('gmDel').disabled = !gmPick.size; };
  if (gmPick) bar();
  $('gameList').innerHTML = L.map(g => {
    const n = g.m.split(' ').length, mine = g.c === 'w' ? Math.ceil(n / 2) : Math.floor(n / 2);
    const bits = [t(g.c === 'w' ? 'cWhite' : 'cBlack'), t('gmMoves', { n: mine }), gameDate(g.t)];
    if (Number.isFinite(g.acc)) bits.push(t('anAcc', { n: g.acc }));
    if (Number.isInteger(g.bl)) bits.push(t('gmBl', { n: g.bl }));
    const cls = g.s === 1 ? 'gW' : g.s === 0 ? 'gL' : '', sign = g.s === 1 ? '✓' : g.s === 0 ? '✕' : g.s === null ? '…' : '½';
    const text = `<span class="num ${cls}" aria-hidden="true">${sign}</span><span class="it"><b>${esc(gameName(g))}</b><small>${esc(bits.join(' · '))}</small>${cnt.has(g.id) ? `<small class="cnt">${esc(countText(g, cnt.get(g.id)))}</small>` : WHY[g.w] && !g.e ? `<small>${esc(t('gmNo', { w: t(WHY[g.w]) }))}</small>` : ''}</span>`;
    if (gmPick) return `<div class="gmRow"><button class="item pick" data-pick="${esc(g.id)}" role="checkbox" aria-checked="${gmPick.has(g.id)}">${text}${g.k ? '<span class="stars" aria-hidden="true">★</span>' : ''}<span class="tick" aria-hidden="true">✓</span></button></div>`;
    return `<div class="gmRow"><button class="item" data-g="${esc(g.id)}">${text}</button><button class="ghost sq star" data-star="${esc(g.id)}"></button></div>`;
  }).join('');
  for (const b of $('gameList').querySelectorAll('[data-pick]')) b.onclick = () => {
    const id = b.dataset.pick, on = !gmPick.has(id);
    if (on) gmPick.add(id); else gmPick.delete(id);
    b.setAttribute('aria-checked', on);
    bar();
  };
  for (const b of $('gameList').querySelectorAll('[data-g]')) b.onclick = () => openReplay(b.dataset.g);
  for (const b of $('gameList').querySelectorAll('[data-star]')) { const g = L.find(x => x.id === b.dataset.star); wireStar(b, g.id, false, gameName(g) + ', ' + gameDate(g.t)); }
}

function wireGames() {
  $('gmChoose').onclick = () => { gmPick = new Set(); gmNote = ''; renderGames(); };
  $('gmStop').onclick = () => { gmPick = null; renderGames(); };
  $('gmDel').onclick = () => { if (gmPick && gmPick.size) askDelete([...gmPick], note => { gmPick = null; gmNote = note; renderGames(); }); };
}

// play through a kept game; at: how many moves are on the board, from: the screen to go back to
function openReplay(id, at = 0, from = 'games') {
  const g = games.find(id);
  if (!g) return show('games');
  const pos = [new Position()], ms = [], sans = [];   // pos[i]: the position after i moves
  for (const u of g.m.split(' ')) {
    const p = pos[ms.length].clone(), m = p.parse(u);
    if (!m) break;
    const s = p.san(m);
    if (!p.make(m)) break;
    ms.push(m); sans.push(s); pos.push(p);
  }
  const n = ms.length, moves = g.m.split(' ').slice(0, n), over = pos[n].status().over;
  const lv = games.counted(games.list(), store.d.elo.hist).get(id);   // what it did for your level
  let cur = Math.max(0, Math.min(n, at));
  const c = { pos: pos[0].clone(), last: 0, token: 0, canMove: () => false, baseMarks: () => stdMarks(c.pos, c.last) };
  show('game');
  setCtrl(c);
  board.finish(); board.setArrows([]); board.setSide(g.c);
  const showPos = i => { board.finish(); c.pos = pos[i].clone(); c.last = i ? ms[i - 1] : 0; board.sync(c.pos); refreshMarks(); };
  const cell = i => `<button class="mv${(i % 2 === 0) === (g.c === 'w') ? ' mine' : ''}" data-ply="${i + 1}">${esc(san(sans[i]))}</button>`;
  let list = '<div class="moves ana">';
  for (let j = 0; j < n; j += 2) list += `<span class="n">${j / 2 + 1}.</span>${cell(j)}${j + 1 < n ? cell(j + 1) : '<span></span>'}`;
  panel({
    title: gameName(g), sub: `${gameDate(g.t)} · ${t('gmYou', { c: t(g.c === 'w' ? 'whiteL' : 'blackL') })}`,
    body: `<p class="minis"><button class="mini star" id="rpStar"></button><button class="mini" id="rpDel">🗑 ${esc(t('gmDelYes'))}</button></p>${lv ? `<p class="small cnt">${esc(t('rtEnd', { a: lv.r - lv.d, b: lv.r, d: signed(lv.d) }))}${lv.s === g.s ? '' : '<br>' + esc(countText(g, lv))}</p>` : ''}${list}</div>`,
    ctl: [
      { label: '←', cls: 'ghost sq', aria: t('aBack'), fn: () => show(from) },
      { label: '◀', cls: 'ghost sq', id: 'rpPrev', aria: t('laPrev'), fn: () => goto(cur - 1) },
      { label: '▶', cls: 'go sq', id: 'rpNext', aria: t('laNext'), fn: () => goto(cur + 1, true) },
      { label: t('bAnalyze'), cls: 'ghost', fn: () => openAnalysis({
        id, fen: START_FEN, moves, side: g.c, kind: 'free', over, old: true, evals: n === g.m.split(' ').length ? games.analysisOf(id) : null,
        keep: a => games.keepAnalysis(id, a.key, a.data.summary.acc, a.evals), back: () => openReplay(id, cur, from),
      }) },
    ],
  });
  wireStar($('rpStar'), id);
  $('rpDel').onclick = () => askDelete([id], note => { show('games'); gmNote = note; renderGames(); });
  const text = () => {
    let s = t('gmStart');
    if (cur) {
      const mine = (cur % 2 === 1) === (g.c === 'w');
      s = t(mine ? 'laStepYou' : 'laStepOpp', { a: cur, b: n, c: t(cur % 2 === 1 ? 'white' : 'black'), m: san(sans[cur - 1]) });
      if (cur === n) s += ' ' + (over ? resOf(g) + '.' : t('gmStopped'));
    }
    msg(s);   // above the buttons: stays in view while the move list scrolls
    $('rpPrev').disabled = cur <= 0; $('rpNext').disabled = cur >= n;
    for (const b of $('pBody').querySelectorAll('[data-ply]')) b.classList.toggle('on', +b.dataset.ply === cur);
    const on = $('pBody').querySelector('.mv.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  };
  // one step ahead is played on the board, every other jump is shown at once
  const goto = async (i, animate = false) => {
    i = Math.max(0, Math.min(n, i));
    if (i === cur) return;
    const tok = ++c.token, from = cur;
    cur = i;
    text();
    if (animate && i === from + 1) {
      showPos(from);
      await doMove(c, ms[from]);
      if (ctrl !== c || tok !== c.token) return;
    }
    showPos(cur);
  };
  for (const b of $('pBody').querySelectorAll('[data-ply]')) b.onclick = () => goto(+b.dataset.ply);
  c.keyNext = () => goto(cur + 1, true);
  c.keyPrev = () => goto(cur - 1);
  showPos(cur);
  text();
}

// =====================================================================================
// PRACTISE MY BLUNDERS: the board from just before a mistake in your own game, find a better move (practice.js)
// =====================================================================================
const PR_SET = 5;   // exercises in one go
const GONE = { score: 0, mate: null, move: null, pv: [] };   // "engine result" of a finished game
// the coach's reasons for an exercise, made again from the kept engine results, so a better text also reaches exercises collected earlier
function whyAgain(x) {
  try {
    const p = analyseGame({ fen: x.fen, moves: [x.u], evals: [x.e0, x.e1], userSide: x.c }).plies[0];
    if (p && isMistake(p.cat) && p.reasons.length) return p.reasons;
  } catch (e) { console.warn(e); }
  return x.r;
}
let prNote = null;   // what the search found: [text key, values]
const nextBack = n => t('bpNext', { n });

// the mistakes of an analysed game become exercises, once per game
function collectGame(id) {
  const g = games.find(id), evals = g && !g.b ? games.analysisOf(id) : null;
  if (!evals) return 0;
  let n = 0;
  try {
    n = practice.collect(g, analyseGame({ fen: START_FEN, moves: g.m.split(' '), evals, userSide: g.c }), evals);
  } catch (e) { console.warn(e); }
  if (n >= 0) games.collected(id, g.m);
  return Math.max(0, n);
}
// blunders of games that were analysed before these were counted: one game at a time, then draw the screen again
function countBlunders(draw) {
  const run = ++counting, todo = games.list().filter(g => g.acc !== undefined && g.bl === undefined);
  let n = 0;
  const step = () => {
    if (run !== counting) return;   // another screen
    const g = todo.shift(), evals = g && games.analysisOf(g.id);
    let ok = !!g;
    if (evals) {
      try { ok = games.blunders(g.id, g.m, analyseGame({ fen: START_FEN, moves: g.m.split(' '), evals, userSide: g.c }).summary.counts.blunder) || !games.find(g.id); n++; } catch (e) { console.warn(e); }
    }
    if (ok) setTimeout(step, 10); else if (n) draw();   // done, or it could not be kept (storage full)
  };
  if (todo.length) setTimeout(step, 100);
}
function collectGames() { for (const g of games.list()) if (!g.b && g.acc !== undefined) collectGame(g.id); }

// your progress: a bar per game with how many blunders you made, and whether that gets better
const PG_BARS = 12;
let pgSel = '';   // the bar you tapped (id of the game)
function progressHtml() {
  const P = games.progress();
  if (!P.length) return '';
  const L = P.slice(-PG_BARS), top = Math.max(1, ...L.map(x => x.bl)), tr = games.trend(P);
  const num = x => x.toLocaleString(lang(), { maximumFractionDigits: 1 });
  const text = !tr ? t('pgMore', { n: 4 - P.length }) : t(tr.a < tr.b ? 'pgLess' : tr.a > tr.b ? 'pgUp' : 'pgSame', { k: tr.k, a: num(tr.a), b: num(tr.b) });
  const day = ms => new Date(ms).toLocaleDateString(lang(), { day: 'numeric', month: 'short' });
  return `<div class="anH">${esc(t('pgTitle'))}</div><p class="small">${esc(text)}</p>
    <div class="pgBars">${L.map((x, i) => `<button class="pgB${x.bl ? '' : ' zero'}" data-pg="${i}" aria-pressed="false" aria-label="${esc(pgLine(x))}"><b>${x.bl}</b><i style="height:${Math.max(3, Math.round(64 * x.bl / top))}px"></i></button>`).join('')}</div>
    <div class="pgAx${L.length < 7 ? ' few' : ''}">${L.map((x, i) => (i === 0 || i === L.length - 1 ? `<span>${esc(day(x.t))}</span>` : L.length < 7 ? '<span></span>' : '')).join('')}</div>
    <p class="small" id="pgTip" role="status">${esc(t('pgTap'))}</p>`;
}
const pgLine = x => [gameDate(x.t), gameName(x), t('gmBl', { n: x.bl }), Number.isFinite(x.acc) ? t('anAcc', { n: x.acc }) : ''].filter(Boolean).join(' · ');
function wireProgress() {
  const L = games.progress().slice(-PG_BARS), bars = [...$('prBox').querySelectorAll('[data-pg]')];
  for (const b of bars) b.onclick = () => {
    const x = L[+b.dataset.pg];
    if (!x) return;
    pgSel = x.id;
    for (const y of bars) { y.classList.toggle('on', y === b); y.setAttribute('aria-pressed', y === b); }
    $('pgTip').innerHTML = esc(pgLine(x)) + (games.find(x.id) ? `<br><button class="mini" id="pgSee" style="margin-top:6px">${esc(t('pgSee'))}</button>` : '');
    if ($('pgSee')) $('pgSee').onclick = () => openReplay(x.id, 0, 'practice');
  };
  const i = pgSel ? L.findIndex(x => x.id === pgSel) : -1;   // drawn again: keep it
  if (bars[i]) bars[i].onclick();
}

function renderPractice() {
  const n = practice.counts(), todo = games.list().filter(g => !g.b).length, all = n.due + n.later + n.learned;
  $('prMsg').textContent = prNote ? t(...prNote) : '';
  $('prInfo').textContent = t(all || todo ? 'bpInfo' : games.list().length ? 'bpNoneFound' : 'bpNone');
  const tile = (x, k) => `<div><b>${x}</b><span>${esc(t(k))}</span></div>`;
  const set = Math.min(PR_SET, n.due), extra = Math.min(PR_SET, n.later + n.learned);
  const find = todo ? `<button id="prFind" class="${n.due ? 'ghost' : 'go big mid'}">${esc(t('bpFind', { n: todo }))}</button>` : '';
  const seen = new Set();   // one per lesson, like in the analysis
  const top = practice.kinds().filter(([k]) => LEARN[k] && !seen.has(LEARN[k].lesson) && seen.add(LEARN[k].lesson)).slice(0, 3).map(([k, x]) => {
    const li = LESSONS.findIndex(l => l.id === LEARN[k].lesson);
    return `<li>${fmt(say({ k: LEARN[k].k, v: { n: x } }))}${li >= 0 ? `<div class="acts"><button class="mini" data-lesson="${li}">${esc(t('bToLesson', { t: LESSONS[li].title }))}</button></div>` : ''}</li>`;
  }).join('');
  $('prBox').innerHTML = (all ? `<div class="tiles">${tile(n.due, 'bpNow')}${tile(n.later, 'bpLater')}${tile(n.learned, 'bpLearned')}</div>` : '') +
    (search ? `<p class="task" id="prProg"></p><div class="bar"><i id="prBar"></i></div>` : '') +
    (n.due ? `<button id="prGo" class="go big mid">${esc(t('bpStart', { n: set }))}</button>` : '') +   // also while it is searching (that stops it)
    (search ? ''
      : (!n.due && all ? `<p class="task">${esc(t('bpToday') + (n.later ? ' ' + nextBack(n.next) : ''))}</p>` : '') + find +
        (!n.due && extra ? `<button id="prExtra" class="ghost">${esc(t('bpExtra', { n: extra }))}</button>` : '') +
        (!all && !todo ? `<button id="prPlay" class="go big mid">${esc(t('mFree'))}</button>` : '')) +
    (top ? `<div class="anH">${esc(t('bpWhere'))}</div><ul class="pts">${top}</ul>` : '') + progressHtml();
  wireProgress();
  const on = (id, fn) => { if ($(id)) $(id).onclick = fn; };
  on('prGo', () => startPractice(practice.next(PR_SET)));
  on('prExtra', () => startPractice(practice.next(PR_SET, { extra: true }), { extra: true }));
  on('prFind', findBlunders);
  on('prPlay', () => show('free'));
  for (const b of $('prBox').querySelectorAll('[data-lesson]')) b.onclick = () => openLesson(+b.dataset.lesson);
  if (search) searchBar();
}
function searchBar() {
  if (!search || !$('prProg')) return;
  $('prProg').textContent = t('bpFinding', { g: search.g, h: search.h, a: search.a, b: search.b });
  $('prBar').style.width = Math.round(100 * search.a / (search.b + 1)) + '%';
}
// the engine goes through the games it has not seen yet; leaving the screen stops it (the games that are done stay done)
async function findBlunders() {
  if (search) return;
  const todo = games.list().filter(g => !g.b), run = search = { g: 0, h: todo.length, a: 0, b: 1 };
  let found = 0, failed = false;
  prNote = null;
  for (const g of todo) {
    run.g++; run.a = 0;
    const moves = g.m.split(' '), before = [new Position(START_FEN)];
    let ok = true;
    for (const u of moves) { const p = before[before.length - 1].clone(), m = p.parse(u); if (!m || !p.make(m)) { ok = false; break; } before.push(p); }
    if (!ok) { games.collected(g.id, g.m); continue; }   // a damaged game: never mind
    run.b = moves.length;
    renderPractice();
    const evals = await engineResults(before, i => { if (search !== run) return false; run.a = i; searchBar(); });
    if (search !== run) return;
    if (!evals) { failed = true; break; }
    try {
      const S = analyseGame({ fen: START_FEN, moves, evals, userSide: g.c }).summary;
      games.keepAnalysis(g.id, g.m, S.acc, evals); games.blunders(g.id, g.m, S.counts.blunder);
    } catch (e) { console.warn(e); failed = true; break; }
    found += collectGame(g.id);
    if (!(games.find(g.id) || { b: 1 }).b) { failed = true; break; }   // it could not be kept (storage full)
  }
  search = null;
  prNote = failed ? ['anFail'] : ['bpFound', { n: found }];
  renderPractice();
}

// play a list of exercises; from: 'analysis' when it was started there (back goes there too)
function startPractice(ids, { from = '', back = () => show('practice'), extra = false, seen = [] } = {}) {
  const L = [];
  for (const id of ids) { const x = practice.open(id); if (x) L.push(x); else practice.drop(id); }
  if (!L.length) return back();
  show('game');
  runExercise({ L, k: 0, res: [], from, back, extra, seen: [...seen, ...ids] });
}

function runExercise(S) {
  const x = S.L[S.k];
  guardCtl();   // the second tap of a double tap must not skip it or go back
  if (!x) return practiceDone(S);
  const userTurn = x.c === 'b' ? BLACK : WHITE, col = t(x.c === 'w' ? 'whiteL' : 'blackL');
  const c = {
    pos: new Position(x.prev || x.fen), last: 0, extra: [], busy: true, solved: false, shown: false, try: null, tip: null, wrong: 0, near: 0, help: false,
    fen: x.fen, prev: x.prev, e0: x.e0,   // the position to solve; it moves on in a mate of more than one move
    canMove: () => !c.solved && !c.busy && !c.try && c.pos.turn === userTurn,
    baseMarks: () => [...stdMarks(c.pos, c.last), ...c.extra],
  };
  c.onBlockedClick = () => {
    if (c.try && performance.now() - c.try.at > 700) retry();   // tap the board to take your move back
  };
  setCtrl(c);
  board.finish(); board.setArrows([]); board.sync(c.pos); board.setSide(x.c);
  refreshMarks();

  const dots = () => S.L.map((y, j) => (j === S.k ? 'cur' : S.res[j] === true ? 'on' : S.res[j] === false ? 'no' : ''));
  const draw = (after = null) => {
    const g = LEVELS[x.l] ? LEVELS[x.l].label + ' · ' : '';
    panel({
      title: t('hPractice'), sub: t('bpSub', { a: S.k + 1, b: S.L.length, g: g + gameDate(x.t) }), dots: dots(),
      body: after !== null
        ? `<p class="task"><span class="vt ${QCLS[x.q] || QCLS.m}">${esc(t(QCLS[x.q] || QCLS.m))}</span>${fmt(t('bpInGame', { m: san(x.s) }))}</p><p>${fmt(whyAgain(x).filter(r => r && typeof r.k === 'string').map(say).join(' '))}</p>` +
          (after ? `<p class="small">${esc(after)}</p>` : '')
        : `<p class="task">${fmt(t('bpTask', { c: col }))}</p><p class="small">${esc(t('bpAsk'))}</p><ol class="ask"><li>${esc(t('bpAsk1'))}</li><li>${esc(t('bpAsk2'))}</li><li>${esc(t('bpAsk3'))}</li></ol>`,
      ctl: ctl(),
    });
  };
  const leave = { label: '←', cls: 'ghost sq', aria: t('aBack'), fn: () => S.back() };
  const ctl = () => c.solved
    ? [leave, { label: t('bAgain'), cls: 'ghost', fn: () => runExercise(S) }, { label: t(S.k + 1 < S.L.length ? 'bNext' : 'bpFinish'), cls: 'go', id: 'nextBtn', fn: () => go() }]
    : c.try
      ? [leave, { label: t('bSolution'), cls: 'ghost', fn: () => solution() }, { label: t('bTryAgain'), cls: 'go', id: 'retryBtn', fn: () => retry() }]
      : [leave, { label: t('bHint'), cls: 'ghost', id: 'hintBtn', fn: () => hint() }, { label: t('bSolution'), cls: 'ghost', fn: () => solution() }, { label: t('bSkip'), cls: 'ghost', fn: () => go() }];
  const go = () => { S.k++; runExercise(S); };

  // done: by yourself means without a wrong move, a hint or the solution (one "almost" is fine); the first time counts
  const finish = text => {
    c.solved = true; c.busy = false; c.extra = []; c.try = null;
    let when = '';
    if (S.res[S.k] === undefined) {
      const own = !c.wrong && !c.help && c.near < 2;
      S.res[S.k] = own;
      const days = practice.grade(x.id, own);
      when = days === 0 ? t('bpLearnt') : days ? t('bpBack', { n: days, own }) : '';
    }
    guardCtl();
    draw(when);
    msg(text, c.shown ? 'hint' : 'good');
    refreshMarks();
  };

  const retry = () => {
    const y = c.try;
    if (!y) return;
    c.try = null; c.pos = y.pos; c.last = y.last; c.extra = [];
    board.finish(); board.sync(c.pos); board.setArrows([]); refreshMarks();
    guardCtl(); setCtl(ctl()); msg('');
    if (c.wrong + c.near >= 2 && !c.help && $('hintBtn')) $('hintBtn').classList.add('pulse');
  };

  c.userMove = async m => {
    if (!c.canMove()) return;
    const uci = c.pos.uci(m), was = { pos: c.pos.clone(), last: c.last }, q = c.pos.clone();
    q.make(m);
    const st = q.status(), same = c.fen === x.fen && uci === x.u;
    c.busy = true; c.extra = []; board.setArrows([]);   // (the hint goes on where it was)
    msg(t('checkingMove'));
    const asked = st.over ? GONE : same ? x.e1 : ai.ask('think', q.fen(), [], AN_OPTS);
    await doMove(c, m);
    const e1 = await asked;
    if (ctrl !== c) return;
    let J = null;
    if (e1 && !e1.error) { try { J = judgeTry({ fen: c.fen, prev: c.prev, move: uci, e0: c.e0, e1, st, same }); } catch (e) { console.warn(e); } }
    c.try = { ...was, at: performance.now() };
    if (!J) { c.busy = false; retry(); return msg(t('anFail'), 'hint'); }
    if (J.verdict === 'good') {
      c.try = null;
      if (st.kind !== 'mate' && c.e0.mate > 0 && c.e0.mate <= QUICK_MATE && e1.move && (await playOn(e1))) return;
      if (ctrl !== c) return;
      sound.good();
      const best = c.e0.move !== uci && st.kind !== 'mate' ? ' ' + t('bpAlso', { m: san(was.pos.san(was.pos.parse(c.e0.move))) }) : '';
      return finish('✅ ' + J.reasons.map(say).join(' ') + best);
    }
    // not good enough: your move stays on the board with the answer of the opponent, until you take it back
    c.busy = false;
    const bad = J.verdict !== 'near';
    if (bad) { c.wrong++; sound.bad(); } else c.near++;
    const r = J.reply && c.pos.parse(J.reply);
    board.setArrows(r ? [{ from: mFrom(r), to: mTo(r), color: 'r' }] : []);
    guardCtl(); setCtl(ctl());
    msg((bad ? '❌ ' : '🤔 ') + (same ? t('bpSame') + ' ' : '') + J.reasons.map(say).join(' '), bad ? 'bad' : 'hint');
  };
  // a mate in more than one move: the computer defends and you go on until it is mate. False when the engine lost the mate (then it is fine like this).
  const playOn = async e1 => {
    msg(t('keepGoing'), 'good');
    const prev = c.pos.fen();
    await sleep(380);
    if (ctrl !== c) return true;
    await doMove(c, c.pos.parse(e1.move));
    if (ctrl !== c) return true;
    const e0 = await ai.ask('think', c.pos.fen(), [], AN_OPTS);
    if (ctrl !== c) return true;
    if (!e0 || e0.error || !(e0.mate > 0 && e0.mate <= QUICK_MATE)) return false;
    c.prev = prev; c.fen = c.pos.fen(); c.e0 = e0; c.near = 0; c.tip = null; c.busy = false;
    msg(t('bpMateOn', { n: e0.mate }), 'good');
    return true;
  };

  const hint = async () => {
    if (!c.canMove()) return;
    c.help = true;
    if ($('hintBtn')) $('hintBtn').classList.remove('pulse');
    if (c.tip) { c.tip.step = Math.min(3, c.tip.step + 1); return showTip(c); }
    c.busy = true; sel = -1; refreshMarks();
    msg(t('hintThinking'), 'hint');
    const threat = await ai.ask('threat', c.fen, [], { timeMs: 600 });
    if (ctrl !== c) return;
    c.busy = false;
    let data = null;
    try { data = tipForTry({ fen: c.fen, e0: c.e0, threat: threat && !threat.error ? threat : null, kind: x.k }); } catch (e) { console.warn(e); }
    if (!data) return msg('');
    c.tip = { step: 1, data };
    showTip(c);
  };

  // the better move and what can happen next, played on the board
  const solution = async () => {
    if (c.busy || c.solved) return;
    retry();
    c.busy = c.help = c.shown = true; c.extra = []; c.tip = null; sel = -1;
    board.setArrows([]); refreshMarks();
    msg(t('watch'), 'hint');
    await sleep(500);
    for (const u of c.e0.pv.slice(0, c.e0.mate > 0 ? 7 : lineLen(c.pos, c.e0.pv))) {
      if (ctrl !== c) return;
      const m = c.pos.parse(u);
      if (!m) break;
      await doMove(c, m);
      if (ctrl !== c) return;
      await sleep(550);
    }
    if (ctrl === c) finish(t('solShown', { done: '' }));
  };
  c.keyNext = () => { if (c.solved) go(); };

  draw();
  // first the last move of the opponent: what does it want?
  // An exercise from before the whole example lines (a line of one move) gets new engine results once, meanwhile.
  const old = x.v !== 2 && !x.e0.mate && x.e0.pv.length <= 1;
  const fresh = old ? Promise.all([ai.ask('think', x.fen, [], AN_OPTS), ai.ask('think', x.fen, [x.u], AN_OPTS)]) : null;
  (async () => {
    if (x.prev) {
      await sleep(500);
      if (ctrl !== c) return;
      await doMove(c, c.pos.parse(x.o));
      if (ctrl !== c) return;
    }
    if (fresh) {
      msg(t('bpPrep'));
      const [a, b] = await fresh;
      if (ctrl !== c) return;
      msg('');
      if (a && !a.error && a.move) {
        x.e0 = c.e0 = { score: a.score, mate: a.mate, move: a.move, pv: a.pv };
        if (b && !b.error && b.move) x.e1 = { score: b.score, mate: b.mate, move: b.move, pv: b.pv };
        practice.refresh(x.id, x.e0, b && !b.error && b.move ? x.e1 : null);
      }
    }
    c.busy = false;
  })();
}
const QCLS = { b: 'cBlunder', m: 'cMistake', i: 'cInacc' };

function practiceDone(S) {
  const done = S.res.filter(r => r !== undefined).length, own = S.res.filter(r => r === true).length, n = practice.counts();
  let ids = S.from ? [] : practice.next(PR_SET, { extra: S.extra, not: S.seen });
  if (!ids.length && !S.from) ids = practice.next(PR_SET);   // what you skipped
  const pos = ctrl ? ctrl.pos.clone() : new Position();
  setCtrl({ pos, last: 0, canMove: () => false, baseMarks: () => [] });
  board.finish(); board.sync(pos); board.setArrows([]); board.setMarks([]);
  if (own) sound.win();
  panel({
    title: t(done ? 'bpDoneT' : 'hPractice'), sub: t('hPractice'), dots: S.L.map((y, j) => (S.res[j] === true ? 'on' : S.res[j] === false ? 'no' : '')),
    body: `<p class="task">${esc(done ? t('bpDone', { a: own, b: done }) : t('bpSkipped'))}</p>` + (done > own ? `<p>${esc(t('bpDoneNo', { n: done - own }))}</p>` : '') +
      `<p class="small">${esc(n.due ? t('bpMenuDue', { n: n.due }) : t('bpToday') + (n.later ? ' ' + nextBack(n.next) : ''))}</p>`,
    ctl: [
      { label: t(S.from ? 'bpToAnalysis' : 'bpStop'), cls: ids.length ? 'ghost' : 'go', fn: () => S.back() },
      ids.length ? { label: t('bpMore', { n: ids.length }), cls: 'go', id: 'nextBtn', fn: () => startPractice(ids, { extra: S.extra, seen: S.seen }) } : null,
    ],
  });
}

// ---------- your level (rating) on the "Play the computer" screen ----------
function renderFree() {
  const E = store.d.elo, box = $('levelCard');
  $('goGames').textContent = t('mGames') + (games.list().length ? ` (${games.list().length})` : '');
  $('lvlInfo').textContent = Object.values(LEVELS).map(L => `${L.label} ≈ ${L.rating}`).join(' · ');
  // a new drawing keeps what you typed, the open table and the focus
  const keep = { name: $('rtName') && $('rtName').value, code: $('rtCodeIn') && $('rtCodeIn').value };
  const tbl = box.querySelector('details.rtTable'), open = !!(tbl && tbl.open);
  const fid = document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : '';
  const done = () => { wireLink(keep); if (fid && $(fid)) $(fid).focus(); };
  if (!E.n) {
    box.innerHTML = `<div class="rtHead">${esc(t('rtTitle'))}</div><p class="small">${esc(t('rtNone', { r: START }))}</p>${linkHtml()}`;
    return done();
  }
  const h = E.hist, recent = h.slice(-10);
  const was = recent[0].r - recent[0].d;           // your rating before these games
  const dd = E.r - was;
  const sug = suggest(E.r, LEVELS);
  const rows = h.slice(-30).map((g, j, a) => ({ g, n: E.n - (a.length - 1 - j) })).reverse()
    .map(({ g, n }) => `<tr><td>${Number(n)}</td><td>${esc(resOf(g))}</td><td>${esc(LEVELS[g.l] ? LEVELS[g.l].label : '')}</td><td>${Number(g.r)} <span class="small">(${esc(signed(g.d))})</span></td></tr>`).join('');
  // the first games move your level a lot (it still has to find its place): no arrow yet
  const trend = E.n < 10 ? t('rtProv') : (dd > 0 ? '▲ ' : dd < 0 ? '▼ ' : '') + t('rtDelta', { d: signed(dd), n: recent.length });
  box.innerHTML = `<div class="rtHead">${esc(t('rtTitle'))}</div>
    <div class="rtRow"><span class="rtNum">${Number(E.r)}</span><span class="rtDelta">${esc(trend)}<br>${esc(t('rtGames', { n: E.n }))}</span></div>
    <div class="rtChart" id="rtChart"></div>
    <p class="small" style="margin:4px 0">${fmt(t('rtSuggest', { l: LEVELS[sug].label }))}</p>
    <details class="rtTable"${open ? ' open' : ''}><summary>${esc(t('rtTable'))}</summary><p class="small">${esc(t('rtAbout'))}</p><table><thead><tr><th>#</th><th>${esc(t('rtColRes'))}</th><th>${esc(t('lComputer'))}</th><th>${esc(t('rtColLvl'))}</th></tr></thead><tbody>${rows}</tbody></table></details>
    ${linkHtml()}`;
  drawRatingChart($('rtChart'), E);
  done();
}

// ---------- your level on all your devices: name + name code, like the other DDD games (account.js) ----------
const link = { busy: false, again: false, open: false, show: false, failed: false, msg: '', cls: '', last: 0 };
function linkHtml() {
  if (isLive() !== true) return '';   // the score server can't keep your level yet: your games wait here
  const me = linkedName();
  const note = link.msg ? `<p class="rtMsg ${link.cls}" role="status">${esc(link.msg)}</p>` : '';
  if (link.open) {
    return `<div class="rtForm"><p class="small">${esc(t('rtLinkHelp'))}</p>
      <input id="rtName" maxlength="12" autocomplete="off" spellcheck="false" placeholder="${esc(t('rtNamePh'))}" aria-label="${esc(t('rtNamePh'))}">
      <input id="rtCodeIn" maxlength="9" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="${esc(t('rtCodePh'))}" aria-label="${esc(t('rtCodePh'))}">
      <div class="acts"><button class="go" id="rtSave"${link.busy ? ' disabled' : ''}>${esc(t('rtSave'))}</button><button class="mini" id="rtCancel">${esc(t('rtCancel'))}</button></div>
      <p class="small">${esc(t('rtPriv'))}</p><p class="rtMsg ${link.cls}" id="rtMsg" role="status">${esc(link.msg)}</p></div>`;
  }
  if (!me) return `<p class="rtLinkP"><button class="mini" id="rtLinkBtn">${esc(t('rtLinkBtn'))}</button></p>${note}`;
  const wait = store.d.eloOut.filter(forName(me)).length;
  const pend = wait && link.failed ? `<div class="small">${esc(t('rtPending', { n: wait }))}</div>` : '';
  const code = link.show ? `<div class="rtCode"><b>${esc(fmtKey(keyFor(me)))}</b><div class="small">${esc(t('rtCodeHint'))}</div></div>` : '';
  return `<div class="rtLink">${fmt(t('rtLinked', { n: me }))} <button class="linkish" id="rtCodeBtn" aria-expanded="${link.show}">${esc(t(link.show ? 'rtHideCode' : 'rtShowCode'))}</button> · <button class="linkish" id="rtOther">${esc(t('rtChange'))}</button>${code}${pend}</div>${note}`;
}
function wireLink(keep) {
  const on = (id, fn) => { if ($(id)) $(id).onclick = fn; };
  on('rtLinkBtn', () => { link.open = true; link.msg = ''; renderFree(); if ($('rtName')) $('rtName').focus(); });
  on('rtOther', () => { link.open = true; link.msg = ''; renderFree(); if ($('rtName')) $('rtName').focus(); });
  on('rtCodeBtn', () => { link.show = !link.show; renderFree(); });
  on('rtCancel', () => { link.open = false; link.msg = ''; renderFree(); });
  if (!$('rtName')) return;
  $('rtName').value = keep.name != null ? keep.name : (linkedName() || (() => { try { const n = JSON.parse(localStorage.getItem('polderdash.name')); return typeof n === 'string' ? n : ''; } catch (e) { return ''; } })());
  $('rtCodeIn').value = keep.code || '';
  const save = () => {
    const name = $('rtName').value.trim(), code = $('rtCodeIn').value.trim();
    if (!name) { $('rtName').focus(); return; }
    link.msg = t('rtBusy'); link.cls = '';
    levelSync({ name, code: code || null, typed: true });
    refreshFree();
  };
  on('rtSave', save);
  for (const id of ['rtName', 'rtCodeIn']) $(id).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
}
// after a sync: draw the card again; with the form open only its message and button (keeps what you type, the cursor and the phone keyboard)
function refreshFree() {
  if ($('free').classList.contains('hidden')) return;
  if (link.open && $('rtName') && $('rtMsg')) {
    $('rtMsg').textContent = link.msg; $('rtMsg').className = 'rtMsg ' + link.cls;
    $('rtSave').disabled = link.busy;
    return;
  }
  renderFree();
}
// is the score server ready for your level? then send what is waiting (redraws the card when that changes)
async function checkServer(opt = {}) {
  const was = isLive(), ok = await serverLive();
  if (ok !== was) refreshFree();
  if (ok) levelSync(opt);
}
// send waiting games and fetch the level of this name (from all devices)
// a waiting game goes to the name it was played under (or, played before you had a name, to the first name you link)
const forName = name => g => !g.nm || g.nm === String(name).toLowerCase();
async function levelSync({ name = linkedName(), code = null, typed = false, quiet = false } = {}) {
  if (!name || isLive() === false) return;
  const mine = forName(name);
  if (quiet && !store.d.eloOut.some(mine) && Date.now() - link.last < 20000) return;   // just fetched
  if (link.busy) { if (typed) link.queued = { name, code }; else link.again = true; return; }
  link.busy = true; link.last = Date.now();
  try {
    for (let round = 0; round < 8; round++) {
      const out = store.d.eloOut.filter(mine).slice(0, 50);
      const j = await syncLevel(name, out, code);
      if (!j.ok) { linkError(j.error, typed, !!code); return; }
      // only what the server really has: a game it doesn't know yet (a new level) waits for a newer server
      const has = new Set((j.elo && Array.isArray(j.elo.hist) ? j.elo.hist : []).map(g => g && g.id));
      const got = out.filter(g => has.has(g.id)).length;
      store.d.eloOut = store.d.eloOut.filter(g => !has.has(g.id));
      // the server's level, plus games that finished while this was on its way
      const elo = cleanElo(j.elo);
      for (const g of store.d.eloOut.filter(mine)) addGame(elo, LEVELS[g.l] ? LEVELS[g.l].rating : START, g.s, g);
      store.d.elo = elo;
      store.save();
      link.failed = false;
      if (typed) { link.open = false; link.msg = t('rtWelcome', { n: j.name }); link.cls = 'good'; typed = false; }
      name = j.name; code = null;
      if (!got || !store.d.eloOut.some(mine)) break;
    }
  } finally {
    link.busy = false;
    refreshFree();
    if (!$('menu').classList.contains('hidden')) renderMenu();
    if (link.queued) { const q = link.queued; link.queued = null; levelSync({ ...q, typed: true }); }
    else if (link.again) { link.again = false; levelSync(); }
  }
}
function linkError(e, typed, withCode) {
  link.failed = true;
  if (e === 'old') return;   // an older score server: linking stays hidden, the games wait here
  if (!typed && (e === 'offline' || e === 'server' || e === 'busy' || e === 'slow down')) return;   // later again, quietly
  link.open = true; link.cls = 'bad';
  link.msg = t(e === 'taken' ? (withCode ? 'rtWrongCode' : 'rtTaken') : e === 'name' ? 'rtBadName' : e === 'key' ? 'rtBadCode' : e === 'slow down' ? 'rtSlow' : 'rtOffline');
}

// a line of your rating per game, with the computer levels as dashed lines; tap or hover for the numbers
let chartW = 0;   // the chart is drawn again only when its width changes
function drawRatingChart(box, E) {
  const res = resOf;
  chartW = Math.round(box.clientWidth);
  const h = E.hist, NS = 'http://www.w3.org/2000/svg';
  const pts = [{ r: h[0].r - h[0].d, n: E.n - h.length, g: null }, ...h.map((g, j) => ({ r: g.r, n: E.n - h.length + j + 1, g }))];
  const W = Math.max(240, Math.round(box.clientWidth || 300)), H = 150, L = 40, R = 12, T = 12, B = 22;
  let lo = Math.min(...pts.map(p => p.r)), hi = Math.max(...pts.map(p => p.r));
  // the computer levels near your line (at least the nearest one, so you see where you stand)
  let refs = Object.values(LEVELS).filter(x => x.rating >= lo - 250 && x.rating <= hi + 250);
  if (!refs.length) refs = [Object.values(LEVELS).reduce((a, x) => (Math.abs(x.rating - E.r) < Math.abs(a.rating - E.r) ? x : a))];
  for (const x of refs) { lo = Math.min(lo, x.rating); hi = Math.max(hi, x.rating); }
  const pad = Math.max(40, (hi - lo) * 0.1); lo -= pad; hi += pad;
  const step = [25, 50, 100, 200, 250, 500, 1000].find(s => (hi - lo) / s <= 4) || 1000;
  const X = i => L + (pts.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (pts.length - 1));
  const Y = r => T + (hi - r) * (H - T - B) / (hi - lo);
  const el = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text !== undefined) e.textContent = text; return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, tabindex: 0, role: 'img', 'aria-label': t('rtChartAria', { n: E.n, r: E.r }) });
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    svg.appendChild(el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'rtGrid' }));
    svg.appendChild(el('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end', class: 'rtAxis' }, v));
  }
  for (const x of refs) {
    svg.appendChild(el('line', { x1: L, x2: W - R, y1: Y(x.rating), y2: Y(x.rating), class: 'rtRef' }));
    // the name goes at the end where your line is farther away, above or below the dashes
    const right = Math.abs(pts[pts.length - 1].r - x.rating) >= Math.abs(pts[0].r - x.rating);
    const end = pts[right ? pts.length - 1 : 0].r, below = end > x.rating && Y(x.rating) + 15 < H - B;
    svg.appendChild(el('text', { x: right ? W - R : L + 4, y: Y(x.rating) + (below ? 13 : -5), 'text-anchor': right ? 'end' : 'start', class: 'rtRefT' }, `${x.label} ${x.rating}`));
  }
  svg.appendChild(el('text', { x: L, y: H - 5, class: 'rtAxis' }, pts[0].n ? t('rtGame', { n: pts[0].n }) : t('rtStart')));
  if (pts.length > 2) svg.appendChild(el('text', { x: W - R, y: H - 5, 'text-anchor': 'end', class: 'rtAxis' }, t('rtGame', { n: E.n })));
  svg.appendChild(el('path', { d: pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.r).toFixed(1)}`).join(''), class: 'rtLine' }));
  const cross = el('line', { y1: T, y2: H - B, class: 'rtCross', visibility: 'hidden' });
  const dot = el('circle', { r: 4.5, class: 'rtDot', cx: X(pts.length - 1), cy: Y(E.r) });
  svg.appendChild(cross); svg.appendChild(dot);
  box.innerHTML = ''; box.appendChild(svg);
  const tip = document.createElement('div'); tip.className = 'rtTip hidden'; box.appendChild(tip);
  let cur = -1;
  const showAt = i => {
    cur = i = Math.max(0, Math.min(pts.length - 1, i));
    const p = pts[i], x = X(i), y = Y(p.r);
    cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', x); dot.setAttribute('cy', y);
    tip.textContent = '';
    const b = document.createElement('b'); b.textContent = p.g ? `${p.r} (${signed(p.g.d)})` : String(p.r); tip.appendChild(b);
    tip.appendChild(document.createTextNode(!p.g ? (p.n ? t('rtGame', { n: p.n }) : t('rtStart'))
      : LEVELS[p.g.l] ? t('rtTip', { n: p.n, res: res(p.g), l: LEVELS[p.g.l].label }) : `${t('rtGame', { n: p.n })} · ${res(p.g)}`));
    tip.classList.remove('hidden');
    // keep the whole tooltip on the screen
    const k = box.clientWidth / W, half = tip.offsetWidth / 2 + 2;
    tip.style.left = Math.max(half, Math.min(box.clientWidth - half, x * k)) + 'px';
    tip.style.top = Math.max(0, y * k - 10) + 'px';
  };
  const hide = () => { cur = -1; cross.setAttribute('visibility', 'hidden'); tip.classList.add('hidden'); dot.setAttribute('cx', X(pts.length - 1)); dot.setAttribute('cy', Y(E.r)); };
  const nearest = e => { const r = svg.getBoundingClientRect(); const x = (e.clientX - r.left) * W / r.width; return pts.length === 1 ? 0 : Math.round((x - L) / ((W - L - R) / (pts.length - 1))); };
  svg.addEventListener('pointermove', e => showAt(nearest(e)));
  let ptrAt = 0;   // a tap also focuses the chart: then show the tapped game, not the last one
  svg.addEventListener('pointerdown', e => { ptrAt = Date.now(); showAt(nearest(e)); });
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
  svg.addEventListener('focus', () => { if (Date.now() - ptrAt > 400) showAt(pts.length - 1); });
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); showAt((cur < 0 ? pts.length - 1 : cur) + (e.key === 'ArrowLeft' ? -1 : 1)); }
    if (e.key === 'Escape') hide();
  });
}

// ---------- free game setup ----------
let drawFree = () => {};
function setupFree() {
  let level = get('level', 'beginner'), color = get('color', 'w');
  if (!LEVELS[level]) level = 'beginner';
  const draw = () => {
    const look = !!get('look', false);   // can also be switched during a game
    for (const b of document.querySelectorAll('#levels button')) b.classList.toggle('on', b.dataset.l === level);
    for (const b of document.querySelectorAll('#colors button')) b.classList.toggle('on', b.dataset.c === color);
    for (const b of document.querySelectorAll('#helps button')) { const on = (b.dataset.h === '1') === look; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  };
  drawFree = draw;
  for (const b of document.querySelectorAll('#helps button')) b.onclick = () => { put('look', b.dataset.h === '1'); draw(); };
  for (const b of document.querySelectorAll('#levels button')) b.onclick = () => { level = b.dataset.l; draw(); };
  for (const b of document.querySelectorAll('#colors button')) b.onclick = () => { color = b.dataset.c; draw(); };
  $('freeStart').onclick = () => openFree(level, color, !!get('look', false));
  draw();
}

// =====================================================================================
// PLAY A FRIEND: a room with a code on the score server (online.js). The room checks every move, keeps the clock
// and decides the result; games between two linked names count for the friends leaderboard.
// =====================================================================================
const fr = { room: null, info: null, game: null, err: '', busy: false, top: null, topTab: 'wins', copied: false, tick: 0, gen: 0 };
const frSetup = { clock: Math.min(online.CLOCKS.length - 1, Math.max(0, get('frClock', 0) | 0)), color: ['w', 'b', 'r'].includes(get('frColor', 'r')) ? get('frColor', 'r') : 'r' };
// the same letters as the server allows (a name with other letters would become "Player 1")
const cleanGuest = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _.-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const frName = () => linkedName() || cleanGuest(get('guestName', ''));
const clockLabel = i => { const [m, s] = online.CLOCKS[i] || [0, 0]; return !m ? t('frNoClock') : s ? `${m}+${s}` : t('frMin', { n: m }); };
const fmtClock = ms => {
  const s = Math.max(0, ms) / 1000;
  if (s < 10) return s.toFixed(1);
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
};
const frMe = () => (fr.info ? fr.info.you : 0);
const frOther = () => (fr.info ? fr.info.players[1 - fr.info.you] : null);
const frOppName = () => { const o = frOther(); return (o && o.name) || t('frFriend'); };

// connect to a room (a new one, a code you typed, a link, or the room you were in).
// quiet: the app just opened and you were in a room: only a game that is still going takes you back to the board.
async function frOpen(code, isNew = false, quiet = false) {
  if (fr.room && fr.room.code === code && !fr.room.left) { show('friend'); return; }
  frLeave(false);
  const gen = ++fr.gen;   // a newer frOpen or frLeave wins
  fr.err = ''; fr.busy = !quiet; fr.info = null; fr.game = null; fr.copied = false;
  if (!quiet) show('friend');
  const has = isNew ? true : await online.serverHasRooms(code);
  if (gen !== fr.gen) return;
  fr.busy = false;
  if (has === false) { fr.err = t('frOld'); if (quiet) online.saveRoom(null); renderFriend(); return; }
  const r = fr.room = new online.Room(code, { name: frName() });
  online.saveRoom(code);
  let setupSent = false;
  r.on('room', m => {
    if (fr.room !== r) return;
    fr.info = m; fr.infoAt = performance.now();
    if (fr.game && m.round < fr.game.round) fr.game = null;   // the room started again after a day: another game
    if (quiet) {
      quiet = false;
      // no game going on: don't sit in the room (your friend would see you there); the menu offers to go back
      if (m.status !== 'play') { r.leave(); if (fr.room === r) { fr.room = null; fr.info = null; } if (!$('menu').classList.contains('hidden')) renderMenu(); return; }
    }
    // the maker of a new room sends the clock and colour picked before
    if (isNew && !setupSent && m.you === m.owner && !m.round) { setupSent = true; r.send({ t: 'setup', clock: frSetup.clock, color: frSetup.color }); }
    renderFriend();
    if (fr.game) fr.game.onRoom();
  });
  r.on('game', m => { if (fr.room === r) frGame(m); });
  r.on('move', m => { if (fr.room === r && fr.game) fr.game.onMove(m); });
  r.on('offer', m => { if (fr.room === r && fr.game) fr.game.onOffer(m); });
  r.on('end', m => { if (fr.room === r && fr.game) fr.game.onEnd(m); });
  r.on('full', () => { if (fr.room !== r) return; r.leave(); fr.room = null; fr.info = null; fr.err = t('frFull'); show('friend'); });
  r.on('replaced', () => { if (fr.room !== r) return; r.leave(); fr.room = null; fr.info = null; fr.game = null; fr.err = t('frReplaced'); show('friend'); });
  r.on('state', () => { if (fr.room !== r) return; renderFriend(); if (fr.game) fr.game.onConn(); });
  r.connect();
  renderFriend();
}
// leave the room (forget: don't offer to go back to it)
function frLeave(forget = true) {
  fr.gen++;
  if (fr.room) fr.room.leave();
  fr.room = null; fr.info = null; fr.game = null;
  if (forget) online.saveRoom(null);
}
async function frNew() {
  if (fr.busy) return;
  fr.busy = true; fr.err = ''; renderFriend();
  const r = await online.newCode();
  fr.busy = false;
  if (!r.code) { fr.err = t(r.error === 'old' ? 'frOld' : 'frOffline'); renderFriend(); return; }
  frOpen(r.code, true);
}

// ---------- the friend screen: start or join a room, or the room itself ----------
function renderFriend() {
  if ($('friend').classList.contains('hidden')) return;
  const box = $('frBox');
  const keep = { code: $('frCode') && $('frCode').value, name: $('frGuest') && $('frGuest').value };
  const fid = document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : '';
  box.innerHTML = fr.room ? frRoomHtml() : frStartHtml();
  if (fr.room) frWireRoom(); else frWireStart(keep);
  if (fid && $(fid)) $(fid).focus();
}
const optsHtml = (id, items, on, dis = false) => `<div class="opts" id="${id}">${items.map(([v, label]) => `<button data-v="${v}" class="${String(v) === String(on) ? 'on' : ''}"${dis ? ' disabled' : ''} aria-pressed="${String(v) === String(on)}">${esc(label)}</button>`).join('')}</div>`;
const clockItems = () => online.CLOCKS.map((c, i) => [i, clockLabel(i)]);
const colorItems = () => [['w', t('cWhite')], ['b', t('cBlack')], ['r', t('cRandom')]];

function frStartHtml() {
  const me = linkedName(), saved = online.savedRoom();
  const name = me
    ? `<p class="small" style="margin:0">${fmt(t('frYouAre', { n: me }))}</p>`
    : `<input id="frGuest" class="frIn" maxlength="12" autocomplete="off" spellcheck="false" placeholder="${esc(t('frGuestPh'))}" aria-label="${esc(t('frGuestPh'))}">
       <p class="small hidden" id="frGuestBad" style="margin:0;color:var(--gold)">${esc(t('frGuestBad'))}</p>
       <p class="small" style="margin:0">${esc(t('frGuestNote'))} <button class="linkish" id="frLinkName">${esc(t('frLinkName'))}</button></p>`;
  return `${saved ? `<button class="go big" id="frBack">${esc(t('frBackTo', { c: saved.code }))}<small>${esc(t('frBackSub'))}</small></button>` : ''}
    <div class="label">${esc(t('frName'))}</div>${name}
    <div class="label">${esc(t('frClock'))}</div>${optsHtml('frClocks', clockItems(), frSetup.clock)}
    <div class="label">${esc(t('lYouPlay'))}</div>${optsHtml('frColors', colorItems(), frSetup.color)}
    <button class="go big" id="frNew" style="text-align:center"${fr.busy ? ' disabled' : ''}>${esc(t('frNew'))}</button>
    <div class="label">${esc(t('frHaveCode'))}</div>
    <div class="frJoin"><input id="frCode" class="frIn" maxlength="40" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="${esc(t('frCodePh'))}" aria-label="${esc(t('frCodePh'))}"><button class="go" id="frJoin"${fr.busy ? ' disabled' : ''}>${esc(t('frJoin'))}</button></div>
    <p class="rtMsg bad" role="status" id="frErr">${esc(fr.err)}</p>
    ${frTopHtml()}`;
}
function frWireStart(keep) {
  const on = (id, fn) => { if ($(id)) $(id).onclick = fn; };
  if ($('frGuest')) {
    $('frGuest').value = keep.name != null ? keep.name : get('guestName', '') || (() => { try { const n = JSON.parse(localStorage.getItem('polderdash.name')); return typeof n === 'string' ? n : ''; } catch (e) { return ''; } })();
    const note = () => { const v = $('frGuest').value.trim(), ok = !v || cleanGuest(v).length >= 3 && cleanGuest(v) === v.replace(/\s+/g, ' '); $('frGuestBad').classList.toggle('hidden', ok); };
    $('frGuest').oninput = () => { put('guestName', cleanGuest($('frGuest').value)); note(); };
    note();
  }
  if (keep.code) $('frCode').value = keep.code;
  for (const b of $('frClocks').querySelectorAll('button')) b.onclick = () => { frSetup.clock = +b.dataset.v; put('frClock', frSetup.clock); renderFriend(); };
  for (const b of $('frColors').querySelectorAll('button')) b.onclick = () => { frSetup.color = b.dataset.v; put('frColor', frSetup.color); renderFriend(); };
  on('frNew', () => { if ($('frGuest')) put('guestName', cleanGuest($('frGuest').value)); frNew(); });
  const join = () => {
    if ($('frGuest')) put('guestName', cleanGuest($('frGuest').value));
    const c = online.cleanCode($('frCode').value);
    if (!c) { fr.err = t('frBadCode'); $('frErr').textContent = fr.err; $('frCode').focus(); return; }
    frOpen(c);
  };
  on('frJoin', join);
  $('frCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); join(); } });
  on('frBack', () => frOpen(online.savedRoom().code));
  on('frLinkName', () => { link.open = true; link.msg = ''; show('free'); if ($('rtName')) $('rtName').focus(); });
  for (const b of document.querySelectorAll('#frTopTabs button')) b.onclick = () => { fr.topTab = b.dataset.v; renderFriend(); };
  if (!fr.top || Date.now() - fr.top.at > 30000) frLoadTop();
}
// the friends leaderboard and your results per friend
async function frLoadTop() {
  const at = Date.now();
  fr.top = { at, loading: true, ...(fr.top || {}) };
  const j = await online.friendTop(linkedName());
  fr.top = { at, ...(j && !j.error ? j : { error: j && j.error }) };
  if (!fr.room) renderFriend();
}
function frTopHtml() {
  let h = '';
  const T = fr.top;
  if (T && !T.error && Array.isArray(T.wins)) {
    const rows = (fr.topTab === 'streak' ? T.streak : T.wins) || [];
    const me = linkedName().toLowerCase();
    const tr = (r, i) => `<tr class="${String(r.name).toLowerCase() === me ? 'me' : ''}"><td>${i}</td><td>${esc(r.name)}</td><td>${Number(r.wins)}</td><td>${Number(r.streak)}</td><td>${Number(r.best)}</td></tr>`;
    const meRow = T.me && !rows.some(r => String(r.name).toLowerCase() === me) ? tr(T.me, T.me.rank) : '';
    h += `<div class="frTop"><div class="rtHead">${esc(t('frTop'))}</div>
      <div class="opts tabs" id="frTopTabs" role="group">${[['wins', t('frTopWins')], ['streak', t('frTopStreak')]].map(([v, l]) => `<button data-v="${v}" class="${fr.topTab === v ? 'on' : ''}" aria-pressed="${fr.topTab === v}">${esc(l)}</button>`).join('')}</div>
      ${rows.length ? `<table><thead><tr><th>#</th><th>${esc(t('frColName'))}</th><th>${esc(t('frColWins'))}</th><th>${esc(t('frColStreak'))}</th><th>${esc(t('frColBest'))}</th></tr></thead><tbody>${rows.map((r, i) => tr(r, i + 1)).join('')}${meRow}</tbody></table>` : `<p class="small">${esc(t('frTopNone'))}</p>`}
      <p class="small">${esc(t('frTopAbout'))}</p></div>`;
  }
  const F = online.friends();
  if (F.length) {
    h += `<div class="frTop"><div class="rtHead">${esc(t('frYourFriends'))}</div><table><thead><tr><th>${esc(t('frColName'))}</th><th>${esc(t('frColW'))}</th><th>${esc(t('frColD'))}</th><th>${esc(t('frColL'))}</th></tr></thead><tbody>${
      F.slice(0, 20).map(x => `<tr><td>${esc(x.n)}</td><td>${x.w}</td><td>${x.d}</td><td>${x.l}</td></tr>`).join('')}</tbody></table></div>`;
  }
  return h;
}

function frRoomHtml() {
  const R = fr.room, I = fr.info, conn = R.state;
  const connLine = conn === 'open' ? '' : `<p class="small frConn" role="status">${esc(t(conn === 'lost' ? 'frLost' : 'frConnecting'))}</p>`;
  if (!I) return `<div class="frCodeBox"><div class="rtHead">${esc(t('frRoomCode'))}</div><b class="frBig">${esc(R.code)}</b></div>${connLine}<button class="ghost" id="frLeave">${esc(t('frLeave'))}</button>`;
  const me = I.players[I.you], other = I.players[1 - I.you], owner = I.you === I.owner;
  const play = I.status === 'play';
  const pl = (p, you) => {
    if (!you && !p.name) return `<div class="frPl wait">${esc(t('frWaiting'))}</div>`;
    const state = you ? t('frYou') : !p.here ? t('frAway') : p.ready ? t('frReady') : t('frHere');
    return `<div class="frPl${p.here || you ? '' : ' away'}"><b>${esc(p.name || t('frFriend'))}</b>${p.v ? ' <span class="frV" title="' + esc(t('frVerified')) + '">✓</span>' : ''}<span class="small">${esc(state)}</span></div>`;
  };
  // colours: the maker's choice in the first game, then they swap every game
  const myCol = I.setup.color === 'r' ? t('cRandom') : t((I.setup.color === 'w') === owner ? 'cWhite' : 'cBlack');
  const setup = owner && !play
    ? `<div class="label">${esc(t('frClock'))}</div>${optsHtml('frClocks', clockItems(), I.setup.clock)}${I.round ? '' : `<div class="label">${esc(t('lYouPlay'))}</div>${optsHtml('frColors', colorItems(), I.setup.color)}`}`
    : `<p class="small">${esc(t('frSetupLine', { c: clockLabel(I.setup.clock) }))}${I.round ? '' : ' · ' + esc(t('frColorLine', { c: myCol }))}</p>`;
  let btn, note = '';
  if (play) btn = `<button class="go big" id="frToGame" style="text-align:center">${esc(t('frToGame'))}</button>`;
  else if (!other.here) { btn = `<button class="go big" disabled style="text-align:center">${esc(t(other.name ? 'frWaitBack' : 'frWaitFriend', { n: other.name }))}</button>`; }
  else if (me.ready) btn = `<button class="go big" disabled style="text-align:center">${esc(t('frWaitReady', { n: other.name || t('frFriend') }))}</button>`;
  else {
    btn = `<button class="go big" id="frReady" style="text-align:center">${esc(t(I.round ? 'frRematch' : 'frStart'))}</button>`;
    if (other.ready) note = `<p class="frNote">${esc(t(I.round ? 'frWantsAgain' : 'frWantsStart', { n: other.name || t('frFriend') }))}</p>`;
  }
  const link = online.roomLink(R.code);
  const counts = me.v && other.v ? t('frCounts') : other.name ? t(me.v ? 'frNoCountOther' : 'frNoCountYou', { n: other.name }) : '';
  return `<div class="frCodeBox"><div class="rtHead">${esc(t('frRoomCode'))}</div><b class="frBig">${esc(R.code)}</b>
      <div class="acts"><button class="go" id="frShare">${esc(t('frShare'))}</button><button class="ghost" id="frCopy">${esc(t(fr.copied ? 'frCopied' : 'frCopy'))}</button></div>
      <p class="small" style="margin:6px 0 0">${esc(t('frShareHelp'))} <span class="frLink">${esc(link)}</span></p></div>
    ${connLine}
    <div class="frPls">${pl(me, true)}${pl(other, false)}</div>
    ${counts ? `<p class="small" style="margin:0">${esc(counts)}</p>` : ''}
    ${setup}${note}${btn}
    ${I.round && !play ? `<p class="small" style="margin:0">${esc(t('frSwap'))}</p>` : ''}
    ${fr.game && fr.game.over ? `<button class="ghost" id="frLastGame">${esc(t('frLastGame'))}</button>` : ''}
    <button class="ghost" id="frLeave">${esc(t(play ? 'frLeavePlay' : 'frLeave'))}</button>`;
}
function frWireRoom() {
  const on = (id, fn) => { if ($(id)) $(id).onclick = fn; };
  on('frLeave', () => {
    const I = fr.info;
    if (I && I.status === 'play') {
      endDialog({ title: t('frLeaveT'), text: t('frLeaveText'), stars: -1, buttons: [
        { label: esc(t('frStay')), cls: 'go', fn: () => {} },
        { label: esc(t('frResignLeave')), cls: 'ghost', fn: () => { if (fr.room) fr.room.send({ t: 'resign' }); setTimeout(() => { frLeave(); show('friend'); }, 400); } },
      ] });
      return;
    }
    frLeave(); renderFriend(); frLoadTop();
  });
  on('frReady', () => { guardCtl(); if (fr.room) fr.room.send({ t: 'ready' }); });
  on('frToGame', () => fr.game && fr.game.resume());
  on('frLastGame', () => fr.game && fr.game.resume());
  const link = fr.room ? online.roomLink(fr.room.code) : '';
  on('frCopy', async () => {
    try { await navigator.clipboard.writeText(link); fr.copied = true; } catch (e) { fr.copied = false; }
    renderFriend();
  });
  on('frShare', async () => {
    const text = t('frShareText', { c: fr.room.code });
    if (navigator.share) { try { await navigator.share({ title: 'Dddothraki 3D-Chess', text, url: link }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text + ' ' + link); fr.copied = true; renderFriend(); } catch (e) { /* */ }
  });
  if ($('frClocks')) for (const b of $('frClocks').querySelectorAll('button')) b.onclick = () => { frSetup.clock = +b.dataset.v; put('frClock', frSetup.clock); fr.room.send({ t: 'setup', clock: frSetup.clock, color: fr.info.setup.color }); };
  if ($('frColors')) for (const b of $('frColors').querySelectorAll('button')) b.onclick = () => { frSetup.color = b.dataset.v; put('frColor', frSetup.color); fr.room.send({ t: 'setup', clock: fr.info.setup.clock, color: frSetup.color }); };
}

// ---------- the game itself ----------
// m: the room's 'game' message (a new game, back after a lost connection, or a takeback)
function frGame(m) {
  const old = fr.game;
  if (old && old.round === m.round && old.moves.join(' ') === m.moves.join(' ')) { old.sync(m); return; }
  const fresh = !old || old.round !== m.round;
  const c = frMake(m, fresh ? null : old);
  fr.game = c;
  // a new game, or the game you were looking at: to the board
  if ((m.status === 'play' && fresh) || (old && ctrl === old)) c.resume();
  else renderFriend();
}
function frMake(m, prev) {
  const you = frMe(), side = m.white === you ? 'w' : 'b', userTurn = side === 'w' ? WHITE : BLACK;
  const c = {
    round: m.round, side, pos: new Position(), last: 0, moves: [], sans: [], extra: [], token: 0,
    over: m.status !== 'play', result: m.result, count: m.count, offer: m.offer, clock: null, clockAt: 0, pending: 0,
    gid: prev ? prev.gid : games.friendId(fr.room.code, m.round, side, m.moves.join(' ')), kept: prev ? prev.kept : false, opp: frOppName(),
    canMove: () => !c.over && !c.animating && !c.pending && fr.room && fr.room.state === 'open' && c.pos.turn === userTurn,
    baseMarks: () => [...stdMarks(c.pos, c.last), ...c.extra],
  };
  for (const u of m.moves) { const mv = c.pos.parse(u); if (!mv) break; c.sans.push(c.pos.san(mv)); c.pos.make(mv); c.moves.push(u); c.last = mv; }
  const setClock = k => { c.clock = k; c.clockAt = performance.now(); };
  setClock(m.clock);
  const active = () => ctrl === c;
  // your results against this friend count a game once: '<room>.<round>', or longer when the room started again (games.friendId)
  const resultKey = () => (c.gid.startsWith('fr.') ? c.gid.slice(3) : `${fr.room ? fr.room.code : ''}.${c.round}`);
  const mine = () => c.moves.filter((u, i) => (i % 2 === 0) === (side === 'w')).length;
  c.onBlockedClick = () => {
    if (c.over) return;
    if (!fr.room || fr.room.state !== 'open') msg(t('frLost'), 'hint');
    else if (c.pending) msg(t('frSending'), 'hint');
    else if (c.pos.turn !== userTurn) msg(t('frTheirTurn', { n: c.opp }), 'hint');
  };
  const keep = () => {
    if (c.moves.length < 2 && !c.over) return;
    const s = !c.over || !c.result ? null : c.result.winner === null ? (c.result.why === 'abort' ? null : 0.5) : c.result.winner === side ? 1 : 0;
    if (c.result && c.result.why === 'abort' && c.moves.length < 2) return;
    const moves = c.moves.join(' '), g = games.find(c.gid);
    if (!g || g.m !== moves || g.s !== s) games.record({ id: c.gid, t: Date.now(), l: 'friend', o: c.opp, c: side, m: moves, s });   // (back in the room: nothing new, keep its date)
    c.kept = true;
  };
  // ---- the panel ----
  const moveList = () => {
    if (!c.sans.length) return `<p class="small">${esc(t('noMoves'))}</p>`;
    let h = '<div class="moves">';
    for (let j = 0, num = 1; j < c.sans.length; j += 2, num++) h += `<span class="n">${num}.</span><span>${esc(san(c.sans[j]))}</span><span>${c.sans[j + 1] ? esc(san(c.sans[j + 1])) : ''}</span>`;
    return h + '</div>';
  };
  const clockRow = (who, isMe) => {
    const col = isMe ? side : side === 'w' ? 'b' : 'w';
    const o = frOther(), away = !isMe && o && !o.here;
    return `<div class="fcRow${isMe ? ' me' : ''}" id="${isMe ? 'fcRowMe' : 'fcRowOpp'}"><span class="fcName"><i class="fcDot ${col}"></i>${esc(who)}${away ? ` <span class="small">${esc(t('frAway'))}</span>` : ''}</span><span class="fcTime" id="${isMe ? 'fcMe' : 'fcOpp'}">${c.clock ? '' : ''}</span></div>`;
  };
  const draw = () => {
    if (!active()) return;
    const I = fr.info;
    panel({
      title: t('frVs', { n: c.opp }),
      sub: `${clockLabel(I ? I.setup.clock : 0)} · ${t('frYouPlay', { c: t(side === 'w' ? 'whiteL' : 'blackL') })}`,
      body: `${clockRow(c.opp, false)}${clockRow(t('frYou'), true)}<div class="statusRow"><span id="gStatus"></span><span id="gCount"></span></div><div id="frOffer"></div><div id="gMoves">${moveList()}</div>`,
      ctl: ctlNow(),
    });
    status();
  };
  const ctlNow = () => c.over ? [
    { label: '←', cls: 'ghost sq', aria: t('aBack'), fn: () => show('friend') },
    { label: t('bAnalyze'), cls: 'go', fn: () => analyse() },
    fr.room && fr.info && !fr.room.left ? { label: t('frRematch'), cls: 'ghost', fn: () => { fr.room.send({ t: 'ready' }); show('friend'); } } : null,
  ] : [
    { label: '←', cls: 'ghost sq', aria: t('frToRoom'), fn: () => show('friend') },
    { label: '½', cls: 'ghost sq', id: 'frDraw', aria: t('frDrawA'), fn: () => offerDraw() },
    { label: '↶', cls: 'ghost sq', id: 'frTb', aria: t('frTbA'), fn: () => askTakeback() },
    { label: t(c.moves.length < 2 ? 'frAbort' : 'frResign'), cls: 'ghost', id: 'frResign', fn: () => resign() },
  ];
  const status = () => {
    if (!active()) return;
    const s = $('gStatus'); if (!s) return;
    const conn = fr.room ? fr.room.state : 'closed';
    let k;
    if (c.over) k = t('sOver');
    else if (conn !== 'open') k = t(conn === 'lost' ? 'frLost' : 'frConnecting');
    else if (c.pending) k = t('frSending');
    else if (c.pos.turn === userTurn) k = t(c.pos.inCheck() ? 'sCheck' : 'sYour');
    else k = t('frTheirTurn', { n: c.opp });
    s.textContent = k;
    $('gCount').textContent = t('sMoves', { n: mine() });
    $('gMoves').innerHTML = moveList();
    const pb = $('pBody'); if (c.sans.length) pb.scrollTop = pb.scrollHeight;
    if ($('frTb')) $('frTb').disabled = !mine() || !!c.offer;
    if ($('frDraw')) $('frDraw').disabled = c.moves.length < 2 || (c.offer && c.offer.from === frMe());
    if ($('frResign')) $('frResign').textContent = t(c.moves.length < 2 ? 'frAbort' : 'frResign');
    offerBox();
    clocks();
  };
  // an offer or request of the other, or yours (waiting), or: the other is gone long enough to claim the win
  const offerBox = () => {
    const box = $('frOffer'); if (!box) return;
    const o = c.offer, me = frMe(), other = frOther();
    let h = '';
    if (!c.over && o && o.from !== me) {
      h = `<div class="frOffer"><span>${esc(t(o.kind === 'draw' ? 'frOffersDraw' : 'frAsksTb', { n: c.opp }))}</span><span class="acts"><button class="go" id="frYes">${esc(t(o.kind === 'draw' ? 'frAccept' : 'frAllow'))}</button><button class="ghost" id="frNo">${esc(t('frDecline'))}</button></span></div>`;
    } else if (!c.over && o) h = `<div class="frOffer mine"><span>${esc(t(o.kind === 'draw' ? 'frDrawSent' : 'frTbSent', { n: c.opp }))}</span></div>`;
    else if (!c.over && other && !other.here && fr.room && fr.room.state === 'open') {
      const gone = other.gone + (performance.now() - fr.infoAt);
      h = gone >= online.CLAIM_MS
        ? `<div class="frOffer"><span>${esc(t('frGoneClaim', { n: c.opp }))}</span><span class="acts"><button class="go" id="frClaim">${esc(t('frClaim'))}</button></span></div>`
        : `<div class="frOffer mine"><span>${esc(t('frGone', { n: c.opp, s: Math.ceil((online.CLAIM_MS - gone) / 1000) }))}</span></div>`;
    }
    if (box.innerHTML !== h) {
      box.innerHTML = h;
      if ($('frYes')) $('frYes').onclick = () => { fr.room.send({ t: o.kind === 'draw' ? 'draw' : 'tb' }); };
      if ($('frNo')) $('frNo').onclick = () => { fr.room.send({ t: 'no' }); };
      if ($('frClaim')) $('frClaim').onclick = () => fr.room.send({ t: 'claim' });
    }
  };
  // the clocks count down between the room's messages (the room's time decides)
  const clocks = () => {
    if (!active()) return;
    const me = $('fcMe'), op = $('fcOpp'); if (!me || !op) return;
    if (!c.clock) { me.textContent = ''; op.textContent = ''; return; }
    // while your move is on its way, your own time is still the one that runs (the room hasn't seen the move yet)
    const ms = c.clock.ms.slice(), turn = (c.pending ? c.pending - 1 : c.moves.length) % 2;
    if (c.clock.run && !c.over) ms[turn] = Math.max(0, ms[turn] - (performance.now() - c.clockAt));
    const mi = side === 'w' ? 0 : 1;
    me.textContent = fmtClock(ms[mi]); op.textContent = fmtClock(ms[1 - mi]);
    me.classList.toggle('low', ms[mi] < 20000); op.classList.toggle('low', ms[1 - mi] < 20000);
    $('fcRowMe').classList.toggle('on', !c.over && turn === mi); $('fcRowOpp').classList.toggle('on', !c.over && turn !== mi);
  };
  c.tick = () => {
    // a move that the room didn't confirm in 6 s: ask for the whole game again (the connection may be half dead)
    if (c.pending && !c.over && performance.now() - c.pendingAt > 6000) { c.pendingAt = performance.now(); fr.room.check(true); }
    if (active()) { clocks(); if (!c.offer && frOther() && !frOther().here) offerBox(); } };
  // ---- moves ----
  c.userMove = async mv => {
    if (!c.canMove()) return;
    const u = c.pos.uci(mv), n = c.moves.length;
    c.sans.push(c.pos.san(mv)); c.moves.push(u);
    c.pending = n + 1; c.pendingAt = performance.now();
    c.extra = [];
    if (!fr.room.send({ t: 'move', u, n })) { fr.room.resync(); }
    c.animating = true;
    await doMove(c, mv);
    c.animating = false;
    keep();
    status();
  };
  const apply = async (u, animate) => {
    const mv = c.pos.parse(u);
    if (!mv) return false;
    c.sans.push(c.pos.san(mv)); c.moves.push(u);
    if (animate && active()) { c.animating = true; board.finish(); await doMove(c, mv); c.animating = false; }
    else { c.pos.make(mv); c.last = mv; if (active()) { board.sync(c.pos); refreshMarks(); } }
    return true;
  };
  c.onMove = async m => {
    if (m.n === c.moves.length && c.moves[m.n - 1] === m.u) {   // the room took your move
      if (c.pending === m.n) c.pending = 0;
      setClock(m.clock); c.offer = m.offer; status();
      return;
    }
    if (m.n === c.moves.length + 1 && c.pos.turn !== userTurn) {   // the other's move
      setClock(m.clock); c.offer = m.offer;
      if (!(await apply(m.u, true))) { fr.room.resync(); return; }
      if (!active() && !$('friend').classList.contains('hidden')) renderFriend();
      keep();
      status();
      return;
    }
    fr.room.resync();   // out of step: the room sends the whole game again
  };
  c.sync = m => { setClock(m.clock); c.offer = m.offer; c.pending = 0; if (m.status !== 'play' && !c.over) c.onEnd({ result: m.result, count: m.count, clock: m.clock, quiet: true }); status(); };
  c.onOffer = m => {
    c.offer = m.offer;
    if (m.refused && active()) msg(t(m.refused === 'busy' ? 'frRefBusy' : m.refused === 'early' ? 'frRefEarly' : 'frRefMax'), 'hint');
    else if (m.declined && active()) msg(t('frDeclined', { n: c.opp }), 'hint');
    else if (m.offer && m.offer.from !== frMe()) sound.check();
    status();
  };
  c.onConn = () => { status(); };
  c.onRoom = () => { fr.infoAt = performance.now(); if (active()) status(); };
  const offerDraw = () => { if (!c.over && fr.room.send({ t: 'draw' })) msg(t('frDrawSent', { n: c.opp }), 'hint'); };
  const askTakeback = () => { if (!c.over && fr.room.send({ t: 'tb' })) msg(t('frTbSent', { n: c.opp }), 'hint'); };
  const resign = () => {
    const abort = c.moves.length < 2;
    endDialog({
      title: t(abort ? 'frAbortT' : 'frResignT'), text: t(abort ? 'frAbortText' : 'frResignText'), stars: -1,
      buttons: [
        { label: esc(t('frStay')), cls: 'go', fn: () => {} },
        { label: esc(t(abort ? 'frAbort' : 'frResign')), cls: 'ghost', fn: () => fr.room && fr.room.send({ t: abort ? 'abort' : 'resign' }) },
      ],
    });
  };
  const analyse = () => openAnalysis({
    fen: START_FEN, moves: c.moves.slice(), side, kind: 'friend', over: true, id: c.kept ? c.gid : null,
    cache: c.analysis && c.analysis.key === c.moves.join(' ') ? c.analysis : null,
    keep: a => { c.analysis = a; if (c.kept) games.keepAnalysis(c.gid, a.key, a.data.summary.acc, a.evals); },
    back: () => c.resume(),
  });
  // ---- the end ----
  c.onEnd = m => {
    if (m.round !== undefined && m.round !== c.round) return;
    const first = !c.over;
    c.over = true; c.result = m.result; c.count = m.count; c.offer = null; c.pending = 0;
    if (m.clock) setClock(m.clock);
    // the room's moves differ from what this device has (a lost message): start again from the room's moves, then end that
    if (m.moves && m.moves.join(' ') !== c.moves.join(' ')) {
      c.over = false;
      frGame({ round: c.round, white: side === 'w' ? frMe() : 1 - frMe(), moves: m.moves, clock: m.clock, offer: null, result: null, count: null, status: 'play' });
      if (fr.game !== c) fr.game.onEnd({ ...m, moves: undefined });
      return;
    }
    keep();
    const R = c.result || {}, won = R.winner === side, lost = R.winner && !won;
    if (R.why !== 'abort' && first) online.addFriendGame(resultKey(), c.opp, won ? 1 : lost ? 0 : 0.5);
    if (active()) { setCtl(ctlNow()); status(); }
    renderFriend();
    if (!first || m.quiet || !active()) return;
    if (won) sound.win(); else sound.bad();
    const who = c.opp;
    const why = {
      mate: t('frWhyMate'), resign: t(won ? 'frWhyResignThey' : 'frWhyResignYou', { n: who }), time: t(R.winner === null ? 'frWhyTimeDraw' : won ? 'frWhyTimeThey' : 'frWhyTimeYou', { n: who }),
      gone: t(won ? 'frWhyGoneThey' : 'frWhyGoneYou', { n: who }), agree: t('frWhyAgree'), abort: t('frWhyAbort'),
      stalemate: t('whyStalemate'), repetition: t('whyRepetition'), fifty: t('whyFifty'), material: t('whyMaterial'),
    }[R.why] || '';
    const C = c.count;
    let rate = '', dim = true;
    if (C && C.counted && C.stats) {
      const S = C.stats[frMe()];
      if (S) { rate = t('frCounted', { w: S.wins, s: S.streak, b: S.best }); dim = false; }
    } else if (C && C.why && R.why !== 'abort') rate = t({ names: 'frNcNames', same: 'frNcSame', sameip: 'frNcSameIp', short: 'frNcShort', limit: 'frNcLimit' }[C.why] || 'frNcError');
    endDialog({
      title: R.why === 'abort' ? t('frAbortedT') : won ? t('frWonT') : lost ? t('frLostT') : t('draw'), text: why, rate, rateDim: dim, stars: -1,
      buttons: [
        fr.room && !fr.room.left ? { label: t('frRematch'), cls: 'go', fn: () => { fr.room.send({ t: 'ready' }); show('friend'); } } : null,
        c.moves.length >= 2 ? { label: t('bAnalyze'), cls: 'ghost', fn: () => analyse() } : null,
        c.kept && games.find(c.gid) ? starButton(c.gid) : null,
        { label: t('bLook'), cls: 'ghost', fn: () => closeOverlays() },
        { label: t('frToRoom'), cls: 'ghost', fn: () => show('friend') },
      ],
    });
  };
  c.resume = () => {
    show('game');
    setCtrl(c);
    c.token++; c.animating = false; c.extra = [];
    board.finish(); board.sync(c.pos); board.setArrows([]); board.setSide(side);
    refreshMarks();
    draw();
  };
  // a game that ended while this device was away: still in your results against this friend
  if (c.over && c.result && c.result.why !== 'abort' && fr.room) {
    online.addFriendGame(resultKey(), c.opp, c.result.winner === side ? 1 : c.result.winner ? 0 : 0.5);
    keep();
  }
  return c;
}
// the clocks and "gone" notes tick while you look at the board
setInterval(() => { if (fr.game && ctrl === fr.game && fr.game.tick) fr.game.tick(); }, 200);

// =====================================================================================
// PUZZLES: the daily puzzle (with a streak of days) and more puzzles at your level
// =====================================================================================
let pzLevel = get('pzLevel', 'mine');
const pzLevelName = k => t({ easy: 'pzEasy', medium: 'pzMedium', hard: 'pzHard', mine: 'pzMine' }[k]);
const pzDayName = wd => new Date(Date.UTC(2026, 11, 20 + wd)).toLocaleDateString(lang(), { weekday: 'short', timeZone: 'UTC' });   // 20 Dec 2026 is a Sunday

// the daily puzzle on every device: with a linked name, now and then (and after a daily puzzle) merge with the server
let pzSyncAt = 0, pzSyncBusy = false, pzSyncAgain = false;
async function pzSync(force = false) {
  const name = linkedName();
  if (!name || (!force && Date.now() - pzSyncAt < 60000) || isLive() === false) return;
  if (pzSyncBusy) { if (force) pzSyncAgain = true; return; }   // a puzzle done while sending: send again after
  pzSyncBusy = true; pzSyncAt = Date.now();
  try {
    const j = await syncPuzzles(name, puzzle.forSync());
    if (j.ok && puzzle.fromSync(j.pz)) {
      if (!$('puzzles').classList.contains('hidden')) renderPuzzles();
      if (!$('menu').classList.contains('hidden')) renderMenu();
    }
  } finally { pzSyncBusy = false; }
  if (pzSyncAgain) { pzSyncAgain = false; pzSync(true); }
}

function renderPuzzles() {
  pzSync();
  const box = $('pzBox');
  if (!puzzle.count()) { box.innerHTML = `<p class="small">${esc(t('pzNone'))}</p>`; return; }
  const d = puzzle.data(), today = puzzle.dayKey(), di = puzzle.dailyIndex(today), dp = puzzle.get(di);
  const st = puzzle.streak(d, today), v = d.days[today] || 0;
  const week = puzzle.week(d, today).map(x => `<div class="pzDay${x.key === today ? ' now' : ''}${x.v > 0 ? ' ok' : x.v < 0 ? ' seen' : ''}"><span>${esc(pzDayName(x.wd))}</span><b>${x.v > 0 ? '✓' : x.v < 0 ? '👁' : x.key === today ? '?' : '·'}</b></div>`).join('');
  const status = v === 2 ? t('pzTodayClean') : v === 1 ? t('pzTodayDone') : v < 0 ? t('pzTodaySeen') : '';
  box.innerHTML = `
    <div class="pzToday">
      <div class="label">${esc(t('pzToday'))}</div>
      <p class="pzLv">${esc(t('pzLevelOf', { l: pzLevelName(puzzle.levelOf(dp.r)), r: dp.r }))}</p>
      ${status ? `<p class="task">${esc(status)}</p>` : ''}
      <button id="pzDaily" class="${v ? 'ghost' : 'go big mid'}">${esc(t(v ? 'pzDailyAgain' : 'pzDailyGo'))}</button>
    </div>
    <div class="pzStreak">
      <div class="pzFire">🔥 <b>${st}</b> <span>${esc(t(st === 1 ? 'pzStreak1' : 'pzStreakN'))}</span></div>
      <p class="small">${esc(t('pzBest', { n: d.best }))}${!v && st ? ' ' + esc(t('pzKeep')) : ''}</p>
      <div class="pzWeek">${week}</div>
    </div>
    <div class="label">${esc(t('pzMore'))}</div>
    <div class="opts" id="pzLevels">${['mine', 'easy', 'medium', 'hard'].map(k => `<button data-v="${k}" class="${k === pzLevel ? 'on' : ''}" aria-pressed="${k === pzLevel}">${esc(pzLevelName(k))}</button>`).join('')}</div>
    <button id="pzNext" class="go big mid">${esc(t('pzNextGo'))}</button>
    <p class="small">${esc(d.n ? t('pzStats', { r: d.r, a: d.ok, b: d.n }) : t('pzStatsNew', { r: d.r }))}</p>
    <p class="small">${linkedName() ? '🔗 ' + esc(t('pzSynced', { n: linkedName() })) : `${esc(t('pzSyncHint'))} <button class="linkish" id="pzLinkName">${esc(t('frLinkName'))}</button>`}</p>`;
  if ($('pzLinkName')) $('pzLinkName').onclick = () => { link.open = true; link.msg = ''; show('free'); if ($('rtName')) $('rtName').focus(); };
  // the day of the click counts (not the day the screen was drawn: it may have stayed open overnight)
  $('pzDaily').onclick = () => { const day = puzzle.dayKey(); if (day !== today) return renderPuzzles(); openPuzzle(puzzle.dailyIndex(day), { daily: true, day }); };
  $('pzNext').onclick = () => openPuzzle(puzzle.next(pzLevel), { more: true });
  for (const b of $('pzLevels').querySelectorAll('button')) b.onclick = () => { pzLevel = b.dataset.v; put('pzLevel', pzLevel); renderPuzzles(); };
}

function openPuzzle(i, opts = {}) {
  const p = puzzle.get(i);
  if (!p) return show('puzzles');
  show('game');
  runPuzzle(p, opts);
}

function runPuzzle(p, { daily = false, more = false, seen = [], day = puzzle.dayKey() } = {}) {
  // only the first try of a puzzle changes your puzzle level; the daily one only counts for the streak once a day.
  // The day is the day you started it (a puzzle started before midnight still counts for that day).
  const first = puzzle.firstTry(p.i, daily, day), startR = puzzle.data().r;
  let failed = false;
  const fail = () => { if (first && !failed) { failed = true; puzzle.fail(p.i, { daily, day }); pzSync(true); } };
  const start = new Position(p.fen);
  const side = start.turn === WHITE ? 'b' : 'w', userTurn = side === 'w' ? WHITE : BLACK;
  const mateN = /^mate(\d)$/.test(p.theme) ? +p.theme.slice(4) : 0;
  const c = {
    pos: start.clone(), last: 0, extra: [], busy: true, solved: false, shown: false, idx: 0, off: false, wrong: 0, hint: 0, hstep: 0, moves: [], mine: 0,
    canMove: () => !c.solved && !c.busy && c.pos.turn === userTurn,
    baseMarks: () => [...stdMarks(c.pos, c.last), ...c.extra],
  };
  c.onBlockedClick = () => { if (c.solved) msg(t('solvedBlocked'), 'good'); };
  setCtrl(c);
  board.finish(); board.setArrows([]); board.sync(c.pos); board.setSide(side);
  refreshMarks();
  const col = t(side === 'w' ? 'whiteL' : 'blackL');
  const title = t(daily ? 'pzToday' : 'pzTitle');
  const sub = t('pzLevelOf', { l: pzLevelName(puzzle.levelOf(p.r)), r: p.r });
  const goal = mateN ? t('mateIn', { n: mateN }) : t('pzWin');
  const back = { label: '←', cls: 'ghost sq', aria: t('aBack'), fn: () => show('puzzles') };
  const ctl = () => c.solved
    ? [back, { label: t('bAgain'), cls: 'ghost', fn: () => runPuzzle(p, { daily, more, seen }) },
        more || !daily ? { label: t('pzNextGo'), cls: 'go', id: 'nextBtn', fn: () => openPuzzle(puzzle.next(pzLevel, [...seen, p.i]), { more: true, seen: [...seen, p.i] }) }
          : { label: t('pzMoreGo'), cls: 'go', id: 'nextBtn', fn: () => show('puzzles') }]
    : [back, { label: t('bHint'), cls: 'ghost', id: 'hintBtn', fn: () => hint(), disabled: c.busy && c.idx === 0 }, { label: t('bSolution'), cls: 'ghost', fn: () => solution() }];
  const draw = (result = '') => panel({
    title, sub,
    body: `<p class="goal">${esc(goal)}</p><p class="task">${fmt(t('pzTask', { c: col }))}</p>${result}`,
    ctl: ctl(),
  });
  draw();

  const solved = () => {
    c.solved = true; c.busy = false; c.extra = []; board.setArrows([]);
    const clean = !c.wrong && !c.hint && !c.shown;
    const r = puzzle.done(p.i, { daily, clean, shown: c.shown, first: first && !failed, day });
    pzSync(true);
    if (failed) { r.before = r.after = puzzle.data().r; }
    if (!c.shown) sound.good();
    let lines = [];
    if (c.shown) lines.push(t('pzShown'));
    else lines.push(clean ? t('pzClean') : t('pzSolved'));
    if (first) {
      const dr = r.after - startR;
      lines.push(t('pzRating', { r: r.after, d: dr > 0 ? '+' + dr : dr < 0 ? String(dr) : '±0' }));
    }
    if (daily && r.counted) lines.push(r.streak > 1 ? t(r.newBest ? 'pzStreakBest' : 'pzStreakUp', { n: r.streak }) : t('pzStreakStart'));
    if (daily && c.shown && first) lines.push(t('pzNoStreak'));
    draw(`<p class="${c.shown ? 'small' : 'task'}">${lines.map(fmt).join('<br>')}</p>`);
    msg(c.shown ? '' : '✅ ' + t('wellDone'), c.shown ? '' : 'good');
    refreshMarks();
    if (!$('menu').classList.contains('hidden')) renderMenu();
  };
  const reject = async (m, text) => {
    c.busy = true;
    sound.bad();
    const before = c.pos.clone(), lastBefore = c.last;
    await doMove(c, m);
    if (ctrl !== c) return;
    msg(text, 'bad');
    await sleep(750);
    if (ctrl !== c) return;
    c.pos = before; c.last = lastBefore;
    board.sync(c.pos); refreshMarks();
    c.busy = false;
    c.wrong++; fail();
    if (c.wrong >= 2 && !c.hint && $('hintBtn')) $('hintBtn').classList.add('pulse');
  };
  const play = async (m, wait = 0) => {
    c.busy = true;
    if (wait) await sleep(wait);
    if (ctrl !== c) return false;
    c.moves.push(c.pos.uci(m));
    await doMove(c, m);
    return ctrl === c;
  };
  // the other side's answer: from the solution, or (after another good mate) from the computer
  const answer = async () => {
    let m = 0;
    if (!c.off && p.line[c.idx]) m = c.pos.parse(p.line[c.idx]);
    else {
      const r = await ai.ask('think', p.fen, c.moves, { maxDepth: 2 * Math.max(1, mateN - c.mine) + 1, timeMs: 1500 });
      if (ctrl !== c) return false;
      m = r.move ? c.pos.parse(r.move) : 0;
    }
    if (!m) { c.busy = false; msg(t('pzStuck'), 'hint'); return false; }   // the computer gave no answer: let the solution button work
    if (!(await play(m, 380))) return false;
    c.idx++;
    c.busy = false;
    return true;
  };

  c.userMove = async m => {
    if (c.busy) return;
    msg('');
    const u = c.pos.uci(m), want = !c.off ? p.line[c.idx] : null;
    const test = c.pos.clone(); test.make(m);
    const st = test.status();
    const right = want === u || (want && strip(c.pos.san(m)) === strip(c.pos.san(c.pos.parse(want))));
    if (right || st.kind === 'mate') {
      c.extra = []; board.setArrows([]);
      if (!(await play(m))) return;
      c.idx++; c.mine++; c.hstep = 0;
      if (st.kind === 'mate' || (!c.off && c.idx >= p.line.length)) return solved();
      if (!(await answer())) return;
      msg(t('keepGoing'), 'good');
      return;
    }
    // another move that still mates in time is fine too
    if (mateN && c.mine < mateN - 1 && st.kind !== 'stalemate') {
      c.busy = true; msg(t('checking'));
      const left = mateN - c.mine - 1;
      const r = await ai.ask('think', p.fen, [...c.moves, u], { maxDepth: 2 * left + 1, timeMs: 20000, nodeLimit: 3000000 });
      if (ctrl !== c) return;
      c.busy = false; msg('');
      if (r.mate !== null && r.mate < 0 && -r.mate <= left) {
        c.off = true; c.extra = []; board.setArrows([]);
        if (!(await play(m))) return;
        c.idx++; c.mine++; c.hstep = 0;
        if (!(await answer())) return;
        msg(t('keepGoing'), 'good');
        return;
      }
    }
    if (st.kind === 'stalemate') return reject(m, t('stalemate', { c: t(userTurn === WHITE ? 'black' : 'white') }));
    reject(m, t(c.wrong >= 1 ? 'pzWrongHint' : 'pzWrong'));
  };

  const hint = async () => {
    if (c.solved || c.busy) return;
    $('hintBtn') && $('hintBtn').classList.remove('pulse');
    let mv = 0;
    if (!c.off) mv = c.pos.parse(p.line[c.idx]);
    else {
      c.busy = true; msg(t('thinking'));
      const r = await ai.ask('think', p.fen, c.moves, { maxDepth: 2 * Math.max(1, mateN - c.mine) + 1, timeMs: 2500 });
      c.busy = false;
      if (ctrl !== c) return;
      mv = r.move ? c.pos.parse(r.move) : 0;
    }
    if (!mv) return;
    c.hint++; c.hstep++; fail();
    c.extra = [{ sq: mFrom(mv), kind: 'hint' }];
    if (c.hstep === 1) msg('💡 ' + (c.mine === 0 && p.theme === 'fork' ? t('pzHintFork') : c.mine === 0 && p.theme === 'free' ? t('pzHintFree') : t('hintPiece')), 'hint');
    else { board.setArrows([{ from: mFrom(mv), to: mTo(mv), color: 'b' }]); msg(t('hintArrow'), 'hint'); }
    refreshMarks();
  };

  const solution = async () => {
    if (c.busy || c.solved) return;
    c.busy = true; c.shown = true; fail();
    c.pos = start.clone(); c.last = 0; c.extra = []; c.idx = 0; c.moves = []; c.off = false; c.mine = 0;
    board.sync(c.pos); board.setArrows([]); refreshMarks();
    msg(t('watch'), 'hint');
    await sleep(500);
    for (const s of p.line) {
      if (ctrl !== c) return;
      await doMove(c, c.pos.parse(s));
      await sleep(550);
    }
    if (ctrl !== c) return;
    solved();
  };
  c.keyNext = () => { if (c.solved && $('nextBtn')) $('nextBtn').click(); };

  // first the other side's mistake, then it's your turn
  (async () => {
    await sleep(650);
    if (ctrl !== c) return;
    await play(c.pos.parse(p.line[0]));
    if (ctrl !== c) return;
    c.idx = 1; c.busy = false;
    setCtl(ctl());
    refreshMarks();
  })();
}

// =====================================================================================
// OPENING TRAINER: learn lines with arrows, then play them from memory; each line comes back like a flash card
// =====================================================================================
const OP_SET = 5;   // lines per training set
const opName = c => c.name[lang()] || c.name.en;
const opAbout = c => c.about[lang()] || c.about.en;
const opLevelName = k => t({ beginner: 'opBeginner', intermediate: 'opIntermediate', advanced: 'opAdvanced' }[k]);
// a move list like "1.e4 e5 2.Nf3 Nc6", in the notation of the language
function opMoves(list, upto = list.length) {
  let h = '';
  for (let i = 0; i < upto; i++) h += (i % 2 === 0 ? `${i / 2 + 1}.` : '') + san(list[i]) + ' ';
  return h.trim();
}

function renderOpenings() {
  const d = optrain.data(), n = optrain.counts(d);
  const opt = (id, items, on) => `<div class="opts" id="${id}">${items.map(([v, l]) => `<button data-v="${v}" class="${v === on ? 'on' : ''}" aria-pressed="${v === on}">${esc(l)}</button>`).join('')}</div>`;
  const tile = (x, k) => `<div><b>${x}</b><span>${esc(t(k))}</span></div>`;
  const cards = optrain.courses(d.color).map(c => {
    const k = optrain.courseCounts(c, d), on = !d.off.includes(c.id);
    // the bar grows with every line done right (3 times right in a row = learned)
    const ls = optrain.linesOf(c, d.level), pct = ls.length ? Math.round(100 * ls.reduce((a, x) => a + Math.min(optrain.LEARNED, (d.lines[x.id] || {}).n || 0), 0) / (ls.length * optrain.LEARNED)) : 0;
    return `<div class="opCourse${on ? '' : ' off'}">
      <div class="opHead"><span class="opSide">${c.side === 'w' ? '♔' : '♚'}</span><b>${esc(opName(c))}</b>
        <button class="mini" data-tog="${c.id}" aria-pressed="${on}">${esc(t(on ? 'opOn' : 'opOff'))}</button></div>
      <p class="small">${esc(opAbout(c))}</p>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div class="opFoot"><span class="small">${esc(t('opCourseCount', { a: k.learned, b: k.all, g: k.going, d: k.due, n: k.fresh }))}</span>
        <button class="mini" data-only="${c.id}">${esc(t('opOnly'))}</button></div>
    </div>`;
  }).join('');
  const set = optrain.pick(OP_SET, {}, d);
  $('opBox').innerHTML = `
    <div class="label">${esc(t('opColor'))}</div>
    ${opt('opColors', [['w', t('cWhite')], ['b', t('cBlack')], ['both', t('opBoth')]], d.color)}
    <div class="label">${esc(t('opLevel'))}</div>
    ${opt('opLevels', [['beginner', t('opBeginner')], ['intermediate', t('opIntermediate')], ['advanced', t('opAdvanced')]], d.level)}
    <p class="small" style="margin:0">${esc(t({ beginner: 'opBeginnerSub', intermediate: 'opIntermediateSub', advanced: 'opAdvancedSub' }[d.level]))}</p>
    <div class="tiles four">${tile(n.fresh, 'opNew')}${tile(n.due, 'opDue')}${tile(n.going, 'opGoing')}${tile(n.learned, 'opLearned')}</div>
    <p class="small" style="margin:0">${esc(t('opLearnedHint'))}</p>
    ${set.length ? `<button id="opGo" class="go big mid">${esc(t('opGo', { n: set.length }))}</button>`
      : n.all ? `<p class="task">${esc(t('opAllDone'))}${n.next < Infinity ? ' ' + esc(n.next < optrain.dayStart(1) ? t('opToday') : nextBack(Math.round((n.next - optrain.dayStart(0)) / 864e5))) : ''}</p><button id="opAny" class="ghost">${esc(t('opAny'))}</button>`
        : `<p class="task">${esc(t('opNoneOn'))}</p>`}
    <div class="label">${esc(t('opCourses'))}</div>
    ${cards}`;
  for (const b of $('opColors').querySelectorAll('button')) b.onclick = () => { optrain.setOpt('color', b.dataset.v); renderOpenings(); };
  for (const b of $('opLevels').querySelectorAll('button')) b.onclick = () => { optrain.setOpt('level', b.dataset.v); renderOpenings(); };
  for (const b of $('opBox').querySelectorAll('[data-tog]')) b.onclick = () => {
    const x = optrain.data(), id = b.dataset.tog;
    optrain.setOpt('off', x.off.includes(id) ? x.off.filter(y => y !== id) : [...x.off, id]);
    renderOpenings();
  };
  for (const b of $('opBox').querySelectorAll('[data-only]')) b.onclick = () => {
    // only this course: due and new lines of it, else any of it
    const x = optrain.data(), only = { ...x, color: 'both', off: COURSES_IDS().filter(id => id !== b.dataset.only) };
    const L = optrain.pick(OP_SET, {}, only);
    startOpenings(L.length ? L : optrain.pick(OP_SET, { any: true }, only));
  };
  if ($('opGo')) $('opGo').onclick = () => startOpenings(optrain.pick(OP_SET, {}));
  if ($('opAny')) $('opAny').onclick = () => startOpenings(optrain.pick(OP_SET, { any: true }));
}
const COURSES_IDS = () => optrain.courses('both').map(c => c.id);

// why a move of the opening: the note of the course, else a sentence from the kind of move
function opWhy(l, i) {
  const n = noteFor(l.course.id, l.moves, i, lang());
  if (n) return n;
  const m = l.moves[i], to = m.replace(/[+#=QRBN]*$/, '').slice(-2);
  if (m.startsWith('O-O')) return t('opWhyCastle');
  if (m.includes('x')) return t('opWhyTake');
  if (/^[a-h]/.test(m)) return ['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(to) ? t('opWhyCentre') : t('opWhyPawn');
  if (m[0] === 'N' || m[0] === 'B') return t('opWhyDevelop');
  if (m[0] === 'R') return t('opWhyRook');
  if (m[0] === 'Q') return t('opWhyQueen');
  return '';
}

function startOpenings(L) {
  if (!L.length) return show('openings');
  show('game');
  runLine({ L, k: 0, res: [], again: new Set() });
}

function runLine(S, mode = null) {
  const l = S.L[S.k];
  guardCtl();
  if (!l) return openingsDone(S);
  const st = optrain.stateOf(l.id);
  // a new line: first with arrows, then from memory (a line you know the start of from an easier level: from memory at once)
  mode = mode || (st || optrain.knowsStart(l) ? 'test' : 'learn');
  const side = l.course.side, userTurn = side === 'w' ? WHITE : BLACK;
  const c = {
    pos: new Position(), last: 0, extra: [], busy: true, done: false, idx: 0, mist: 0, line: l, mode,
    canMove: () => !c.done && !c.busy && c.pos.turn === userTurn,
    baseMarks: () => [...stdMarks(c.pos, c.last), ...c.extra],
  };
  // name the button that is really there (Next, From memory, Finish ...)
  c.onBlockedClick = () => { if (c.done && $('nextBtn')) msg(t('doneBlocked', { b: $('nextBtn').textContent.replace(/^[\s▶►]+/, '').trim() }), 'good'); };
  setCtrl(c);
  board.finish(); board.setArrows([]); board.sync(c.pos); board.setSide(side);
  refreshMarks();
  const dots = () => S.L.map((y, j) => (j === S.k ? 'cur' : S.res[j] === true ? 'on' : S.res[j] === false ? 'no' : ''));
  const title = opName(l.course) + (l.label ? ' · ' + l.label : '');
  const back = { label: '←', cls: 'ghost sq', aria: t('aBack'), fn: () => show('openings') };
  const ctl = () => c.done
    ? (mode === 'learn'
      ? [back, { label: t('bAgain'), cls: 'ghost', fn: () => runLine(S, 'learn') }, { label: t('opFromMemory'), cls: 'go', id: 'nextBtn', fn: () => runLine(S, 'test') }]
      : [back, { label: t('bAgain'), cls: 'ghost', fn: () => runLine(S, 'test') }, { label: t(S.k + 1 < S.L.length ? 'bNext' : 'bpFinish'), cls: 'go', id: 'nextBtn', fn: () => { S.k++; runLine(S); } }])
    : [back, mode === 'test' ? { label: t('bHint'), cls: 'ghost', id: 'hintBtn', fn: () => hint() } : null];
  const draw = (extra = '') => panel({
    title, sub: t(mode === 'learn' ? 'opSubLearn' : 'opSubTest', { a: S.k + 1, b: S.L.length, l: opLevelName(optrain.data().level) }), dots: dots(),
    body: `<p class="task">${fmt(t(mode === 'learn' ? 'opTaskLearn' : 'opTaskTest', { c: t(side === 'w' ? 'whiteL' : 'blackL') }))}</p>` +
      `<p class="opLine" id="opLine">${esc(opMoves(l.moves, c.idx)) || '&nbsp;'}</p><p class="opWhy" id="opWhy">${c.why ? '💡 ' + esc(c.why) : ''}</p>${extra}`,
    ctl: ctl(),
  });
  const line = () => { if ($('opLine')) $('opLine').textContent = opMoves(l.moves, c.idx) || '\u00a0'; };
  // the idea behind a move of yours: with the arrow when learning, after your move from memory
  const why = i => { c.why = i >= 0 ? opWhy(l, i) : ''; if ($('opWhy')) $('opWhy').textContent = c.why ? '💡 ' + c.why : ''; };
  const arrow = () => {
    // learn: the move to play with a green arrow
    if (mode !== 'learn' || c.done || c.pos.turn !== userTurn) return;
    const m = c.pos.parse(l.moves[c.idx]);
    board.setArrows([{ from: mFrom(m), to: mTo(m), color: 'g' }]);
    msg(t('opPlay', { m: san(l.moves[c.idx]) }), 'hint');
    why(c.idx);
  };
  const next = async () => {
    // the other side's moves come by themselves
    while (!c.done && c.idx < l.moves.length && c.pos.turn !== userTurn) {
      c.busy = true;
      await sleep(c.idx === 0 ? 450 : 420);
      if (ctrl !== c) return;
      await doMove(c, c.pos.parse(l.moves[c.idx]));
      if (ctrl !== c) return;
      c.idx++; line();
    }
    if (c.idx >= l.moves.length) return finish();
    c.busy = false;
    arrow();
  };
  const finish = () => {
    c.done = true; c.busy = false; c.extra = []; board.setArrows([]);
    let text;
    if (mode === 'learn') { text = t('opLearnDone'); msg(t('opNowMemory'), 'good'); }
    else {
      const ok = c.mist === 0;
      const s = optrain.done(l.id, ok);
      if (S.res[S.k] === undefined) S.res[S.k] = ok;
      if (ok) { sound.good(); msg('✅ ' + t('opRight'), 'good'); text = s.n >= optrain.LEARNED ? t('opLearnedNow') : s.due < optrain.dayStart(1) ? t('opAgainSoon') : t('opBack', { n: Math.round((s.due - optrain.dayStart(0)) / 864e5) }); }
      else {
        msg(t('opMistakes', { n: c.mist }), 'hint');
        text = t('opAgainSoon');
        // once more at the end of this set
        if (!S.again.has(l.id)) { S.again.add(l.id); S.L.push(l); }
      }
    }
    draw(`<p class="small">${esc(text)}</p>`);
    if (mode !== 'learn') msg(c.mist ? t('opMistakes', { n: c.mist }) : '✅ ' + t('opRight'), c.mist ? 'hint' : 'good');
    else msg(t('opNowMemory'), 'good');
    refreshMarks();
  };
  const reject = async (m, text) => {
    c.busy = true;
    sound.bad();
    const before = c.pos.clone(), lastBefore = c.last;
    await doMove(c, m);
    if (ctrl !== c) return;
    msg(text, 'bad');
    await sleep(800);
    if (ctrl !== c) return;
    c.pos = before; c.last = lastBefore;
    board.sync(c.pos); refreshMarks();
    c.busy = false;
  };
  const hint = () => {
    if (c.done || c.busy || c.pos.turn !== userTurn) return;
    const m = c.pos.parse(l.moves[c.idx]);
    if (!c.extra.length) { c.extra = [{ sq: mFrom(m), kind: 'hint' }]; msg(t('hintPiece'), 'hint'); }
    else { board.setArrows([{ from: mFrom(m), to: mTo(m), color: 'b' }]); msg(t('opPlay', { m: san(l.moves[c.idx]) }), 'hint'); }
    c.hinted = true;
    refreshMarks();
  };
  c.userMove = async m => {
    if (c.busy) return;
    const want = l.moves[c.idx];
    if (strip(c.pos.san(m)) === strip(want)) {
      c.extra = []; board.setArrows([]); msg('');
      if (c.hinted) { c.mist++; c.hinted = false; }   // with a hint it is not from memory
      c.busy = true;
      if (mode !== 'learn') why(c.idx);
      await doMove(c, m);
      if (ctrl !== c) return;
      c.idx++; line();
      return next();
    }
    if (mode === 'learn') return reject(m, t('opFollow', { m: san(want) }));
    c.mist++; c.hinted = false;   // one mistake, not two (the hint before it doesn't count again)
    await reject(m, t('opWrong'));
    if (ctrl !== c) return;
    // after a mistake: show which move it is
    const w = c.pos.parse(want);
    board.setArrows([{ from: mFrom(w), to: mTo(w), color: 'b' }]);
    msg(t('opWrongShow', { m: san(want) }), 'bad');
  };
  c.keyNext = () => { if (c.done && $('nextBtn')) $('nextBtn').click(); };
  draw();
  next();
}

function openingsDone(S) {
  const right = S.res.filter(x => x === true).length, all = S.res.filter(x => x !== undefined).length;
  setCtrl({ canMove: () => false, baseMarks: () => [] });
  const n = optrain.counts();
  panel({
    title: t('hOpenings'), sub: '',
    body: `<p class="task">${esc(t('opSetDone', { a: right, b: all }))}</p>${right ? `<p class="small">${esc(t('opLearnedHint'))}</p>` : ''}<p class="small">${esc(n.due + n.fresh ? t('opMoreWaiting', { n: n.due + n.fresh }) : t('opAllDone'))}</p>`,
    ctl: [{ label: '←', cls: 'ghost sq', aria: t('aBack'), fn: () => show('openings') },
      n.due + n.fresh ? { label: t('opGo', { n: Math.min(OP_SET, n.due + n.fresh) }), cls: 'go', id: 'nextBtn', fn: () => startOpenings(optrain.pick(OP_SET)) } : { label: t('opToList'), cls: 'go', id: 'nextBtn', fn: () => show('openings') }],
  });
  sound.good();
}

// ---------- light or dark ----------
// auto: like the phone; the button in the menu goes auto → light → dark (index.html sets data-theme before the page draws)
const THEMES = ['auto', 'light', 'dark'];
const themeMq = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
function applyTheme() {
  const m = THEMES.includes(get('theme', 'auto')) ? get('theme', 'auto') : 'auto';
  const light = m === 'light' || (m === 'auto' && !!(themeMq && themeMq.matches));
  document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--scene').trim() || '#0b1117';
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  if (board && board.setTheme) board.setTheme(light, bg);
  const b = $('themeBtn');
  if (b) { b.textContent = { auto: '🌓', light: '☀️', dark: '🌙' }[m]; const l = t('aTheme', { m: t({ auto: 'themeAuto', light: 'themeLight', dark: 'themeDark' }[m]) }); b.setAttribute('aria-label', l); b.title = l; }
}

// ---------- start ----------
// screen-reader names for the board, in the chosen language
function boardLabels() {
  if (!board) return;
  if (board.renderer) board.renderer.domElement.setAttribute('aria-label', t('boardAria'));
  board.label = (sq, code) => t('sqLabel', { sq: sqName(sq), c: t(code & 8 ? 'colB' : 'colW'), p: t('p' + (code & 7)) });
}

async function init() {
  applyPage();
  for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => setLang(b.dataset.lang);
  $('themeBtn').onclick = () => { const m = get('theme', 'auto'); put('theme', THEMES[(THEMES.indexOf(m) + 1) % THEMES.length]); applyTheme(); };
  if (themeMq) { const f = () => applyTheme(); if (themeMq.addEventListener) themeMq.addEventListener('change', f); else if (themeMq.addListener) themeMq.addListener(f); }
  applyTheme();
  onLang(() => {
    applyTheme();
    boardLabels();
    if (!$('menu').classList.contains('hidden')) renderMenu();
    if (!$('lessons').classList.contains('hidden')) renderLessonList();
    if (!$('challenges').classList.contains('hidden')) renderChallengeList();
    if (!$('free').classList.contains('hidden')) renderFree();
    if (!$('games').classList.contains('hidden')) renderGames();
    if (!$('practice').classList.contains('hidden')) renderPractice();
    if (!$('friend').classList.contains('hidden')) renderFriend();
    if (!$('puzzles').classList.contains('hidden')) renderPuzzles();
    if (!$('openings').classList.contains('hidden')) renderOpenings();
  });
  wireGames();
  $('goLessons').onclick = () => show('lessons');
  $('goChallenges').onclick = () => show('challenges');
  $('goFree').onclick = () => show('free');
  $('goGames').onclick = () => show('games');
  $('goPractice').onclick = () => show('practice');
  $('goFriend').onclick = () => show('friend');
  $('goPuzzle').onclick = () => show('puzzles');
  $('goOpenings').onclick = () => show('openings');
  // back in the app (maybe the next day): the daily puzzle and the lines to practise may have changed
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (!$('menu').classList.contains('hidden')) renderMenu();
    if (!$('puzzles').classList.contains('hidden')) renderPuzzles();
    if (!$('openings').classList.contains('hidden')) renderOpenings();
  });
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => show(b.dataset.back);
  $('vFlip').onclick = () => board && board.flip();
  $('vTop').onclick = () => { if (!board) return; board.topView(!board.isTop); $('vTop').classList.toggle('on', board.isTop); };
  $('vReset').onclick = () => { if (!board) return; board.resetView(); $('vTop').classList.remove('on'); };
  const snd = $('vSound');
  const sndIcon = () => { snd.textContent = sound.muted ? '🔇' : '🔊'; };
  snd.onclick = () => { sound.toggle(); sndIcon(); };
  sndIcon();
  setupFree();
  window.addEventListener('resize', () => {
    const box = $('rtChart');
    if (!$('free').classList.contains('hidden') && box && store.d.elo.n && Math.round(box.clientWidth) !== chartW) drawRatingChart(box, store.d.elo);
  });
  window.addEventListener('online', () => checkServer());
  checkServer();   // your level from the other devices (only with a name)
  document.addEventListener('keydown', e => {
    if ($('game').classList.contains('hidden') || !ctrl) return;
    if (e.key === 'ArrowRight' && ctrl.keyNext) { e.preventDefault(); ctrl.keyNext(); }
    if (e.key === 'ArrowLeft' && ctrl.keyPrev) { e.preventDefault(); ctrl.keyPrev(); }
    if (e.key === 'Escape') closeOverlays();
  });
  // install as an app (Android / desktop Chrome)
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('install').classList.remove('hidden'); });
  $('install').onclick = async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch (e) {} deferred = null; $('install').classList.add('hidden'); };
  window.addEventListener('appinstalled', () => $('install').classList.add('hidden'));

  await makeBoard();
  applyTheme();
  boardLabels();
  $('loading').classList.add('hidden');
  show('menu');
  const sync0 = new Position(); board.sync(sync0);
  // a link from a friend (?room=CODE): straight into that room
  const linkCode = online.cleanCode(new URLSearchParams(location.search).get('room'));
  if (new URLSearchParams(location.search).has('room')) history.replaceState(null, '', location.pathname + location.search.replace(/[?&]room=[^&]*/, '').replace(/^&/, '?') + location.hash);   // back to the room later goes via the saved room
  if (linkCode) frOpen(linkCode);
  else if (online.savedRoom()) frOpen(online.savedRoom().code, false, true);   // a game still going: back to it
  if (isLocal) window.__chess = { get ctrl() { return ctrl; }, get board() { return board; }, fr, frOpen, online, puzzle, openPuzzle, optrain, startOpenings, openLesson, openChallenge, openFree, openReplay, openAnalysis, startPractice, show, store, games, practice, LESSONS, CHALLENGES, clickSquare, ai, sound };
}
init();
