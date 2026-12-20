// The coach: judges the moves of a finished game and gives tips during a game.
// Works on engine results (score from the side to move, best move, line) and turns them into short reasons.
// Reasons are { k: text key, v: values }; the page turns them into text. Values: m = a move in English SAN,
// l = a list of moves, y = piece type ("your ..."), a = piece type ("a ..."), c = 'w' | 'b', sq = square, n = number.
import { Position, mFrom, mTo, mFlag, WHITE, BLACK, sqName } from './rules.js';

export const MATE = 100000;
const VAL = [0, 1, 3, 3, 5, 9, 0];
const KING = 6, PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5;

// chance to win (0..1) for a score in centipawns; mate counts as sure
export function winChance(s) {
  if (s > MATE - 1000) return 1;
  if (s < -MATE + 1000) return 0;
  return 1 / (1 + Math.pow(10, -s / 400));
}

const sideOf = turn => (turn === WHITE ? 'w' : 'b');
const turnOf = side => (side === 'w' ? WHITE : BLACK);

function material(pos, turn) {
  let n = 0;
  for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const p = pos.b[s]; if (p && (p & 8) === turn) n += VAL[p & 7]; }
  return n;
}
const balance = (pos, turn) => material(pos, turn) - material(pos, turn ^ 8);

// what the side to move can win by capturing on sq, best play from both sides (always >= 0)
function seeGain(pos, sq, depth = 0) {
  if (depth > 6) return 0;
  const caps = pos.legal().filter(m => mTo(m) === sq && pos.b[sq]);
  if (!caps.length) return 0;
  caps.sort((a, b) => VAL[pos.b[mFrom(a)] & 7] - VAL[pos.b[mFrom(b)] & 7]);
  const v = VAL[pos.b[sq] & 7] || 0;
  pos.make(caps[0]);
  const back = seeGain(pos, sq, depth + 1);
  pos.undo();
  return Math.max(0, v - back);
}

// Play a line (uci moves) from pos. Returns the material balance for `turn` at the end (the last capture is
// finished with a quick exchange count, because engine lines can stop in the middle of a trade) and what was taken.
function playLine(pos, line, turn, maxPlies = 8) {
  const p = pos.clone(), taken = [];
  let lastTo = -1, lastCap = false;
  for (const u of (line || []).slice(0, maxPlies)) {
    const m = p.parse(u);
    if (!m) break;
    const to = mTo(m), ep = mFlag(m) === 2;
    const capSq = ep ? (p.turn === WHITE ? to - 16 : to + 16) : to;
    const victim = p.b[capSq];
    if (!p.make(m)) break;
    if (victim) taken.push({ t: victim & 7, side: victim & 8, sq: sqName(capSq) });
    lastTo = to; lastCap = !!victim;
  }
  let bal = balance(p, turn);
  if (lastCap && lastTo >= 0) {
    const g = seeGain(p, lastTo);
    bal += p.turn === turn ? g : -g;
  }
  return { bal, taken, pos: p };
}

