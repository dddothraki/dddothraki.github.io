// The computer opponent: alpha-beta search with a transposition table, quiescence search and a simple evaluation.
// think(pos, opts) returns { move, score, depth, pv, mate }. The position is changed during the search but restored.
import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, WHITE, BLACK, FLAG_EP } from './rules.js';

export const MATE = 100000;
const INF = 1000000;
const VAL = [0, 100, 320, 330, 500, 900, 0];

// Piece-square tables for White, written as you see the board (rank 8 at the top).
const T = {
  [PAWN]: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  [KNIGHT]: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  [BISHOP]: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  [ROOK]: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  [QUEEN]: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  [KING]: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
};
const KING_EG = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];
const PASSED = [0, 5, 10, 20, 35, 60, 100, 0];      // by rank seen from the pawn's side (eg weight)
const PHASE = [0, 0, 1, 1, 2, 4, 0];

// pst index for a 0x88 square: white reads the table upside down
const idxW = s => (7 - (s >> 4)) * 8 + (s & 7);
const idxB = s => (s >> 4) * 8 + (s & 7);
const centerDist = s => { const r = s >> 4, f = s & 7; return Math.max(3 - r, r - 4) + Math.max(3 - f, f - 4); };

// Score from the point of view of the side to move.
export function evaluate(pos) {
  const b = pos.b;
  let mg = 0, eg = 0, phase = 0;
  const npm = [0, 0], pawns = [0, 0], bishops = [0, 0];
  const pf = [new Int8Array(8), new Int8Array(8)];      // most advanced pawn rank per file is not needed; count per file
  const wMin = new Int8Array(8).fill(9), bMax = new Int8Array(8).fill(-1);   // lowest white pawn rank / highest black pawn rank per file
  const wMax = new Int8Array(8).fill(-1), bMin = new Int8Array(8).fill(9);
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue; }
    const p = b[s];
    if (!p) continue;
    const t = p & 7, side = p >> 3, sign = side ? -1 : 1;
    const i = side ? idxB(s) : idxW(s);
    const v = VAL[t];
    if (t === KING) { mg += sign * T[KING][i]; eg += sign * KING_EG[i]; continue; }
    mg += sign * (v + T[t][i]); eg += sign * (v + T[t][i]);
    phase += PHASE[t];
    if (t === PAWN) {
      pawns[side]++; pf[side][s & 7]++;
      const r = s >> 4, f = s & 7;
      if (side) { if (r > bMax[f]) bMax[f] = r; if (r < bMin[f]) bMin[f] = r; }
      else { if (r < wMin[f]) wMin[f] = r; if (r > wMax[f]) wMax[f] = r; }
    } else { npm[side] += v; if (t === BISHOP) bishops[side]++; }
  }
  // passed and doubled pawns
  for (let f = 0; f < 8; f++) {
    for (let side = 0; side < 2; side++) if (pf[side][f] > 1) { const d = (pf[side][f] - 1) * (side ? 12 : -12); mg += d; eg += d; }
    if (wMax[f] >= 0) {
      const r = wMax[f];
      let passed = true;
      for (let ff = f - 1; ff <= f + 1; ff++) if (ff >= 0 && ff < 8 && bMax[ff] > r) passed = false;
      if (passed) { eg += PASSED[r] * 1.5; mg += PASSED[r] * 0.5; }
    }
    if (bMin[f] < 9) {
      const r = bMin[f];
      let passed = true;
      for (let ff = f - 1; ff <= f + 1; ff++) if (ff >= 0 && ff < 8 && wMin[ff] < r) passed = false;
      if (passed) { eg -= PASSED[7 - r] * 1.5; mg -= PASSED[7 - r] * 0.5; }
    }
  }
  if (bishops[0] >= 2) { mg += 30; eg += 40; }
  if (bishops[1] >= 2) { mg -= 30; eg -= 40; }
  // no pawns and too little to mate: (nearly) a draw
  if (!pawns[0] && !pawns[1] && npm[0] <= 330 && npm[1] <= 330) return 0;
  // mop-up: the side with a lone king is driven to the edge, the winning king comes closer
  for (let side = 0; side < 2; side++) {
    const other = 1 - side;
    if (npm[other] === 0 && pawns[other] === 0 && npm[side] >= 500) {
      const lk = pos.kings[other], wk = pos.kings[side];
      const dist = Math.abs((lk >> 4) - (wk >> 4)) + Math.abs((lk & 7) - (wk & 7));
      const bonus = 10 * centerDist(lk) + 6 * (14 - dist) + 200;
      eg += side ? -bonus : bonus;
    }
  }
  if (phase > 24) phase = 24;
  let score = (mg * phase + eg * (24 - phase)) / 24;
  // one side has no pawns and only a small edge: hard to win
  if (score > 0 && !pawns[0] && npm[0] - npm[1] < 400) score /= 4;
  if (score < 0 && !pawns[1] && npm[1] - npm[0] < 400) score /= 4;
  score = Math.round(score);
  return pos.turn === WHITE ? score : -score;
}

