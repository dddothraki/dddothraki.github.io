// Flat backup board (no WebGL needed). Same methods as Board3D, so the rest of the app does not care which one it gets.
const GLYPH = { 1: '♟', 2: '♞', 3: '♝', 4: '♜', 5: '♛', 6: '♚' };
const NAME = { 1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king' };
const COLORS = { g: '#57c26a', r: '#e2483b', b: '#4aa3ff', y: '#f2c14e' };

export class Board2D {
  constructor(host, { onSquare } = {}) {
    this.host = host;
    this.onSquare = onSquare || (() => {});
    this._side = 'w';
    const wrap = this.el = document.createElement('div');
    wrap.className = 'b2d';
    wrap.innerHTML = '<div class="b2d-grid"></div><svg class="b2d-svg" viewBox="0 0 8 8"></svg>';
    host.appendChild(wrap);
    this.grid = wrap.firstChild; this.svg = wrap.lastChild;
    this.cells = [];
    for (let i = 0; i < 64; i++) {
      const c = document.createElement('div');
      c.className = 'b2d-sq';
      c.setAttribute('role', 'button');
      c.addEventListener('click', () => this.onSquare(c._sq));
      this.grid.appendChild(c); this.cells.push(c);
    }
    this.pos = null; this.marks = []; this.arrows = [];
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.resize();
    this._layout();
  }
  resize() {
    const s = Math.floor(Math.min(this.host.clientWidth, this.host.clientHeight) * 0.94);
    this.el.style.width = this.el.style.height = s + 'px';
  }
  _layout() {
    for (let i = 0; i < 64; i++) {
      const row = i >> 3, col = i & 7;
      const r = this._side === 'w' ? 7 - row : row, f = this._side === 'w' ? col : 7 - col;
      const c = this.cells[i];
      c._sq = r * 16 + f;
      c.classList.toggle('dark', (r + f) % 2 === 0);
      c.dataset.coord = (col === 0 ? String(r + 1) : '') + '|' + (row === 7 ? 'abcdefgh'[f] : '');
    }
    this._draw();
  }
  _xy(sq) { const r = sq >> 4, f = sq & 7; return this._side === 'w' ? [f + 0.5, 7 - r + 0.5] : [7 - f + 0.5, r + 0.5]; }
  _draw() {
    const kinds = new Map();
    for (const m of this.marks) kinds.set(m.sq, [...(kinds.get(m.sq) || []), m.kind]);
    for (const c of this.cells) {
      const code = this.pos ? this.pos.b[c._sq] : 0;
      c.textContent = code ? GLYPH[code & 7] : '';
      const sqn = 'abcdefgh'[c._sq & 7] + ((c._sq >> 4) + 1);
      c.setAttribute('aria-label', !code ? sqn : this.label ? this.label(c._sq, code) : `${sqn} ${code & 8 ? 'black' : 'white'} ${NAME[code & 7]}`);
      c.classList.toggle('w', !!code && !(code & 8));
      c.classList.toggle('bl', !!code && !!(code & 8));
      const k = kinds.get(c._sq) || [];
      c.style.boxShadow = '';
      let bg = '';
      for (const kind of k) {
        if (kind === 'last') bg = 'rgba(242,193,78,.45)';
        else if (kind === 'sel') bg = 'rgba(87,194,106,.65)';
        else if (kind === 'check') bg = 'rgba(255,45,32,.7)';
        else if (kind === 'hint') bg = 'rgba(74,163,255,.55)';
        else if (COLORS[kind]) bg = COLORS[kind] + '99';
      }
      c.style.backgroundImage = bg ? `linear-gradient(${bg},${bg})` : '';
      c.classList.toggle('dot', k.includes('dot'));
      c.classList.toggle('ring', k.includes('ring'));
    }
    let s = '<defs>' + Object.entries(COLORS).map(([k, v]) => `<marker id="ah${k}" markerWidth="3" markerHeight="3" refX="1.6" refY="1.5" orient="auto"><path d="M0,0 L3,1.5 L0,3 z" fill="${v}"/></marker>`).join('') + '</defs>';
    for (const a of this.arrows) {
      const [x0, y0] = this._xy(a.from), [x1, y1] = this._xy(a.to);
      const d = Math.hypot(x1 - x0, y1 - y0), k = (d - 0.35) / d;
      s += `<line x1="${x0}" y1="${y0}" x2="${x0 + (x1 - x0) * k}" y2="${y0 + (y1 - y0) * k}" stroke="${COLORS[a.color] || COLORS.g}" stroke-width=".16" stroke-opacity=".85" marker-end="url(#ah${a.color in COLORS ? a.color : 'g'})"/>`;
    }
    this.svg.innerHTML = s;
  }
  sync(pos) { clearTimeout(this.timer); this.pending = null; this.pos = { b: pos.b.slice() }; this._draw(); }
  playMove(m, posAfter) {
    this.finish();
    const snap = { b: posAfter.b.slice() };
    return new Promise(r => {
      this.pending = { snap, r };
      this.timer = setTimeout(() => this.finish(), 120);
    });
  }
  finish() {
    clearTimeout(this.timer);
    const p = this.pending;
    if (p) { this.pending = null; this.sync(p.snap); p.r(); }
  }
  setMarks(marks) { this.marks = marks; this._draw(); }
  setArrows(arrows) { this.arrows = arrows; this._draw(); }
  // home = the side of the player on this screen; ⇅ only turns the view
  setSide(side) { this.home = side; this._side = side; this._layout(); }
  get side() { return this._side; }
  get turned() { return !!this.home && this._side !== this.home; }
  flip() { this._side = this._side === 'w' ? 'b' : 'w'; this._layout(); }
  topView() {}
  get isTop() { return true; }
  resetView() { if (this.turned) { this._side = this.home; this._layout(); } }
  render() {}
  snapCamera() {}
  screenOf(sq) {
    const r = this.el.getBoundingClientRect(), [x, y] = this._xy(sq);
    return { x: r.left + x / 8 * r.width, y: r.top + y / 8 * r.height };
  }
}
