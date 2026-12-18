// Chess rules: board, legal moves, check / mate / draws, FEN and SAN. No dependencies.
// Board: 0x88 (square = rank * 16 + file, a1 = 0, h8 = 119). Pieces: type 1-6 (P N B R Q K), +8 for black.
// Moves are integers: from | to << 8 | promoType << 16 | flag << 20 (flag 1 = double pawn push, 2 = en passant, 4 = castle).

export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export const WHITE = 0, BLACK = 8;
export const FLAG_DOUBLE = 1, FLAG_EP = 2, FLAG_CASTLE = 4;

const KN = [33, 31, 18, 14, -33, -31, -18, -14];
const KI = [1, -1, 16, -16, 15, 17, -15, -17];
const DIAG = [15, 17, -15, -17];
const ORTH = [1, -1, 16, -16];
const LETTER = ' PNBRQK';

export const mFrom = m => m & 127;
export const mTo = m => (m >> 8) & 127;
export const mPromo = m => (m >> 16) & 7;
export const mFlag = m => (m >> 20) & 15;
const mk = (f, t, p = 0, fl = 0) => f | (t << 8) | (p << 16) | (fl << 20);

export function sqName(s) { return 'abcdefgh'[s & 7] + ((s >> 4) + 1); }
export function sqParse(n) { return (n.charCodeAt(0) - 97) + (n.charCodeAt(1) - 49) * 16; }
export const sq64 = s => (s >> 4) * 8 + (s & 7);      // 0x88 -> 0..63
export const sq88 = i => (i >> 3) * 16 + (i & 7);      // 0..63 -> 0x88

// Castling rights mask: moving from / to these squares removes rights (1 = K, 2 = Q, 4 = k, 8 = q).
const CMASK = new Int8Array(128).fill(15);
CMASK[0] = 15 & ~2; CMASK[7] = 15 & ~1; CMASK[4] = 15 & ~3;
CMASK[112] = 15 & ~8; CMASK[119] = 15 & ~4; CMASK[116] = 15 & ~12;

