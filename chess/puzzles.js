// Puzzles for the daily puzzle and "More puzzles", made from engine games (tools/chess/make-puzzles.mjs).
// [fen before the mistake, the mistake + the solution (uci), kind, rating]. The order is fixed: day n gets puzzle n.
// 2 puzzles: fork 1, mate3 1
export const PUZZLES = [
  ["r3k2r/ppp1ppbp/2q2np1/3p4/1n1P1P2/2N1P3/PPb1N1PP/R1BQKB1R w KQkq - 0 11", "d1d2 b4d3 d2d3 c2d3", "fork", 1170],
  ["2b4r/1ppk1ppp/8/3pPP2/8/5P1N/2q3PP/b3K3 w - - 0 26", "h3g5 a1c3 e1f1 c2d1 f1f2 d1e1", "mate3", 1790],
];
