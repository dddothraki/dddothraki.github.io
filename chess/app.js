// Dddothraki 3D-Chess: menus, lessons, challenges and games against the computer.
import { Position, sqParse, sqName, mFrom, mTo, mPromo, WHITE, BLACK, START_FEN } from './rules.js';
import { LESSONS, CHAPTERS, CHALLENGES, LEVELS } from './lessons.js';

const V = '1';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const strip = s => s.replace(/[+#!?]/g, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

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

// ---------- sound (tiny synth, no files) ----------
const sound = (() => {
  let ctx = null;
  let muted = get('muted', false);
  function tone(freq, dur, type = 'triangle', vol = 0.18, when = 0) {
    if (muted) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== 'running') ctx.resume();
      const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  return {
    move() { tone(320, 0.07, 'square', 0.06); tone(180, 0.09, 'triangle', 0.12, 0.01); },
    capture() { tone(240, 0.08, 'square', 0.08); tone(120, 0.14, 'triangle', 0.16, 0.02); },
    check() { tone(880, 0.12, 'sine', 0.12); },
    good() { tone(660, 0.1, 'sine', 0.14); tone(990, 0.16, 'sine', 0.12, 0.09); },
    bad() { tone(220, 0.18, 'sawtooth', 0.06); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'sine', 0.13, i * 0.11)); },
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
  $('mLessons').textContent = `${LESSONS.length} lessons · ${done} done`;
  $('mChallenges').textContent = `${CHALLENGES.length} positions to win · ★ ${totalStars()}/${CHALLENGES.length * 3}`;
  const f = store.d.free;
  $('mFree').textContent = f.w + f.l + f.d ? `Won ${f.w} · lost ${f.l} · draw ${f.d}` : 'Easy, medium or hard';
  const ni = nextLessonIndex();
  const cont = $('continue');
  if (ni >= 0) { cont.innerHTML = `${ni === 0 ? '▶ Start the first lesson' : '▶ Continue'}<small>${ni + 1}. ${esc(LESSONS[ni].title)}</small>`; cont.onclick = () => openLesson(ni); }
  else { cont.innerHTML = '🏆 All lessons done!<small>Now win the challenges</small>'; cont.onclick = () => show('challenges'); }
}

function renderLessonList() {
  const ni = nextLessonIndex();
  let h = '';
  for (const c of CHAPTERS) {
    h += `<div class="chap"><div class="chapT">Chapter ${c.n} · ${esc(c.title)}</div><div class="chapS">${esc(c.sub)}</div></div>`;
    LESSONS.forEach((l, i) => {
      if (l.ch !== c.n) return;
      const done = store.d.lessons[l.id];
      h += `<button class="item${done ? ' done' : ''}${i === ni ? ' next' : ''}" data-i="${i}"><span class="num">${done ? '✓' : i + 1}</span><span class="it"><b>${esc(l.title)}</b><small>${i === ni ? 'Up next' : done ? 'Done' : countTries(l)}</small></span></button>`;
    });
  }
  $('lessonList').innerHTML = h;
  for (const b of $('lessonList').querySelectorAll('button')) b.onclick = () => openLesson(+b.dataset.i);
  const nb = $('lessonList').querySelector('.next');
  if (nb) setTimeout(() => nb.scrollIntoView({ block: 'center' }), 0);
}
function countTries(l) { const t = l.steps.filter(s => s.type === 'try').length, e = l.steps.length - t; return `${e} example${e === 1 ? '' : 's'} · ${t} to solve`; }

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
  if (p && (p & 8) === pos.turn && sq !== sel) sel = sq; else sel = -1;
  refreshMarks();
}

function pickPromotion(turn) {
  return new Promise(resolve => {
    const o = $('promo');
    const black = turn === BLACK;
    promoResolve = resolve;
    const done = t => { promoResolve = null; o.classList.add('hidden'); resolve(t); };
    o.querySelectorAll('button').forEach(b => {
      b.textContent = { 5: '♛', 4: '♜', 3: '♝', 2: '♞' }[b.dataset.t];
      b.classList.toggle('bl', black);
      b.onclick = () => done(+b.dataset.t);
    });
    o.onclick = e => { if (e.target === o) done(0); };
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
  const san = pos.san(m);
  pos.make(m);
  c.last = m;
  sel = -1;
  playSound(pos, m, captured);
  refreshMarks();
  await board.playMove(m, pos, speed);
  refreshMarks();
  return san;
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
function lessonSub(L) { return `Lesson ${L.i + 1} · ${CHAPTERS[L.lesson.ch - 1].title}`; }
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
    ctl: [{ label: '← Lessons', cls: 'ghost', fn: () => show('lessons') }, { label: 'Start ▶', cls: 'go', fn: () => goStep(L, 1) }],
  });
}

function lessonShow(L, st) {
  const c = { pos: new Position(st.fen), last: 0, played: 0, canMove: () => false, baseMarks: () => [...stdMarks(c.pos, c.last), ...c.marks], marks: [] };
  c.onBlockedClick = () => msg('This is an example. Press **Next move** to see what happens.');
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
        h += `<li class="${j === c.played - 1 ? 'cur' : ''}"><span class="mv">${num} ${esc(it.m)}</span> ${fmt(it.t || '')}</li>`;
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
      title: L.lesson.title, sub: `Example · ${lessonSub(L)}`, dots: lessonDots(L), body: notes(),
      ctl: [
        { label: '◀', cls: 'ghost sq', fn: () => back(), disabled: c.played === 0 && L.k === 0 },
        { label: '↺', cls: 'ghost sq', fn: () => replay(), disabled: c.played === 0 },
        end ? { label: 'Continue ▶', cls: 'go', fn: () => goStep(L, L.k + 1) } : { label: c.played ? 'Next move ▶' : 'Show me ▶', cls: 'go', id: 'nextMove', fn: () => next() },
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
  c.onBlockedClick = () => { if (c.solved) msg('Solved! Press **Next** to continue.', 'good'); };
  setCtrl(c);
  board.sync(c.pos); board.setSide(side);
  refreshMarks();
  const total = st.line.length;
  const userMovesNeeded = Math.ceil(total / 2);
  const taskLine = st.mateIn ? `<p class="goal">🎯 Mate in ${st.mateIn}</p>` : '';
  const draw = () => {
    panel({
      title: L.lesson.title, sub: `Your turn · ${lessonSub(L)}`, dots: lessonDots(L),
      body: `${taskLine}<p class="task">${fmt(st.task)}</p><p class="small">${/you play/i.test(st.task) ? '' : `You play ${side === 'w' ? 'White' : 'Black'}. `}Tap a piece, then tap where it should go.</p>`,
      ctl: ctlButtons(),
    });
  };
  const ctlButtons = () => c.solved
    ? [{ label: '◀', cls: 'ghost sq', fn: () => goStep(L, L.k - 1) }, { label: '↺ Again', cls: 'ghost', fn: () => runLessonStep(L) }, { label: 'Next ▶', cls: 'go', id: 'nextBtn', fn: () => goStep(L, L.k + 1) }]
    : [{ label: '◀', cls: 'ghost sq', fn: () => goStep(L, L.k - 1) }, { label: '💡 Hint', cls: 'ghost', id: 'hintBtn', fn: () => hint() }, { label: 'Solution', cls: 'ghost', fn: () => showSolution() }, { label: 'Skip ▶', cls: 'ghost', fn: () => goStep(L, L.k + 1) }];

  const solved = text => {
    c.solved = true; c.busy = false;
    c.extra = [];
    board.setArrows([]);
    sound.good();
    setCtl(ctlButtons());
    msg(`✅ ${text || st.done || 'Well done!'}`, 'good');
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
    const san = c.pos.san(m);
    const expected = !c.off ? st.line[c.idx] : null;
    msg('');
    // 1. the scripted move
    if (expected && strip(san) === strip(expected)) {
      if (!(await accept(m, true))) return;
      if (c.idx >= total) return solved();
      // scripted reply
      const r = c.pos.parse(st.line[c.idx]);
      if (st.mateIn && c.pos.status().over) return solved();
      await opponent(r);
      if (ctrl !== c) return;
      c.idx++;
      if (c.idx >= total) return solved();
      msg('Good! Keep going.', 'good');
      return;
    }
    // 2. any mate is fine
    const test = c.pos.clone(); test.make(m);
    const status = test.status();
    if ((st.anyMate || st.mateIn) && status.kind === 'mate') { if (await accept(m, false)) solved(); return; }
    if (status.kind === 'stalemate') return reject(m, `That's **stalemate**: ${userTurn === WHITE ? 'Black' : 'White'} has no move but is not in check. A draw! Try again.`);
    // 3. mate in N: does the move still force mate in time?
    if (st.mateIn) {
      const left = st.mateIn - c.userMoves - 1;
      if (left <= 0) return reject(m, 'That is not checkmate. Try again!');
      c.busy = true; msg('Checking…');
      // a node limit instead of a time limit, so a slow phone gets the same answer
      const r = await ai.ask('think', st.fen, [...c.moves, c.pos.uci(m)], { maxDepth: 2 * left + 1, timeMs: 20000, nodeLimit: 3000000 });
      if (ctrl !== c) return;
      c.busy = false; msg('');
      if (r.mate !== null && r.mate < 0 && -r.mate <= left) {
        if (!(await accept(m, false))) return;
        await opponent(c.pos.parse(r.move));
        if (ctrl !== c) return;
        msg('Good! Keep going.', 'good');
        return;
      }
      return reject(m, `That does not force mate in ${st.mateIn}. Try again!`);
    }
    // 4. an accepted alternative
    const alt = c.idx === 0 && st.also && Object.keys(st.also).find(k => strip(k) === strip(san));
    if (alt) { if (await accept(m, false)) solved(st.also[alt]); return; }
    // 5. any good move (checked by the computer)
    if (st.good) {
      c.busy = true; msg('Checking your move…');
      const r = await ai.ask('judge', st.fen, c.moves, { depth: 4 });
      if (ctrl !== c) return;
      c.busy = false; msg('');
      if (!r.list) return;
      const best = r.list[0].score, mine = r.list.find(x => x.uci === c.pos.uci(m));
      if (mine && mine.score >= best - st.good) {
        const want = c.off ? null : st.line[c.idx];
        if (!(await accept(m, false))) return;
        if (c.userMoves >= userMovesNeeded) return solved(want ? `Good move, that works too! The move we had in mind: **${want}**.` : 'Well played: good moves all the way!');
        if (!(await reply())) return;
        msg(`Good move, that works too! Keep going.`, 'good');
        return;
      }
      return reject(m, 'Not good enough: that move doesn\'t solve the problem. Try again!');
    }
    reject(m, c.wrong >= 1 ? 'Not this one. Try the **💡 Hint**!' : 'Not quite. Try again!');
  };

  const hint = async () => {
    if (c.solved || c.busy) return;
    $('hintBtn') && $('hintBtn').classList.remove('pulse');
    let mv = 0;
    if (!c.off && st.line[c.idx]) mv = c.pos.parse(st.line[c.idx]);
    else {
      c.busy = true; msg('Thinking…');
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
      msg(`💡 ${st.hint && c.idx === 0 ? st.hint : 'Look at the highlighted piece.'}`, 'hint');
    } else {
      board.setArrows([{ from: mFrom(mv), to: mTo(mv), color: 'b' }]);
      c.extra = [{ sq: mFrom(mv), kind: 'hint' }];
      msg('💡 Play the move of the blue arrow.', 'hint');
    }
    refreshMarks();
  };

  const showSolution = async () => {
    if (c.busy) return;
    c.busy = true; c.shown = true;
    c.pos = new Position(st.fen); c.last = 0; c.extra = []; c.idx = 0; c.moves = []; c.off = false;
    board.sync(c.pos); board.setArrows([]); refreshMarks();
    msg('Watch the solution…', 'hint');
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
    msg(`That was the solution. ${st.done || ''} Press **↺ Again** to try it yourself.`, 'hint');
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
    title: 'Lesson complete! 🎉', sub: lessonSub(L), dots: lessonDots(L),
    body: `<p>You finished <b>${esc(L.lesson.title)}</b>.</p>` + (ch ? `<p>Practise it for real: the challenge <b>${esc(ch.title)}</b> lets you play it out against the computer.</p>` : '')
      + (next ? `<p class="small">Next: ${esc(next.title)}</p>` : '<p>That was the last lesson. You are ready for the challenges!</p>'),
    ctl: [
      { label: '← Lessons', cls: 'ghost', fn: () => show('lessons') },
      ch ? { label: '🏆 Challenge', cls: 'ghost', fn: () => openChallenge(CHALLENGES.indexOf(ch)) } : null,
      next ? { label: 'Next lesson ▶', cls: 'go', fn: () => openLesson(L.i + 1) } : { label: '🏆 Challenges', cls: 'go', fn: () => show('challenges') },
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
  startGame({ kind: 'free', level, color, fen: START_FEN, side, aiOpts: LEVELS[level].ai, title: `Game · ${LEVELS[level].label}` });
}

function startGame(cfg) {
  const userTurn = cfg.side === 'b' ? BLACK : WHITE;
  const c = {
    cfg, pos: new Position(cfg.fen), last: 0, moves: [], sans: [], over: false, thinking: false, token: 0, hints: 0,
    canMove: () => !c.over && !c.thinking && !c.animating && c.pos.turn === userTurn,
    baseMarks: () => [...stdMarks(c.pos, c.last), ...c.extra], extra: [],
  };
  c.onBlockedClick = () => { if (c.thinking) msg('Wait, the computer is thinking…'); };
  setCtrl(c);
  board.finish(); board.sync(c.pos); board.setArrows([]); board.setSide(cfg.side);
  refreshMarks();
  c.firstTurn = c.pos.turn === WHITE ? 0 : 1;   // 0: white moved first in the move list
  const myMoves = () => { let n = 0; for (let j = 0; j < c.sans.length; j++) { const whiteMove = (j + c.firstTurn) % 2 === 0; if (whiteMove === (userTurn === WHITE)) n++; } return n; };

  const moveList = () => {
    if (!c.sans.length) return '<p class="small">No moves yet.</p>';
    let h = '<div class="moves">', num = new Position(cfg.fen).full, j = 0;
    if (c.firstTurn === 1) { h += `<span class="n">${num}.</span><span>…</span><span>${esc(c.sans[0])}</span>`; j = 1; num++; }
    for (; j < c.sans.length; j += 2, num++) h += `<span class="n">${num}.</span><span>${esc(c.sans[j])}</span><span>${c.sans[j + 1] ? esc(c.sans[j + 1]) : ''}</span>`;
    return h + '</div>';
  };
  const starsLine = () => {
    if (cfg.kind !== 'challenge') return '';
    const s = cfg.ch.stars, best = store.d.ch[cfg.ch.id] || 0;
    return `<p class="small">★★★ win in ${s[0]} moves or less · ★★ in ${s[1]} · ★ any win${best ? ` · your best: ${'★'.repeat(best)}` : ''}</p>`;
  };
  const draw = () => {
    const goal = cfg.kind === 'challenge' ? `<p class="task">${fmt(cfg.ch.text)}</p>${starsLine()}` : `<p class="task">A full game against the computer (${LEVELS[cfg.level].label.toLowerCase()}). You play ${cfg.side === 'w' ? 'White' : 'Black'}.</p>`;
    panel({
      title: cfg.title, sub: cfg.kind === 'challenge' ? `Challenge ${cfg.i + 1} of ${CHALLENGES.length} · you play ${cfg.side === 'w' ? 'White' : 'Black'}` : 'Free game',
      body: `${goal}<div class="statusRow"><span id="gStatus"></span><span id="gCount"></span></div><div id="gMoves">${moveList()}</div>`,
      ctl: [
        { label: '←', cls: 'ghost sq', fn: () => show(cfg.kind === 'challenge' ? 'challenges' : 'free') },
        { label: '💡 Hint', cls: 'ghost', id: 'hintBtn', fn: () => hint() },
        { label: '↶ Undo', cls: 'ghost', id: 'undoBtn', fn: () => undo() },
        { label: '↺ Restart', cls: 'ghost', fn: () => startGame(cfg) },
      ],
    });
    status();
  };
  const status = () => {
    const s = $('gStatus'); if (!s) return;
    let t;
    if (c.over) t = 'Game over';
    else if (c.thinking) t = '🤔 Computer is thinking…';
    else if (c.pos.turn === userTurn) t = c.pos.inCheck() ? '⚠️ Check! Your move' : '♟ Your move';
    else t = '…';
    s.textContent = t;
    $('gCount').textContent = `Moves: ${myMoves()}`;
    $('gMoves').innerHTML = moveList();
    const pb = $('pBody'); if (c.sans.length) pb.scrollTop = pb.scrollHeight;
    if ($('undoBtn')) $('undoBtn').disabled = !c.moves.length;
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
  const hint = async () => {
    if (!c.canMove()) return;
    const tok = c.token;
    msg('💡 Thinking about a good move…', 'hint');
    c.thinking = true; status();
    const r = await ai.ask('think', cfg.fen, c.moves, { timeMs: 900 });
    c.thinking = false;
    if (ctrl !== c || tok !== c.token) return;
    status();
    if (!r.move) return msg('');
    const m = c.pos.parse(r.move);
    c.hints++;
    board.setArrows([{ from: mFrom(m), to: mTo(m), color: 'b' }]);
    msg(`💡 Try ${c.pos.san(m)} (blue arrow).${r.mate && r.mate > 0 ? ` Mate in ${r.mate}!` : ''}`, 'hint');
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
    c.extra = []; board.finish(); board.sync(c.pos); board.setArrows([]); refreshMarks();
    msg('');
    status();
    if (c.pos.turn !== userTurn) computer();
  };
  const finish = st => {
    c.over = true; c.thinking = false; status();
    const won = st.kind === 'mate' && st.winner === cfg.side;
    const lost = st.kind === 'mate' && !won;
    const why = { stalemate: 'Stalemate: no legal move, but not in check.', repetition: 'The same position came back three times.', fifty: '50 moves without a capture or pawn move.', material: 'Not enough pieces left to checkmate.' }[st.kind] || '';
    let title, text, stars = 0;
    const n = myMoves();
    if (won) {
      sound.win();
      title = 'Checkmate! You won 🎉';
      if (cfg.kind === 'challenge') {
        const s = cfg.ch.stars;
        stars = n <= s[0] ? 3 : n <= s[1] ? 2 : 1;
        const prev = store.d.ch[cfg.ch.id] || 0;
        if (stars > prev) { store.d.ch[cfg.ch.id] = stars; }
        text = `You needed ${n} moves.${c.hints ? ` (${c.hints} hint${c.hints > 1 ? 's' : ''})` : ''}` + (stars < 3 ? ` For ★★★: ${s[0]} moves or less.` : ' Perfect!');
      } else { if (!c.counted) store.d.free.w++; text = `You beat the computer (${LEVELS[cfg.level].label.toLowerCase()}) in ${n} moves.`; }
    } else if (lost) {
      sound.bad();
      title = 'Checkmate… you lost';
      text = 'Use ↶ Undo to go back and find a better move, or try again.';
      if (cfg.kind === 'free' && !c.counted) store.d.free.l++;
    } else {
      sound.bad();
      title = 'Draw';
      text = `${why} ${cfg.kind === 'challenge' ? 'You have to win this one. Try again!' : ''}`;
      if (cfg.kind === 'free' && !c.counted) store.d.free.d++;
    }
    c.counted = true;   // a game counts once in the statistics, also after undo
    store.save();
    const nextCh = cfg.kind === 'challenge' && CHALLENGES[cfg.i + 1];
    endDialog({
      title, text, stars: won && cfg.kind === 'challenge' ? stars : -1,
      buttons: [
        won && nextCh ? { label: 'Next challenge ▶', cls: 'go', fn: () => openChallenge(cfg.i + 1) } : null,
        { label: won ? '↺ Play again' : '↺ Try again', cls: won && nextCh ? 'ghost' : 'go', fn: () => startGame(cfg) },
        !won ? { label: '↶ Undo last move', cls: 'ghost', fn: () => undo() } : null,
        { label: 'Look at the board', cls: 'ghost', fn: () => closeOverlays() },
        { label: '☰ Menu', cls: 'ghost', fn: () => show('menu') },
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
async function init() {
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
  $('loading').classList.add('hidden');
  show('menu');
  const sync0 = new Position(); board.sync(sync0);
  if (isLocal) window.__chess = { get ctrl() { return ctrl; }, get board() { return board; }, openLesson, openChallenge, openFree, show, store, LESSONS, CHALLENGES, clickSquare, ai };
}
init();