// ---------- search ----------
const TT_BITS = 18, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
const ttKey = new Int32Array(TT_SIZE), ttMove = new Int32Array(TT_SIZE), ttScore = new Int32Array(TT_SIZE);
const ttDepth = new Int8Array(TT_SIZE), ttFlag = new Int8Array(TT_SIZE);   // flag 1 exact, 2 lower, 3 upper
const killers = new Int32Array(128 * 2);
const history = new Int32Array(16 * 128);

// the line the search expects (pvT: per ply up to PV_MAX moves, pvN: how many), kept during the search itself:
// the hash table alone forgets parts of it in a long search, and then the example line was only one move
const PV_MAX = 32, pvT = new Int32Array(130 * PV_MAX), pvN = new Int32Array(131);
function pvSet(ply, m) {
  if (ply >= 128) return;
  const o = ply * PV_MAX, c = o + PV_MAX, n = Math.min(pvN[ply + 1], PV_MAX - 1);
  pvT[o] = m;
  for (let i = 0; i < n; i++) pvT[o + 1 + i] = pvT[c + i];
  pvN[ply] = n + 1;
}
// exact lines of earlier searches, by position: a hash cutoff gives a score but no line, so the line would stop there.
// Only for the example lines: the search itself never looks at them.
const KEEP_BITS = 14, KEEP_MASK = (1 << KEEP_BITS) - 1, keepH1 = new Int32Array(1 << KEEP_BITS), keepH2 = new Int32Array(1 << KEEP_BITS);
let keepPv = new Array(1 << KEEP_BITS).fill(null);
function keptPv(pos) { const i = pos.h1 & KEEP_MASK; return keepPv[i] && keepH1[i] === pos.h1 && keepH2[i] === pos.h2 ? keepPv[i] : null; }
let nodes = 0, deadline = 0, stopped = false, nodeLimit = Infinity, now = () => Date.now();
if (typeof performance !== 'undefined') now = () => performance.now();

function scoreToTT(s, ply) { return s > MATE - 1000 ? s + ply : s < -MATE + 1000 ? s - ply : s; }
function scoreFromTT(s, ply) { return s > MATE - 1000 ? s - ply : s < -MATE + 1000 ? s + ply : s; }

function orderMoves(pos, moves, ttm, ply) {
  const b = pos.b, sc = new Int32Array(moves.length);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (m === ttm) { sc[i] = 10000000; continue; }
    const to = (m >> 8) & 127, from = m & 127, promo = (m >> 16) & 7;
    const cap = ((m >> 20) & 15) === FLAG_EP ? PAWN : b[to] & 7;
    if (cap || promo) sc[i] = 1000000 + VAL[cap] * 10 - VAL[b[from] & 7] / 10 + (promo === QUEEN ? 9000 : 0);
    else if (m === killers[ply * 2]) sc[i] = 900000;
    else if (m === killers[ply * 2 + 1]) sc[i] = 800000;
    else sc[i] = history[b[from] * 128 + to];
  }
  // insertion sort (lists are short)
  for (let i = 1; i < moves.length; i++) {
    const m = moves[i], s = sc[i];
    let j = i - 1;
    while (j >= 0 && sc[j] < s) { moves[j + 1] = moves[j]; sc[j + 1] = sc[j]; j--; }
    moves[j + 1] = m; sc[j + 1] = s;
  }
  return moves;
}