// the biggest piece of `side` taken in a line (only pieces that are worth at most `limit` + 1, so a trade is not named as a loss)
// the value of what move m takes itself: after Kxd3 hxg4 you lose your queen, also when the knight you took makes the sum smaller
const takes = (pos, m) => (mFlag(m) === 2 ? 1 : VAL[pos.b[mTo(m)] & 7] || 0);
// What the opponent's reply threatens next, as if they could move again with that piece: a fork, or taking something
// that wins material. { t: the move (san), fork } or null. Not after a check: then you have to answer that first.
function replyThreat(A, reply) {
  const B = A.clone();
  if (!B.make(reply) || B.inCheck()) return null;
  const sq = mTo(reply);
  B.makeNull();
  let best = null, bestV = 0;
  for (const m of B.legal()) {
    if (mFrom(m) !== sq || !B.b[mTo(m)]) continue;
    const fork = isForkAfter(B, m), C = B.clone();
    C.make(m);
    const win = VAL[B.b[mTo(m)] & 7] - seeGain(C, mTo(m)), v = (fork ? 100 : 0) + win;
    if ((fork || win > 0) && v > bestV) { bestV = v; best = { t: B.san(m), fork }; }
  }
  return best;
}
// The biggest piece of `us` that is lost in a line and not paid back. Their captures, the most valuable first, each pay
// for the most valuable piece of ours they are worth (at most one point less), the nearest one on a tie.
// taken: the captures of playLine; own: the piece type your move took itself; loss: the material lost in all (a piece
// much bigger than that, like a queen given for a rook and a bishop, is not named).
// Returns { y: piece type (0: nothing to name), pawns: how many pawns stay lost }.
// (Qh6 Bxh6 Bxh6: the queen, not "pawns"; a3 ... Bxd7+ Kxd7 exd5: the knight, the bishops were traded;
// Nxe5 Nxe5 Bxe5: a pawn, the knights were traded.)
function lostPiece(taken, us, own, loss) {
  const L = taken.map((x, i) => ({ t: x.t, side: x.side, i: i + 1, used: false }));
  if (own) L.unshift({ t: own, side: us ^ 8, i: 0, used: false });
  const ours = L.filter(x => x.side === us && x.t !== KING);
  for (const p of L.filter(x => x.side !== us).sort((a, b) => VAL[b.t] - VAL[a.t])) {
    let best = null;
    for (const o of ours) {
      if (o.used || VAL[o.t] > VAL[p.t] + 1) continue;
      const d = Math.abs(o.i - p.i), bd = best ? Math.abs(best.i - p.i) : Infinity;
      if (!best || VAL[o.t] > VAL[best.t] || (VAL[o.t] === VAL[best.t] && (d < bd || (d === bd && o.i < best.i)))) best = o;
    }
    if (best) best.used = true;
  }
  const left = ours.filter(o => !o.used), cap = loss + (own ? VAL[own] : 0) + 3;
  let y = 0, at = -1;
  for (const o of left) if (VAL[o.t] <= cap && (VAL[o.t] > VAL[y] || (VAL[o.t] === VAL[y] && o.i > at))) { y = o.t; at = o.i; }
  return { y, pawns: left.filter(o => o.t === PAWN).length };
}
const ownTake = (pos, m) => (mFlag(m) === 2 ? PAWN : pos.b[mTo(m)] & 7);
// "Your move costs material": straight away (the reply takes it), or after a reply that threatens something.
// lost: lostPiece's answer.
function lossWords(A, reply, lost, opp) {
  const m = A.san(reply), hit = A.b[mTo(reply)] & 7, y = lost.y;
  if (y && hit === y && !(y === PAWN && lost.pawns >= 2)) return [{ k: 'rLoses', v: { y, m } }];
  const th = replyThreat(A, reply);
  return [
    th ? { k: th.fork ? 'rReplyFork' : 'rReplyThreat', v: { c: opp, m, th: th.t } } : { k: 'rReply', v: { c: opp, m } },
    !y ? { k: 'rLostMat' } : y === PAWN && lost.pawns >= 2 ? { k: 'rLostPawns' } : { k: 'rLostA', v: { a: y } },
  ];
}
function bigTaken(taken, side, limit) {
  let best = 0;
  for (const x of taken) if (x.side === side && VAL[x.t] > VAL[best] && VAL[x.t] <= limit + 1) best = x.t;
  return best;
}

// does the piece on sq attack two or more worthwhile targets (the king, bigger pieces, or unprotected ones)?
function isFork(pos, sq) {
  const p = pos.b[sq];
  if (!p) return false;
  const us = p & 8, them = us ^ 8, val = VAL[p & 7] || 1;
  let n = 0;
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue; }
    const q = pos.b[s];
    if (!q || (q & 8) !== them || (q & 7) === PAWN) continue;
    if (!pos.attackers(s, us).includes(sq)) continue;
    if ((q & 7) === KING || VAL[q & 7] > val || !pos.attackers(s, them).length) n++;
  }
  return n >= 2;
}

// mate on the back rank: a rook or queen gives mate on the rank where the mated king stands, and that is its home rank
function backRankMate(pos, line) {
  const p = pos.clone();
  let last = 0;
  for (const u of line || []) { const m = p.parse(u); if (!m || !p.make(m)) return false; last = m; }
  if (!last || p.status().kind !== 'mate') return false;
  const piece = p.b[mTo(last)] & 7, k = p.kings[p.turn >> 3], home = p.turn === WHITE ? 0 : 7;
  return (piece === ROOK || piece === QUEEN) && (k >> 4) === home && (mTo(last) >> 4) === home;
}

// how many moves of a line to show: at least `min`, and on to the last capture in the moves playLine counts (8),
// so the example shows what it wins
export function lineLen(pos, pv, min = 5) {
  const p = pos.clone();
  let n = min, i = 0;
  for (const u of (pv || []).slice(0, 8)) {
    const m = p.parse(u);
    if (!m) break;
    const cap = !!p.b[mTo(m)] || mFlag(m) === 2;
    if (!p.make(m)) break;
    i++;
    if (cap) n = Math.max(n, i);
  }
  return n;
}
function sanLine(pos, line, n = 5) {
  const p = pos.clone(), out = [];
  for (const u of (line || []).slice(0, n)) { const m = p.parse(u); if (!m) break; out.push(p.san(m)); if (!p.make(m)) break; }
  return out;
}