// Zobrist keys (two 32-bit halves), from a fixed seed so every run gives the same keys.
let seed = 0x9e3779b9;
function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; }
const Z1 = new Int32Array(16 * 128), Z2 = new Int32Array(16 * 128);
for (let i = 0; i < Z1.length; i++) { Z1[i] = rnd(); Z2[i] = rnd(); }
const ZC1 = new Int32Array(16), ZC2 = new Int32Array(16), ZE1 = new Int32Array(8), ZE2 = new Int32Array(8);
for (let i = 0; i < 16; i++) { ZC1[i] = rnd(); ZC2[i] = rnd(); }
for (let i = 0; i < 8; i++) { ZE1[i] = rnd(); ZE2[i] = rnd(); }
const ZS1 = rnd(), ZS2 = rnd();

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export class Position {
  constructor(fen = START_FEN) { this.load(fen); }

  load(fen) {
    const b = this.b = new Int8Array(128);
    this.kings = [-1, -1];
    const parts = fen.trim().split(/\s+/);
    let r = 7, f = 0;
    for (const c of parts[0]) {
      if (c === '/') { r--; f = 0; continue; }
      if (c >= '1' && c <= '8') { f += +c; continue; }
      const t = 'pnbrqk'.indexOf(c.toLowerCase()) + 1;
      if (!t || r < 0 || f > 7) throw new Error('Bad FEN: ' + fen);
      const p = t | (c === c.toLowerCase() ? BLACK : WHITE);
      b[r * 16 + f] = p;
      if (t === KING) this.kings[p >> 3] = r * 16 + f;
      f++;
    }
    this.turn = parts[1] === 'b' ? BLACK : WHITE;
    const c = parts[2] || '-';
    this.castle = (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0);
    // only keep rights that still make sense (king and rook at home)
    if (b[4] !== KING) this.castle &= ~3;
    if (b[7] !== ROOK) this.castle &= ~1;
    if (b[0] !== ROOK) this.castle &= ~2;
    if (b[116] !== (KING | BLACK)) this.castle &= ~12;
    if (b[119] !== (ROOK | BLACK)) this.castle &= ~4;
    if (b[112] !== (ROOK | BLACK)) this.castle &= ~8;
    this.ep = parts[3] && parts[3] !== '-' ? sqParse(parts[3]) : -1;
    this.half = +(parts[4] || 0);
    this.full = +(parts[5] || 1);
    this.stack = [];
    this.rehash();
    this.keys = [this.h1];        // position history for repetition
  }

  rehash() {
    let h1 = 0, h2 = 0;
    for (let s = 0; s < 128; s++) if (!(s & 0x88) && this.b[s]) { h1 ^= Z1[this.b[s] * 128 + s]; h2 ^= Z2[this.b[s] * 128 + s]; }
    h1 ^= ZC1[this.castle]; h2 ^= ZC2[this.castle];
    if (this.ep >= 0) { h1 ^= ZE1[this.ep & 7]; h2 ^= ZE2[this.ep & 7]; }
    if (this.turn) { h1 ^= ZS1; h2 ^= ZS2; }
    this.h1 = h1; this.h2 = h2;
  }

  clone() { const p = new Position(this.fen()); p.keys = this.keys.slice(); return p; }

  fen() {
    let s = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.b[r * 16 + f];
        if (!p) { e++; continue; }
        if (e) { s += e; e = 0; }
        const l = LETTER[p & 7];
        s += p & BLACK ? l.toLowerCase() : l;
      }
      if (e) s += e;
      if (r) s += '/';
    }
    const c = (this.castle & 1 ? 'K' : '') + (this.castle & 2 ? 'Q' : '') + (this.castle & 4 ? 'k' : '') + (this.castle & 8 ? 'q' : '');
    return `${s} ${this.turn ? 'b' : 'w'} ${c || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this.full}`;
  }

  // Is square sq attacked by side `by` (WHITE or BLACK)?
  attacked(sq, by) {
    const b = this.b;
    let s;
    if (by === WHITE) {
      s = sq - 15; if (!(s & 0x88) && b[s] === PAWN) return true;
      s = sq - 17; if (!(s & 0x88) && b[s] === PAWN) return true;
    } else {
      s = sq + 15; if (!(s & 0x88) && b[s] === (PAWN | BLACK)) return true;
      s = sq + 17; if (!(s & 0x88) && b[s] === (PAWN | BLACK)) return true;
    }
    const kn = by | KNIGHT, ki = by | KING, bi = by | BISHOP, ro = by | ROOK, qu = by | QUEEN;
    for (let i = 0; i < 8; i++) { s = sq + KN[i]; if (!(s & 0x88) && b[s] === kn) return true; }
    for (let i = 0; i < 8; i++) { s = sq + KI[i]; if (!(s & 0x88) && b[s] === ki) return true; }
    for (let i = 0; i < 4; i++) {
      const d = DIAG[i]; s = sq + d;
      while (!(s & 0x88)) { const p = b[s]; if (p) { if (p === bi || p === qu) return true; break; } s += d; }
    }
    for (let i = 0; i < 4; i++) {
      const d = ORTH[i]; s = sq + d;
      while (!(s & 0x88)) { const p = b[s]; if (p) { if (p === ro || p === qu) return true; break; } s += d; }
    }
    return false;
  }

  // All pieces of side `by` that attack sq (used for teaching: "count attackers and defenders").
  attackers(sq, by) {
    const out = [], b = this.b;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s];
      if (!p || (p & 8) !== by || s === sq) continue;
      const t = p & 7, d = sq - s;
      if (t === PAWN) { if (by === WHITE ? (d === 15 || d === 17) : (d === -15 || d === -17)) out.push(s); continue; }
      if (t === KNIGHT) { if (KN.includes(d)) out.push(s); continue; }
      if (t === KING) { if (KI.includes(d)) out.push(s); continue; }
      const dirs = t === BISHOP ? DIAG : t === ROOK ? ORTH : KI;
      for (const dd of dirs) {
        let x = s + dd;
        while (!(x & 0x88)) { if (x === sq) { out.push(s); break; } if (b[x]) break; x += dd; }
      }
    }
    return out;
  }

  inCheck(side = this.turn) { const k = this.kings[side >> 3]; return k >= 0 && this.attacked(k, side ^ 8); }

  // Pseudo-legal moves (may leave own king in check). capsOnly: captures and promotions only.
  gen(out = [], capsOnly = false) {
    const b = this.b, us = this.turn, them = us ^ 8;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq];
      if (!p || (p & 8) !== us) continue;
      const t = p & 7;
      if (t === PAWN) {
        const fwd = us === WHITE ? 16 : -16, last = us === WHITE ? 7 : 0, start = us === WHITE ? 1 : 6;
        const to = sq + fwd;
        if (!(to & 0x88) && !b[to]) {
          if ((to >> 4) === last) { out.push(mk(sq, to, QUEEN)); if (!capsOnly) { out.push(mk(sq, to, ROOK), mk(sq, to, BISHOP), mk(sq, to, KNIGHT)); } }
          else if (!capsOnly) {
            out.push(mk(sq, to));
            if ((sq >> 4) === start && !b[to + fwd]) out.push(mk(sq, to + fwd, 0, FLAG_DOUBLE));
          }
        }
        for (const c of [to - 1, to + 1]) {
          if (c & 0x88) continue;
          const q = b[c];
          if (q && (q & 8) === them) {
            if ((c >> 4) === last) out.push(mk(sq, c, QUEEN), mk(sq, c, ROOK), mk(sq, c, BISHOP), mk(sq, c, KNIGHT));
            else out.push(mk(sq, c));
          } else if (c === this.ep) out.push(mk(sq, c, 0, FLAG_EP));
        }
      } else if (t === KNIGHT || t === KING) {
        const dirs = t === KNIGHT ? KN : KI;
        for (let i = 0; i < 8; i++) {
          const to = sq + dirs[i];
          if (to & 0x88) continue;
          const q = b[to];
          if (q ? (q & 8) === them : !capsOnly) out.push(mk(sq, to));
        }
      } else {
        const dirs = t === BISHOP ? DIAG : t === ROOK ? ORTH : KI;
        for (const d of dirs) {
          let to = sq + d;
          while (!(to & 0x88)) {
            const q = b[to];
            if (q) { if ((q & 8) === them) out.push(mk(sq, to)); break; }
            if (!capsOnly) out.push(mk(sq, to));
            to += d;
          }
        }
      }
    }
    if (!capsOnly) {
      if (us === WHITE) {
        if ((this.castle & 1) && !b[5] && !b[6] && b[7] === ROOK && !this.attacked(4, them) && !this.attacked(5, them) && !this.attacked(6, them)) out.push(mk(4, 6, 0, FLAG_CASTLE));
        if ((this.castle & 2) && !b[3] && !b[2] && !b[1] && b[0] === ROOK && !this.attacked(4, them) && !this.attacked(3, them) && !this.attacked(2, them)) out.push(mk(4, 2, 0, FLAG_CASTLE));
      } else {
        if ((this.castle & 4) && !b[117] && !b[118] && b[119] === (ROOK | BLACK) && !this.attacked(116, them) && !this.attacked(117, them) && !this.attacked(118, them)) out.push(mk(116, 118, 0, FLAG_CASTLE));
        if ((this.castle & 8) && !b[115] && !b[114] && !b[113] && b[112] === (ROOK | BLACK) && !this.attacked(116, them) && !this.attacked(115, them) && !this.attacked(114, them)) out.push(mk(116, 114, 0, FLAG_CASTLE));
      }
    }
    return out;
  }

  // Make a move. Returns false (and takes it back) if it leaves the own king in check.
  make(m) {
    const b = this.b, from = m & 127, to = (m >> 8) & 127, promo = (m >> 16) & 7, flag = (m >> 20) & 15;
    const p = b[from], us = this.turn;
    let capSq = to;
    if (flag === FLAG_EP) capSq = us === WHITE ? to - 16 : to + 16;
    const cap = b[capSq];
    this.stack.push(m, cap, this.castle, this.ep, this.half, this.full, this.h1, this.h2);
    let h1 = this.h1, h2 = this.h2;
    h1 ^= ZC1[this.castle]; h2 ^= ZC2[this.castle];
    if (this.ep >= 0) { h1 ^= ZE1[this.ep & 7]; h2 ^= ZE2[this.ep & 7]; }
    if (cap) { b[capSq] = 0; h1 ^= Z1[cap * 128 + capSq]; h2 ^= Z2[cap * 128 + capSq]; }
    const np = promo ? (us | promo) : p;
    b[from] = 0; h1 ^= Z1[p * 128 + from]; h2 ^= Z2[p * 128 + from];
    b[to] = np; h1 ^= Z1[np * 128 + to]; h2 ^= Z2[np * 128 + to];
    if (flag === FLAG_CASTLE) {
      const rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1, r = b[rf];
      b[rf] = 0; b[rt] = r;
      h1 ^= Z1[r * 128 + rf] ^ Z1[r * 128 + rt]; h2 ^= Z2[r * 128 + rf] ^ Z2[r * 128 + rt];
    }
    if ((p & 7) === KING) this.kings[us >> 3] = to;
    this.castle &= CMASK[from] & CMASK[to];
    this.ep = flag === FLAG_DOUBLE ? (from + to) >> 1 : -1;
    h1 ^= ZC1[this.castle]; h2 ^= ZC2[this.castle];
    if (this.ep >= 0) { h1 ^= ZE1[this.ep & 7]; h2 ^= ZE2[this.ep & 7]; }
    this.half = ((p & 7) === PAWN || cap) ? 0 : this.half + 1;
    if (us === BLACK) this.full++;
    this.turn ^= 8; h1 ^= ZS1; h2 ^= ZS2;
    this.h1 = h1; this.h2 = h2;
    this.keys.push(h1);
    if (this.attacked(this.kings[us >> 3], this.turn)) { this.undo(); return false; }
    return true;
  }

  undo() {
    const st = this.stack, n = st.length - 8;
    const m = st[n], cap = st[n + 1];
    this.castle = st[n + 2]; this.ep = st[n + 3]; this.half = st[n + 4]; this.full = st[n + 5]; this.h1 = st[n + 6]; this.h2 = st[n + 7];
    st.length = n;
    this.keys.pop();
    this.turn ^= 8;
    const b = this.b, from = m & 127, to = (m >> 8) & 127, promo = (m >> 16) & 7, flag = (m >> 20) & 15, us = this.turn;
    const p = promo ? (us | PAWN) : b[to];
    b[from] = p; b[to] = 0;
    if (flag === FLAG_EP) b[us === WHITE ? to - 16 : to + 16] = cap; else b[to] = cap;
    if (flag === FLAG_CASTLE) {
      const rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1;
      b[rf] = b[rt]; b[rt] = 0;
    }
    if ((p & 7) === KING) this.kings[us >> 3] = from;
  }

  // Null move (only for the engine): pass the turn.
  makeNull() {
    this.stack.push(0, 0, this.castle, this.ep, this.half, this.full, this.h1, this.h2);
    if (this.ep >= 0) { this.h1 ^= ZE1[this.ep & 7]; this.h2 ^= ZE2[this.ep & 7]; }
    this.ep = -1; this.turn ^= 8; this.h1 ^= ZS1; this.h2 ^= ZS2; this.keys.push(this.h1);
  }
  undoNull() {
    const st = this.stack, n = st.length - 8;
    this.castle = st[n + 2]; this.ep = st[n + 3]; this.half = st[n + 4]; this.full = st[n + 5]; this.h1 = st[n + 6]; this.h2 = st[n + 7];
    st.length = n; this.keys.pop(); this.turn ^= 8;
  }

  legal() {
    const out = [];
    for (const m of this.gen()) if (this.make(m)) { this.undo(); out.push(m); }
    return out;
  }

  // How often the current position occurred before (same side to move), back to the last capture or pawn move.
  repeats() {
    const k = this.keys, n = k.length - 1, h = k[n];
    let c = 0;
    for (let i = n - 2; i >= 0 && i >= n - this.half; i -= 2) if (k[i] === h) c++;
    return c;
  }

  insufficient() {
    let minors = 0, bishopsColor = -1, mixed = false;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const t = this.b[s] & 7;
      if (!t || t === KING) continue;
      if (t === PAWN || t === ROOK || t === QUEEN) return false;
      minors++;
      if (t === BISHOP) { const c = ((s >> 4) + (s & 7)) & 1; if (bishopsColor < 0) bishopsColor = c; else if (bishopsColor !== c) mixed = true; }
      else mixed = true;
    }
    if (minors <= 1) return true;
    // only bishops, all on the same colour
    return !mixed && bishopsColor >= 0;
  }

  // Game state: { over, kind: 'mate' | 'stalemate' | 'fifty' | 'repetition' | 'material', winner: 'w' | 'b' | null }
  status() {
    const moves = this.legal();
    if (!moves.length) {
      if (this.inCheck()) return { over: true, kind: 'mate', winner: this.turn === WHITE ? 'b' : 'w', moves };
      return { over: true, kind: 'stalemate', winner: null, moves };
    }
    if (this.insufficient()) return { over: true, kind: 'material', winner: null, moves };
    if (this.half >= 100) return { over: true, kind: 'fifty', winner: null, moves };
    if (this.repeats() >= 2) return { over: true, kind: 'repetition', winner: null, moves };
    return { over: false, kind: null, winner: null, moves };
  }

  san(m, legal = null) {
    const from = m & 127, to = (m >> 8) & 127, promo = (m >> 16) & 7, flag = (m >> 20) & 15;
    const p = this.b[from], t = p & 7;
    let s;
    if (flag === FLAG_CASTLE) s = to > from ? 'O-O' : 'O-O-O';
    else {
      const capture = !!this.b[to] || flag === FLAG_EP;
      if (t === PAWN) s = (capture ? 'abcdefgh'[from & 7] + 'x' : '') + sqName(to) + (promo ? '=' + LETTER[promo] : '');
      else {
        s = LETTER[t];
        const others = (legal || this.legal()).filter(o => o !== m && ((o >> 8) & 127) === to && (this.b[o & 127]) === p && (o & 127) !== from);
        if (others.length) {
          const sameFile = others.some(o => ((o & 127) & 7) === (from & 7));
          const sameRank = others.some(o => ((o & 127) >> 4) === (from >> 4));
          if (!sameFile) s += 'abcdefgh'[from & 7];
          else if (!sameRank) s += (from >> 4) + 1;
          else s += sqName(from);
        }
        s += (capture ? 'x' : '') + sqName(to);
      }
    }
    if (this.make(m)) {
      if (this.inCheck()) s += this.legal().length ? '+' : '#';
      this.undo();
    }
    return s;
  }

  // Find a legal move from SAN ("Nf3", "exd5", "O-O", "e8=Q+") or from-to ("e2e4", "e7e8q"). Returns 0 if not legal.
  parse(str) {
    const legal = this.legal();
    const clean = x => x.replace(/[+#!?]/g, '').replace(/0/g, 'O');
    const want = clean(str.trim());
    for (const m of legal) if (clean(this.san(m, legal)) === want) return m;
    const u = str.trim().toLowerCase().match(/^([a-h][1-8])-?([a-h][1-8])([qrbn])?$/);
    if (u) {
      const f = sqParse(u[1]), t = sqParse(u[2]), pr = u[3] ? 'pnbrqk'.indexOf(u[3]) + 1 : 0;
      for (const m of legal) if ((m & 127) === f && ((m >> 8) & 127) === t && (((m >> 16) & 7) === pr || (!pr && ((m >> 16) & 7) === QUEEN))) return m;
    }
    return 0;
  }

  uci(m) { const pr = (m >> 16) & 7; return sqName(m & 127) + sqName((m >> 8) & 127) + (pr ? ' pnbrqk'[pr] : ''); }
  pieceAt(name) { return this.b[sqParse(name)]; }
}

export function colorOf(p) { return p & 8 ? 'b' : 'w'; }
export function typeOf(p) { return p & 7; }
