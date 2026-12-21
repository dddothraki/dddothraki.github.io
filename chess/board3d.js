// The 3D chess board (three.js): wooden board, turned pieces, highlights, arrows, animations and a camera you can turn.
// Squares are 0x88 numbers (a1 = 0, h8 = 119), the same as in rules.js.
import * as THREE from '../dash/vendor/three.module.min.js';

const BORDER = 0.62;                       // wooden frame around the 8x8 squares
const SIZE = 8 + 2 * BORDER;
const sx = s => (s & 7) - 3.5;              // square -> world x
const sz = s => 3.5 - (s >> 4);             // square -> world z (rank 1 is near White)
const COLORS = { g: 0x57c26a, r: 0xe2483b, b: 0x4aa3ff, y: 0xf2c14e };
const PS = 1.22;                            // piece scale
const KNIGHT_TURN = 1.05;                   // knights look half sideways, so you see their profile

// ---------- piece geometry (shared by all boards) ----------
const V = (r, y) => new THREE.Vector2(r, y);
function arc(cx, cy, rx, ry, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push(V(Math.max(0, cx + rx * Math.cos(a)), cy + ry * Math.sin(a))); }
  return out;
}
function base(r) {   // common foot of every piece
  return [V(0, 0), V(r, 0), V(r, 0.045), V(r * 0.93, 0.07), V(r * 0.86, 0.085), V(r * 0.86, 0.11), V(r * 0.72, 0.15)];
}
function lathe(points, seg = 40) { const g = new THREE.LatheGeometry(points, seg); g.computeVertexNormals(); return g; }

let GEO = null;
function buildGeometry() {
  const g = {};
  g[1] = [lathe([...base(0.29), V(0.16, 0.22), V(0.11, 0.33), V(0.16, 0.355), V(0.16, 0.38), V(0.085, 0.4), ...arc(0, 0.5, 0.125, 0.125, -1.2, Math.PI / 2, 12)])];
  // rook: body + four battlements
  const rook = [lathe([...base(0.33), V(0.21, 0.2), V(0.19, 0.48), V(0.25, 0.52), V(0.25, 0.64), V(0.17, 0.64), V(0.17, 0.6), V(0, 0.6)])];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.BoxGeometry(0.1, 0.09, 0.1), a = Math.PI / 4 + i * Math.PI / 2;
    b.translate(Math.cos(a) * 0.205, 0.68, Math.sin(a) * 0.205); rook.push(b);
  }
  g[4] = rook;
  // knight: round foot + extruded horse head, facing -z (toward Black for a white knight)
  const sh = new THREE.Shape();
  const P = [[-0.2, 0.14], [-0.23, 0.3], [-0.22, 0.45], [-0.17, 0.58], [-0.09, 0.69], [-0.06, 0.8], [-0.02, 0.89], [0.03, 0.79], [0.1, 0.77],
    [0.2, 0.7], [0.3, 0.6], [0.36, 0.52], [0.35, 0.46], [0.29, 0.43], [0.22, 0.45], [0.14, 0.47], [0.08, 0.43], [0.06, 0.36], [0.12, 0.27], [0.18, 0.2], [0.19, 0.14]];
  sh.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) sh.lineTo(P[i][0], P[i][1]); sh.closePath();
  const head = new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 3, curveSegments: 4 });
  head.translate(0, 0, -0.09); head.rotateY(Math.PI / 2); head.computeVertexNormals();
  const eye = new THREE.SphereGeometry(0.028, 8, 6);
  g[2] = [lathe([...base(0.32), V(0.25, 0.19), V(0, 0.19)]), head];
  g.eyes = [eye.clone().translate(0.145, 0.66, -0.16), eye.clone().translate(-0.145, 0.66, -0.16)];
  // bishop: mitre + small ball
  g[3] = [lathe([...base(0.3), V(0.13, 0.33), V(0.1, 0.46), V(0.17, 0.49), V(0.17, 0.52), V(0.09, 0.54), ...arc(0, 0.67, 0.135, 0.17, -1.35, Math.PI / 2, 14)]),
    new THREE.SphereGeometry(0.045, 12, 8).translate(0, 0.875, 0)];
  // queen: crown of small balls
  const queen = [lathe([...base(0.34), V(0.14, 0.38), V(0.11, 0.6), V(0.18, 0.63), V(0.18, 0.66), V(0.11, 0.68), V(0.13, 0.74), V(0.21, 0.86), V(0.15, 0.87), V(0.07, 0.89), V(0, 0.9)]),
    new THREE.SphereGeometry(0.055, 14, 10).translate(0, 0.95, 0)];
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; queen.push(new THREE.SphereGeometry(0.034, 10, 8).translate(Math.cos(a) * 0.195, 0.875, Math.sin(a) * 0.195)); }
  g[5] = queen;
  // king: cross on top
  g[6] = [lathe([...base(0.35), V(0.15, 0.4), V(0.12, 0.64), V(0.19, 0.67), V(0.19, 0.7), V(0.12, 0.72), V(0.14, 0.78), V(0.19, 0.88), V(0.19, 0.92), V(0.1, 0.94), V(0, 0.94)]),
    new THREE.BoxGeometry(0.065, 0.24, 0.065).translate(0, 1.04, 0), new THREE.BoxGeometry(0.19, 0.065, 0.065).translate(0, 1.07, 0)];
  return g;
}