export function category(drop, isBest) {
  if (isBest || drop < 0.01) return 'best';
  if (drop < 0.07) return 'good';
  if (drop < 0.14) return 'inacc';
  if (drop < 0.25) return 'mistake';
  return 'blunder';
}
const BAD = { inacc: 1, mistake: 2, blunder: 3 };
export const QUICK_MATE = 3;   // a mate in this many moves (or fewer) is one you should find
export const isMistake = cat => !!BAD[cat];

/**
 * Judge a whole game.
 * evals[i] = engine result for the position after i moves: { move (uci), score, mate, pv (uci list) }, the side to move's view.
 * Returns { plies: [...], summary: {...} }.
 */
export function analyseGame({ fen, moves, evals, userSide }) {
  const user = turnOf(userSide);
  const pos = [new Position(fen)];
  for (let i = 0; i < moves.length; i++) { const p = pos[i].clone(); p.make(p.parse(moves[i])); pos.push(p); }
  const plies = [];
  for (let i = 0; i < moves.length; i++) {
    const P = pos[i], mover = P.turn, m = P.parse(moves[i]);
    const e0 = evals[i], e1 = evals[i + 1];
    const best = e0.move, isBest = best === moves[i];
    const before = e0.score;                       // the mover's view, best play
    let after = -e1.score;                         // the mover's view, after the move that was played
    const end = pos[i + 1].status();
    if (end.kind === 'mate') after = MATE;
    else if (end.over) after = 0;   // stalemate, repetition, fifty moves, too little material
    let drop = Math.max(0, winChance(before) - winChance(after));
    if (isBest) drop = 0;
    let cat = category(drop, isBest);
    // letting a quick mate slip is never a "best" move, also when you are still winning easily
    if (!isBest && !isMistake(cat) && end.kind !== 'mate' && e0.mate > 0 && e0.mate <= QUICK_MATE) {
      if (e0.mate === 1 || !(e1.mate < 0)) cat = 'inacc';
      else if (-e1.mate > e0.mate - 1) cat = 'good';   // still mate, but slower
    }
    const ply = {
      i, side: sideOf(mover), mine: mover === user, uci: moves[i], san: P.san(m), cat, drop,
      before, after, best, bestSan: best ? P.san(P.parse(best)) : null, line: sanLine(P, e0.pv, lineLen(P, e0.pv)), pv: (e0.pv || []).slice(0, lineLen(P, e0.pv, 6)),
      reasons: [], learn: null, strong: [],
    };
    explain(ply, pos, evals, moves, plies);
    plies.push(ply);
  }
  return { plies, summary: summarize(plies, user) };
}

