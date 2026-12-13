// Polder Murder: puzzelmaker en oplosser. Geen DOM, dus ook te gebruiken in Node (tests).
// Een zaak: een boerderij van n×n vakjes, verdeeld in kamers, met dingen erin. Op een koe, boom of tractor kan niemand staan,
// op een stoel en in de tulpen wel. Er zijn n mensen: het slachtoffer (persoon 0) en n-1 verdachten.
// Regels: in elke rij en in elke kolom staat precies één persoon. De moordenaar is de enige die met het slachtoffer in een kamer is.
// Alles hangt alleen af van het zaadje (seed): de zaak van de dag is voor iedereen hetzelfde.
// Daarom alleen gehele getallen en eigen willekeur (geen Math.random) bij het maken van een zaak.
(function (root) {
  'use strict';

  var LEVELS = {
    // murder: mag de denker de moordregel gebruiken om de plekken te vinden; sets: tot hoeveel mensen hij 'deze k rijen zijn van deze k mensen' ziet
    easy:   { n: 4, rooms: [4, 4], block: 2, stand: 2, extra: 1, murder: false, sets: 0, label: 'Easy' },
    medium: { n: 5, rooms: [5, 5], block: 3, stand: 3, extra: 1, murder: true,  sets: 0, label: 'Medium' },
    hard:   { n: 6, rooms: [6, 7], block: 5, stand: 4, extra: 0, murder: true,  sets: 3, label: 'Hard' },
  };

  var SUSPECTS = [
    { id: 'joop',  name: 'Farmer Joop',      short: 'Joop',  icon: '🤠' },
    { id: 'truus', name: 'Granny Truus',     short: 'Truus', icon: '👵' },
    { id: 'lady',  name: 'the White Lady',   short: 'Lady',  icon: '👻' },
    { id: 'wolf',  name: 'the Waterwolf',    short: 'Wolf',  icon: '🐺' },
    { id: 'stro',  name: 'Scarecrow Stro',   short: 'Stro',  icon: '🎃' },
    { id: 'dirk',  name: 'Dirk the Duck',    short: 'Dirk',  icon: '🦆' },
    { id: 'kees',  name: 'Fisherman Kees',   short: 'Kees',  icon: '🧔' },
    { id: 'ruud',  name: 'Ruud the Rooster', short: 'Ruud',  icon: '🐓' },
  ];
  var VICTIMS = [
    { id: 'henk', name: 'Mayor Henk',      short: 'Henk' },
    { id: 'piet', name: 'Postman Piet',    short: 'Piet' },
    { id: 'wim',  name: 'Cheese Judge Wim', short: 'Wim' },
    { id: 'els',  name: 'Teacher Els',     short: 'Els' },
    { id: 'bep',  name: 'Aunt Bep',        short: 'Bep' },
  ];
  var VICTIM_ICON = '😵';

  var ROOM_NAMES = ['Barn', 'Kitchen', 'Mill', 'Cellar', 'Garden', 'Stable', 'Coop', 'Orchard', 'Shed', 'Chapel', 'Pigsty', 'Attic'];
  // een kleur per kamer in een zaak (hooguit 7 kamers), goed uit elkaar te houden op de donkere achtergrond
  var ROOM_COLORS = ['#3e7046', '#8a4a3a', '#3d5f8c', '#8a7430', '#6c4a84', '#2c7a77', '#8c4f62'];

  var THINGS = {
    cow:     { icon: '🐄', name: 'cow',     block: true },
    tree:    { icon: '🌳', name: 'tree',    block: true },
    tractor: { icon: '🚜', name: 'tractor', block: true },
    chair:   { icon: '🪑', name: 'chair',   block: false },
    tulips:  { icon: '🌷', name: 'tulips',  block: false },
  };
  var BLOCKS = ['cow', 'tree', 'tractor'], STANDS = ['chair', 'tulips'];

  // ---------- willekeur ----------
  function rng(seed) { // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(s) { // FNV-1a
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function pick(rand, k) { return Math.floor(rand() * k); }
  function shuffle(a, rand) {
    for (var i = a.length - 1; i > 0; i--) { var j = pick(rand, i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function range(k) { var a = []; for (var i = 0; i < k; i++) a.push(i); return a; }

  function neighbours(c, n) {
    var r = (c / n) | 0, k = c % n, out = [];
    if (r > 0) out.push(c - n);
    if (k > 0) out.push(c - 1);
    if (k < n - 1) out.push(c + 1);
    if (r < n - 1) out.push(c + n);
    return out;
  }

  // ---------- kaart ----------
  // kamers groeien vanuit R startvakjes; kleine kamers groeien vaker, zodat er geen reuzenkamer ontstaat
  function makeRooms(n, R, rand) {
    var N = n * n, maxSize = Math.ceil(N / R * 1.8);
    for (var tries = 0; tries < 500; tries++) {
      var g = [], size = [], i, k;
      for (i = 0; i < N; i++) g.push(-1);
      var starts = shuffle(range(N), rand).slice(0, R);
      for (i = 0; i < R; i++) { g[starts[i]] = i; size.push(1); }
      var left = N - R, ok = true;
      while (left > 0) {
        var opts = [], wsum = 0;
        for (var c = 0; c < N; c++) {
          if (g[c] !== -1) continue;
          var nb = neighbours(c, n);
          for (k = 0; k < nb.length; k++) {
            var rr = g[nb[k]];
            if (rr >= 0 && size[rr] < maxSize) { var w = maxSize - size[rr]; opts.push([c, rr, w]); wsum += w; }
          }
        }
        if (!opts.length) { ok = false; break; }
        var x = pick(rand, wsum);
        for (k = 0; k < opts.length; k++) { x -= opts[k][2]; if (x < 0) break; }
        g[opts[k][0]] = opts[k][1]; size[opts[k][1]]++; left--;
      }
      if (!ok || Math.min.apply(null, size) < 2) continue;
      // nummers in leesvolgorde (linksboven eerst)
      var map = {}, next = 0;
      for (i = 0; i < N; i++) if (map[g[i]] === undefined) map[g[i]] = next++;
      return g.map(function (v) { return map[v]; });
    }
    return null;
  }

  function makeBoard(L, rand) {
    var n = L.n, N = n * n;
    var R = L.rooms[0] + pick(rand, L.rooms[1] - L.rooms[0] + 1);
    var rooms = makeRooms(n, R, rand);
    if (!rooms) return null;
    var things = [], i;
    for (i = 0; i < N; i++) things.push(null);
    var cells = shuffle(range(N), rand);
    for (i = 0; i < L.block; i++) things[cells[i]] = BLOCKS[pick(rand, BLOCKS.length)];
    for (i = L.block; i < L.block + L.stand; i++) things[cells[i]] = STANDS[pick(rand, STANDS.length)];

    // oplossing: één persoon per rij en kolom, niet op iets waar je niet kunt staan,
    // en een kamer met precies twee mensen (slachtoffer en moordenaar)
    for (var t = 0; t < 400; t++) {
      var perm = shuffle(range(n), rand), ok = true, r;
      for (r = 0; r < n; r++) { var th = things[r * n + perm[r]]; if (th && THINGS[th].block) { ok = false; break; } }
      if (!ok) continue;
      var spots = perm.map(function (k, row) { return row * n + k; });
      var byRoom = [];
      for (i = 0; i < R; i++) byRoom.push([]);
      spots.forEach(function (c) { byRoom[rooms[c]].push(c); });
      var twos = [];
      for (i = 0; i < R; i++) if (byRoom[i].length === 2) twos.push(i);
      if (!twos.length) continue;
      var pair = byRoom[twos[pick(rand, twos.length)]], v = pick(rand, 2);
      var victimCell = pair[v], murderCell = pair[1 - v];
      var rest = shuffle(spots.filter(function (c) { return c !== victimCell; }), rand);
      // persoon 0 = slachtoffer, 1..n-1 = verdachten
      var sol = [victimCell].concat(rest);
      return { n: n, R: R, rooms: rooms, things: things, sol: sol, murderer: sol.indexOf(murderCell) };
    }
    return null;
  }

  // hulptabellen die oplosser en aanwijzingen nodig hebben
  function prepare(P) {
    var n = P.n, N = n * n, i;
    P.nb = [];
    P.blocked = [];
    P.roomThings = [];
    for (i = 0; i < P.R; i++) P.roomThings.push([]);
    for (i = 0; i < N; i++) {
      P.nb.push(neighbours(i, n));
      var th = P.things[i];
      P.blocked.push(!!(th && THINGS[th].block));
      if (th && THINGS[th].block && P.roomThings[P.rooms[i]].indexOf(th) < 0) P.roomThings[P.rooms[i]].push(th);
    }
    return P;
  }

  // ---------- aanwijzingen ----------
  // eenvoudig (over één persoon): in, notin, on, next, corner, row, col, roomwith
  // over twee mensen: same, diag, above, left
  var PAIR = { same: 1, diag: 1, above: 1, left: 1 };

  function testOne(P, cl, c) {
    var n = P.n, r = (c / n) | 0, k = c % n;
    switch (cl.t) {
      case 'in': return P.rooms[c] === cl.room;
      case 'notin': return P.rooms[c] !== cl.room;
      case 'on': return P.things[c] === cl.thing;
      case 'next': for (var i = 0; i < P.nb[c].length; i++) if (P.things[P.nb[c][i]] === cl.thing) return true; return false;
      case 'corner': return (r === 0 || r === n - 1) && (k === 0 || k === n - 1);
      case 'row': return r === cl.v;
      case 'col': return k === cl.v;
      case 'roomwith': return P.roomThings[P.rooms[c]].indexOf(cl.thing) >= 0;
    }
    return false;
  }
  function testTwo(P, cl, a, b) {
    var n = P.n, ra = (a / n) | 0, ka = a % n, rb = (b / n) | 0, kb = b % n;
    switch (cl.t) {
      case 'same': return P.rooms[a] === P.rooms[b];
      case 'diag': return Math.abs(ra - rb) === 1 && Math.abs(ka - kb) === 1;
      case 'above': return ra < rb;
      case 'left': return ka < kb;
    }
    return false;
  }
  function holds(P, cl, pos) {
    return PAIR[cl.t] ? testTwo(P, cl, pos[cl.p], pos[cl.q]) : testOne(P, cl, pos[cl.p]);
  }

  // alle ware aanwijzingen bij de oplossing, met een gewicht (hoe vaker ze gekozen worden)
  function candidates(P, rand) {
    var n = P.n, sol = P.sol, out = [], p, q;
    function add(w, cl) { cl.w = w; out.push(cl); }
    for (p = 0; p < n; p++) {
      var c = sol[p], r = (c / n) | 0, k = c % n, room = P.rooms[c];
      add(3, { t: 'in', p: p, room: room });
      var others = shuffle(range(P.R).filter(function (x) { return x !== room; }), rand).slice(0, 2);
      others.forEach(function (x) { add(1, { t: 'notin', p: p, room: x }); });
      if (P.things[c]) add(3, { t: 'on', p: p, thing: P.things[c] });
      var seen = {};
      P.nb[c].forEach(function (d) {
        var th = P.things[d];
        if (th && THINGS[th].block && !seen[th]) { seen[th] = 1; add(3, { t: 'next', p: p, thing: th }); }
      });
      if ((r === 0 || r === n - 1) && (k === 0 || k === n - 1)) add(2, { t: 'corner', p: p });
      if (r === 0 || r === n - 1) add(1, { t: 'row', p: p, v: r });
      if (k === 0 || k === n - 1) add(1, { t: 'col', p: p, v: k });
      P.roomThings[room].forEach(function (th) { add(2, { t: 'roomwith', p: p, thing: th }); });
    }
    for (p = 0; p < n; p++) {
      for (q = p + 1; q < n; q++) {
        var a = sol[p], b = sol[q], ra = (a / n) | 0, ka = a % n, rb = (b / n) | 0, kb = b % n;
        // slachtoffer + moordenaar in dezelfde kamer zou het antwoord meteen verklappen
        var givesAway = p === 0 && q === P.murderer;
        if (P.rooms[a] === P.rooms[b] && !givesAway) add(2, { t: 'same', p: p, q: q });
        if (Math.abs(ra - rb) === 1 && Math.abs(ka - kb) === 1) add(3, { t: 'diag', p: p, q: q });
        add(1, ra < rb ? { t: 'above', p: p, q: q } : { t: 'above', p: q, q: p });
        add(1, ka < kb ? { t: 'left', p: p, q: q } : { t: 'left', p: q, q: p });
      }
    }
    return out;
  }

  // gewogen volgorde zonder terugleggen (alleen gehele getallen)
  function weightedOrder(list, rand) {
    var pool = list.slice(), out = [];
    while (pool.length) {
      var sum = 0, i;
      for (i = 0; i < pool.length; i++) sum += pool[i].w;
      var x = pick(rand, sum);
      for (i = 0; x >= pool[i].w; i++) x -= pool[i].w;
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }

  // ---------- oplosser ----------
  // telt oplossingen (stopt bij 'limit'); geeft ook de eerste terug
  function solve(P, clues, limit) {
    var n = P.n, N = n * n, p, i, c;
    var dom = [];
    for (p = 0; p < n; p++) {
      var d = [];
      for (c = 0; c < N; c++) {
        if (P.blocked[c]) continue;
        var ok = true;
        for (i = 0; i < clues.length && ok; i++) {
          var cl = clues[i];
          if (cl.p === p && !PAIR[cl.t] && !testOne(P, cl, c)) ok = false;
        }
        if (ok) d.push(c);
      }
      if (!d.length) return { count: 0, first: null };
      dom.push(d);
    }
    var order = range(n).sort(function (a, b) { return dom[a].length - dom[b].length || a - b; });
    var pairs = [];
    for (p = 0; p < n; p++) pairs.push([]);
    clues.forEach(function (cl) { if (PAIR[cl.t]) { pairs[cl.p].push(cl); pairs[cl.q].push(cl); } });
    var pos = [], rowU = [], colU = [], count = 0, first = null;
    for (p = 0; p < n; p++) { pos.push(-1); rowU.push(false); colU.push(false); }

    // hoeveel verdachten staan er (al) in de kamer van het slachtoffer
    function withVictim() {
      if (pos[0] < 0) return 0;
      var vr = P.rooms[pos[0]], k = 0;
      for (var q = 1; q < n; q++) if (pos[q] >= 0 && P.rooms[pos[q]] === vr) k++;
      return k;
    }
    function rec(k) {
      if (k === n) {
        if (withVictim() !== 1) return false;
        count++;
        if (!first) first = pos.slice();
        return count >= limit;
      }
      var who = order[k], d = dom[who];
      for (var j = 0; j < d.length; j++) {
        var cell = d[j], r = (cell / n) | 0, col = cell % n;
        if (rowU[r] || colU[col]) continue;
        pos[who] = cell;
        var good = true, pl = pairs[who];
        for (var m = 0; m < pl.length && good; m++) {
          var cl = pl[m], a = pos[cl.p], b = pos[cl.q];
          if (a >= 0 && b >= 0 && !testTwo(P, cl, a, b)) good = false;
        }
        if (good && withVictim() <= 1) {
          rowU[r] = colU[col] = true;
          if (rec(k + 1)) return true;
          rowU[r] = colU[col] = false;
        }
        pos[who] = -1;
      }
      return false;
    }
    rec(0);
    return { count: count, first: first };
  }


  // ---------- denker ----------
  // Lost op zoals een mens: alleen zekere stappen, nooit gokken. Lukt het zo, dan is er ook maar één oplossing.
  // Stappen: (1) wie vaststaat, sluit zijn rij en kolom af; (2) een rij of kolom waar maar één persoon past;
  // (3) k mensen die samen maar k rijen (of kolommen) kunnen gebruiken; (4) aanwijzingen over twee mensen;
  // (5) de moordregel (precies één verdachte in de kamer van het slachtoffer).
  function logic(P, clues, opt) {
    var n = P.n, N = n * n, p, q, c, i, j;
    var dom = [];
    for (p = 0; p < n; p++) {
      var d = [];
      for (c = 0; c < N; c++) {
        var ok = !P.blocked[c];
        for (i = 0; i < clues.length && ok; i++) {
          var cl = clues[i];
          if (cl.p === p && !PAIR[cl.t] && !testOne(P, cl, c)) ok = false;
        }
        d.push(ok);
      }
      dom.push(d);
    }
    var pairs = clues.filter(function (x) { return PAIR[x.t]; });
    function cells(p) { var o = []; for (var k = 0; k < N; k++) if (dom[p][k]) o.push(k); return o; }
    function cut(p, k) { if (dom[p][k]) { dom[p][k] = false; changed = true; } }
    function line(c, byRow) { return byRow ? (c / n) | 0 : c % n; }
    var changed = true, rounds = 0;
    var combos = [];
    if (opt.sets >= 2) {
      (function build(start, acc) {
        if (acc.length >= 2) combos.push(acc.slice());
        if (acc.length === opt.sets) return;
        for (var k = start; k < n; k++) { acc.push(k); build(k + 1, acc); acc.pop(); }
      })(0, []);
    }
    while (changed && rounds < 200) {
      changed = false; rounds++;
      for (p = 0; p < n; p++) {
        var cs = cells(p);
        if (!cs.length) return { solved: false, dom: dom };
        // (1) vast: rij en kolom zijn van hem
        if (cs.length === 1) {
          var r0 = (cs[0] / n) | 0, k0 = cs[0] % n;
          for (q = 0; q < n; q++) if (q !== p) for (c = 0; c < N; c++) if (dom[q][c] && (((c / n) | 0) === r0 || c % n === k0)) cut(q, c);
        }
      }
      // (2) een rij/kolom waar maar één persoon kan staan: die persoon staat daar
      for (var by = 0; by < 2; by++) {
        var byRow = by === 0;
        for (var L = 0; L < n; L++) {
          var who = [];
          for (p = 0; p < n; p++) for (c = 0; c < N; c++) if (dom[p][c] && line(c, byRow) === L) { who.push(p); break; }
          if (!who.length) return { solved: false, dom: dom };
          if (who.length === 1) for (c = 0; c < N; c++) if (dom[who[0]][c] && line(c, byRow) !== L) cut(who[0], c);
        }
        // (3) k mensen met samen maar k rijen: die rijen zijn van hen
        for (i = 0; i < combos.length; i++) {
          var set = combos[i], used = {}, cnt = 0;
          for (j = 0; j < set.length; j++) for (c = 0; c < N; c++) if (dom[set[j]][c]) { var l = line(c, byRow); if (!used[l]) { used[l] = 1; cnt++; } }
          if (cnt !== set.length) continue;
          for (q = 0; q < n; q++) if (set.indexOf(q) < 0) for (c = 0; c < N; c++) if (dom[q][c] && used[line(c, byRow)]) cut(q, c);
        }
      }
      // (4) aanwijzingen over twee mensen: houd alleen plekken over waar de ander nog bij past
      for (i = 0; i < pairs.length; i++) {
        var pc = pairs[i];
        for (var side = 0; side < 2; side++) {
          var me = side ? pc.q : pc.p, other = side ? pc.p : pc.q;
          for (c = 0; c < N; c++) {
            if (!dom[me][c]) continue;
            var fits = false;
            for (var e = 0; e < N && !fits; e++) {
              if (!dom[other][e] || ((e / n) | 0) === ((c / n) | 0) || e % n === c % n) continue;
              fits = side ? testTwo(P, pc, e, c) : testTwo(P, pc, c, e);
            }
            if (!fits) cut(me, c);
          }
        }
      }
      // (5) moordregel
      if (opt.murder) {
        var vc = cells(0);
        for (i = 0; i < vc.length; i++) {
          var R = P.rooms[vc[i]], sure = 0, may = 0;
          for (q = 1; q < n; q++) {
            var inR = 0, outR = 0;
            for (c = 0; c < N; c++) if (dom[q][c]) { if (P.rooms[c] === R) inR++; else outR++; }
            if (inR) may++;
            if (inR && !outR) sure++;
          }
          if (sure >= 2 || !may) cut(0, vc[i]);
        }
        vc = cells(0);
        var VR = vc.length ? P.rooms[vc[0]] : -1;
        for (i = 1; i < vc.length; i++) if (P.rooms[vc[i]] !== VR) VR = -1;
        if (VR >= 0) {
          var fixed = -1, maybe = [];
          for (q = 1; q < n; q++) {
            var a = 0, b = 0;
            for (c = 0; c < N; c++) if (dom[q][c]) { if (P.rooms[c] === VR) a++; else b++; }
            if (a) maybe.push(q);
            if (a && !b) fixed = q;
          }
          // de moordenaar staat al in de kamer: de rest niet
          if (fixed >= 0) for (q = 1; q < n; q++) if (q !== fixed) for (c = 0; c < N; c++) if (dom[q][c] && P.rooms[c] === VR) cut(q, c);
          // maar één verdachte kan in die kamer: dat is de moordenaar
          if (maybe.length === 1) for (c = 0; c < N; c++) if (dom[maybe[0]][c] && P.rooms[c] !== VR) cut(maybe[0], c);
        }
      }
    }
    var solved = true;
    for (p = 0; p < n; p++) if (cells(p).length !== 1) solved = false;
    return { solved: solved, rounds: rounds, dom: dom };
  }

  // ---------- een zaak maken ----------
  var TYPE_ORDER = ['in', 'notin', 'on', 'next', 'roomwith', 'corner', 'row', 'col', 'same', 'diag', 'above', 'left'];

  function generate(level, seed) {
    var L = LEVELS[level] || LEVELS.medium, rand = rng(seed);
    for (var attempt = 0; attempt < 60; attempt++) {
      var P = makeBoard(L, rand);
      if (!P) continue;
      prepare(P);
      var cands = weightedOrder(candidates(P, rand), rand);
      var opt = { murder: L.murder, sets: L.sets };
      function ok(list) { return logic(P, list, opt).solved; }
      // aanwijzingen erbij tot de zaak zonder gokken op te lossen is
      var chosen = [], done = false, i;
      for (i = 0; i < cands.length; i++) {
        chosen.push(cands[i]);
        if (chosen.length >= P.n - 1 && ok(chosen)) { done = true; break; }
      }
      if (!done) continue;
      // overbodige weghalen. Makkelijk en gemiddeld: eerst de zwakke (dan blijven de duidelijke over); moeilijk: willekeurig
      var idx = range(chosen.length);
      if (level === 'hard') shuffle(idx, rand);
      else idx.sort(function (a, b) { return chosen[a].w - chosen[b].w || a - b; });
      var keep = chosen.map(function () { return true; }), removed = [];
      for (i = 0; i < idx.length; i++) {
        keep[idx[i]] = false;
        if (!ok(chosen.filter(function (x, j) { return keep[j]; }))) keep[idx[i]] = true;
        else removed.push(chosen[idx[i]]);
      }
      var clues = chosen.filter(function (x, j) { return keep[j]; });
      // makkelijker: een paar sterke aanwijzingen extra
      removed.sort(function (a, b) { return b.w - a.w; });
      for (i = 0; i < L.extra && i < removed.length; i++) clues.push(removed[i]);
      // op volgorde van persoon (slachtoffer eerst), dan soort
      clues.sort(function (a, b) { return a.p - b.p || TYPE_ORDER.indexOf(a.t) - TYPE_ORDER.indexOf(b.t) || (a.q || 0) - (b.q || 0); });

      // namen: slachtoffer en verdachten, kamers en kleuren
      var victim = VICTIMS[pick(rand, VICTIMS.length)];
      var sus = shuffle(SUSPECTS.slice(), rand).slice(0, P.n - 1);
      var cast = [{ id: victim.id, name: victim.name, short: victim.short, icon: VICTIM_ICON, victim: true }];
      sus.forEach(function (s) { cast.push({ id: s.id, name: s.name, short: s.short, icon: s.icon, victim: false }); });
      var names = shuffle(ROOM_NAMES.slice(), rand).slice(0, P.R);
      var colors = shuffle(ROOM_COLORS.slice(), rand).slice(0, P.R);
      return {
        level: level, seed: seed >>> 0, n: P.n, R: P.R,
        rooms: P.rooms, roomNames: names, roomColors: colors,
        things: P.things, blocked: P.blocked, nb: P.nb, roomThings: P.roomThings,
        cast: cast, sol: P.sol, murderer: P.murderer,
        clues: clues.map(function (cl) { var o = { t: cl.t, p: cl.p }; if (cl.q !== undefined) o.q = cl.q; if (cl.room !== undefined) o.room = cl.room; if (cl.thing) o.thing = cl.thing; if (cl.v !== undefined) o.v = cl.v; return o; }),
      };
    }
    return null;
  }

  // ---------- tekst ----------
  // stukjes: tekst, {person}, {room}, {thing}; het spel maakt er gekleurde labels van
  function clueParts(cl) {
    var A = { person: cl.p }, B = { person: cl.q }, R = { room: cl.room }, T = { thing: cl.thing };
    switch (cl.t) {
      case 'in': return [A, ' was in the ', R, '.'];
      case 'notin': return [A, ' was not in the ', R, '.'];
      case 'on': return cl.thing === 'chair' ? [A, ' was sitting on a ', T, '.'] : [A, ' was standing in the ', T, '.'];
      case 'next': return [A, ' was next to a ', T, '.'];
      case 'corner': return [A, ' was in a corner.'];
      case 'row': return [A, cl.v === 0 ? ' was in the top row.' : ' was in the bottom row.'];
      case 'col': return [A, cl.v === 0 ? ' was in the left column.' : ' was in the right column.'];
      case 'roomwith': return [A, ' was in a room with a ', T, '.'];
      case 'same': return [A, ' and ', B, ' were in the same room.'];
      case 'diag': return [A, ' and ', B, ' stood diagonally next to each other.'];
      case 'above': return [A, ' was higher up than ', B, '.'];
      case 'left': return [A, ' was further left than ', B, '.'];
    }
    return [];
  }
  function clueText(Z, cl) {
    return clueParts(cl).map(function (s, i) {
      if (typeof s === 'string') return s;
      if (s.person !== undefined) { var nm = Z.cast[s.person].name; return i === 0 ? nm.charAt(0).toUpperCase() + nm.slice(1) : nm; }
      if (s.room !== undefined) return Z.roomNames[s.room];
      if (s.thing) return THINGS[s.thing].name;
      return '';
    }).join('');
  }

  // hoeveel mensen staan op een andere plek dan in de oplossing (niet geplaatst telt ook)
  function wrongCount(Z, pos) {
    var k = 0;
    for (var i = 0; i < Z.n; i++) if (pos[i] !== Z.sol[i]) k++;
    return k;
  }

  var api = {
    LEVELS: LEVELS, THINGS: THINGS, SUSPECTS: SUSPECTS, VICTIMS: VICTIMS,
    rng: rng, hash: hash, generate: generate, solve: solve, logic: logic, holds: holds,
    clueParts: clueParts, clueText: clueText, wrongCount: wrongCount,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PolderMurderEngine = api;
})(this);