function boardTexture() {
  const N = 1024, px = N / SIZE, c = document.createElement('canvas');
  c.width = c.height = N;
  // willReadFrequently keeps the drawing in normal memory, so a phone cannot wipe it when it frees the graphics chip
  const x = c.getContext('2d', { willReadFrequently: true });
  // frame
  const gr = x.createLinearGradient(0, 0, N, N);
  gr.addColorStop(0, '#5a3b26'); gr.addColorStop(0.5, '#4a2f1d'); gr.addColorStop(1, '#3a2416');
  x.fillStyle = gr; x.fillRect(0, 0, N, N);
  // wood grain on the frame
  x.globalAlpha = 0.07; x.strokeStyle = '#000';
  for (let i = 0; i < 90; i++) { x.beginPath(); const y = Math.random() * N; x.moveTo(0, y); x.bezierCurveTo(N / 3, y + 8, N * 2 / 3, y - 8, N, y + 3); x.stroke(); }
  x.globalAlpha = 1;
  const o = BORDER * px;
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const light = (r + f) % 2 === 1;   // a1 (f=0, rank 1) is dark
    const yy = o + (7 - r) * px, xx = o + f * px;
    const g2 = x.createLinearGradient(xx, yy, xx + px, yy + px);
    if (light) { g2.addColorStop(0, '#f0dcb4'); g2.addColorStop(1, '#e3c896'); } else { g2.addColorStop(0, '#b98457'); g2.addColorStop(1, '#a5714a'); }
    x.fillStyle = g2; x.fillRect(xx, yy, px + 0.5, px + 0.5);
  }
  x.strokeStyle = 'rgba(20,10,0,.6)'; x.lineWidth = 3; x.strokeRect(o, o, 8 * px, 8 * px);
  // coordinates on all four sides (upright for White at the bottom and left, upside down for Black)
  x.fillStyle = '#ecd9b0'; x.font = `bold ${Math.round(px * 0.3)}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    const L = 'abcdefgh'[i], n = String(8 - i);
    x.fillText(L, o + (i + 0.5) * px, N - o / 2);
    x.fillText(n, o / 2, o + (i + 0.5) * px);
    x.save(); x.translate(o + (i + 0.5) * px, o / 2); x.rotate(Math.PI); x.fillText(L, 0, 0); x.restore();
    x.save(); x.translate(N - o / 2, o + (i + 0.5) * px); x.rotate(Math.PI); x.fillText(n, 0, 0); x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// the table under the board: dark green, or light grey-blue in light mode
const TABLE = { dark: ['#2a3b35', '#16221f', '#0b1117'], light: ['#f4f6f2', '#dfe6e3', '#c9d2d8'] };
function tableTexture(light = false) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d', { willReadFrequently: true });
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128), k = TABLE[light ? 'light' : 'dark'];
  g.addColorStop(0, k[0]); g.addColorStop(0.55, k[1]); g.addColorStop(1, k[2]);
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Board3D {
  constructor(host, { onSquare } = {}) {
    this.host = host;
    this.onSquare = onSquare || (() => {});
    if (!GEO) GEO = buildGeometry();
    const renderer = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    host.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.setAttribute('role', 'img');
    renderer.domElement.setAttribute('aria-label', '3D chess board. Tap a piece, then tap where it should go.');
    renderer.domElement.style.display = 'block';

    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1117);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

    scene.add(new THREE.HemisphereLight(0xfff3df, 0x1b2630, 0.9));
    const sun = new THREE.DirectionalLight(0xffffff, 2.1);
    sun.position.set(-4, 11, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9fc4ff, 0.5); rim.position.set(5, 6, -7); scene.add(rim);

    // table and board
    const tableMat = this.tableMat = new THREE.MeshStandardMaterial({ map: tableTexture(), roughness: 0.95 });
    const table = new THREE.Mesh(new THREE.CircleGeometry(22, 48), tableMat);
    table.rotation.x = -Math.PI / 2; table.position.y = -0.36; table.receiveShadow = true; scene.add(table);
    const wood = new THREE.MeshStandardMaterial({ color: 0x3c2617, roughness: 0.6 });
    const top = new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.55, metalness: 0 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(SIZE, 0.34, SIZE), [wood, wood, top, wood, wood, wood]);
    board.position.y = -0.17; board.receiveShadow = true; board.castShadow = true; scene.add(board);
    // Phones can take the graphics chip away (app in the background) and give it back later. three.js then uploads
    // everything again, but the drawn squares may be gone by then (black board): draw them anew and show the board.
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      for (const [mat, make] of [[top, boardTexture], [tableMat, () => tableTexture(this._light)]]) { const old = mat.map; mat.map = make(); old.dispose(); }
      requestAnimationFrame(() => this.render());
    });

    this.mat = {
      w: new THREE.MeshStandardMaterial({ color: 0xf3e7cf, roughness: 0.35, metalness: 0.02 }),
      b: new THREE.MeshStandardMaterial({ color: 0x2a2522, roughness: 0.28, metalness: 0.08 }),
      eyeW: new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.4 }),
      eyeB: new THREE.MeshStandardMaterial({ color: 0xd9c9a6, roughness: 0.4 }),
    };
    this.markGeo = { sq: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dot: new THREE.CircleGeometry(0.15, 24).rotateX(-Math.PI / 2), ring: new THREE.RingGeometry(0.36, 0.47, 32).rotateX(-Math.PI / 2) };
    this.markMat = {};
    const mm = (key, color, opacity) => { this.markMat[key] = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }); };
    mm('last', 0xf2c14e, 0.36); mm('sel', 0x57c26a, 0.55); mm('dot', 0x1f4d2b, 0.6); mm('ring', 0x1f4d2b, 0.6); mm('check', 0xff2d20, 0.62); mm('hint', 0x4aa3ff, 0.5);
    for (const k in COLORS) mm(k, COLORS[k], 0.5);
    this.arrowMat = {};
    for (const k in COLORS) this.arrowMat[k] = new THREE.MeshBasicMaterial({ color: COLORS[k], transparent: true, opacity: 0.82, depthTest: false, depthWrite: false });

    this.pieces = new THREE.Group(); scene.add(this.pieces);
    this.marks = new THREE.Group(); scene.add(this.marks);
    this.arrows = new THREE.Group(); scene.add(this.arrows);
    this.meshAt = new Map();
    this.anims = [];
    this.raf = 0;
    this.interactive = true;

    // camera: angles around the board centre
    this.view = { theta: 0, phi: 0.98, zoom: 1 };
    this.cam = { theta: 0, phi: 0.98, zoom: 1 };
    this._input();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  // ---------- pieces ----------
  _makePiece(code) {
    const t = code & 7, black = !!(code & 8);
    const grp = new THREE.Group();
    for (const geo of GEO[t]) {
      const m = new THREE.Mesh(geo, black ? this.mat.b : this.mat.w);
      m.castShadow = true; m.receiveShadow = true; grp.add(m);
    }
    if (t === 2) for (const e of GEO.eyes) grp.add(new THREE.Mesh(e, black ? this.mat.eyeB : this.mat.eyeW));
    if (t === 2) grp.rotation.y = black ? Math.PI + KNIGHT_TURN : KNIGHT_TURN;   // black knights look toward White
    grp.scale.setScalar(PS);
    grp.userData.code = code;
    return grp;
  }

  // Put the pieces exactly as in the position (no animation).
  sync(pos) {
    this.gen = (this.gen | 0) + 1;   // an older animation must not sync over this
    this.pendingPos = null;
    const seen = new Set();
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const code = pos.b[s];
      let m = this.meshAt.get(s);
      if (m && (!code || m.userData.code !== code)) { this.pieces.remove(m); this.meshAt.delete(s); m = null; }
      if (code) {
        if (!m) { m = this._makePiece(code); this.pieces.add(m); this.meshAt.set(s, m); }
        m.position.set(sx(s), 0, sz(s)); m.scale.setScalar(PS);
        m.userData.sq = s; seen.add(m);
      }
    }
    for (const m of [...this.pieces.children]) if (!seen.has(m)) this.pieces.remove(m);
    this.selected = -1;
    this.render();
  }

  // Animate move m; posAfter is the position after the move (used to fix up promotions etc. at the end).
  playMove(m, posAfter, speed = 1) {
    this.finish();
    const after = { b: posAfter.b.slice() };   // the game may go on before the animation ends
    const from = m & 127, to = (m >> 8) & 127, flag = (m >> 20) & 15;
    const piece = this.meshAt.get(from);
    if (!piece) { this.sync(after); return Promise.resolve(); }
    const capSq = flag === 2 ? (posAfter.turn === 8 ? to - 16 : to + 16) : to;
    const captured = this.meshAt.get(capSq);
    this.meshAt.delete(from);
    if (captured) this.meshAt.delete(capSq);
    this.meshAt.set(to, piece);
    piece.userData.sq = to;
    const knight = (piece.userData.code & 7) === 2;
    const dist = Math.hypot(sx(to) - sx(from), sz(to) - sz(from));
    const dur = (240 + 55 * dist) / speed;
    const x0 = piece.position.x, z0 = piece.position.z, y0 = piece.position.y, x1 = sx(to), z1 = sz(to);
    const lift = knight ? 0.55 : 0.12 + 0.03 * dist;
    const jobs = [this._tween(dur, k => {
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      piece.position.set(x0 + (x1 - x0) * e, y0 * (1 - k) + Math.sin(Math.PI * k) * lift, z0 + (z1 - z0) * e);
    })];
    if (captured) jobs.push(this._tween(dur * 0.9, k => {
      const kk = Math.max(0, (k - 0.55) / 0.45);
      captured.scale.setScalar(PS * (1 - kk * 0.9)); captured.position.y = -kk * 0.4;
    }).then(() => this.pieces.remove(captured)));
    if (flag === 4) {   // castling: move the rook too
      const rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1;
      const rook = this.meshAt.get(rf);
      if (rook) {
        this.meshAt.delete(rf); this.meshAt.set(rt, rook); rook.userData.sq = rt;
        const rx0 = rook.position.x, rx1 = sx(rt);
        jobs.push(this._tween(dur, k => { const e = k * k * (3 - 2 * k); rook.position.x = rx0 + (rx1 - rx0) * e; rook.position.y = Math.sin(Math.PI * k) * 0.3; }));
      }
    }
    const gen = ++this.gen;
    this.pendingPos = after;
    return Promise.all(jobs).then(() => { if (gen === this.gen) this.sync(after); });
  }

  // ---------- highlights and arrows ----------
  // marks: [{ sq, kind }] with kind 'last' | 'sel' | 'dot' | 'ring' | 'check' | 'hint' | 'g' | 'r' | 'b' | 'y'
  setMarks(marks) {
    for (const m of [...this.marks.children]) this.marks.remove(m);
    let y = 0.004;
    for (const mk of marks) {
      const kind = mk.kind;
      const geo = kind === 'dot' ? this.markGeo.dot : kind === 'ring' ? this.markGeo.ring : this.markGeo.sq;
      const mesh = new THREE.Mesh(geo, this.markMat[kind] || this.markMat.y);
      y += 0.0015;
      mesh.position.set(sx(mk.sq), y, sz(mk.sq));
      mesh.renderOrder = 1;
      this.marks.add(mesh);
    }
    // lift the selected piece a little
    for (const [s, m] of this.meshAt) m.position.y = 0;
    const sel = marks.find(m => m.kind === 'sel');
    if (sel && this.meshAt.get(sel.sq)) this.meshAt.get(sel.sq).position.y = 0.12;
    this.render();
  }

  // arrows: [{ from, to, color }]
  setArrows(arrows) {
    for (const a of [...this.arrows.children]) { a.geometry.dispose(); this.arrows.remove(a); }
    for (const a of arrows) {
      const x0 = sx(a.from), z0 = sz(a.from), x1 = sx(a.to), z1 = sz(a.to);
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const L = len - 0.18, w = 0.085, hw = 0.24, hl = 0.36;
      const s = new THREE.Shape();
      s.moveTo(0.12, -w); s.lineTo(L - hl, -w); s.lineTo(L - hl, -hw); s.lineTo(L, 0); s.lineTo(L - hl, hw); s.lineTo(L - hl, w); s.lineTo(0.12, w); s.closePath();
      const geo = new THREE.ShapeGeometry(s);
      geo.rotateX(-Math.PI / 2);                   // shape x/y -> world x/-z, facing up
      const mesh = new THREE.Mesh(geo, this.arrowMat[a.color] || this.arrowMat.g);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.position.set(x0, 0.03, z0);
      mesh.renderOrder = 5;
      this.arrows.add(mesh);
    }
    this.render();
  }

  // ---------- camera ----------
  // the side of the player on this screen; ⇅ and dragging only turn the view, reset turns it back to this side
  setSide(side, instant = false) { this.home = side; this._turnTo(side, instant); }
  get turned() { return !!this.home && this.side !== this.home; }
  _turnTo(side, instant = false) {
    this.view.theta = side === 'b' ? Math.PI : 0;
    // turn the short way round
    while (this.view.theta - this.cam.theta > Math.PI) this.view.theta -= 2 * Math.PI;
    while (this.cam.theta - this.view.theta > Math.PI) this.view.theta += 2 * Math.PI;
    if (instant) Object.assign(this.cam, this.view);
    this.render();
  }
  get side() { const t = ((this.view.theta % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return t > Math.PI / 2 && t < Math.PI * 1.5 ? 'b' : 'w'; }
  flip() { this._turnTo(this.side === 'w' ? 'b' : 'w'); }
  // light or dark around the board (background and table)
  setTheme(light, bg) {
    if (this._light === light) return;
    this._light = light;
    if (this.tableMat.map) this.tableMat.map.dispose();
    this.tableMat.map = tableTexture(light); this.tableMat.needsUpdate = true;
    this.scene.background.set(bg || (light ? '#dde3e8' : '#0b1117'));
    this.render();
  }
  topView(on) { this.view.phi = on ? 1.5 : 0.98; this.view.zoom = 1; this.render(); }
  get isTop() { return this.view.phi > 1.35; }
  resetView() { this.view.phi = 0.98; this.view.zoom = 1; this._turnTo(this.home || this.side); }

  _placeCamera() {
    const { theta, phi, zoom } = this.cam;
    const cam = this.camera;
    const vt = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), ht = vt * cam.aspect;
    const half = SIZE / 2;
    const dH = (half + 0.15) / ht + half * Math.cos(phi) * 0.9;
    const dV = (half * Math.sin(phi) + 0.9 * Math.cos(phi) + 0.35) / vt + half * Math.cos(phi) * 0.75;
    const d = Math.max(dH, dV) * zoom;
    const target = new THREE.Vector3(0, 0.15, 0);
    cam.position.set(target.x + d * Math.cos(phi) * Math.sin(theta), target.y + d * Math.sin(phi), target.z + d * Math.cos(phi) * Math.cos(theta));
    cam.up.set(0, 1, 0);
    if (phi > 1.45) cam.up.set(-Math.sin(theta), 0, -Math.cos(theta));
    cam.lookAt(target);
  }

  resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = w + 'px';
    this.renderer.domElement.style.height = h + 'px';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.render();
  }

  // ---------- input ----------
  _input() {
    const el = this.renderer.domElement;
    const ptrs = new Map();
    let downX = 0, downY = 0, dragged = false, pinch0 = 0, zoom0 = 1;
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 1) { downX = e.clientX; downY = e.clientY; dragged = false; }
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = this.view.zoom; dragged = true; }
    });
    el.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0 > 0) this.view.zoom = THREE.MathUtils.clamp(zoom0 * pinch0 / d, 0.55, 1.6);
        this.render(); return;
      }
      if (!dragged && Math.hypot(e.clientX - downX, e.clientY - downY) > (e.pointerType === 'touch' ? 12 : 6)) dragged = true;
      if (dragged) {
        this.view.theta -= dx * 0.008;
        this.view.phi = THREE.MathUtils.clamp(this.view.phi + dy * 0.006, 0.42, 1.5);
        Object.assign(this.cam, { theta: this.view.theta, phi: this.view.phi });
        this.render();
      }
    });
    const up = e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size === 0 && !dragged && e.type === 'pointerup') {
        const sq = this.pick(e.clientX, e.clientY);
        if (sq >= 0) this.onSquare(sq);
      }
      if (ptrs.size < 2) pinch0 = 0;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    // A tap already did its work on pointerup. Without this the phone sends a click afterwards, and that click
    // lands on whatever just opened at that spot (the promotion choice) and closes it again.
    el.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener('wheel', e => {
      e.preventDefault();
      this.view.zoom = THREE.MathUtils.clamp(this.view.zoom * Math.exp(e.deltaY * 0.001), 0.55, 1.6);
      this.render();
    }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }

  pick(clientX, clientY) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    this._placeCamera();
    ray.setFromCamera(ndc, this.camera);
    const hit = ray.intersectObjects(this.pieces.children, true)[0];
    if (hit) { let o = hit.object; while (o && o.userData.sq === undefined) o = o.parent; if (o) return o.userData.sq; }
    const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return -1;
    const f = Math.floor(p.x + 4), rk = Math.floor(4 - p.z);
    if (f < 0 || f > 7 || rk < 0 || rk > 7) return -1;
    return rk * 16 + f;
  }

  // Screen position of a square (for tooltips / tests)
  screenOf(sq) {
    this._placeCamera();
    const v = new THREE.Vector3(sx(sq), 0.05, sz(sq)).project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }

  // ---------- animation loop ----------
  _tween(dur, fn) {
    return new Promise(resolve => {
      const a = { t0: performance.now(), dur, fn, resolve, done: false };
      // safety: finish even if animation frames don't run (hidden tab)
      a.timer = setTimeout(() => this._end(a), dur + 120);
      this.anims.push(a);
      this.render();
    });
  }
  _end(a) {
    if (a.done) return;
    a.done = true; clearTimeout(a.timer);
    a.fn(1);
    this.anims = this.anims.filter(x => x !== a);
    a.resolve();
    this.render();
  }
  // jump to the end of the running animation (including the final clean-up)
  finish() {
    for (const a of [...this.anims]) this._end(a);
    if (this.pendingPos) this.sync(this.pendingPos); else this.gen = (this.gen | 0) + 1;
  }

  render() {
    if (!this.raf) this.raf = requestAnimationFrame(t => this._frame(t));
    // fallback when animation frames don't run (hidden window): draw the final picture once
    clearTimeout(this._late);
    this._late = setTimeout(() => {
      if (performance.now() - (this.lastDraw || 0) > 150) { Object.assign(this.cam, this.view); this._draw(performance.now()); }
    }, 180);
  }
  _frame(t) {
    this.raf = 0;
    this._draw(t);
    const moving = Math.abs(this.cam.theta - this.view.theta) > 0.001 || Math.abs(this.cam.phi - this.view.phi) > 0.001 || Math.abs(this.cam.zoom - this.view.zoom) > 0.001;
    if (this.anims.length || moving) this.raf = requestAnimationFrame(tt => this._frame(tt));
  }
  _draw(t) {
    for (const a of [...this.anims]) {
      const k = Math.min(1, (t - a.t0) / a.dur);
      if (k >= 1) this._end(a); else a.fn(Math.max(0, k));
    }
    // ease the camera toward the wanted view
    const c = this.cam, v = this.view, f = 0.18;
    c.theta += (v.theta - c.theta) * f; c.phi += (v.phi - c.phi) * f; c.zoom += (v.zoom - c.zoom) * f;
    if (Math.abs(c.theta - v.theta) < 0.002) c.theta = v.theta;
    if (Math.abs(c.phi - v.phi) < 0.002) c.phi = v.phi;
    if (Math.abs(c.zoom - v.zoom) < 0.002) c.zoom = v.zoom;
    this._placeCamera();
    this.renderer.render(this.scene, this.camera);
    this.lastDraw = performance.now();
  }
  snapCamera() { Object.assign(this.cam, this.view); this._draw(performance.now()); }
}