function explain(ply, pos, evals, moves, plies) {
  const i = ply.i, P = pos[i], A = pos[i + 1], mover = P.turn, them = mover ^ 8;
  const e0 = evals[i], e1 = evals[i + 1];
  const m = P.parse(moves[i]), to = mTo(m);
  const R = ply.reasons;
  const prev = plies[i - 1];

  if (A.status().kind === 'mate') { R.push({ k: 'rMate' }); ply.strong.push('mate'); return; }

  if (!isMistake(ply.cat)) {
    // good moves: say what was strong about them
    if (prev && isMistake(prev.cat) && prev.cat !== 'inacc' && ply.cat === 'best') { R.push({ k: 'rPunish', v: { c: prev.side } }); ply.strong.push('punish'); }
    // material counted from before the opponent's last move, so taking back after a trade is not "winning" anything;
    // the engine must agree that the position really got better
    const base = balance(pos[Math.max(0, i - 1)], mover);
    const line = [moves[i], ...(e1.pv || [])];
    const r = playLine(P, line, mover);
    const gain = r.bal - base;
    const prevView = i >= 1 ? -evals[i - 1].score : 0;
    if (gain >= 2 && cpGap(ply.after, prevView) >= 120) {
      const a = bigTaken(r.taken, them, gain);
      R.push(a ? { k: 'rWins', v: { a } } : { k: 'rWinsMat', v: { n: gain } });
      ply.strong.push('wins');
    }
    if (safeFork(A, to) && gain >= 0) R.push({ k: 'rFork' });
    if (e1.mate !== null && e1.mate < 0 && ply.cat === 'best') R.push({ k: 'rMateComing', v: { n: -e1.mate } });
    if (!R.length) R.push({ k: ply.cat === 'best' ? 'rBest' : 'rGood' });
    else if (ply.cat === 'best') R.unshift({ k: 'rBest' });
    return;
  }

  // a weaker move: what goes wrong, what was better
  const base = balance(P, mover);
  if (e1.mate !== null && e1.mate > 0) {
    const reply = e1.pv && e1.pv[0] ? A.san(A.parse(e1.pv[0])) : null;
    R.push({ k: e1.mate === 1 ? 'rAllowsMate1' : 'rAllowsMate', v: { n: e1.mate, m: reply, c: sideOf(them) } });
    ply.learn = backRankMate(A, e1.pv) ? 'backrank' : 'allowsMate';
  } else if (e0.mate !== null && e0.mate > 0) {
    R.push({ k: 'rMissedMate', v: { n: e0.mate, m: ply.bestSan } });
    ply.learn = backRankMate(P, e0.pv) ? 'missedBackrank' : 'missedMate';
  } else {
    const r = playLine(A, e1.pv, mover);         // the opponent's best answer
    const loss = base - r.bal;
    const bestLine = playLine(P, e0.pv, mover);  // what the best move would have won
    const missed = bestLine.bal - base;
    const reply = e1.pv && e1.pv[0] ? A.parse(e1.pv[0]) : 0;
    // only name lost or missed material when the engine sees a real difference (lines can stop in the middle of a trade)
    const real = ply.cat !== 'inacc' && cpGap(ply.before, ply.after) >= 80;
    const earlyQueen = isEarlyQueen(P, m);
    const missedWords = () => {
      const a = bigTaken(bestLine.taken, them, missed), bm = P.parse(e0.move);
      if (bm && isForkAfter(P, bm)) return [{ k: 'rMissedFork', v: { m: ply.bestSan } }, 'missedFork'];
      return [a ? { k: 'rMissedWin', v: { a, m: ply.bestSan } } : { k: 'rMissedWinMat', v: { m: ply.bestSan } }, 'missedWin'];
    };
    if (!real && earlyQueen) {
      R.push({ k: 'rEarlyQueen' }); ply.learn = 'earlyQueen';
    } else if (!real) {
      R.push({ k: ply.cat === 'inacc' ? 'rInacc' : 'rWorse' });
    } else if (loss >= 2) {
      const lost = lostPiece(r.taken, mover, ownTake(P, m), loss), y = lost.y;
      const replySan = reply ? A.san(reply) : null;
      if (reply && isForkAfter(A, reply)) { R.push({ k: 'rForkAgainst', v: { m: replySan, c: sideOf(them) } }); ply.learn = 'fork'; }
      else if (y && reply && mTo(reply) === to && (A.b[to] & 7) === y && !A.attackers(to, mover).length) { R.push({ k: 'rHangs', v: { y, sq: sqName(to), c: sideOf(them) } }); ply.learn = 'hanging'; }
      else if (reply) { const w = lossWords(A, reply, lost, sideOf(them)); R.push(...w); ply.learn = w[0].k === 'rReplyFork' ? 'fork' : 'hanging'; }
      else { R.push({ k: 'rLostMat' }); ply.learn = 'hanging'; }
      if (missed >= 2) R.push(missedWords()[0]);   // and what the better move would have won
    } else if (missed >= 2) {
      const [w, learn] = missedWords();
      R.push(w); ply.learn = learn;
    } else if (earlyQueen) {
      R.push({ k: 'rEarlyQueen' }); ply.learn = 'earlyQueen';
    } else {
      R.push({ k: ply.cat === 'inacc' ? 'rInacc' : 'rWorse' });
    }
  }
  // the better move, unless a reason above already names it: then only the example line
  if (ply.bestSan) {
    if (!R.some(x => x.k.startsWith('rMissed') && x.v && x.v.m === ply.bestSan)) R.push({ k: 'rBetter', v: { m: ply.bestSan, l: ply.line } });
    else if (ply.line.length > 1) R.push({ k: 'rExample', v: { l: ply.line } });
  }
}

// the queen leaves home early while at least two knights/bishops are still at home
function isEarlyQueen(P, m) {
  const us = P.turn, home = us === WHITE ? 0 : 0x70, from = mFrom(m);
  if (P.full > 10 || from !== home + 3 || (P.b[from] & 7) !== QUEEN) return false;
  let atHome = 0;
  for (const [f, t] of [[1, KNIGHT], [6, KNIGHT], [2, BISHOP], [5, BISHOP]]) { const x = P.b[home + f]; if (x && (x & 7) === t && (x & 8) === us) atHome++; }
  return atHome >= 2;
}

// how much better score a is than b, in centipawns (a mate counts as very much)
function cpGap(a, b) {
  const c = s => Math.max(-3000, Math.min(3000, s));
  return c(a) - c(b);
}

