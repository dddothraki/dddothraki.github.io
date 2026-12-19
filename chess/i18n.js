// Dddothraki 3D-Chess: languages (English, Dutch, German).
// English texts live in app.js / lessons.js; lang-nl.js and lang-de.js hold the translations.
// Choice: ?lang=nl in the link, else what you picked before (localStorage 'dddchess.lang'), else the device language.
import { CHAPTERS, LESSONS, CHALLENGES, LEVELS } from './lessons.js?v=3';   // same URL as in app.js
import { NL } from './lang-nl.js?v=3';
import { DE } from './lang-de.js?v=3';

export const LANGS = ['en', 'nl', 'de'];
const PACKS = { nl: NL, de: DE };
const KEY = 'dddchess.lang';

// ---------- screen texts (English) ----------
// {x} is filled in; a function gets the values itself (for singular/plural)
const EN = {
  docTitle: 'Dddothraki 3D-Chess: learn chess step by step',
  loading: 'Loading the board…',
  tag: 'Learn chess step by step: explanations with examples, puzzles to solve, and positions you must win against the computer.',
  mLessons: '📘 Lessons', mChallenges: '🏆 Challenges', mFree: '♟️ Play the computer', install: '📲 Install as an app',
  foot: 'Coming later: play against a friend with a code.', more: 'More games by DDD Games',
  aLang: 'Language', aBack: 'Back',
  hLessons: 'Lessons', hChallenges: 'Challenges', hFree: 'Play the computer',
  chIntro: 'Win from the position against the computer. Fewer moves = more stars. Stuck? Use the hint or undo.',
  lComputer: 'Computer', lYouPlay: 'You play', cWhite: '♔ White', cBlack: '♚ Black', cRandom: '🎲 Random',
  easy: 'Easy', medium: 'Medium', hard: 'Hard',
  freeStart: '▶ Start the game',
  freeTip: 'Tip: use 💡 Hint when you don\'t know what to play, and ↶ Undo to take back a mistake. That\'s how you learn fastest.',
  vFlip: 'Turn the board around', vTop: 'View from above', vReset: 'Reset the view', vSound: 'Sound on or off',
  promo: 'Choose a piece', pQ: 'Queen', pR: 'Rook', pB: 'Bishop', pN: 'Knight',
  boardAria: '3D chess board. Tap a piece, then tap where it should go.',
  p1: 'pawn', p2: 'knight', p3: 'bishop', p4: 'rook', p5: 'queen', p6: 'king', colW: 'white', colB: 'black',
  sqLabel: '{sq} {c} {p}',
  white: 'White', black: 'Black', whiteL: 'White', blackL: 'Black',

  menuLessons: '{n} lessons · {d} done',
  menuChallenges: '{n} positions to win · ★ {s}/{m}',
  menuFreeStats: 'Won {w} · lost {l} · draw {d}',
  menuFreeSub: 'Easy, medium or hard',
  startFirst: '▶ Start the first lesson', cont: '▶ Continue',
  allDone: '🏆 All lessons done!', allDoneSub: 'Now win the challenges',
  chapter: 'Chapter {n} · {t}', upNext: 'Up next', doneTag: 'Done',
  countTries: v => `${v.e} example${v.e === 1 ? '' : 's'} · ${v.t} to solve`,

  lessonSub: 'Lesson {n} · {c}', exampleSub: 'Example · {s}', yourTurnSub: 'Your turn · {s}',
  exBlocked: 'This is an example. Press **Next move** to see what happens.',
  bContinue: 'Continue ▶', bNextMove: 'Next move ▶', bShowMe: 'Show me ▶', bLessons: '← Lessons', bStart: 'Start ▶',
  solvedBlocked: 'Solved! Press **Next** to continue.',
  mateIn: '🎯 Mate in {n}',
  youPlay: 'You play {c}. ', tapHow: 'Tap a piece, then tap where it should go.',
  bAgain: '↺ Again', bNext: 'Next ▶', bHint: '💡 Hint', bSolution: 'Solution', bSkip: 'Skip ▶',
  wellDone: 'Well done!',
  stalemate: 'That\'s **stalemate**: {c} has no move but is not in check. A draw! Try again.',
  notMate: 'That is not checkmate. Try again!',
  checking: 'Checking…',
  keepGoing: 'Good! Keep going.',
  noForce: 'That does not force mate in {n}. Try again!',
  checkingMove: 'Checking your move…',
  altSolved: 'Good move, that works too! The move we had in mind: **{m}**.',
  altAllGood: 'Well played: good moves all the way!',
  altKeep: 'Good move, that works too! Keep going.',
  notGood: 'Not good enough: that move doesn\'t solve the problem. Try again!',
  tryHint: 'Not this one. Try the **💡 Hint**!',
  notQuite: 'Not quite. Try again!',
  thinking: 'Thinking…',
  hintPiece: 'Look at the highlighted piece.',
  hintArrow: '💡 Play the move of the blue arrow.',
  watch: 'Watch the solution…',
  solShown: 'That was the solution. {done} Press **↺ Again** to try it yourself.',
  lessonComplete: 'Lesson complete! 🎉',
  finished: 'You finished <b>{t}</b>.',
  practise: 'Practise it for real: the challenge <b>{t}</b> lets you play it out against the computer.',
  nextLesson: 'Next: {t}',
  lastLesson: 'That was the last lesson. You are ready for the challenges!',
  bChallenge: '🏆 Challenge', bNextLesson: 'Next lesson ▶', bChallenges: '🏆 Challenges',

  gameTitle: 'Game · {l}',
  waitThinking: 'Wait, the computer is thinking…',
  notYours: 'That piece is not yours: you play {c}.', turned: 'The board is turned around. Tap ⇅ at the top to turn it back.',
  noMoves: 'No moves yet.',
  starsLine: '★★★ win in {a} moves or less · ★★ in {b} · ★ any win',
  yourBest: ' · your best: {s}',
  freeGoal: 'A full game against the computer ({l}). You play {c}.',
  chSub: 'Challenge {n} of {m} · you play {c}',
  freeSub: 'Free game',
  bUndo: '↶ Undo', bRestart: '↺ Restart',
  sOver: 'Game over', sThinking: '🤔 Computer is thinking…', sCheck: '⚠️ Check! Your move', sYour: '♟ Your move', sMoves: 'Moves: {n}',
  hintThinking: '💡 Thinking about a good move…',
  hintTry: '💡 Try {m} (blue arrow).', hintMate: ' Mate in {n}!',
  whyStalemate: 'Stalemate: no legal move, but not in check.',
  whyRepetition: 'The same position came back three times.',
  whyFifty: '50 moves without a capture or pawn move.',
  whyMaterial: 'Not enough pieces left to checkmate.',
  won: 'Checkmate! You won 🎉', needed: 'You needed {n} moves.',
  hintsUsed: v => ` (${v.n} hint${v.n > 1 ? 's' : ''})`,
  forThree: ' For ★★★: {n} moves or less.', perfect: ' Perfect!',
  beatComputer: 'You beat the computer ({l}) in {n} moves.',
  lost: 'Checkmate… you lost', lostText: 'Use ↶ Undo to go back and find a better move, or try again.',
  draw: 'Draw', mustWin: 'You have to win this one. Try again!',
  bNextCh: 'Next challenge ▶', bPlayAgain: '↺ Play again', bTryAgain: '↺ Try again', bUndoLast: '↶ Undo last move',
  bLook: 'Look at the board', bMenu: '☰ Menu',
};
export const UI_EN = EN;   // for the translation checker

