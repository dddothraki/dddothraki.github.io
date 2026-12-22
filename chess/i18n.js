// Dddothraki 3D-Chess: languages (English, Dutch, German).
// English texts live in app.js / lessons.js; lang-nl.js and lang-de.js hold the translations.
// Choice: ?lang=nl in the link, else what you picked before (localStorage 'dddchess.lang'), else the device language.
import { CHAPTERS, LESSONS, CHALLENGES, LEVELS } from './lessons.js?v=13';   // same URL as in app.js
import { NL } from './lang-nl.js?v=13';
import { DE } from './lang-de.js?v=13';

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
  foot: 'New: play a friend with a code, with or without a clock.', more: 'More games by DDD Games',
  aLang: 'Language', aBack: 'Back',
  hLessons: 'Lessons', hChallenges: 'Challenges', hFree: 'Play the computer',
  chIntro: 'Win from the position against the computer. Fewer moves = more stars. Stuck? Use the hint or undo.',
  lComputer: 'Computer', lYouPlay: 'You play', cWhite: '♔ White', cBlack: '♚ Black', cRandom: '🎲 Random',
  beginner: 'Beginner', easy: 'Easy', medium: 'Medium', hard: 'Hard',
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
  menuFreeSub: 'Beginner, easy, medium or hard',
  startFirst: '▶ Start the first lesson', cont: '▶ Continue',
  allDone: '🏆 All lessons done!', allDoneSub: 'Now win the challenges',
  chapter: 'Chapter {n} · {t}', upNext: 'Up next', doneTag: 'Done',
  countTries: v => `${v.e} example${v.e === 1 ? '' : 's'} · ${v.t} to solve`,

  lessonSub: 'Lesson {n} · {c}', exampleSub: 'Example · {s}', yourTurnSub: 'Your turn · {s}',
  exBlocked: 'This is an example. Press **Next move** to see what happens.',
  bContinue: 'Continue ▶', bNextMove: 'Next move ▶', bShowMe: 'Show me ▶', bLessons: '← Lessons', bStart: 'Start ▶',
  solvedBlocked: 'Solved! Press **Next** to continue.',
  doneBlocked: "Done! Press **{b}** to go on.",
  aTheme: "Colours: {m} (tap to change)",
  themeAuto: "like your device",
  themeLight: "light",
  themeDark: "dark",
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

  // ---------- coach: analysis after a game, tips during a game ----------
  bAnalyze: '🔍 Analyse the game', bAnalyzeNow: '🔍 Stop and analyse',
  anTitle: 'Analysis', anSub: 'Game analysis · you played {c}',
  anWorking: 'The coach is looking at your game… {a}/{b}', anFail: 'The analysis did not work. Try again.',
  anNone: 'Play a few moves first, then the coach can look at your game.',
  anAcc: 'Accuracy {n}%',
  cGreat: 'Strong', cBest: 'Best', cGood: 'Good', cInacc: 'Inaccuracy', cMistake: 'Mistake', cBlunder: 'Blunder',
  anStrong: '💪 Strong points', anLearn: '📚 Learning points',
  bSteps: 'Move by move ▶', bSummary: 'Summary', bNextMistake: 'Next mistake ⏭',
  bShowLine: '▶ Show the better move', bStopLine: '↺ Back to the move', bSeeMove: 'See the move', bToLesson: '📘 {t}',
  anYouPlayed: 'You played **{m}**.', anTheyPlayed: '{c} played **{m}**.', anOppMistake: 'That was a mistake by {c}.',
  anStopped: 'This is where you stopped. Press ← twice to play on.', anTheyMate: '{c} gives checkmate.', anOppInacc: '{c} could have played better.',
  rMate: 'Checkmate! 🎉', rBest: 'The best move!', rGood: 'A good move.',
  rPunish: '{c} made a mistake and you used it straight away.',
  rWins: 'This wins {a}.', rWinsMat: 'This wins material.',
  rFork: 'A fork: one piece attacks two at the same time.',
  rMateComing: 'From here you can force mate in {n}.',
  rAllowsMate1: 'This allows mate in one: {c} plays **{m}**.',
  rAllowsMate: 'This allows {c} to force mate in {n}, starting with **{m}**.',
  rMissedMate: 'You had mate in {n}! It starts with **{m}**.',
  rForkAgainst: 'Watch out: {c} answers with **{m}**, a fork.',
  rHangs: 'This leaves {y} on {sq} unprotected: {c} can take it.',
  rLoses: 'After **{m}** you lose {y}.', rLosesMat: 'After **{m}** you lose material.',
  rMissedFork: '**{m}** was a fork: one piece attacking two.',
  rMissedWin: 'You could have won {a} with **{m}**.', rMissedWinMat: 'You could have won material with **{m}**.',
  rEarlyQueen: 'Your queen comes out early: the opponent can chase it and gain time. Bring out knights and bishops first.',
  rInacc: 'Not bad, but there was something better.', rWorse: 'This makes your position worse.',
  rBetter: v => `Better was **${v.m}**.` + (v.l && v.l.includes(' ') ? ` For example: ${v.l}` : ''), rExample: 'For example: {l}',
  rReply: '{c} answers with **{m}**.', rReplyThreat: '{c} answers with **{m}** and threatens **{th}**.', rReplyFork: '{c} answers with **{m}** and threatens **{th}**: a fork.',
  rLostA: 'In the end you lose {a}.', rLostPawns: 'In the end you lose pawns.', rLostMat: 'In the end you lose material.',
  pA1: 'a pawn', pA2: 'a knight', pA3: 'a bishop', pA4: 'a rook', pA5: 'the queen',
  pY1: 'your pawn', pY2: 'your knight', pY3: 'your bishop', pY4: 'your rook', pY5: 'your queen', pY6: 'your king',
  sMate: 'You gave checkmate!', sWins: 'You won material: {n}×', sPunish: 'You punished mistakes of the computer: {n}×',
  sBest: 'Best moves: {n} of {t}', sNoBlunder: 'No blunders: you kept your pieces safe.',
  sKeepGoing: 'Every game teaches you something. Keep playing!',
  lHanging: 'Before every move, check: is my piece safe on its new square? ({n}×)',
  lMissedWin: 'Look for free pieces: can you take something without losing anything? ({n}×)',
  lFork: 'Watch out for forks: one piece attacking two of yours. ({n}×)',
  lMissedFork: 'Look for forks: one of your pieces attacking two. ({n}×)',
  lAllowsMate: 'After every move of your opponent, ask: "What does my opponent want?" ({n}×)',
  lBackrank: 'Back-rank danger: give your king air in time. ({n}×)',
  lMissedMate: 'Look at all checks first: there was a mate. ({n}×)',
  lMissedBackrank: 'Look for back-rank mates: a rook or queen on the last row. ({n}×)',
  lReview: 'Go through your mistakes move by move: each time the coach shows a better move. ({n}×)',
  lEarlyQueen: 'In the opening: knights and bishops first, the queen later. ({n}×)',
  lNone: 'No big mistakes. Try a harder level!', lNoneCh: 'No big mistakes. On to the next challenge!', lShort: 'Play a longer game for more tips.',
  tMore: ' Tap 💡 again for more help.',
  tCheck: 'You are in check: move the king, block, or capture the piece that gives check.',
  tMate1: 'You can give checkmate in one move! Look at all checks.',
  tMate: 'There is a forced mate in {n}! Look at all checks.',
  tThreatMate: 'Watch out! {c} threatens checkmate. Look for a defence.',
  tThreatShow: '{c} wants to play **{m}**.',
  tThreatPromo: 'Watch out! {c} wants to promote a pawn. Stop it, or take the new piece.',
  tThreatPiece: 'Watch out! {c} threatens to win {y}.',
  tDefend: 'Protect {y} on {sq}, or move it to a safe square.',
  tWin: 'You can win material here. Look at captures and forks.',
  tDevelop: 'Bring out your knights and bishops first.',
  tCastle: 'Castle soon: it keeps your king safe.',
  tCenter: 'Take the centre with a pawn: then your pieces get room to come out.',
  tCalm: 'No direct danger. Find a move that makes one of your pieces more active.',
  tLookPiece: 'Look at {y} on {sq}.', tTry: '💡 Try **{m}** (blue arrow).',
  yMate: 'It is checkmate!', yMateIn: 'It leads to mate in {n}.', yFork: 'It is a fork.', yWins: 'It wins {a}.', yWinsMat: 'It wins material.',

  // ---------- your level (rating) ----------
  menuFreeLevel: '🏅 Level {r} · won {w} · lost {l} · draw {d}',
  rtTitle: '🏅 Your level',
  rtNone: 'Play a game against the computer without 💡 Hint and ↶ Undo. Then you get your first rating (you start at {r}).',
  rtDelta: v => `${v.d} over the last ${v.n === 1 ? 'game' : v.n + ' games'}`,
  rtGames: v => `${v.n} game${v.n === 1 ? '' : 's'} counted`,
  rtSuggest: 'Tip: **{l}** suits your level best now.',
  rtTable: 'All games and how it works', rtColRes: 'Result', rtColLvl: 'Your level',
  rsW: 'Won', rsL: 'Lost', rsD: 'Draw',
  rtAbout: 'An estimate in Elo points, like on chess websites (not an official FIDE rating). It goes up when you win, more against a stronger computer. Games with 💡 Hint, ↶ Undo or 👁 Look ahead do not count. Stopping a game after 5 moves counts as a loss.',
  rtGame: 'game {n}', rtStart: 'start', rtTip: 'game {n} · {res} vs {l}',
  rtChartAria: v => `Your level over ${v.n} ${v.n === 1 ? 'game' : 'games'}, now ${v.r}.`,
  rtProv: 'Provisional: your level settles after 10 games',
  rtCounted: '🏅 This game already counted for your level.',
  rtCountsQuit: '🏅 This game counts for your level. Stopping now counts as a loss.',
  rtQuitT: 'Stop this game?', rtQuit: 'This game counts for your level. If you stop now, it counts as a loss.',
  rtKeep: 'Keep playing', rtResign: 'Stop (counts as a loss)',
  rtEndNo: 'This game did not count for your level.',
  // the same level on all your devices (name + name code, like the other DDD games)
  rtLinkBtn: '🔗 Same level on your phone and PC',
  rtLinkHelp: 'Use the same name and name code as in Polder Dash and the other DDD games. Then your level is the same on all your devices. New here? Pick a name and leave the code empty.',
  rtNamePh: 'Your name', rtCodePh: 'Name code (if you have one)', rtSave: 'Save', rtCancel: 'Cancel',
  rtPriv: "🙈 Don't use your real name.",
  rtLinked: '🔗 Saved under the name **{n}**.', rtShowCode: 'show name code', rtHideCode: 'hide code', rtChange: 'other name',
  rtCodeHint: 'On your other phone or PC: open 3D-Chess, tap 🔗 and enter this name and code. Keep the code secret, like a password.',
  rtPending: v => (v.n === 1 ? '1 game still has to be sent (no connection).' : `${v.n} games still have to be sent (no connection).`),
  rtBusy: 'Connecting…', rtWelcome: 'Linked! Your level is now saved under {n}.',
  rtWrongCode: "That code doesn't match this name.",
  rtTaken: 'This name is taken. Is it yours? Then enter your name code too. Not yours? Pick another name.',
  rtBadName: 'Pick another name: 3–12 letters or numbers, nothing rude.',
  rtBadCode: 'A name code has 8 letters and numbers, like ABCD-2345.',
  rtSlow: 'Too many tries. Try again later.', rtOffline: 'No connection. Try again later.',
  rtCounts: '🏅 This game counts for your level (no 💡 Hint or ↶ Undo).',
  rtNoCount: 'This game no longer counts for your level: you used 💡 Hint, ↶ Undo, 👁 Look ahead or the analysis.',
  rtEnd: '🏅 Your level: {a} → {b} ({d})',

  // ---------- look ahead: see what your move leads to before you play it ----------
  lHelp: 'Help', helpNone: 'On your own', helpLook: '👁 Look ahead',
  laInfo: 'Look ahead: pick a move and first see what can happen next. Then you decide: play it or choose another move. These games don\'t count for your level.',
  laOn: '👁 Look ahead: on', laOff: '👁 Look ahead: off',
  laPlay: '✔ Play it', laOther: '✗ Other move', laPrev: 'One step back', laNext: 'One step ahead',
  laWait: '👁 Checking what your opponent wants…', laThinking: '👁 **{m}** is not played yet. Looking ahead…',
  laChoose: 'This move is not played yet. Choose **✔ Play it** or **✗ Other move**.',
  laFail: 'Looking ahead did not work this time. You can still play **{m}**.',
  sLook: '👁 Not played yet',
  laCalm: 'No direct danger. Pick a move, then you first see what can happen.',
  laReply: 'The best answer of {c} is **{m}** (red arrow).',
  laMore: 'Press ▶ to look further.',
  laStepYou: 'Step {a} of {b}: you play **{m}**.', laStepOpp: 'Step {a} of {b}: {c} plays **{m}**.',
  laMate: 'This is checkmate! 🎉',
  laStale: 'Stalemate: {c} has no move left but is not in check. That is a draw.', laDraw: 'This makes the game a draw.',
  laLost: '{c} can force mate here, whatever you play. Make it as hard as you can.',
  laMated1: 'Danger! {c} answers with **{m}**: checkmate.',
  laMated: 'Danger! After this {c} can force mate in {n}, starting with **{m}**.',
  laMissMate: 'You can play this, but there is a forced mate in {n} for you. Can you find it?',
  laMissWin: 'You can play this, but another move wins material. Can you find it?',
  laWorse: 'This makes your position weaker. Is there something better?',
  laTrade: 'This can be a trade: {c} takes {y} and you take back.',
  laSumMated: 'It ends in checkmate by {c}.', laSumMate: 'It ends in checkmate: you win!',
  laSumPlus: 'So you win material: +{n} (pawn = 1, knight or bishop = 3, rook = 5, queen = 9).',
  laSumMin: 'So you lose material: −{n} (pawn = 1, knight or bishop = 3, rook = 5, queen = 9).',
  laSumBack: 'So you take something back, but not everything you lost.',
  laSumEven: 'So nobody wins material.',
  rtNoCountLook: 'This game does not count for your level: 👁 Look ahead is on.',

  // ---------- my games: look back at earlier games ----------
  mGames: '📜 My games', hGames: 'My games',
  gmInfo: 'Your last {n} games stay here by themselves. Tap ☆ to keep a game for good. They are only on this device.',
  gmNone: 'No games yet. Play against the computer: your last {n} games will be here, so you can look back at them.',
  gmOpen: 'Not finished', gmMoves: v => `${v.n} move${v.n === 1 ? '' : 's'}`, gmYou: 'you played {c}',
  gmKeep: 'Keep this game', gmKept: 'Kept',
  gmStart: 'The start of the game. Press ▶ to play it move by move.', gmStopped: 'The game stopped here.',

  // ---------- practise my blunders: the mistakes from your own games as exercises ----------
  mPractice: '🎯 Practise my blunders', hPractice: 'My blunders',
  bpMenuNew: 'Find the better move in your own games', bpMenuDue: v => `${v.n} ready to practise`,
  bpNext: v => (v.n <= 1 ? 'The next one comes back tomorrow.' : `The next one comes back in ${v.n} days.`),
  bpInfo: 'You get the board back from just before a mistake in your own game. Look for a better move! What you solve comes back a few more times later, so it sticks.',
  bpNone: 'No blunders yet. Play a game against the computer (at least 5 moves): your mistakes come here, so you can practise them.',
  bpNoneFound: 'No big mistakes found in your games. Well done! Play more games to get new exercises.',
  bpNow: 'Practise now', bpLater: 'Later', bpLearned: 'Learned',
  bpStart: '▶ Practise ({n})', bpExtra: '▶ Practise some more anyway ({n})', bpToday: 'Done for today! 🎉',
  bpFind: v => `🔍 Find mistakes in ${v.n} game${v.n === 1 ? '' : 's'}`,
  bpFinding: 'The coach is looking at game {g} of {h}… {a}/{b}',
  bpFound: v => (v.n ? `${v.n} new exercise${v.n === 1 ? '' : 's'} found.` : 'No big mistakes found. Well done!'),
  bpWhere: '📚 Where it goes wrong most', bpFromGame: 'Practise the mistakes from this game ({n})', bpShort: '🎯 Practise ({n})',
  bpSub: '{a} of {b} · {g}',
  bpTask: 'Here it went wrong in your game. You play {c}. **Find a better move!**',
  bpAsk: 'Before you move, ask yourself:', bpAsk1: 'What does my opponent want?', bpAsk2: 'Can I give check, or take something for free?', bpAsk3: 'Is my piece safe on its new square?',
  bpSame: 'This is what you played in your game too.', bpPrep: 'Thinking for a moment…', bpMissWin: 'Another move wins material. Can you find it?', bpMissMate: 'You can force mate in {n}. Can you find it?', bpInGame: 'In your game you played **{m}**.',
  bpAlso: 'The computer would play **{m}**.', bpMateOn: v => (v.n === 1 ? 'Good! Now give checkmate.' : `Good! Keep going: mate in ${v.n}.`),
  bpBack: v => (v.own ? 'Solved by yourself! ' : '') + (v.n === 1 ? 'This one comes back tomorrow.' : `This one comes back in ${v.n} days.`),
  bpLearnt: '🎓 Learned! This one does not come back.',
  bpFinish: 'Finish ▶', bpStop: 'Done', bpToAnalysis: '← Analysis', bpMore: '▶ Practise more ({n})',
  bpDoneT: 'Well practised! 🎉', bpDone: '{a} of {b} solved by yourself.', bpDoneNo: v => (v.n === 1 ? 'The other one comes back tomorrow.' : 'The others come back tomorrow.'), bpSkipped: 'You skipped everything this time.',
  bpTipHang: 'You lost something here in your game. Pick a move after which all your pieces are safe.',
  bpTipFork: 'Watch out for a fork: can one piece of your opponent attack two of yours?',
  bpTipMate: 'Think of your king first: after which move can your opponent not force mate?',
  // opening trainer
  opToday: "Some come back later today.",
  mOpenings: "📖 Opening trainer",
  hOpenings: "Opening trainer",
  opMenuNew: "Learn openings for White and Black",
  opMenuDue: "{n} lines to practise today",
  opMenuLearned: "{a} of {b} lines learned",
  opColor: "Your colour",
  opBoth: "Both",
  opLevel: "Level",
  opBeginner: "Beginner",
  opIntermediate: "Intermediate",
  opAdvanced: "Advanced",
  opBeginnerSub: "The first 3 moves of each line: the main idea.",
  opIntermediateSub: "The first 5 moves: up to castling, mostly.",
  opAdvancedSub: "The whole line, up to 10 moves.",
  opNew: "new",
  opDue: "to practise",
  opLearned: "learned",
  opGo: "▶ Train ({n} lines)",
  opAny: "Practise anyway",
  opAllDone: "All done for now! Lines come back when it is time.",
  opNoneOn: "Switch on a course below.",
  opCourses: "Courses",
  opOn: "On",
  opOff: "Off",
  opOnly: "▶ Only this one",
  opCourseCount: "{a}/{b} learned · {g} on the way · {d} to practise · {n} new",
  opGoing: "on the way",
  opLearnedHint: "A line counts as learned after 3 times right from memory on different days: today, tomorrow and 3 days after that. The bar shows how far you are.",
  opFromMemory: "▶ Now from memory",
  opSubLearn: "Learn · line {a} of {b} · {l}",
  opSubTest: "From memory · line {a} of {b} · {l}",
  opTaskLearn: "You play **{c}**. Play the move of the arrow; the other side answers by itself.",
  opTaskTest: "You play **{c}**. Play the moves of this line from memory.",
  opPlay: "Play **{m}**.",
  anOpening: "Your opening",
  anBookLeft: "Move {n}: here you left your opening ({o}). The trainer plays **{m}** here.",
  anBookThey: "Move {n}: your opponent left your opening ({o}). From there it was up to you.",
  anBookAll: "You played your opening ({o}) right, up to move {n}. 👍",
  opWhyCastle: "Castle: your king is safe and a rook joins the game.",
  opWhyTake: "Take back: keep the material even.",
  opWhyCentre: "A pawn in the centre: space for your pieces.",
  opWhyPawn: "A small pawn move that makes room or stops an enemy piece.",
  opWhyDevelop: "Bring a piece out: knights and bishops first.",
  opWhyRook: "The rook goes to a line in the centre.",
  opWhyQueen: "The queen joins in, not too far forward.",
  opLearnDone: "You know the moves of this line. Now play it once without arrows.",
  opNowMemory: "Well done! Now from memory.",
  opRight: "All moves right!",
  opLearnedNow: "You know this line well now. It comes back now and then, so you don’t forget it.",
  opBack: v => (v.n === 1 ? 'This line comes back tomorrow.' : `This line comes back in ${v.n} days.`),
  opMistakes: "Line done, with {n} mistake(s).",
  opAgainSoon: "It comes back at the end of this set, and soon again.",
  opFollow: "Not this one: play {m} (the arrow).",
  opWrong: "That is not the move of this line.",
  opWrongShow: "The line goes {m}. Play it.",
  opSetDone: "Set done: {a} of {b} lines right from memory.",
  opMoreWaiting: "{n} more lines are waiting.",
  opToList: "To the openings",
  // puzzles
  pzSynced: "Your streak and level are kept with your name {n}, on every device.",
  pzSyncHint: "Want the same streak on your phone and PC?",
  pzStuck: "The computer did not answer. Tap Solution to see the rest.",
  pzMenuSeen: "You looked at today's solution · a new one tomorrow",
  mPuzzle: "🧩 Daily puzzle",
  hPuzzle: "Puzzles",
  pzMenuNew: "A new puzzle every day",
  pzMenuKeep: "Today's puzzle is waiting · 🔥 {n} in a row",
  pzMenuDone: "Today's puzzle solved ✓ · 🔥 {n} in a row",
  pzNone: "No puzzles here yet.",
  pzToday: "Today's puzzle",
  pzLevelOf: "{l} · {r}",
  pzTodayClean: "✅ Solved today, all by yourself!",
  pzTodayDone: "✅ Solved today.",
  pzTodaySeen: "👁 You looked at the solution today. Tomorrow a new one!",
  pzDailyGo: "▶ Solve today's puzzle",
  pzDailyAgain: "Look at it again",
  pzStreak1: "day in a row",
  pzStreakN: "days in a row",
  pzBest: "Your best: {n}.",
  pzKeep: "Solve today's puzzle to keep your streak!",
  pzMore: "More puzzles",
  pzEasy: "Easy",
  pzMedium: "Medium",
  pzHard: "Hard",
  pzMine: "My level",
  pzNextGo: "▶ Next puzzle",
  pzMoreGo: "More puzzles",
  pzStats: "Your puzzle level: {r} · {a} of {b} solved by yourself",
  pzStatsNew: "Your puzzle level starts at {r}. It goes up when you solve a puzzle by yourself.",
  pzTitle: "Puzzle",
  pzWin: "Find the best move: win something!",
  pzTask: "The other side just made a mistake. You play **{c}**: punish it!",
  pzShown: "This is the solution. Try the next one yourself!",
  pzClean: "🎯 Solved by yourself, no mistakes!",
  pzSolved: "Solved! Next time try without a hint or mistake.",
  pzRating: "Puzzle level: {r} ({d})",
  pzStreakUp: "🔥 {n} days in a row!",
  pzStreakBest: "🔥 {n} days in a row: your best ever!",
  pzStreakStart: "🔥 Your streak has started: come back tomorrow!",
  pzNoStreak: "With the solution shown, today does not count: your streak starts again tomorrow.",
  pzWrong: "Not this one. Look again!",
  pzWrongHint: "Not this one. Need a hint?",
  pzHintFork: "Look for a fork: one piece that attacks two at once.",
  pzHintFree: "Something can be taken for free. Look at every capture.",
  // play a friend
  frNcSameIp: "Doesn't count: both players are on the same internet connection.",
  frRefMax: "You asked that too often in this game.",
  frRefEarly: "That is not possible yet: play a move first.",
  frRefBusy: "Wait: there is already a question open.",
  frGuestBad: "Use 3 to 12 letters a-z or numbers, or your friend sees \"Player\".",
  mFriend: "👥 Play a friend",
  hFriend: "Play a friend",
  frAbort: "Stop game",
  frAbortT: "Stop this game?",
  frAbortText: "Nobody has really started yet, so it doesn't count.",
  frAbortedT: "Game stopped",
  frAccept: "Accept",
  frAllow: "Allow",
  frAsksTb: "{n} asks to take back a move.",
  frAway: "away",
  frBackTo: "▶ Back to room {c}",
  frBackSub: "Your game is still there",
  frBadCode: "That's not a code: 5 letters and numbers, like K7MPQ.",
  frClaim: "🏆 Claim the win",
  frClock: "Clock",
  frCodePh: "Code, like K7MPQ",
  frColBest: "Best",
  frColD: "Draw",
  frColL: "Lost",
  frColName: "Name",
  frColStreak: "Streak",
  frColW: "Won",
  frColWins: "Wins",
  frColorLine: "you play {c}",
  frConnecting: "Connecting…",
  frCopied: "✓ Copied",
  frCopy: "📋 Copy link",
  frCounted: v => `Friends leaderboard: ${v.w} ${v.w === 1 ? 'win' : 'wins'} · streak ${v.s} · best streak ${v.b}`,
  frCounts: "This game counts for the friends leaderboard.",
  frDecline: "No thanks",
  frDeclined: "{n} said no.",
  frDrawA: "Offer a draw",
  frDrawSent: "Draw offered. Waiting for {n}…",
  frFriend: "Your friend",
  frFull: "This room is full: two players are already in it.",
  frGone: "{n} is gone. If {n} isn't back in {s} s, you may claim the win.",
  frGoneClaim: "{n} left the game.",
  frGuestNote: "Without a linked name your games don't count for the leaderboard.",
  frGuestPh: "Your name (for your friend)",
  frHaveCode: "Got a code from a friend?",
  frHere: "is here",
  frJoin: "Join",
  frLastGame: "🔍 Look at the last game",
  frLeave: "Leave the room",
  frLeavePlay: "Leave the room (resign)",
  frLeaveT: "Leave the room?",
  frLeaveText: "You are in the middle of a game. If you leave the room, you resign.",
  frLinkName: "🔗 Link your name",
  frLost: "Connection lost. Trying again…",
  frMenuBack: "Back to your game in room {c}",
  frMenuSub: "Play with a code, with or without a clock",
  frMin: "{n} min",
  frName: "Your name",
  frNcError: "Couldn't update the leaderboard this time.",
  frNcLimit: "Doesn't count: the daily maximum for the leaderboard has been reached.",
  frNcNames: "Doesn't count for the leaderboard: both players need a linked name.",
  frNcSame: "Doesn't count: you played against your own name.",
  frNcShort: "Too short to count for the leaderboard (at least 3 moves each).",
  frNew: "➕ New game: get a code",
  frNoClock: "No clock",
  frNoCountOther: "Doesn't count for the leaderboard: {n} has no linked name.",
  frNoCountYou: "Doesn't count for the leaderboard: link your name first.",
  frOffersDraw: "{n} offers a draw.",
  frOffline: "No connection to the server. Try again in a moment.",
  frOld: "Playing a friend is coming very soon: the server is not ready yet.",
  frReady: "ready",
  frRematch: "▶ Play again",
  frReplaced: "You opened this room somewhere else. Go on there.",
  frResign: "🏳 Resign",
  frResignLeave: "🏳 Resign and leave",
  frResignT: "Resign?",
  frResignText: "Your friend wins this game.",
  frRoomCode: "Room code",
  frSending: "Sending your move…",
  frSetupLine: "Clock: {c}",
  frShare: "📤 Send to a friend",
  frShareHelp: "Your friend opens this link or types the code:",
  frShareText: "Play chess with me! Room code {c}:",
  frStart: "▶ Start the game",
  frStay: "Keep playing",
  frSwap: "Colours swap every game.",
  frTbA: "Ask to take back a move",
  frTbSent: "Asked {n} to take back your move…",
  frTheirTurn: "{n}'s turn",
  frToGame: "▶ Back to the game",
  frToRoom: "To the room",
  frTop: "Friends leaderboard",
  frTopAbout: "Only games between two linked names count, from 3 moves each, at most 10 a day per pair.",
  frTopNone: "Nobody yet. Be the first!",
  frTopStreak: "Longest streak",
  frTopWins: "Most wins",
  frVerified: "Linked name: counts for the leaderboard",
  frVs: "vs {n}",
  frWaitBack: "Waiting for {n} to come back…",
  frWaitFriend: "Waiting for your friend…",
  frWaitReady: "Waiting for {n}…",
  frWaiting: "Waiting for your friend…",
  frWantsAgain: "{n} wants to play again!",
  frWantsStart: "{n} is ready!",
  frWhyAbort: "Stopped before the game really began. It doesn't count.",
  frWhyAgree: "You agreed to a draw.",
  frWhyGoneThey: "{n} left the game.",
  frWhyGoneYou: "You were gone too long.",
  frWhyMate: "Checkmate!",
  frWhyResignThey: "{n} resigned.",
  frWhyResignYou: "You resigned.",
  frWhyTimeDraw: "Time ran out, but the other side can't checkmate any more: a draw.",
  frWhyTimeThey: "{n}'s time ran out.",
  frWhyTimeYou: "Your time ran out.",
  frYou: "You",
  frYouAre: "You play as **{n}**. Your games count for the friends leaderboard.",
  frYouPlay: "you play {c}",
  frYourFriends: "Your games per friend",
  frWonT: "You won! 🎉",
  frLostT: "You lost",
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