// a fork that works: the forking piece cannot just be taken (for free, or for less than it is worth)
const safeFork = (pos, sq) => isFork(pos, sq) && !seeGain(pos, sq);
function isForkAfter(pos, m) {
  const p = pos.clone();
  if (!p.make(m)) return false;
  return safeFork(p, mTo(m));
}

// the kinds of mistakes: what to learn from it and the lesson about it
export const LEARN = {
  hanging: { k: 'lHanging', lesson: 'hanging' },
  missedWin: { k: 'lMissedWin', lesson: 'hanging' },
  fork: { k: 'lFork', lesson: 'fork' },
  missedFork: { k: 'lMissedFork', lesson: 'fork' },
  allowsMate: { k: 'lAllowsMate', lesson: 'threats' },
  backrank: { k: 'lBackrank', lesson: 'backrank-def' },
  missedMate: { k: 'lMissedMate', lesson: 'combos' },
  missedBackrank: { k: 'lMissedBackrank', lesson: 'backrank' },
  earlyQueen: { k: 'lEarlyQueen', lesson: 'opening' },
};

function summarize(plies, user) {
  const mine = plies.filter(p => p.mine);
  const counts = { great: 0, best: 0, good: 0, inacc: 0, mistake: 0, blunder: 0 };
  let acc = 0;
  for (const p of mine) {
    if (p.cat === 'best' && p.strong.length) p.cat = 'great';
    counts[p.cat]++;
    acc += Math.max(0, Math.min(100, 100 - 250 * p.drop));
  }
  const strong = [];
  const nBest = counts.best + counts.great;
  if (mine.some(p => p.strong.includes('mate'))) strong.push({ k: 'sMate' });
  const wins = mine.filter(p => p.strong.includes('wins')).length;
  if (wins) strong.push({ k: 'sWins', v: { n: wins } });
  const punish = mine.filter(p => p.strong.includes('punish')).length;
  if (punish) strong.push({ k: 'sPunish', v: { n: punish } });
  if (nBest) strong.push({ k: 'sBest', v: { n: nBest, t: mine.length } });
  if (mine.length >= 5 && !counts.blunder) strong.push({ k: 'sNoBlunder' });
  if (!strong.length) strong.push({ k: 'sKeepGoing' });
  // learning points: the most common kinds of mistakes first, one per lesson
  const tally = new Map();
  for (const p of mine) if (p.learn) tally.set(p.learn, (tally.get(p.learn) || 0) + (BAD[p.cat] || 1));
  const learn = [], lessons = new Set();
  for (const [key, w] of [...tally].sort((a, b) => b[1] - a[1])) {
    const L = LEARN[key];
    if (!L || lessons.has(L.lesson)) continue;
    lessons.add(L.lesson);
    learn.push({ k: L.k, v: { n: mine.filter(p => p.learn === key).length }, lesson: L.lesson, ply: mine.find(p => p.learn === key).i });
  }
  const bad = mine.filter(p => isMistake(p.cat));
  if (!learn.length && counts.mistake + counts.blunder === 0) learn.push({ k: mine.length >= 5 ? 'lNone' : 'lShort' });
  else if (!learn.length) learn.push({ k: 'lReview', v: { n: bad.length }, ply: bad[0].i });
  return { counts, acc: mine.length ? Math.round(acc / mine.length) : 0, moves: mine.length, strong, learn: learn.slice(0, 3) };
}

/**
 * A tip in three steps for the side to move.
 * best: engine result for the position; threat: engine result for the opponent if it could move now (or null).
 * Returns { s1, s2, s3 }: each { k, v } plus s2.sq (square to light up), s2.arrow / s3.arrow ({ from, to, color }).
 */
export function tipFor({ fen, moves, best, threat }) {
  const pos = new Position(fen);
  for (const u of moves) pos.make(pos.parse(u));
  const us = pos.turn;
  const bm = best && best.move ? pos.parse(best.move) : 0;
  if (!bm) return null;
  const piece = pos.b[mFrom(bm)] & 7;
  const look = { k: 'tLookPiece', v: { y: piece, sq: sqName(mFrom(bm)) }, sq: mFrom(bm) };
  const s3 = { k: 'tTry', v: { m: pos.san(bm) }, arrow: { from: mFrom(bm), to: mTo(bm), color: 'b' }, why: whyMove(pos, best) };

  if (pos.inCheck()) return { s1: { k: 'tCheck' }, s2: look, s3 };
  if (best.mate !== null && best.mate > 0) return { s1: { k: best.mate === 1 ? 'tMate1' : 'tMate', v: { n: best.mate } }, s2: look, s3 };

  const danger = threatOf(threat, us);
  if (danger && danger.mate) return { s1: danger.s1, s2: danger.s2, s3 };
  // a material win must also show in the engine's score (lines can stop in the middle of a trade)
  const gain = playLine(pos, best.pv, us).bal - balance(pos, us);
  if (gain >= 2 && best.score - balance(pos, us) * 100 >= 150) return { s1: { k: 'tWin' }, s2: look, s3 };
  if (danger) return { s1: danger.s1, s2: danger.s2, s3 };
  // nothing sharp: a general idea
  return { s1: { k: generalTip(pos, bm) }, s2: look, s3 };
}