function quiesce(pos, alpha, beta, ply) {
  if ((++nodes & 2047) === 0 && (now() > deadline || nodes > nodeLimit)) stopped = true;
  if (stopped) return 0;
  const stand = evaluate(pos);
  if (stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  if (ply > 60) return stand;
  const moves = orderMoves(pos, pos.gen([], true), 0, Math.min(ply, 127));
  for (const m of moves) {
    // delta pruning: even winning this piece cannot raise alpha
    const cap = ((m >> 20) & 15) === FLAG_EP ? PAWN : pos.b[(m >> 8) & 127] & 7;
    if (!((m >> 16) & 7) && stand + VAL[cap] + 200 < alpha) continue;
    if (!pos.make(m)) continue;
    const s = -quiesce(pos, -beta, -alpha, ply + 1);
    pos.undo();
    if (stopped) return 0;
    if (s >= beta) return s;
    if (s > alpha) alpha = s;
  }
  return alpha;
}

function hasPieces(pos, side) {
  for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const p = pos.b[s]; if (p && (p >> 3) === (side >> 3) && (p & 7) > PAWN && (p & 7) < KING) return true; }
  return false;
}

function search(pos, depth, alpha, beta, ply, allowNull) {
  if (ply < 129) pvN[ply] = 0;
  if ((++nodes & 2047) === 0 && (now() > deadline || nodes > nodeLimit)) stopped = true;
  if (stopped) return 0;
  if (ply > 0) {
    if (pos.half >= 100 || pos.repeats() >= 1) return 0;
    // mate distance pruning
    alpha = Math.max(alpha, -MATE + ply); beta = Math.min(beta, MATE - ply - 1);
    if (alpha >= beta) return alpha;
  }
  const check = pos.inCheck();
  if (check) depth++;
  if (depth <= 0) return quiesce(pos, alpha, beta, ply);
  if (ply > 100) return evaluate(pos);

  const ti = pos.h1 & TT_MASK;
  let ttm = 0;
  if (ttKey[ti] === pos.h2) {
    ttm = ttMove[ti];
    if (ply > 0 && ttDepth[ti] >= depth) {
      const s = scoreFromTT(ttScore[ti], ply), f = ttFlag[ti];
      if (f === 1 || (f === 2 && s >= beta) || (f === 3 && s <= alpha)) {
        if (f === 1 && ply < 128 && ttm) {
          const k = keptPv(pos), o = ply * PV_MAX;
          if (k && k[0] === ttm) { pvT.set(k, o); pvN[ply] = k.length; } else { pvT[o] = ttm; pvN[ply] = 1; }
        }
        return s;
      }
    }
  }
  // null move: skip a turn; if we are still winning, this line is good enough (not in endgames without pieces: zugzwang)
  if (allowNull && !check && depth >= 3 && ply > 0 && beta < MATE - 1000 && hasPieces(pos, pos.turn) && evaluate(pos) >= beta) {
    pos.makeNull();
    const s = -search(pos, depth - 3, -beta, -beta + 1, ply + 1, false);
    pos.undoNull();
    if (stopped) return 0;
    if (s >= beta) return s >= MATE - 1000 ? beta : s;
  }

  const moves = orderMoves(pos, pos.gen(), ttm, Math.min(ply, 127));
  const a0 = alpha;
  let best = -INF, bestMove = 0, legal = 0;
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const quiet = !pos.b[(m >> 8) & 127] && !((m >> 16) & 7) && ((m >> 20) & 15) !== FLAG_EP;
    if (!pos.make(m)) continue;
    legal++;
    let s;
    if (legal === 1) s = -search(pos, depth - 1, -beta, -alpha, ply + 1, true);
    else {
      // late move reduction for quiet moves late in the list
      let r = 0;
      if (quiet && depth >= 3 && legal > 4 && !check && !pos.inCheck()) r = legal > 10 ? 2 : 1;
      s = -search(pos, depth - 1 - r, -alpha - 1, -alpha, ply + 1, true);
      if (s > alpha && (r || s < beta)) s = -search(pos, depth - 1, -beta, -alpha, ply + 1, true);
    }
    pos.undo();
    if (stopped) return 0;
    if (s > best) { best = s; bestMove = m; }
    if (s > alpha) {
      alpha = s;
      pvSet(ply, m);
      if (s >= beta) {
        if (quiet) {
          const k = Math.min(ply, 127) * 2;
          if (killers[k] !== m) { killers[k + 1] = killers[k]; killers[k] = m; }
          history[pos.b[m & 127] * 128 + ((m >> 8) & 127)] += depth * depth;
        }
        break;
      }
    }
  }
  if (!legal) return check ? -MATE + ply : 0;
  ttKey[ti] = pos.h2; ttMove[ti] = bestMove; ttDepth[ti] = depth; ttScore[ti] = scoreToTT(best, ply);
  ttFlag[ti] = best >= beta ? 2 : best <= a0 ? 3 : 1;
  if (ttFlag[ti] === 1 && ply < 128 && pvN[ply] > 1 && pvT[ply * PV_MAX] === bestMove) {
    const i = pos.h1 & KEEP_MASK;
    keepH1[i] = pos.h1; keepH2[i] = pos.h2; keepPv[i] = pvT.slice(ply * PV_MAX, ply * PV_MAX + pvN[ply]);
  }
  return best;
}

