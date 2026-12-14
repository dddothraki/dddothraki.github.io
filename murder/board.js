// Polder Murder: top 10 van de zaak van de dag (window.PMBoard). Zelfde server als de andere DDD-spellen.
// Naam, naamcode en apparaat-id zijn gedeeld met Polder Dash, Ditch Jumper en Stampede (sleutels 'polderdash.');
// eigen gegevens onder 'poldermurder.lb.' (pending = opgeloste dagzaak die nog naar de server moet, last = laatste plek).
// Alleen de eerste oplossing van de dag gaat naar de server, met het token van de start van de zaak.
// Het spel (game.js) roept PMBoard.played, .caseStart, .solved, .drawWin en .drawMenu aan.
// Kent de server Polder Murder nog niet (oude versie), dan blijft alles van de top 10 verborgen.
(function () {
  'use strict';
  var API = 'https://polder-dash-scores.dddgames.workers.dev';
  // lokaal testen met een eigen server: localStorage 'ddd.devapi' (alleen op 127.0.0.1 / localhost)
  try { if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) && localStorage.getItem('ddd.devapi')) API = localStorage.getItem('ddd.devapi'); } catch (e) { /* */ }
  var GAME = 'murder';
  // vanaf deze dag: oplopende straftijd (hint k = k x 30 s, fout k = k x 15 s), daarvoor 30 s per hint en fout.
  // RULE gaat mee met elke inzending: zonder rekent de server een oud spel (tabblad van voor de wissel) om.
  var STEP_FROM = '2026-12-15', RULE = 2;
  try { if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) && localStorage.getItem('pm.stepfrom')) STEP_FROM = localStorage.getItem('pm.stepfrom'); } catch (e) { /* */ }
  var L = window.PMLang;
  var $ = function (id) { return document.getElementById(id); };
  function mk(prefix) {
    return {
      get: function (k, d) { try { var v = localStorage.getItem(prefix + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
      set: function (k, v) { try { localStorage.setItem(prefix + k, JSON.stringify(v)); } catch (e) { /* privé-venster */ } },
      del: function (k) { try { localStorage.removeItem(prefix + k); } catch (e) { /* */ } },
    };
  }
  var shared = mk('polderdash.');   // name, key, keys, claimed, id
  var own = mk('poldermurder.lb.'); // pending, last

  // ---------- dagen in Nederlandse tijd (zoals de server) ----------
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
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }

  function req(path, body) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 8000) : 0;
    var opt = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    if (ctl) opt.signal = ctl.signal;
    return fetch(API + path, opt).then(function (r) {
      clearTimeout(timer);
      return r.json().catch(function () { return {}; }).then(function (j) { j.status = r.status; return j; });
    }, function (e) { clearTimeout(timer); throw e; });
  }

  // ---------- kent de server Polder Murder al? ----------
  var live = null, liveP = null, firstTop = null;
  function checkLive() {
    liveP = req('/top?game=' + GAME + meQ()).then(function (j) {
      // oude server: antwoordt met een ander spel. Foutpagina of storing: nog onbekend, later opnieuw.
      if (j.game === GAME && Array.isArray(j.rows)) live = true;
      else if (typeof j.game === 'string') live = false;
      if (live) firstTop = { j: j, at: Date.now() };
      liveP = null;
      drawMenu();
      return live === true;
    }, function () { liveP = null; return false; }); // geen internet: later opnieuw
    return liveP;
  }
  function whenLive() { return live !== null ? Promise.resolve(live) : liveP || checkLive(); }

  // ---------- naam en naamcode (gedeeld met de andere spellen) ----------
  var KEY_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function cleanKey(k) { var c = String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-HJ-NP-Z2-9]{8}$/.test(c) ? c : null; }
  function myKey() {
    var k = cleanKey(shared.get('key', ''));
    if (!k) {
      var r = new Uint8Array(8);
      try { crypto.getRandomValues(r); } catch (e) { for (var j = 0; j < 8; j++) r[j] = Math.random() * 256; }
      k = '';
      for (var i = 0; i < 8; i++) k += KEY_ABC[r[i] % 32];
      shared.set('key', k);
    }
    return k;
  }
  function keyFor(name) {
    var keys = shared.get('keys', {});
    var k = keys && typeof keys === 'object' ? cleanKey(keys[String(name || '').toLowerCase()]) : null;
    return k || myKey();
  }
  function rememberKey(name, key) {
    var keys = shared.get('keys', {});
    if (!keys || typeof keys !== 'object') keys = {};
    keys[String(name).toLowerCase()] = key;
    shared.set('keys', keys);
  }
  function fmtKey(k) { return k.slice(0, 4) + '-' + k.slice(4); }
  function myName() { var n = shared.get('name', ''); return typeof n === 'string' ? n : ''; }
  // naam die echt van dit apparaat is (met naamcode geclaimd); alleen die krijgt een eigen regel in de lijst
  function sureName() { return shared.get('claimed', false) === true ? myName() : ''; }
  function meQ() { var n = sureName(); return n ? '&me=' + encodeURIComponent(n) : ''; }

  // ---------- opgeloste dagzaak die nog naar de server moet ----------
  // ook in het geheugen, voor als localStorage vol of geblokkeerd is
  var memPending = null;
  function pending() {
    var p = own.get('pending', null) || memPending;
    if (!p || typeof p !== 'object' || typeof p.day !== 'string' || typeof p.tok !== 'string') return null;
    var today = nlDay(Date.now());
    if (p.day !== today && p.day !== prevDay(today)) { dropPending(); return null; } // te oud: telt niet meer
    return p;
  }
  function setPending(p) { memPending = p; own.set('pending', p); }
  function dropPending() { memPending = null; own.del('pending'); }
  function lastRank() { var l = own.get('last', null); return l && l.day === nlDay(Date.now()) && l.rank > 0 ? l.rank : 0; }

  // wat het eindscherm laat zien: null (niets), of {k: send|rank|old|join|first|offline|slow|cant|late, r, n}
  var winState = null;
  var sending = false, queued = null, lastTry = 0;
  // het formulier (in het top 10-venster)
  var F = { open: false, code: false, msg: '', cls: '' };

  function post(name, code) {
    var p = pending();
    name = String(name || '').trim();
    if (!name) { if (p) winState = { k: 'join' }; drawWin(); return; }
    var key = code ? cleanKey(code) : keyFor(name);
    if (code && !key) { formMsg(L.t('lbBadCode'), 'bad'); return; }
    if (sending) { queued = { name: name, code: code }; return; }
    sending = true;
    lastTry = Date.now();
    if (p) { winState = { k: 'send' }; drawWin(); }
    setBusy(true);
    whenLive().then(function (ok) {
      if (!ok) { done(); if (live !== false && p) { winState = { k: 'offline' }; drawWin(); formMsg(L.t('lbOffline'), 'bad'); } return null; }
      var body = p ? { name: name, key: key, day: p.day, token: p.tok, secs: p.secs, hints: p.hints, mistakes: p.mistakes, rule: RULE } : { game: GAME, name: name, key: key };
      return req(p ? '/murder' : '/claim', body).then(function (j) { done(); handle(j, p, key, code); }, function () {
        done();
        if (p) { winState = { k: 'offline' }; drawWin(); }
        formMsg(L.t(p ? 'lbOffline' : 'lbErr'), 'bad');
      });
    }).then(flush, flush);
  }
  function done() { sending = false; setBusy(false); }
  function flush() { var n = queued; queued = null; if (n) post(n.name, n.code); }
  function handle(j, p, key, code) {
    if (j.ok) {
      shared.set('name', j.name);
      rememberKey(j.name, key);
      shared.set('claimed', true);
      F.open = false; F.code = false;
      if (p) {
        dropPending();
        own.set('last', { day: j.day, rank: j.rank, total: j.total });
        // al binnen (bv. eerder verstuurd, antwoord niet aangekomen): is het deze oplossing, dan is het toch de eerste
        var same = j.mine && j.mine.secs === p.secs && j.mine.hints === p.hints && j.mine.mistakes === p.mistakes;
        winState = { k: j.first || same ? 'rank' : 'old', r: j.rank, n: j.total, d: j.day };
        formMsg('', '');
      } else formMsg(L.t(code ? 'lbWelcome' : 'lbNamed', { n: j.name }), 'good');
      B.data = null; firstTop = null; // lijst is veranderd
      if (B.open) load(true);
    } else if (j.error === 'taken' || j.error === 'name' || j.error === 'key') {
      F.open = true;
      if (j.error !== 'name') F.code = true;
      formMsg(L.t(j.error === 'name' ? 'lbBadName' : j.error === 'key' ? 'lbBadCode' : code ? 'lbWrongCode' : 'lbTaken'), 'bad');
      // niet vanzelf opnieuw proberen (dat telt mee voor het maximum per IP); de speler past de naam of code aan
      if (p) { p.wait = true; setPending(p); winState = { k: 'join' }; }
    } else if (j.status === 429) {
      formMsg(L.t('lbSlow'), 'bad');
      if (p) winState = { k: 'slow' };
    } else if (p && (j.error === 'time' || j.error === 'token' || j.error === 'day' || j.error === 'score')) {
      // deze oplossing kan nooit meer tellen
      dropPending();
      winState = { k: j.error === 'time' ? 'late' : 'cant' };
      formMsg('', '');
    } else {
      formMsg(L.t('lbErr'), 'bad');
      if (p) winState = { k: 'offline' };
    }
    drawWin(); drawMenu(); if (B.open) draw();
  }
  // nog iets te versturen (vorige keer geen internet)? Alleen met een naam, en niet vaker dan eens per halve minuut.
  function retry() {
    var p = pending();
    if (sending || !p || p.wait || !myName() || Date.now() - lastTry < 30000) return;
    post(myName());
  }

  // ---------- speelteller: alleen een willekeurig id per apparaat (gedeeld met de andere spellen), verder niets ----------
  function countPlay() {
    var id = shared.get('id', '');
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{8,32}$/.test(id)) {
      id = '';
      var c = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      var r = new Uint8Array(16);
      try { crypto.getRandomValues(r); } catch (e) { for (var k = 0; k < 16; k++) r[k] = Math.random() * 256; }
      for (var i = 0; i < 16; i++) id += c[r[i] % c.length];
      shared.set('id', id);
    }
    try {
      fetch(API + '/play', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id, mode: GAME }) }).catch(function () {});
    } catch (e) { /* geen internet */ }
  }

  // ---------- top 10-venster ----------
  var B = { open: false, data: null, at: 0, loading: false, again: false, err: false, back: null };
  function load(force) {
    if (B.loading) { if (force) B.again = true; return; } // de lijst die nu onderweg is kan al te oud zijn
    B.again = false;
    if (!force && B.data && Date.now() - B.at < 15000) { draw(); return; }
    if (!force && firstTop && Date.now() - firstTop.at < 15000) { take(firstTop.j); firstTop = null; draw(); return; }
    B.loading = true; B.err = false;
    draw();
    whenLive().then(function (ok) {
      if (!ok) { B.loading = false; B.err = true; draw(); return; }
      req('/top?game=' + GAME + meQ()).then(function (j) {
        B.loading = false;
        if (Array.isArray(j.rows)) take(j); else B.err = true;
        draw(); drawMenu();
        if (B.again) load(true);
      }, function () { B.loading = false; B.err = true; draw(); if (B.again) load(true); });
    });
  }
  function take(j) {
    B.data = j; B.at = Date.now(); B.err = false;
    if (j.me && j.me.rank) own.set('last', { day: j.day, rank: j.me.rank, total: j.total });
  }
  function fmtLeft(ms) {
    var h = Math.floor(ms / 3600000), m = Math.max(1, Math.floor(ms % 3600000 / 60000));
    return h > 0 ? L.t('lbHm', { h: h, m: m }) : L.t('lbM', { m: m });
  }
  function row(r, rank, me) {
    var li = el('li', me ? 'me' : '');
    li.appendChild(el('span', 'rk', rank));
    var nm = el('span', 'nm', r.name);
    if (r.owner) { var cr = el('span', 'own', ' 👑'); cr.title = L.t('lbOwner'); nm.appendChild(cr); }
    li.appendChild(nm);
    li.appendChild(el('span', 'tm', fmtTime(r.secs * 1000)));
    li.appendChild(el('span', 'hn' + (r.hints ? '' : ' zero'), '💡' + r.hints));
    li.appendChild(el('span', 'mi' + (r.mistakes ? '' : ' zero'), '❌' + r.mistakes));
    return li;
  }
  function draw() {
    if (!B.open) return;
    var d = B.data, list = $('lbList'), me = sureName().toLowerCase();
    list.textContent = '';
    var info = $('lbInfo');
    if (B.loading && !d) info.textContent = L.t('lbLoading');
    else if (B.err && !d) info.textContent = L.t('lbError');
    else if (d && !d.rows.length) info.textContent = L.t('lbEmpty');
    else info.textContent = '';
    info.classList.toggle('hidden', !info.textContent);
    $('lbRule').textContent = L.t(d && d.day < STEP_FROM ? 'lbRuleOld' : 'lbRule');
    $('lbSub').textContent = d ? L.t('caseDay', { d: L.day(d.day) }) + (d.total ? ' · ' + L.t('lbPlayers', { n: d.total }) : '') : '';
    if (d) {
      var mineShown = false;
      d.rows.forEach(function (r, i) {
        var mine = !!me && String(r.name).toLowerCase() === me;
        if (mine) mineShown = true;
        list.appendChild(row(r, i + 1, mine));
      });
      if (d.me && !mineShown && d.me.rank > d.rows.length) {
        list.appendChild(el('li', 'gap', '⋯'));
        list.appendChild(row(d.me, d.me.rank, true));
      }
    }
    $('lbReset').textContent = d && d.resets ? L.t('lbResets', { t: fmtLeft(d.resets - Date.now()) }) : '';
    drawMe();
  }
  function drawMe() {
    var name = myName(), claimed = shared.get('claimed', false) === true, p = pending();
    var me = $('lbMe');
    me.textContent = '';
    if (name && claimed) {
      me.appendChild(document.createTextNode(L.t('lbYou')));
      me.appendChild(el('b', '', name));
      me.appendChild(document.createTextNode(L.t('lbCode')));
      // code staat verborgen (geen code op screenshots); tik op "toon" om hem te zien
      var real = fmtKey(keyFor(name));
      var c = el('b', 'code', '••••-••••');
      var sb = el('button', 'linkbtn', L.t('lbShow'));
      sb.type = 'button';
      sb.addEventListener('click', function () { var o = c.textContent !== real; c.textContent = o ? real : '••••-••••'; sb.textContent = L.t(o ? 'lbHide' : 'lbShow'); });
      me.appendChild(c); me.appendChild(document.createTextNode(' ')); me.appendChild(sb);
      $('lbMeHint').textContent = L.t('lbCodeHint');
    } else {
      $('lbMeHint').textContent = L.t('lbNoName');
    }
    me.classList.toggle('hidden', !(name && claimed));
    // zonder naam staat het formulier meteen open
    var formOpen = F.open || !(name && claimed);
    $('lbForm').classList.toggle('hidden', !formOpen);
    $('lbCode').classList.toggle('hidden', !F.code);
    $('lbHaveCode').classList.toggle('hidden', F.code);
    $('lbChange').classList.toggle('hidden', formOpen);
    $('lbPost').textContent = L.t(p ? 'lbPost' : 'lbSave');
    var m = $('lbMsg');
    m.textContent = F.msg || (p && !name ? L.t('lbPick') : '');
    m.className = 'how' + (F.msg && F.cls ? ' ' + F.cls : '');
  }
  function formMsg(t, cls) { F.msg = t; F.cls = cls; if (B.open) drawMe(); }
  function setBusy(on) { var b = $('lbPost'); if (b) b.disabled = on; }

  function openBoard(withForm) {
    B.back = document.activeElement;
    $('lb').classList.remove('hidden');
    B.open = true;
    if (withForm) { F.open = true; }
    if (!F.open) F.msg = '';
    $('lbName').value = myName();
    draw();
    load();
    retry();
    var f = withForm || !myName() ? $('lbName') : $('lbBack');
    try { f.focus({ preventScroll: true }); } catch (e) { /* */ }
  }
  function closeBoard() {
    $('lb').classList.add('hidden');
    B.open = false;
    F.open = false; F.code = false; F.msg = '';
    if (B.back && B.back.focus) try { B.back.focus({ preventScroll: true }); } catch (e) { /* */ }
    drawMenu();
  }
  function submitForm() {
    var p = pending();
    if (p && p.wait) { delete p.wait; setPending(p); } // de speler probeert het zelf opnieuw
    var code = F.code ? $('lbCode').value.trim() : '';
    post($('lbName').value, code || null);
  }

  // ---------- eindscherm en menu ----------
  var winDaily = false;
  function drawWin() {
    var box = $('winLb');
    if (!box) return;
    var s = winState;
    box.classList.toggle('hidden', !(winDaily && s && live !== false));
    if (!(winDaily && s)) return;
    var msg = $('winLbMsg'), btn = $('winLbBtn');
    var txt = { send: 'lbSending', rank: 'lbWinRank', old: 'lbWinOld', first: 'lbFirstOnly', offline: 'lbOffline', slow: 'lbSlow', cant: 'lbCant', late: 'lbLate' }[s.k];
    if (s.k === 'rank' && s.d && s.d !== nlDay(Date.now())) txt = 'lbWinRankDay'; // zaak van gisteren, na middernacht opgelost
    msg.textContent = txt ? L.t(txt, { r: s.r, n: s.n, d: s.d ? L.day(s.d) : '' }) : '';
    msg.className = 'how' + (s.k === 'rank' ? ' rank' : '');
    msg.classList.toggle('hidden', !txt);
    btn.textContent = L.t(s.k === 'join' ? 'lbJoin' : 'lbView');
    btn.className = s.k === 'join' ? 'big' : 'ghostbtn';
    btn.classList.toggle('hidden', s.k === 'send');
  }
  function drawMenu() {
    var b = $('topBtn');
    if (!b) return;
    b.classList.toggle('hidden', live !== true);
    var r = lastRank();
    b.textContent = r ? L.t('lbBtnMe', { r: r }) : L.t('lbBtn');
    if (live === true) retry();
  }

  // ---------- koppeling met het spel ----------
  var tokBusy = false, tokAt = 0;
  var api = {
    // nieuwe zaak begonnen (niet bij verder spelen): speelteller
    played: function () { whenLive().then(function (ok) { if (ok) countPlay(); }); },
    // dagzaak zonder token: token ophalen (start van de zaak). cb(token) bewaart het bij de zaak.
    caseStart: function (cb) {
      if (tokBusy || live === false || Date.now() - tokAt < 4000) return;
      tokBusy = true; tokAt = Date.now();
      // meteen, niet pas na de controle of de server Polder Murder kent: het token moet zo vroeg mogelijk zijn
      req('/start').then(function (j) { tokBusy = false; if (typeof j.token === 'string') cb(j.token); }, function () { tokBusy = false; });
    },
    // dagzaak opgelost. r = {day, secs, hints, mistakes, tok} bij de eerste keer vandaag, anders null.
    solved: function (r) {
      if (!r) { winState = live === true ? { k: 'first' } : null; drawWin(); return; }
      if (!r.tok) { winState = live === true ? { k: 'late' } : null; drawWin(); return; }
      setPending(r);
      winState = null;
      var name = myName();
      if (name) post(name);
      else whenLive().then(function (ok) { winState = ok ? { k: 'join' } : null; drawWin(); });
    },
    drawWin: function (daily) { winDaily = !!daily; drawWin(); },
    drawMenu: drawMenu,
    STEP_FROM: STEP_FROM,
  };
  window.PMBoard = api;

  function init() {
    $('topBtn').addEventListener('click', function () { openBoard(false); });
    $('winLbBtn').addEventListener('click', function () { openBoard(winState && winState.k === 'join'); });
    $('lbBack').addEventListener('click', closeBoard);
    $('lbPost').addEventListener('click', submitForm);
    $('lbChange').addEventListener('click', function () {
      F.open = true; F.code = true; F.msg = '';
      $('lbName').value = myName(); $('lbCode').value = '';
      drawMe(); $('lbName').focus();
    });
    $('lbHaveCode').addEventListener('click', function () { F.code = true; drawMe(); $('lbCode').focus(); });
    ['lbName', 'lbCode'].forEach(function (id) {
      $(id).addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submitForm(); } });
      // iOS laat de pagina soms verschoven staan als het toetsenbord dichtgaat
      $(id).addEventListener('blur', function () { setTimeout(function () { window.scrollTo(0, 0); window.dispatchEvent(new Event('resize')); }, 60); });
    });
    // Escape sluit eerst dit venster (en niet ook het eindscherm eronder)
    window.addEventListener('keydown', function (e) {
      if (!B.open || e.key !== 'Escape') return;
      e.stopPropagation(); e.preventDefault();
      closeBoard();
    }, true);
    L.onChange(function () { draw(); drawWin(); drawMenu(); });
    checkLive().then(function () { retry(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
