// Dddothraki 3D-Chess: menus, lessons, challenges and games against the computer.
import { Position, sqParse, sqName, mFrom, mTo, mPromo, WHITE, BLACK, START_FEN } from './rules.js';
// lessons.js, i18n.js and lang-*.js carry ?v=: steps are matched by number, so they must always be the same version.
// Same URL for lessons.js here and in i18n.js, or the browser loads it twice.
import { LESSONS, CHAPTERS, CHALLENGES, LEVELS } from './lessons.js?v=4';
import { t, san, setLang, onLang, applyPage } from './i18n.js?v=4';
import { analyseGame, tipFor, isMistake } from './coach.js?v=6';   // keep ?v= the same as V

const V = '6';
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
    else if (k === 'y') v.y = t('pY' + x);
    else if (k === 'a') v.a = t('pA' + x);
    else if (k === 'c') v.c = t(x === 'w' ? 'white' : 'black');
    else v[k] = x;
  }
  return t(r.k, v);
}

// ---------- saved progress ----------
const KEY = 'dddchess.v1';
const store = (() => {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { d = {}; }
  d.lessons = d.lessons || {}; d.ch = d.ch || {}; d.free = d.free || { w: 0, l: 0, d: 0 };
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
const SCREENS = ['menu', 'lessons', 'challenges', 'free', 'game'];
function show(id) {
  for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
  if (id !== 'game') setCtrl(null);
  if (id === 'menu') renderMenu();
  if (id === 'lessons') renderLessonList();
  if (id === 'challenges') renderChallengeList();
  if (id === 'game' && board) { board.resize(); }
}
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
  $('mFree').textContent = f.w + f.l + f.d ? t('menuFreeStats', f) : t('menuFreeSub');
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
function setCtl(ctl) {
  const box = $('pCtl');
  box.innerHTML = '';
  for (const c of ctl) {
    if (!c) continue;
    const b = document.createElement('button');
    b.className = c.cls || '';
    b.innerHTML = c.label;
    b.disabled = !!c.disabled;
    if (c.id) b.id = c.id;
    b.onclick = c.fn;
    box.appendChild(b);
  }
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
function openFree(level, color) {
  const side = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
  put('level', level); put('color', color);
  show('game');
  startGame({ kind: 'free', level, color, fen: START_FEN, side, aiOpts: LEVELS[level].ai, title: t('gameTitle', { l: LEVELS[level].label }) });
}

function startGame(cfg) {
  const userTurn = cfg.side === 'b' ? BLACK : WHITE;
  const c = {
    cfg, pos: new Position(cfg.fen), last: 0, moves: [], sans: [], over: false, thinking: false, token: 0, hints: 0,
    canMove: () => !c.over && !c.thinking && !c.animating && c.pos.turn === userTurn,
    baseMarks: () => [...stdMarks(c.pos, c.last), ...c.extra], extra: [],
  };
  c.onBlockedClick = () => { if (c.thinking) msg(t('waitThinking')); };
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
    const goal = cfg.kind === 'challenge' ? `<p class="task">${fmt(cfg.ch.text)}</p>${starsLine()}` : `<p class="task">${esc(t('freeGoal', { l: LEVELS[cfg.level].label.toLowerCase(), c: col }))}</p>`;
    panel({
      title: cfg.kind === 'challenge' ? cfg.ch.title : t('gameTitle', { l: LEVELS[cfg.level].label }), sub: cfg.kind === 'challenge' ? t('chSub', { n: cfg.i + 1, m: CHALLENGES.length, c: col }) : t('freeSub'),
      body: `${goal}<div class="statusRow"><span id="gStatus"></span><span id="gCount"></span></div><div id="gMoves">${moveList()}</div>` +
        `<p><button id="gAna" class="mini hidden">${esc(t('bAnalyzeNow'))}</button></p>`,
      ctl: ctlNow(),
    });
    $('gAna').onclick = () => openAnalysis(gameInfo());
    status();
  };
  // the buttons under the panel: during the game, or after it (then the analysis takes the place of hint and undo)
  const ctlNow = () => [
    { label: '←', cls: 'ghost sq', fn: () => show(cfg.kind === 'challenge' ? 'challenges' : 'free') },
    c.over ? { label: t('bAnalyze'), cls: 'go', fn: () => openAnalysis(gameInfo()) } : { label: t('bHint'), cls: 'ghost', id: 'hintBtn', fn: () => hint() },
    c.over ? null : { label: t('bUndo'), cls: 'ghost', id: 'undoBtn', fn: () => undo() },
    { label: t('bRestart'), cls: 'ghost', fn: () => startGame(cfg) },
  ];
  const status = () => {
    const s = $('gStatus'); if (!s) return;
    let k = '';
    if (c.over) k = 'sOver';
    else if (c.thinking) k = 'sThinking';
    else if (c.pos.turn === userTurn) k = c.pos.inCheck() ? 'sCheck' : 'sYour';
    s.textContent = k ? t(k) : '…';
    $('gCount').textContent = t('sMoves', { n: myMoves() });
    $('gMoves').innerHTML = moveList();
    const pb = $('pBody'); if (c.sans.length) pb.scrollTop = pb.scrollHeight;
    if ($('undoBtn')) $('undoBtn').disabled = !c.moves.length;
    // a free game can be stopped and analysed half way
    if ($('gAna')) $('gAna').classList.toggle('hidden', c.over || cfg.kind !== 'free' || myMoves() < 3);
  };
  // what the analysis needs; it can bring you back to this game
  const gameInfo = () => ({
    fen: cfg.fen, moves: c.moves.slice(), side: cfg.side, kind: cfg.kind, over: c.over || c.pos.status().over,
    cache: c.analysis && c.analysis.key === c.moves.join(' ') ? c.analysis : null,
    keep: a => { c.analysis = a; },
    back: () => resume(),
  });
  const resume = () => {
    show('game');
    setCtrl(c);
    c.token++; c.thinking = false; c.animating = false; c.extra = []; c.tip = null;
    board.finish(); board.sync(c.pos); board.setArrows([]); board.setSide(cfg.side);
    refreshMarks();
    draw();
    const st = c.pos.status();
    if (!c.over && st.over) return finish(st);
    if (!c.over && c.pos.turn !== userTurn) computer();
  };
  // returns false if the game was undone / restarted / left during the animation
  const play = async m => {
    const tok = c.token;
    c.extra = []; board.setArrows([]); msg('');
    c.moves.push(c.pos.uci(m)); c.sans.push(c.pos.san(m));
    c.animating = true;
    await doMove(c, m);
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
  };
  c.userMove = async m => {
    if (!c.canMove()) return;
    c.token++;
    if (!(await play(m))) return;
    await after();
  };
  // tips in steps: 1 an idea in words, 2 which piece (or what the opponent wants), 3 the move with a blue arrow
  const hint = async () => {
    if (!c.canMove()) return;
    const key = c.moves.join(' ');
    if (c.tip && c.tip.key === key) { c.tip.step = Math.min(3, c.tip.step + 1); showTip(); return; }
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
    showTip();
  };
  const showTip = () => {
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
  };
  const undo = () => {
    if (!c.moves.length) return;
    c.token++;
    c.thinking = false; c.over = false; c.animating = false;
    sel = -1;
    closeOverlays(); ai.reset(); board.finish();
    // take back to the last position where it was the player's turn, at least one of the player's moves
    let n = c.moves.length;
    const turnAt = k => ((c.firstTurn + k) % 2 === 0 ? WHITE : BLACK);
    do { n--; } while (n > 0 && turnAt(n) !== userTurn);
    if (turnAt(n) !== userTurn) n = 0;
    c.moves = c.moves.slice(0, n); c.sans = c.sans.slice(0, n);
    c.pos = new Position(cfg.fen); c.last = 0;
    for (const u of c.moves) { const m = c.pos.parse(u); c.pos.make(m); c.last = m; }
    c.extra = []; c.tip = null; board.finish(); board.sync(c.pos); board.setArrows([]); refreshMarks();
    setCtl(ctlNow());
    msg('');
    status();
    if (c.pos.turn !== userTurn) computer();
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
      } else { if (!c.counted) store.d.free.w++; text = t('beatComputer', { l: LEVELS[cfg.level].label.toLowerCase(), n }); }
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
    c.counted = true;   // a game counts once in the statistics, also after undo
    store.save();
    const nextCh = cfg.kind === 'challenge' && CHALLENGES[cfg.i + 1];
    endDialog({
      title, text, stars: won && cfg.kind === 'challenge' ? stars : -1,
      buttons: [
        won && nextCh ? { label: t('bNextCh'), cls: 'go', fn: () => openChallenge(cfg.i + 1) } : null,
        { label: t('bAnalyze'), cls: won && nextCh ? 'ghost' : 'go', fn: () => openAnalysis(gameInfo()) },
        { label: t(won ? 'bPlayAgain' : 'bTryAgain'), cls: 'ghost', fn: () => startGame(cfg) },
        !won ? { label: t('bUndoLast'), cls: 'ghost', fn: () => undo() } : null,
        { label: t('bLook'), cls: 'ghost', fn: () => closeOverlays() },
        { label: t('bMenu'), cls: 'ghost', fn: () => show('menu') },
      ],
    });
  };
  c.firstTurn = c.pos.turn === WHITE ? 0 : 1;
  draw();
  if (c.pos.turn !== userTurn) computer();
}

function endDialog({ title, text, stars, buttons }) {
  $('endTitle').textContent = title;
  $('endText').textContent = text;
  $('endStars').innerHTML = stars >= 0 ? `${'★'.repeat(stars)}<i>${'★'.repeat(3 - stars)}</i>` : '';
  const box = $('endBtns'); box.innerHTML = '';
  for (const b of buttons) {
    if (!b) continue;
    const el = document.createElement('button'); el.className = b.cls; el.innerHTML = b.label; el.onclick = () => { closeOverlays(); b.fn(); };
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

// game: { fen, moves (uci), side, cache, keep(analysis), back() }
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

  // 1. the engine looks at every position (takes a while: show how far it is).
  // Without the moves before it: the engine treats a position that was seen once before as a draw.
  let A = game.cache && game.cache.data;
  if (!A) {
    const n = game.moves.length, evals = [];
    panel({ title: t('anTitle'), sub, body: `<p class="task" id="anProg"></p><div class="bar"><i id="anBar"></i></div>`, ctl: [back] });
    for (let i = 0; i <= n; i++) {
      $('anProg').textContent = t('anWorking', { a: i, b: n });
      $('anBar').style.width = Math.round(100 * i / (n + 1)) + '%';
      const r = await ai.ask('think', before[i].fen(), [], AN_OPTS);
      if (ctrl !== c) return;
      if (!r || r.error) { $('anProg').textContent = t('anFail'); return; }
      evals.push(r);
    }
    try { A = analyseGame({ fen: game.fen, moves: game.moves, evals, userSide: game.side }); }
    catch (e) { console.warn(e); $('anProg').textContent = t('anFail'); return; }
    game.keep({ key: game.moves.join(' '), data: A });
  }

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
    panel({
      title: t('anTitle'), sub,
      body: `<div class="acc">${esc(t('anAcc', { n: S.acc }))}</div><div class="chips">${chips}</div>` +
        `<div class="anH">${esc(t('anStrong'))}</div><ul class="pts">${S.strong.map(s => `<li>${fmt(say(s))}</li>`).join('')}</ul>` +
        (learn ? `<div class="anH">${esc(t('anLearn'))}</div><ul class="pts">${learn}</ul>` : '') + moveList(),
      ctl: [back, { label: t('bSteps'), cls: 'go', fn: () => goto(firstMine()) }],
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
      panel({ title: t('anTitle'), sub, body: `<p class="task">${esc(t(game.over ? 'sOver' : 'anStopped'))}</p><p><button class="mini" id="anSum">${esc(t('bSummary'))}</button></p>${moveList()}`, ctl });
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

// ---------- free game setup ----------
function setupFree() {
  let level = get('level', 'easy'), color = get('color', 'w');
  const draw = () => {
    for (const b of document.querySelectorAll('#levels button')) b.classList.toggle('on', b.dataset.l === level);
    for (const b of document.querySelectorAll('#colors button')) b.classList.toggle('on', b.dataset.c === color);
  };
  for (const b of document.querySelectorAll('#levels button')) b.onclick = () => { level = b.dataset.l; draw(); };
  for (const b of document.querySelectorAll('#colors button')) b.onclick = () => { color = b.dataset.c; draw(); };
  $('freeStart').onclick = () => openFree(level, color);
  draw();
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
  onLang(() => {
    boardLabels();
    if (!$('menu').classList.contains('hidden')) renderMenu();
    if (!$('lessons').classList.contains('hidden')) renderLessonList();
    if (!$('challenges').classList.contains('hidden')) renderChallengeList();
  });
  $('goLessons').onclick = () => show('lessons');
  $('goChallenges').onclick = () => show('challenges');
  $('goFree').onclick = () => show('free');
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => show(b.dataset.back);
  $('vFlip').onclick = () => board && board.flip();
  $('vTop').onclick = () => { if (!board) return; board.topView(!board.isTop); $('vTop').classList.toggle('on', board.isTop); };
  $('vReset').onclick = () => { if (!board) return; board.resetView(); $('vTop').classList.remove('on'); };
  const snd = $('vSound');
  const sndIcon = () => { snd.textContent = sound.muted ? '🔇' : '🔊'; };
  snd.onclick = () => { sound.toggle(); sndIcon(); };
  sndIcon();
  setupFree();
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
  boardLabels();
  $('loading').classList.add('hidden');
  show('menu');
  const sync0 = new Position(); board.sync(sync0);
  if (isLocal) window.__chess = { get ctrl() { return ctrl; }, get board() { return board; }, openLesson, openChallenge, openFree, show, store, LESSONS, CHALLENGES, clickSquare, ai, sound };
}
init();
