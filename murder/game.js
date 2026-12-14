// Polder Murder: het spel (schermen, invoer, klok, opslaan, geluid). De zaken komen uit engine.js (window.PolderMurderEngine).
// Alles blijft op dit apparaat (localStorage 'poldermurder.'): beste tijden, zaak van de dag, een zaak die je nog niet af hebt.
(function () {
  'use strict';
  var E = window.PolderMurderEngine;
  var L = window.PMLang;       // teksten in de gekozen taal (lang.js)
  var B = window.PMBoard || null; // top 10 van de dag (board.js)
  var $ = function (id) { return document.getElementById(id); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('poldermurder.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('poldermurder.' + k, JSON.stringify(v)); } catch (e) { /* privé-venster */ } },
    del: function (k) { try { localStorage.removeItem('poldermurder.' + k); } catch (e) { /* */ } },
  };
  // straftijd: hint nummer k kost k × 30 s, fout nummer k kost k × 15 s (denken loont, een gokje mag).
  // Geldt vanaf STEP_FROM (datum staat in board.js): voor dagzaken de datum van de zaak (zo rekent de server ook),
  // voor vrije zaken de dag van vandaag. Daarvoor: elke hint en fout 30 s.
  var HINT_STEP = 30000, MISS_STEP = 15000, OLD_PENALTY = 30000;
  var STEP_FROM = (window.PMBoard && window.PMBoard.STEP_FROM) || '2026-12-15';
  var DAILY_LEVEL = 'medium';
  var LETTER = { easy: 'e', medium: 'm', hard: 'h' };

  // ---------- dagen in Nederlandse tijd (zelfde als de andere spellen: nieuwe dag om 00:00 in Amsterdam) ----------
  var nlFmt = null;
  try { nlFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (e) { nlFmt = null; }
  function nlDay(t) {
    if (nlFmt) {
      try {
        var p = {};
        nlFmt.formatToParts(new Date(t)).forEach(function (x) { p[x.type] = x.value; });
        if (p.year && p.month && p.day) return p.year + '-' + p.month + '-' + p.day;
      } catch (e) { /* oude browser */ }
    }
    return new Date(t).toISOString().slice(0, 10);
  }
  function prevDay(s) { var p = s.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]) - 86400000).toISOString().slice(0, 10); }

  function fmtTime(ms) {
    var s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function nm(p) { return L.person(Z.cast[p]).name; }          // naam in de gekozen taal
  function Nm(p) { return cap(nm(p)); }                          // ... aan het begin van een zin
  function stars(k) { return '★★★'.slice(0, k) + '☆☆☆'.slice(0, 3 - k); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }

  // ---------- statistiek ----------
  function stats() {
    var s = store.get('stats', null);
    if (!s || typeof s !== 'object') s = {};
    if (typeof s.solved !== 'number') s.solved = 0;
    if (!s.best || typeof s.best !== 'object') s.best = {};
    if (!s.daily || typeof s.daily !== 'object') s.daily = {};
    return s;
  }
  function streak(s) {
    var day = nlDay(Date.now()), k = 0;
    if (!s.daily[day]) day = prevDay(day);   // vandaag nog niet gedaan: de reeks loopt nog tot gisteren
    while (s.daily[day]) { k++; day = prevDay(day); }
    return k;
  }

  // ---------- geluid ----------
  var audio = (function () {
    var ctx = null, muted = store.get('mute', false) === true;
    function unlock() {
      if (!ctx) { try { var C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); } catch (e) { ctx = null; } }
      if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* */ } }
    }
    function tone(f, d, type, vol, f2, delay) {
      if (muted || !ctx) return;
      try {
        var t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(f, t);
        if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + d + 0.03);
      } catch (e) { /* */ }
    }
    var S = {
      tap: function () { tone(660, 0.05, 'triangle', 0.06); },
      place: function () { tone(420, 0.1, 'triangle', 0.11, 640); },
      mark: function () { tone(300, 0.04, 'square', 0.035); },
      bad: function () { tone(190, 0.28, 'sawtooth', 0.06, 110); },
      hint: function () { tone(880, 0.1, 'sine', 0.08); tone(1320, 0.16, 'sine', 0.07, 0, 0.09); },
      win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.24, 'triangle', 0.1, 0, i * 0.11); }); },
    };
    return {
      unlock: unlock,
      play: function (n) { if (S[n]) S[n](); },
      muted: function () { return muted; },
      toggle: function () { muted = !muted; store.set('mute', muted); return muted; },
    };
  })();
  window.addEventListener('pointerdown', function () { audio.unlock(); }, { capture: true, passive: true });

  // ---------- melding onderin ----------
  var toastT = 0;
  function toast(msg, cls) {
    var t = $('toast');
    t.textContent = msg; t.className = cls || '';
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.className = 'hidden'; }, 2600);
  }

  // ---------- spelstaat ----------
  // spec: { daily, date, level, num, seed }   G: { pos[], marks[], done[], locked[], t, hints, mistakes, won }
  var Z = null, spec = null, G = null;
  var sel = -1;                // gekozen persoon (bak), -1 = niemand
  var runSince = 0;            // klokstand (clk()) toen dit stuk spelen begon; 0 = klok staat stil
  var runPerf = 0;             // performance.now() op dat moment (dagzaak: klok van het toestel verzetten helpt niet)
  var cells = [], trayBtns = [], clueEls = [];

  function freeSpec(level, num) {
    if (!num) num = 1000 + Math.floor(Math.random() * 99000);
    return { daily: false, level: level, num: num, seed: E.hash('case:' + level + ':' + num) };
  }
  function dailySpec(date) { return { daily: true, date: date, level: DAILY_LEVEL, seed: E.hash('daily:' + date) }; }
  function saveKey(s) { return s.daily ? 'save.daily' : 'save.free'; }
  function caseName(s) { return s.daily ? L.t('caseDay', { d: L.day(s.date) }) : L.t('caseNum', { n: s.num }); }

  // Zaak van de dag: de klok loopt door, ook in een venster, in het menu, in een andere app of met de pagina dicht
  // (anders kun je wegklikken en rustig puzzelen terwijl je tijd stilstaat). Alleen de eerste uitleg voor nieuwe spelers
  // telt niet mee. Daarom bij de dagzaak de echte klok (Date.now: loopt ook door als de telefoon slaapt).
  // Vrije zaken pauzeren zoals altijd.
  var intro = false;           // eerste uitleg staat open bij een nieuwe zaak: klok staat even stil
  function nonstop() { return !!(spec && spec.daily && G && !G.won); }
  function clk() { return spec && spec.daily ? Date.now() : performance.now(); }
  // dagzaak: de grootste van de twee klokken telt (echte tijd telt slapen mee, performance.now telt door als de klok terug wordt gezet)
  function since() {
    if (!runSince) return 0;
    if (!(spec && spec.daily)) return Math.max(0, performance.now() - runSince);
    return Math.max(0, Date.now() - runSince, performance.now() - runPerf);
  }
  function now() { return G ? G.t + since() : 0; }
  function startClock() { if (G && !G.won && !runSince) { runSince = clk(); runPerf = performance.now(); } }
  function stopClock() { if (runSince) { G.t += since(); runSince = 0; } }
  function save() {
    if (!G || !spec) return;
    var t = G.t;
    G.t = now();
    G.at = Date.now(); G.run = !!runSince;   // bij de dagzaak telt de tijd tot je terugkomt ook mee
    store.set(saveKey(spec), { spec: spec, G: G });
    G.t = t;
  }
  // bewaarde dagzaak: hoe lang hij al dicht was terwijl de klok liep
  function awayMs(g, s) {
    return s && s.daily && g && g.run && typeof g.at === 'number' ? Math.max(0, Math.min(30 * 3600000, Date.now() - g.at)) : 0;
  }

  function hideToast() { clearTimeout(toastT); $('toast').className = 'hidden'; }

  function begin(s, saved) {
    hideToast();
    var z = E.generate(s.level, s.seed);
    if (!z) { toast(L.t('tFail'), 'bad'); return; }
    Z = z; spec = s; sel = -1; runSince = 0; intro = false;
    var N = Z.n * Z.n;
    if (saved && saved.pos && saved.pos.length === Z.n && saved.marks && saved.marks.length === N) {
      G = saved;
      G.t += awayMs(G, s);   // dagzaak: de klok liep door terwijl je weg was
    } else {
      G = { pos: [], marks: [], done: [], locked: [], t: 0, hints: 0, mistakes: 0, won: false };
      for (var i = 0; i < Z.n; i++) { G.pos.push(-1); G.locked.push(false); }
      for (i = 0; i < N; i++) G.marks.push(0);
      if (B) B.played();
    }
    if (!G.done || G.done.length !== Z.clues.length) G.done = Z.clues.map(function () { return false; });
    build();
    showPlay();
    save();
    needToken();
    if (!stats().rules) { intro = !saved; openOverlay('rules'); }
    else if (s.daily && !saved) toast(L.t('tDaily'));
  }

  // dagzaak: token van de server bij de start (voor de top 10). Komt het pas als je al naar het menu ging, dan bij de bewaarde zaak.
  function needToken() {
    if (!B || !spec || !spec.daily || !G || G.won || G.lbTok) return;
    if (stats().daily[spec.date]) return;   // vandaag al opgelost: deze keer telt niet voor de top 10
    var g = G, date = spec.date;
    B.caseStart(function (tok) {
      // dezelfde dagzaak (ook als je intussen naar het menu ging en verder speelt): bij de zaak in het geheugen
      if (spec && spec.daily && spec.date === date && G && !G.won) { if (!G.lbTok) { G.lbTok = tok; save(); } return; }
      if (G === g) return;
      var ds = store.get('save.daily', null);
      if (ds && ds.spec && ds.spec.date === date && ds.G && !ds.G.won && !ds.G.lbTok) { ds.G.lbTok = tok; store.set('save.daily', ds); }
    });
  }

  // ---------- bord opbouwen ----------
  function build() {
    var n = Z.n, N = n * n, board = $('board');
    document.documentElement.style.setProperty('--n', n);
    board.textContent = '';
    cells = [];
    // stroken: stukjes van een kamer naast elkaar in één rij (in leesvolgorde); het label komt in de bovenste strook
    // waar de naam past (zie placeLabel), eerst gewoon in de eerste
    var runs = {}, labelled = {};
    for (var c0 = 0; c0 < N; c0++) {
      var rm = Z.rooms[c0], k0 = c0 % n;
      if (k0 > 0 && Z.rooms[c0 - 1] === rm) continue;
      var len = 1;
      while (k0 + len < n && Z.rooms[c0 + len] === rm) len++;
      (runs[rm] = runs[rm] || []).push({ c: c0, len: len });
    }
    for (var c = 0; c < N; c++) {
      var r = (c / n) | 0, k = c % n, room = Z.rooms[c];
      var b = el('button', 'cell');
      b.setAttribute('role', 'gridcell');
      b.style.setProperty('--rc', Z.roomColors[room]);
      // dikke rand tussen twee kamers, dun binnen een kamer
      var sides = [r > 0 ? c - n : -1, k < n - 1 ? c + 1 : -1, r < n - 1 ? c + n : -1, k > 0 ? c - 1 : -1];
      b.style.borderWidth = sides.map(function (d) { return d < 0 ? '0' : Z.rooms[d] !== room ? '2px' : '0.5px'; }).join(' ');
      b.style.borderColor = sides.map(function (d) { return d >= 0 && Z.rooms[d] !== room ? '#04070a' : 'rgba(0,0,0,.3)'; }).join(' ');
      if (!labelled[room]) {
        // het label mag over de volgende vakjes van dezelfde kamer heen lopen (lange namen, bv. Duits)
        labelled[room] = 1;
        var rl = el('span', 'rl', L.room(Z.roomNames[room]).label);
        rl._runs = runs[room];
        setRun(rl, runs[room][0]);
        b.appendChild(rl);
      }
      var th = Z.things[c];
      if (th) { b.appendChild(el('span', 'th', E.THINGS[th].icon)); b.classList.add(E.THINGS[th].block ? 'blk' : 'std'); }
      var x = el('span', 'x hidden', '✕'), tk = el('span', 'tk hidden');
      b.appendChild(x); b.appendChild(tk);
      b.addEventListener('click', onCell.bind(null, c));
      board.appendChild(b);
      cells.push({ b: b, x: x, tk: tk, label: L.t('cellLabel', { room: L.room(Z.roomNames[room]).name, r: r + 1, c: k + 1 }) + (th ? ', ' + L.thing(th).name : '') });
    }
    // bak met mensen
    var tray = $('tray');
    tray.textContent = '';
    trayBtns = Z.cast.map(function (who, p) {
      var b = el('button', 'pp' + (who.victim ? ' vic' : ''));
      b.title = Nm(p) + (who.victim ? L.t('theVictim') : '');
      b.setAttribute('aria-label', b.title);
      b.appendChild(el('span', 'em', who.icon));
      b.appendChild(el('span', 'nm', L.person(who).short));
      var lk = el('span', 'lk hidden', '🔒');
      b.appendChild(lk);
      b.addEventListener('click', onTray.bind(null, p));
      tray.appendChild(b);
      return { b: b, lk: lk };
    });
    // aanwijzingen
    $('ruleLine').textContent = L.t('victimLine', { v: nm(0) });
    var list = $('clues');
    list.textContent = '';
    clueEls = Z.clues.map(function (cl, i) {
      var li = el('li');
      var who = [cl.p];
      if (cl.q !== undefined) who.push(cl.q);
      li.dataset.who = who.join(',');
      L.clue(cl, Z.roomNames).forEach(function (s, j) {
        if (typeof s === 'string') li.appendChild(document.createTextNode(s));
        else if (s.person !== undefined) {
          var pz = Z.cast[s.person];
          li.appendChild(el('span', 'who' + (pz.victim ? ' vic' : ''), pz.icon + ' ' + (j === 0 ? Nm(s.person) : nm(s.person))));
        } else if (s.room !== undefined) {
          var rm = el('span', 'rm', L.room(Z.roomNames[s.room]).name);
          rm.style.background = Z.roomColors[s.room];
          li.appendChild(rm);
        } else if (s.thing) li.appendChild(el('span', 'thg', E.THINGS[s.thing].icon + ' ' + L.thing(s.thing).name));
      });
      li.addEventListener('click', function () { G.done[i] = !G.done[i]; audio.play('mark'); save(); render(); });
      list.appendChild(li);
      return li;
    });
    $('caseName').textContent = caseName(spec);
    $('caseSub').textContent = L.level(spec.level) + ' · ' + Z.n + ' × ' + Z.n + (spec.daily ? ' · ' + L.t('same') : '');
    $('cluesBox').scrollTop = 0;
    fit();
  }

  // kamernamen op het bord laten passen (alleen als het bord zichtbaar is)
  function fitLabels() {
    if ($('play').classList.contains('hidden')) return;
    var ls = document.querySelectorAll('#board .rl');
    for (var i = 0; i < ls.length; i++) placeLabel(ls[i]);
  }
  // label in een strook zetten: over alle vakjes van die strook, op één regel of (two) op twee regels
  function setRun(e, run, two) {
    if (cells && cells[run.c] && e.parentNode !== cells[run.c].b) cells[run.c].b.appendChild(e);
    e.style.right = run.len > 1 ? 'calc(' + (-(run.len - 1) * 100) + '% + 2px)' : '';
    e.classList.toggle('two', !!two);
    e.style.fontSize = '';
  }
  function fits(e) { return e.scrollWidth <= e.clientWidth + 0.5; }
  // kleiner tot het past (niet kleiner dan 6,5 px); geeft de lettergrootte terug
  function shrinkLabel(e) {
    var fs = parseFloat(getComputedStyle(e).fontSize), guard = 0;
    while (!fits(e) && fs > 6.5 && guard++ < 14) { fs -= 0.5; e.style.fontSize = fs + 'px'; }
    return fits(e) ? fs : 0;
  }
  // 1) de bovenste strook waar de naam op gewone grootte past; 2) anders de breedste strook, met kleinere letters
  // of, als de naam een afbreekpunt heeft en dat groter blijft, op twee regels (bv. SCHWEINE-STALL)
  function placeLabel(e) {
    var runs = e._runs, best = 0, i;
    if (!runs) return;
    for (i = 0; i < runs.length; i++) {
      setRun(e, runs[i]);
      if (fits(e)) return;
      if (runs[i].len > runs[best].len) best = i;
    }
    setRun(e, runs[best]);
    var full = parseFloat(getComputedStyle(e).fontSize), one = shrinkLabel(e);
    if (one >= full * 0.85 || e.textContent.indexOf('\u00AD') < 0) return;
    setRun(e, runs[best], true);
    var two = shrinkLabel(e);
    if (two > one) return;
    setRun(e, runs[best]);
    shrinkLabel(e);
  }

  function personAt(c) { for (var p = 0; p < Z.n; p++) if (G.pos[p] === c) return p; return -1; }
  function allPlaced() { for (var p = 0; p < Z.n; p++) if (G.pos[p] < 0) return false; return true; }
  // mensen die een rij of kolom delen met iemand anders
  function clashes() {
    var n = Z.n, out = [];
    for (var p = 0; p < n; p++) {
      out.push(false);
      if (G.pos[p] < 0) continue;
      for (var q = 0; q < n; q++) {
        if (q === p || G.pos[q] < 0) continue;
        if (((G.pos[p] / n) | 0) === ((G.pos[q] / n) | 0) || G.pos[p] % n === G.pos[q] % n) { out[p] = true; break; }
      }
    }
    return out;
  }

  // ---------- tekenen ----------
  function render() {
    if (!Z) return;
    var n = Z.n, N = n * n, c, p;
    var rowT = [], colT = [], clash = clashes();
    for (p = 0; p < n; p++) if (G.pos[p] >= 0) { rowT[(G.pos[p] / n) | 0] = true; colT[G.pos[p] % n] = true; }
    var crimeRoom = G.won ? Z.rooms[Z.sol[0]] : -1;
    for (c = 0; c < N; c++) {
      var C = cells[c], who = personAt(c), r = (c / n) | 0, k = c % n;
      C.b.classList.toggle('occ', who >= 0);
      C.b.classList.toggle('shade', !!(who < 0 && !Z.blocked[c] && !G.won && (rowT[r] || colT[k])));   // !!: toggle met undefined wisselt om
      C.b.classList.toggle('crime', G.won && Z.rooms[c] === crimeRoom);
      C.x.classList.toggle('hidden', !(G.marks[c] && who < 0 && !G.won));
      if (who >= 0) {
        var pz = Z.cast[who];
        C.tk.textContent = pz.icon;
        C.tk.className = 'tk' + (pz.victim ? ' vic' : '') + (G.locked[who] ? ' lock' : '') + (clash[who] ? ' clash' : '') + (G.won && who === Z.murderer ? ' culprit' : '');
        C.b.setAttribute('aria-label', C.label + ': ' + nm(who));
      } else {
        C.tk.className = 'tk hidden';
        C.b.setAttribute('aria-label', C.label + (G.marks[c] ? ': ' + L.t('marked') : ''));
      }
    }
    for (p = 0; p < n; p++) {
      var T = trayBtns[p];
      T.b.classList.toggle('placed', G.pos[p] >= 0);
      T.b.classList.toggle('sel', sel === p);
      T.b.classList.toggle('clash', clash[p]);
      T.lk.classList.toggle('hidden', !G.locked[p]);
    }
    clueEls.forEach(function (li, i) {
      li.classList.toggle('done', !!G.done[i]);
      li.classList.toggle('hot', sel >= 0 && li.dataset.who.split(',').indexOf(String(sel)) >= 0);
    });
    var acc = $('accuseBtn'), accTxt = L.t(G.won ? 'closed' : 'accuse');
    acc.disabled = G.won ? false : !allPlaced();
    if (acc.textContent !== accTxt) { acc.textContent = accTxt; fitAccuse(); }
    $('hintBtn').disabled = G.won;
    var hb = $('hintBtn');             // prijs van de volgende hint klein eronder (zo blijft de knop smal)
    hb.textContent = L.t('hint');      // geen prijs als er niets meer te hinten valt (dan kost het ook niets)
    if (!G.won && hintPick() >= 0) hb.appendChild(el('small', '', '+' + cost('hint') / 1000 + ' s'));
    $('clearBtn').disabled = G.won;
    tick();
  }
  function tick() { if (G) $('timer').textContent = fmtTime(now()); }

  // ---------- invoer ----------
  function onTray(p) {
    if (!G || G.won) return;
    if (G.locked[p]) { toast(L.t('tLocked', { p: Nm(p) })); return; }
    sel = sel === p ? -1 : p;
    audio.play('tap');
    render();
    showClues();
  }
  // de eerste aanwijzing over de gekozen persoon in beeld schuiven (kleine telefoon: de lijst is kort)
  function showClues() {
    if (sel < 0) return;
    var box = $('cluesBox'), li = box.querySelector('li.hot');
    if (!li) return;
    var b = box.getBoundingClientRect(), r = li.getBoundingClientRect();
    if (r.top >= b.top && r.bottom <= b.bottom) return;
    var y = box.scrollTop + r.top - b.top - 6;
    if (box.scrollTo) box.scrollTo({ top: y, behavior: 'smooth' }); else box.scrollTop = y;
  }
  function onCell(c) {
    if (!G || G.won) return;
    if (Z.blocked[c]) { toast(L.t('tBlocked', { the: L.thing(Z.things[c]).the }), 'bad'); audio.play('bad'); return; }
    var occ = personAt(c), placed = false;
    if (sel >= 0) {
      if (occ === sel) { G.pos[sel] = -1; sel = -1; audio.play('tap'); }
      else if (occ >= 0 && G.locked[occ]) { toast(L.t('tSpot')); return; }
      else {
        if (occ >= 0) G.pos[occ] = -1;        // die gaat terug in de bak
        G.pos[sel] = c; G.marks[c] = 0; sel = -1;
        audio.play('place');
        placed = true;
      }
    } else if (occ >= 0) {
      if (G.locked[occ]) { toast(L.t('tLocked', { p: Nm(occ) })); return; }
      G.pos[occ] = -1; sel = occ;             // oppakken
      audio.play('tap');
      setTimeout(showClues, 0);
    } else {
      G.marks[c] = G.marks[c] ? 0 : 1;
      audio.play('mark');
    }
    save(); render();
    if (placed && allPlaced() && !clashes().some(Boolean)) toast(L.t('tAll'));
  }

  // wat de volgende hint of fout kost (ms)
  function cost(kind) {
    if ((spec.daily ? spec.date : nlDay(Date.now())) < STEP_FROM) return OLD_PENALTY;
    return kind === 'hint' ? HINT_STEP * (G.hints + 1) : MISS_STEP * (G.mistakes + 1);
  }
  function penalty(kind) {
    var ms = cost(kind);
    G.t += ms;
    if (kind === 'hint') G.hints++; else G.mistakes++;
    return ms / 1000;
  }

  // wie de volgende hint op zijn plek zet: eerst iemand die verkeerd staat, anders iemand die nog in de bak zit; -1 = niets te hinten
  function hintPick() {
    var n = Z.n, p;
    for (p = 0; p < n; p++) if (!G.locked[p] && G.pos[p] >= 0 && G.pos[p] !== Z.sol[p]) return p;
    for (p = 0; p < n; p++) if (!G.locked[p] && G.pos[p] < 0) return p;
    return -1;
  }
  function hint() {
    if (!G || G.won) return;
    var pick = hintPick();
    if (pick < 0) { toast(L.t('tRight'), 'good'); return; }
    var spot = Z.sol[pick], occ = personAt(spot);
    if (occ >= 0) G.pos[occ] = -1;
    G.pos[pick] = spot; G.locked[pick] = true; G.marks[spot] = 0; sel = -1;
    var s = penalty('hint');
    audio.play('hint');
    toast(L.t('tHint', { p: Nm(pick), s: s }));
    save(); render();
  }

  var clearArmed = 0;
  function clearBoard() {
    if (!G || G.won) return;
    if (Date.now() - clearArmed > 2500) { clearArmed = Date.now(); toast(L.t('tClear')); return; }
    clearArmed = 0;
    for (var p = 0; p < Z.n; p++) if (!G.locked[p]) G.pos[p] = -1;
    for (var c = 0; c < G.marks.length; c++) G.marks[c] = 0;
    sel = -1;
    audio.play('tap');
    save(); render();
  }

  // ---------- beschuldigen ----------
  function openAccuse() {
    if (!G) return;
    if (G.won) { openOverlay('win'); return; }
    if (!allPlaced()) return;
    if (clashes().some(Boolean)) { toast(L.t('tClash'), 'bad'); audio.play('bad'); return; }
    $('accuseSub').textContent = L.t('accSub', { v: nm(0) });
    var box = $('suspects');
    box.textContent = '';
    Z.cast.forEach(function (who, p) {
      if (who.victim) return;
      var b = el('button');
      b.appendChild(el('span', 'em', who.icon));
      b.appendChild(el('span', '', Nm(p)));
      b.addEventListener('click', function () { accuse(p); });
      box.appendChild(b);
    });
    openOverlay('accuse');
  }
  function accuse(p) {
    closeOverlay('accuse');
    var wrong = E.wrongCount(Z, G.pos);
    if (wrong > 0) {
      toast(L.t('tWrong', { n: wrong, s: penalty('mistake') }), 'bad');
    } else if (p !== Z.murderer) {
      toast(L.t('tNotHim', { p: nm(p), s: penalty('mistake') }), 'bad');
    } else { win(); return; }
    audio.play('bad');
    var board = $('board');
    board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake');
    save(); render();
  }

  var lastWin = null;
  function win() {
    stopClock();
    G.won = true; sel = -1;
    var t = G.t, s = stats(), slips = G.hints + G.mistakes;
    var nstars = slips === 0 ? 3 : slips === 1 ? 2 : 1;
    var old = s.best[spec.level], isBest = typeof old !== 'number' || t < old;
    var firstDaily = spec.daily && !s.daily[spec.date];   // alleen de eerste oplossing van de dag gaat naar de top 10
    if (isBest) s.best[spec.level] = Math.round(t);
    s.solved++;
    if (spec.daily && !s.daily[spec.date]) {
      s.daily[spec.date] = { t: Math.round(t), stars: nstars };
      var days = Object.keys(s.daily).sort();
      while (days.length > 400) delete s.daily[days.shift()];
    }
    store.set('stats', s);
    store.del(saveKey(spec));
    if (B && spec.daily) B.solved(firstDaily ? { day: spec.date, secs: Math.floor(t / 1000), hints: G.hints, mistakes: G.mistakes, tok: G.lbTok || null } : null);
    lastWin = { t: t, stars: nstars, old: old, isBest: isBest };
    hideToast();
    audio.play('win');
    render();
    fillWin();
    $('shareBox').classList.add('hidden');
    setTimeout(function () { if (G && G.won && $('play').classList.contains('hidden') === false) openOverlay('win'); }, 700);
  }

  function fillWin() {
    if (!lastWin || !Z) return;
    var W = lastWin, m = Z.cast[Z.murderer], R = L.room(Z.roomNames[Z.rooms[Z.sol[0]]]);
    var rv = $('winReveal');
    rv.textContent = '';
    rv.appendChild(el('span', 'big-em', m.icon));
    rv.appendChild(el('b', '', L.t('didIt', { p: Nm(Z.murderer) })));
    rv.appendChild(el('br'));
    rv.appendChild(document.createTextNode(L.t('aloneWith', { v: nm(0), where: R.pre + R.name })));
    $('winStars').textContent = stars(W.stars);
    $('winTime').textContent = fmtTime(W.t);
    $('winHints').textContent = G.hints;
    $('winMistakes').textContent = G.mistakes;
    $('winNew').classList.toggle('hidden', !(W.isBest && typeof W.old === 'number'));
    $('winBest').textContent = typeof W.old === 'number' && !W.isBest ? L.t('yourBest', { level: L.level(spec.level), t: fmtTime(W.old) }) : '';
    $('nextBtn').textContent = L.t(spec.daily ? 'nextFree' : 'next');
    if (B) B.drawWin(spec.daily);
  }

  function shareText() {
    var url = location.origin + location.pathname;
    var v = { t: fmtTime(lastWin ? lastWin.t : now()), stars: stars(lastWin ? lastWin.stars : 1), url: url };
    if (spec.daily) { v.d = L.day(spec.date); return L.t('shareDay', v); }
    v.n = spec.num; v.level = L.level(spec.level); v.url = url + '?case=' + LETTER[spec.level] + spec.num;
    return L.t('shareFree', v);
  }
  function share() {
    var text = shareText();
    function box() { var b = $('shareBox'); b.value = text; b.classList.remove('hidden'); b.focus(); b.select(); }
    function copy() {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast(L.t('tCopied'), 'good'); }, box);
      else box();
    }
    // delen mag niet overal (sommige pc-browsers): dan kopiëren; zelf geannuleerd: niets doen
    if (navigator.share) { navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(); }); return; }
    copy();
  }

  // ---------- vensters en schermen ----------
  var open = {};
  // spelregels, met de regel over hints en fouten pas vanaf de dag van de wissel
  function drawRules() {
    var ol = document.querySelector('#rules ol');
    if (ol) ol.innerHTML = L.t('rules') + (nlDay(Date.now()) >= STEP_FROM ? L.t('rulesHint') : '') + L.t('rulesDaily');
  }
  function openOverlay(id) {
    if (id === 'rules') drawRules();
    $(id).classList.remove('hidden'); open[id] = true;
    if (!nonstop() || intro) stopClock();   // dagzaak: de klok loopt door (behalve bij de eerste uitleg)
    var f = $(id).querySelector('.big, button');
    if (f) try { f.focus({ preventScroll: true }); } catch (e) { /* */ }
  }
  function closeOverlay(id) {
    $(id).classList.add('hidden'); delete open[id];
    if (id === 'rules') intro = false;
    if (!Object.keys(open).length && !$('play').classList.contains('hidden') && !document.hidden) startClock();
  }
  function showPlay() {
    $('menu').classList.add('hidden');
    $('play').classList.remove('hidden');
    render();
    fit();
    startClock();
  }
  function showMenu() {
    hideToast();
    if (G && !G.won) { save(); if (!nonstop()) stopClock(); }   // dagzaak: klok loopt in het menu door (en blijft zo bewaard)
    ['rules', 'accuse', 'win'].forEach(function (id) { $(id).classList.add('hidden'); delete open[id]; });
    $('play').classList.add('hidden');
    $('menu').classList.remove('hidden');
    if (/[?&]case=/.test(location.search) && history.replaceState) history.replaceState(null, '', location.pathname);
    drawMenu();
  }

  function drawMenu() {
    var s = stats(), today = nlDay(Date.now());
    var free = store.get('save.free', null);
    var canCont = free && free.spec && free.G && !free.G.won;
    $('contBtn').classList.toggle('hidden', !canCont);
    if (canCont) $('contSub').textContent = E.LEVELS[free.spec.level] ? L.level(free.spec.level) + ' · ' + caseName(free.spec) + ' · ' + fmtTime(free.G.t) : '';
    var d = s.daily[today], dsave = store.get('save.daily', null);
    var sub = L.t('dailySub', { level: L.level(DAILY_LEVEL) });
    if (d) sub = L.t('dailyDone', { t: fmtTime(d.t), stars: stars(d.stars) });
    else if (dsave && dsave.spec && dsave.spec.date === today && dsave.G && !dsave.G.won) sub = L.t('dailyBusy', { t: fmtTime(dsave.G.t + awayMs(dsave.G, dsave.spec)) });
    $('dailySub').textContent = sub;
    ['easy', 'medium', 'hard'].forEach(function (lv) {
      var b = s.best[lv];
      $('best-' + lv).textContent = typeof b === 'number' ? L.t('best', { t: fmtTime(b) }) : '';
      document.querySelector('.levels button[data-level="' + lv + '"] .lv').textContent = L.level(lv);
    });
    $('newHint').classList.toggle('hidden', s.solved > 0);
    var st = streak(s);
    $('statsLine').textContent = s.solved ? L.t('statsSolved', { n: s.solved }) + (st ? L.t('statsStreak', { n: st }) : '') : '';
    if (B) B.drawMenu();
  }

  // ---------- schermmaat ----------
  function fit() {
    var w = window.innerWidth, h = window.innerHeight, play = $('play');
    var wide = w > h * 1.15 && w >= 620;
    play.classList.toggle('wide', wide);
    var size;
    if (wide) size = Math.min(h - 76, w * 0.56, 640);
    else size = Math.min(w - 22, h - 356, 500);
    size = Math.max(200, Math.floor(size));
    document.documentElement.style.setProperty('--bs', size + 'px');
    fitLabels();
    fitAccuse();
  }
  // "Wie was het?" / "Wer war's?" op één regel: past het (heel smalle telefoon) niet, dan iets kleinere letters
  function fitAccuse() {
    var a = $('accuseBtn');
    a.style.fontSize = '';
    if ($('play').classList.contains('hidden')) return;
    var fs = parseFloat(getComputedStyle(a).fontSize), guard = 0;
    while (a.scrollWidth > a.clientWidth + 0.5 && fs > 13 && guard++ < 12) { fs -= 0.5; a.style.fontSize = fs + 'px'; }
  }
  window.addEventListener('resize', fit);

  // ---------- knoppen ----------
  $('dailyBtn').addEventListener('click', function () {
    var today = nlDay(Date.now()), ds = store.get('save.daily', null);
    if (ds && ds.spec && ds.spec.date === today && ds.G && !ds.G.won) begin(ds.spec, ds.G);
    else begin(dailySpec(today));
  });
  $('contBtn').addEventListener('click', function () {
    var f = store.get('save.free', null);
    if (f && f.spec && f.G) begin(f.spec, f.G);
  });
  Array.prototype.forEach.call(document.querySelectorAll('.levels button'), function (b) {
    b.addEventListener('click', function () { begin(freeSpec(b.getAttribute('data-level'))); });
  });
  $('rulesBtn').addEventListener('click', function () { openOverlay('rules'); });
  $('helpBtn').addEventListener('click', function () { openOverlay('rules'); });
  $('rulesOk').addEventListener('click', function () {
    var s = stats();
    if (!s.rules) { s.rules = true; store.set('stats', s); }
    closeOverlay('rules');
  });
  $('menuBtn').addEventListener('click', showMenu);
  $('muteBtn').addEventListener('click', function () { $('muteBtn').textContent = audio.toggle() ? '🔇' : '🔊'; });
  $('muteBtn').textContent = audio.muted() ? '🔇' : '🔊';
  $('hintBtn').addEventListener('click', hint);
  $('clearBtn').addEventListener('click', clearBoard);
  $('accuseBtn').addEventListener('click', openAccuse);
  $('accuseBack').addEventListener('click', function () { closeOverlay('accuse'); });
  $('nextBtn').addEventListener('click', function () { closeOverlay('win'); begin(freeSpec(spec.daily ? 'medium' : spec.level)); });
  $('lookBtn').addEventListener('click', function () { closeOverlay('win'); });
  $('winMenuBtn').addEventListener('click', showMenu);
  $('shareBtn').addEventListener('click', share);
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (open.accuse) closeOverlay('accuse');
    else if (open.rules) $('rulesOk').click();
    else if (open.win) closeOverlay('win');
    else if (sel >= 0) { sel = -1; render(); }
  });

  // klok: pauze als de pagina weg is; af en toe opslaan
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (G && !G.won) { if (!nonstop()) stopClock(); save(); } }
    else if (G && !$('play').classList.contains('hidden') && !Object.keys(open).length) startClock();
  });
  window.addEventListener('pagehide', function () { if (G && !G.won) save(); });
  var saveTick = 0;
  setInterval(function () {
    if (!runSince) return;
    tick();
    if (nonstop() && spec.date === nlDay(Date.now()) && !$('menu').classList.contains('hidden')) $('dailySub').textContent = L.t('dailyBusy', { t: fmtTime(now()) });
    if (++saveTick % 20 === 0) { save(); needToken(); }
  }, 250);

  // ---------- taal ----------
  Array.prototype.forEach.call(document.querySelectorAll('[data-lang]'), function (b) {
    b.addEventListener('click', function () { audio.play('tap'); L.set(b.getAttribute('data-lang')); });
  });
  L.onChange(function () {
    drawRules();
    drawMenu();
    if (Z && G) { build(); render(); fitLabels(); if (G.won) fillWin(); }
    if (open.accuse) openAccuse();
  });
  L.apply();
  drawRules();

  // ---------- start ----------
  // ?case=h4821: een zaak die een vriend deelde
  var m = /[?&]case=([emh])(\d{1,6})\b/.exec(location.search);
  if (m) {
    var lv = m[1] === 'e' ? 'easy' : m[1] === 'h' ? 'hard' : 'medium';
    var f = store.get('save.free', null);
    if (f && f.spec && !f.spec.daily && f.spec.level === lv && f.spec.num === +m[2] && f.G && !f.G.won) begin(f.spec, f.G);
    else begin(freeSpec(lv, +m[2]));
  } else drawMenu();
  fit();

  // voor tests, alleen lokaal (de zaak is geen geheim, maar maak valsspelen voor de top 10 niet te makkelijk)
  if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) window.__pm = { zaak: function () { return Z; }, state: function () { return G; } };
})();