// what the opponent (to move in threat.fen) threatens: mate or winning a piece of `us`. Two reasons s1 and s2 (with square and arrow), or null.
function threatOf(threat, us) {
  if (!threat || !threat.move || !threat.fen) return null;
  const q = new Position(threat.fen), m = q.parse(threat.move), them = us ^ 8, opp = sideOf(them);
  if (!m) return null;
  const arrow = { from: mFrom(m), to: mTo(m), color: 'r' };
  if (threat.mate !== null && threat.mate > 0) return { mate: true, s1: { k: 'tThreatMate', v: { c: opp } }, s2: { k: 'tThreatShow', v: { c: opp, m: q.san(m) }, arrow } };
  const r = playLine(q, threat.pv, them);
  const gain = r.bal - balance(q, them);
  const y = bigTaken(r.taken, us, gain);
  if (gain < 2 || threat.score - balance(q, them) * 100 < 150) return null;
  const promotes = (threat.pv || []).slice(0, 5).some((u, i) => i % 2 === 0 && u.length === 5);
  if (promotes && (!y || gain >= 8)) return { mate: false, s1: { k: 'tThreatPromo', v: { c: opp } }, s2: { k: 'tThreatShow', v: { c: opp, m: q.san(m) }, arrow } };
  if (!y) return null;
  const target = r.taken.find(x => x.side === us && x.t === y);
  const sq = target ? target.sq : sqName(mTo(m));
  return { mate: false, s1: { k: 'tThreatPiece', v: { c: opp, y } }, s2: { k: 'tDefend', v: { y, sq }, sq: sqIndex(sq), arrow } };
}

/**
 * Look ahead, before you move: is there something to watch out for?
 * Returns { kind, reasons, sq, arrow } (reasons are { k, v }).
 */
export function dangerFor({ fen, threat }) {
  const pos = new Position(fen);
  if (pos.inCheck()) return { kind: 'bad', reasons: [{ k: 'tCheck' }] };
  const d = threatOf(threat, pos.turn);
  if (d) return { kind: 'bad', reasons: [d.s1, d.s2], sq: d.s2.sq, arrow: d.s2.arrow };
  return { kind: 'hint', reasons: [{ k: 'laCalm' }] };
}

/**
 * Look ahead, after you picked a move that is not played yet: what can the opponent do, and is that a problem?
 * fen: the position with you to move; prev: the position before the opponent's last move (or null); move: your move (uci);
 * e0 / e1: engine results for the position before and after your move; st: the status after your move (knows about repetition).
 * Never gives away the better move. Returns { kind: good | hint | bad, reasons, reply (uci or null), line (uci, from the opponent's reply), sum }.
 */