// the line that starts with `start` (moves), made longer from the hash table where it stops early
function pvLine(pos, start, max = 12) {
  const line = [];
  let made = 0;
  for (const m of start.slice(0, max)) {
    if ((made && !pos.legal().includes(m)) || !pos.make(m)) break;
    line.push(m); made++;
  }
  if (made && line.length === start.length && pos.repeats() < 1) {
    while (line.length < max) {
      const ti = pos.h1 & TT_MASK, k = keptPv(pos);
      const m = ttKey[ti] === pos.h2 && ttMove[ti] ? ttMove[ti] : k ? k[0] : 0;
      if (!m) break;
      if (!pos.legal().includes(m) || !pos.make(m)) break;
      line.push(m); made++;
      if (pos.repeats() >= 1) break;
    }
  }
  while (made--) pos.undo();
  return line.length ? line : start.slice(0, 1);
}

/**
 * Find a move for the side to move.
 * opts: timeMs (thinking time), maxDepth, noise (centipawns of randomness; 0 = best move), nodeLimit,
 * blunder (0..1: how often it doesn't look and just plays some move, for the beginner level)
 */
export function think(pos, opts = {}) {
  const timeMs = opts.timeMs ?? 700, maxDepth = opts.maxDepth ?? 30, noise = opts.noise ?? 0;
  nodes = 0; stopped = false; deadline = now() + timeMs; nodeLimit = opts.nodeLimit ?? Infinity;
  killers.fill(0);
  for (let i = 0; i < history.length; i++) history[i] >>= 2;
  const root = pos.legal();
  if (!root.length) return { move: 0, score: pos.inCheck() ? -MATE : 0, depth: 0, pv: [], mate: null, nodes: 0 };
  if (opts.blunder && Math.random() < opts.blunder) {
    // some move without looking; not with the king when it doesn't have to (that looks silly, not like a beginner)
    const other = root.filter(m => (pos.b[m & 127] & 7) !== KING);
    const list = other.length ? other : root, m = list[Math.floor(Math.random() * list.length)];
    return { move: m, score: 0, depth: 0, pv: [m], mate: null, nodes: 0 };
  }
  // the weaker levels only know what they find themselves, not what a deeper search (hint, look ahead) left in the table
  if (noise > 0) clearTT();
  let best = root[0], bestScore = -INF, depthDone = 0, bestPv = [];
  let scores = new Map();
  for (let depth = 1; depth <= maxDepth; depth++) {
    // root: search every move; with noise we need a real score for each move, otherwise a narrow window is fine
    let alpha = -INF, beta = INF, iterBest = 0, iterScore = -INF, iterPv = [];
    const order = root.slice().sort((a, b) => (scores.get(b) ?? -INF) - (scores.get(a) ?? -INF));
    if (best) { order.splice(order.indexOf(best), 1); order.unshift(best); }
    const iterScores = new Map();
    for (const m of order) {
      pos.make(m);
      let s;
      if (noise > 0) s = -search(pos, depth - 1, -INF, INF, 1, true);
      else if (iterBest === 0) s = -search(pos, depth - 1, -beta, -alpha, 1, true);
      else {
        s = -search(pos, depth - 1, -alpha - 1, -alpha, 1, true);
        if (s > alpha && !stopped) s = -search(pos, depth - 1, -beta, -alpha, 1, true);
      }
      pos.undo();
      if (stopped) break;
      iterScores.set(m, s);
      if (s > iterScore) { iterScore = s; iterBest = m; iterPv = [m, ...pvT.subarray(PV_MAX, PV_MAX + pvN[1])]; }
      if (s > alpha) alpha = s;
    }
    if (stopped && !iterBest) break;
    if (stopped) {
      // partial iteration: only trust it if the best move found so far beats the previous best
      if (iterScore > bestScore && iterBest) { best = iterBest; bestScore = iterScore; bestPv = iterPv; }
      // the weaker levels pick from all scores: use the deeper score for every move that was finished
      if (noise > 0) { for (const [m, s] of iterScores) scores.set(m, s); bestScore = Math.max(...scores.values()); }
      break;
    }
    best = iterBest; bestScore = iterScore; depthDone = depth; scores = iterScores; bestPv = iterPv;
    // store the root in the TT so the PV can be read back
    const ti = pos.h1 & TT_MASK;
    ttKey[ti] = pos.h2; ttMove[ti] = best; ttDepth[ti] = depth; ttScore[ti] = bestScore; ttFlag[ti] = 1;
    if (Math.abs(bestScore) > MATE - 1000 && depth > (MATE - Math.abs(bestScore)) + 1) break;   // mate found and proven
    if (now() > deadline - timeMs * 0.45 && depth >= 2) break;   // next depth would not finish
  }
  let move = best;
  if (noise > 0 && scores.size) {
    // pick among moves that are close to the best, more noise = weaker play. Never miss a mate in one or hang a mate.
    let pick = best, pickScore = -INF;
    for (const [m, s] of scores) {
      if (bestScore > MATE - 1000 && s < bestScore) continue;
      if (s < -MATE + 1000 && bestScore > -MATE + 1000) continue;
      const v = s + Math.random() * noise;
      if (v > pickScore) { pickScore = v; pick = m; }
    }
    move = pick;
  }
  const score = scores.get(move) ?? bestScore;
  const mate = Math.abs(score) > MATE - 1000 ? Math.sign(score) * Math.ceil((MATE - Math.abs(score)) / 2) : null;
  return { move, score, depth: depthDone, pv: pvLine(pos, move === best && bestPv[0] === move ? bestPv : [move]), mate, nodes };
}

// Score of every legal move at a fixed depth (for teaching: "is this move as good as the best one?").
// Fixed depth, so the answer is the same on every device. Best move first.
export function scoreMoves(pos, depth = 4) {
  nodes = 0; stopped = false; deadline = now() + 60000; nodeLimit = Infinity;
  clearTT(); killers.fill(0);   // start clean, so earlier searches don't change the answer
  const out = [];
  for (const m of pos.legal()) {
    pos.make(m);
    let s = 0;
    for (let d = 1; d <= depth; d++) s = -search(pos, d - 1, -INF, INF, 1, true);
    pos.undo();
    out.push({ move: m, score: s });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

// Can the side to move force mate within n moves? Returns the mate length in moves, or 0.
export function mateIn(pos, n, timeMs = 4000) {
  const r = think(pos, { timeMs, maxDepth: 2 * n + 1 });
  return r.mate !== null && r.mate > 0 && r.mate <= n ? r.mate : 0;
}

export function clearTT() { ttKey.fill(0); ttMove.fill(0); history.fill(0); keepPv.fill(null); }
