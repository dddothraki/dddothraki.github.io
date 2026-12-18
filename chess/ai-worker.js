// Runs the chess engine in the background so the page keeps moving while the computer thinks.
// Messages: { id, type: 'think' | 'judge', fen, moves: [uci...], opts } -> { id, ... }
import { Position } from './rules.js';
import { think, scoreMoves } from './engine.js';

export function build(fen, moves) {
  const p = new Position(fen);
  for (const u of moves || []) {
    const m = p.parse(u);
    if (!m || !p.make(m)) throw new Error('illegal move ' + u);
  }
  return p;
}

export function handle(data) {
  const { id, type, fen, moves, opts = {} } = data;
  try {
    const p = build(fen, moves);
    if (type === 'think') {
      const r = think(p, opts);
      return { id, move: r.move ? p.uci(r.move) : null, score: r.score, mate: r.mate, depth: r.depth, pv: r.pv.map(m => p.uci(m)) };
    }
    if (type === 'judge') {
      const list = scoreMoves(p, opts.depth || 4);
      return { id, list: list.map(x => ({ uci: p.uci(x.move), score: x.score })) };
    }
    return { id, error: 'unknown request' };
  } catch (e) {
    return { id, error: String(e && e.message || e) };
  }
}

if (typeof self !== 'undefined' && typeof window === 'undefined') {
  self.onmessage = e => self.postMessage(handle(e.data));
}