export function lookAhead({ fen, prev, move, e0, e1, st }) {
  const P = new Position(fen), us = P.turn, them = us ^ 8, opp = sideOf(them), m = P.parse(move), to = mTo(m);
  const A = P.clone(); A.make(m);
  if (!st) st = A.status();
  if (st.kind === 'mate') return { kind: 'good', reasons: [{ k: 'laMate' }], reply: null, line: [], sum: null };
  if (st.over) return { kind: e0.score > 150 ? 'bad' : 'hint', reasons: [{ k: st.kind === 'stalemate' ? 'laStale' : 'laDraw', v: { c: opp } }], reply: null, line: [], sum: null };

  const pv = e1.pv || [], before = e0.score, after = -e1.score, worse = cpGap(before, after);
  const bal0 = balance(P, us), balPrev = prev ? balance(new Position(prev), us) : bal0;
  const r = playLine(A, pv, us), loss = bal0 - r.bal;
  const rep = pv[0] ? A.parse(pv[0]) : 0, repSan = rep ? A.san(rep) : null;
  const isBest = move === e0.move;   // the engine's own choice never gets "there is something better"
  const R = [];
  let kind = 'good', named = false;   // named: the text already tells the opponent's move
  if (e1.mate !== null && e1.mate > 0) {
    named = true;
    if (e0.mate !== null && e0.mate < 0 && e1.mate >= -e0.mate - 1) { R.push({ k: 'laLost', v: { c: opp } }); kind = 'hint'; named = false; }
    else { R.push({ k: e1.mate === 1 ? 'laMated1' : 'laMated', v: { n: e1.mate, m: repSan, c: opp } }); kind = 'bad'; }
  } else if (e1.mate !== null && e1.mate < 0) {
    // mate, but a quick one was possible: let the player look for it
    if (!isBest && e0.mate !== null && e0.mate > 0 && e0.mate <= 3 && -e1.mate > e0.mate - 1) { R.push({ k: 'laMissMate', v: { n: e0.mate } }); kind = 'hint'; }
    else R.push({ k: isBest || (e0.mate !== null && e0.mate > 0 && -e1.mate <= e0.mate - 1) ? 'rBest' : 'rGood' }, { k: 'rMateComing', v: { n: -e1.mate } });
  } else if (worse >= 80 && loss >= 1 && rep) {
    // this costs something, also when you were already far ahead or behind
    const lost = lostPiece(r.taken, us, ownTake(P, m), loss), y = lost.y;
    named = true;
    if (loss >= 2 && isForkAfter(A, rep)) R.push({ k: 'rForkAgainst', v: { m: repSan, c: opp } });
    else if (y && mTo(rep) === to && (A.b[to] & 7) === y && !A.attackers(to, us).length) { R.push({ k: 'rHangs', v: { y, sq: sqName(to), c: opp } }); }
    else R.push(...lossWords(A, rep, lost, opp));
    kind = loss >= 2 ? 'bad' : 'hint';
  } else if (!isBest && e0.mate !== null && e0.mate > 0) {
    R.push({ k: 'laMissMate', v: { n: e0.mate } }); kind = 'hint';
  } else {
    const missed = playLine(P, e0.pv, us).bal - r.bal;   // what the best move wins more than this one
    if (!isBest && missed >= 2 && worse >= 120) { R.push({ k: 'laMissWin' }); kind = 'hint'; }
    else if (!isBest && worse >= 60 && isEarlyQueen(P, m)) { R.push({ k: 'rEarlyQueen' }); kind = 'hint'; }
    else if (!isBest && worse >= 130) { R.push({ k: 'laWorse' }); kind = 'hint'; }
    else {
      // counted from before the opponent's last move, so taking back after a trade is not "winning" a piece
      const win = playLine(P, [move, ...pv], us), gain = win.bal - balPrev;
      if (gain >= 2 && after - balPrev * 100 >= 150) { const a = bigTaken(win.taken, them, gain); R.push(a ? { k: 'rWins', v: { a } } : { k: 'rWinsMat' }); }
      if (safeFork(A, to) && r.bal >= bal0) R.push({ k: 'rFork' });
      if (!R.length) R.push({ k: isBest ? 'rBest' : 'rGood' });
      // the opponent takes something and you take back: that is a trade, not a loss
      const victim = rep ? A.b[mTo(rep)] & 7 : 0;
      if (victim > PAWN && pv[1]) { const B = A.clone(); B.make(rep); const back = B.parse(pv[1]); if (back && mTo(back) === mTo(rep)) { R.push({ k: 'laTrade', v: { c: opp, y: victim } }); named = true; } }
    }
  }
  if (rep && !named) R.push({ k: 'laReply', v: { c: opp, m: repSan } });

  // a few moves further: the reply, your answer, and so on. At least 3 moves; longer when a trade or a trick is still going on
  // (until the material is what the verdict above is about), or to show the mate. Without a clear end: no sum.
  const at = k => { const q = A.clone(); for (const u of pv.slice(0, k)) q.make(q.parse(u)); return q; };
  const max = Math.min(8, pv.length);
  let n = Math.min(3, max), sum = null;
  if (e1.mate !== null) {
    n = max;
    const q = at(n);
    if (q.status().kind === 'mate') sum = q.turn === us ? { k: 'laSumMated', v: { c: opp } } : { k: 'laSumMate' };
  } else if (max) {
    while (n < max && balance(at(n), us) !== r.bal) n++;
    const bal = balance(at(n), us), d = bal - bal0, adv = after - bal0 * 100;
    if (bal !== r.bal || (d >= 2 && adv < 50) || (d <= -2 && adv > -50) || (d === 0 && R[0].k === 'laWorse')) { n = Math.min(3, max); }   // the engine sees it differently: don't count
    else if (d < 0) sum = { k: 'laSumMin', v: { n: -d } };
    else if (d === 0) sum = { k: 'laSumEven' };
    else if (bal > balPrev) sum = { k: 'laSumPlus', v: { n: bal - balPrev } };
    else if (bal === balPrev) sum = { k: 'laSumEven' };   // you only take back what was taken
    else sum = { k: 'laSumBack' };                        // you take something back, but not everything
  }
  const line = pv.slice(0, n);
  return { kind, reasons: R, reply: pv[0] || null, line, sum };
}