// ---------- which language ----------
function pick() {
  const m = /[?&]lang=(en|nl|de)\b/.exec(location.search);
  if (m) { save(m[1]); return m[1]; }
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (LANGS.includes(s)) return s; } catch (e) { /* */ }
  const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
  for (const l of list) { const c = String(l || '').slice(0, 2).toLowerCase(); if (LANGS.includes(c)) return c; }
  return 'en';
}
function save(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* private window */ } }

let code = typeof location !== 'undefined' ? pick() : 'en';
const fns = [];
export const lang = () => code;

export function t(key, v) {
  const P = PACKS[code];
  let s = P && P.ui && P.ui[key] !== undefined ? P.ui[key] : EN[key];
  if (s === undefined) return key;
  if (typeof s === 'function') return s(v || {});
  return String(s).replace(/\{(\w+)\}/g, (all, k) => (v && v[k] !== undefined ? v[k] : all));
}

// Move notation with the piece letters of the language: Dutch K D T L P, German K D T L S.
const LETTERS = { nl: { K: 'K', Q: 'D', R: 'T', B: 'L', N: 'P' }, de: { K: 'K', Q: 'D', R: 'T', B: 'L', N: 'S' } };
export function san(s) {
  const L = LETTERS[code];
  if (!L || !s) return s;
  return s.replace(/^[KQRBN]/, c => L[c]).replace(/=([QRBN])/, (a, c) => '=' + L[c]);
}