/**
 * Judge a try in "Practise my blunders". fen, prev, move, e0, e1, st: as in lookAhead; same: the move from the game itself (never good).
 * Returns { verdict: 'good' | 'near' (not bad, but there is more) | 'wrong', reasons, reply (the opponent's answer, uci or null) }.
 * Never gives away the better move.
 */
export function judgeTry({ fen, prev, move, e0, e1, st, same = false }) {
  const L = lookAhead({ fen, prev, move, e0, e1, st });
  const reasons = L.reasons.filter(r => r.k !== 'laReply');
  if (st.kind === 'mate') return { verdict: 'good', reasons, reply: null };
  const isBest = move === e0.move, quick = e0.mate !== null && e0.mate > 0 && e0.mate <= QUICK_MATE;
  const after = st.over ? 0 : -e1.score, drop = isBest ? 0 : Math.max(0, winChance(e0.score) - winChance(after));
  const longMate = !quick && reasons[0].k === 'laMissMate';   // a mate in many moves: another winning move is fine too
  const good = !same && (isBest || (quick ? e1.mate !== null && e1.mate < 0 && -e1.mate <= e0.mate - 1 : drop < 0.07 && (L.kind === 'good' || longMate)));
  if (good) return { verdict: 'good', reasons: L.kind === 'good' || st.over ? reasons : [{ k: isBest ? 'rBest' : 'rGood' }], reply: null };
  // near: nothing lost and still better, but there was more ("you can play this, but..."). The same limits as a mistake and a blunder.
  const k = reasons[0].k, more = k === 'laMissWin' || (quick && k === 'laMissMate');
  const near = !same && L.kind !== 'bad' && (drop < 0.14 || (more && drop < 0.25 && after >= 100));
  return {
    verdict: near ? 'near' : 'wrong', reply: L.reply,
    reasons: L.kind === 'good' || longMate ? [{ k: 'laWorse' }] : !near && more ? [{ k: k === 'laMissWin' ? 'bpMissWin' : 'bpMissMate', v: reasons[0].v }] : reasons,
  };
}

// The first step of a tip for an exercise: a general idea ("no direct danger") would hide what went wrong, so say what to look for
const GENERAL = ['tCalm', 'tDevelop', 'tCastle', 'tCenter'];
const LOOK_FOR = { hanging: 'bpTipHang', fork: 'bpTipFork', allowsMate: 'bpTipMate', backrank: 'bpTipMate', missedWin: 'tWin', missedFork: 'tWin' };
export function tipForTry({ fen, e0, threat, kind }) {
  const tip = tipFor({ fen, moves: [], best: e0, threat });
  if (tip && GENERAL.includes(tip.s1.k) && LOOK_FOR[kind]) tip.s1 = { k: LOOK_FOR[kind] };
  return tip;
}

function sqIndex(name) { return (name.charCodeAt(0) - 97) + (name.charCodeAt(1) - 49) * 16; }

// a general idea that fits the best move (step 3 shows that move)
function generalTip(pos, bm) {
  const us = pos.turn, home = us === WHITE ? 0 : 7, from = mFrom(bm), t = pos.b[from] & 7;
  if (pos.full <= 12) {
    if (mFlag(bm) === 4) return 'tCastle';
    if ((t === KNIGHT || t === BISHOP) && (from >> 4) === home) return 'tDevelop';
    const to = mTo(bm), f = to & 7, r = to >> 4;
    if (t === PAWN && pos.full <= 6 && (f === 3 || f === 4) && (r === 3 || r === 4)) return 'tCenter';
  }
  return 'tCalm';
}

// why the best move is good, in a few words (or null)
function whyMove(pos, best) {
  const m = pos.parse(best.move), us = pos.turn;
  const after = pos.clone(); after.make(m);
  if (after.status().kind === 'mate') return { k: 'yMate' };
  if (best.mate !== null && best.mate > 0) return { k: 'yMateIn', v: { n: best.mate } };
  const r = playLine(pos, best.pv, us);
  const gain = r.bal - balance(pos, us);
  if (safeFork(after, mTo(m)) && gain >= 0) return { k: 'yFork' };
  if (gain >= 2 && best.score - balance(pos, us) * 100 >= 150) { const a = bigTaken(r.taken, us ^ 8, gain); return a ? { k: 'yWins', v: { a } } : { k: 'yWinsMat' }; }
  return null;
}