// ---------- lessons and challenges: swap the texts in place ----------
const ORIG = {
  chapters: CHAPTERS.map(c => ({ title: c.title, sub: c.sub })),
  lessons: LESSONS.map(l => ({
    title: l.title, intro: l.intro.slice(),
    steps: l.steps.map(s => ({ text: s.text, task: s.task, hint: s.hint, done: s.done, also: s.also && { ...s.also }, line: s.type === 'show' ? s.line.map(x => x.t) : null })),
  })),
  challenges: CHALLENGES.map(c => ({ title: c.title, text: c.text })),
  levels: Object.fromEntries(Object.entries(LEVELS).map(([k, v]) => [k, v.label])),
};
function localize() {
  const P = PACKS[code] || {};
  CHAPTERS.forEach((c, i) => { const o = ORIG.chapters[i], tr = (P.chapters && P.chapters[i]) || {}; c.title = tr.title || o.title; c.sub = tr.sub || o.sub; });
  LESSONS.forEach((l, i) => {
    const o = ORIG.lessons[i], tr = (P.lessons && P.lessons[l.id]) || {};
    l.title = tr.title || o.title;
    l.intro = tr.intro || o.intro;
    l.steps.forEach((s, j) => {
      const os = o.steps[j], ts = (tr.steps && tr.steps[j]) || {};
      for (const k of ['text', 'task', 'hint', 'done']) if (os[k] !== undefined) s[k] = ts[k] !== undefined ? ts[k] : os[k];
      if (os.also) s.also = { ...os.also, ...(ts.also || {}) };   // keys stay English SAN, only the messages change
      if (os.line) s.line.forEach((x, n) => { x.t = ts.line && ts.line[n] !== undefined ? ts.line[n] : os.line[n]; });
      s.saysSide = /you play/i.test(os.task || '');   // the task already says which colour you play
    });
  });
  CHALLENGES.forEach((c, i) => { const o = ORIG.challenges[i], tr = (P.challenges && P.challenges[c.id]) || {}; c.title = tr.title || o.title; c.text = tr.text || o.text; });
  for (const k of Object.keys(LEVELS)) LEVELS[k].label = (P.levels && P.levels[k]) || ORIG.levels[k];
}
localize();

// fixed texts in the page: data-i18n (text), data-i18n-aria (aria-label and title)
export function applyPage() {
  document.documentElement.lang = code;
  document.title = t('docTitle');
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-aria]')) {
    const s = t(el.dataset.i18nAria);
    el.setAttribute('aria-label', s);
    if (el.hasAttribute('title')) el.title = s;
  }
  for (const el of document.querySelectorAll('[data-lang]')) {
    const on = el.dataset.lang === code;
    el.classList.toggle('on', on);
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}

export function setLang(c) {
  if (!LANGS.includes(c) || c === code) return;
  code = c; save(c); localize(); applyPage();
  // a ?lang= in the link would win after a reload: keep it in step with the choice
  if (/[?&]lang=/.test(location.search)) {
    try { history.replaceState(history.state, '', location.pathname + location.search.replace(/([?&]lang=)[a-z]+/, '$1' + c) + location.hash); } catch (e) { /* */ }
  }
  for (const fn of fns) { try { fn(c); } catch (e) { console.warn(e); } }
}
export function onLang(fn) { fns.push(fn); }
