// Polder Murder: alle teksten in het Engels, Nederlands en Duits (window.PMLang).
// De zaak zelf (engine.js) blijft overal gelijk; hier worden namen, kamers, dingen en aanwijzingen vertaald.
// Keuze: ?lang=nl in de link, anders wat je eerder koos (localStorage 'poldermurder.lang'), anders de taal van het toestel.
(function () {
  'use strict';
  var LANGS = ['en', 'nl', 'de'];

  // ---------- teksten ----------
  // {x} wordt ingevuld; een functie krijgt de waarden zelf (voor enkelvoud/meervoud)
  var UI = {
    en: {
      title: 'Polder Murder: who did it on the farm?',
      tag: 'Someone was murdered on the farm.<br>Who did it?',
      cont: '▶ Continue case', daily: '🗓 Case of the day', free: 'Free cases',
      newHint: 'New here? Start with Easy.', howBtn: '❓ How to play', more: 'More games by DDD Games',
      aMenu: 'Menu', aTime: 'Time', aHow: 'How to play', aSound: 'Sound on/off', aFarm: 'The farm', aPeople: 'People', aLang: 'Language',
      hint: '💡 Hint', clear: '↺ Clear', accuse: '🔎 Who did it?', closed: '🏁 Case closed',
      rulesTitle: 'How to play',
      rules: '<li><b>One person in every row and in every column.</b></li>' +
        '<li>Nobody can stand on a 🐄 cow, 🌳 tree or 🚜 tractor. You <i>can</i> stand on a 🪑 chair or in the 🌷 tulips.</li>' +
        '<li>Read the clues. <b>Next to</b> means left, right, above or below. <b>Higher up</b> means in a row closer to the top.</li>' +
        '<li>The murderer was the <b>only person alone with the victim</b> 😵 in a room.</li>',
      rulesHint: '<li>Stuck? A 💡 <b>hint</b> places one person for you: +30 s, the next +60 s, then +90 s… A wrong guess costs less: +15 s, then +30 s, +45 s…</li>',
      how: '<b>Tap a person</b>, then a square. Tap them again to pick them up.<br>Tap an empty square to mark it ✕. Tap a clue to cross it off.',
      gotIt: 'Got it!',
      accTitle: '🔎 Who did it?', accSub: 'Who was alone with {v} 😵?', notSure: 'Not sure yet',
      winTitle: 'CASE CLOSED!', sTime: 'time', sHints: 'hints', sMist: 'mistakes', newBest: 'NEW BEST!',
      next: '▶ Next case', nextFree: '▶ Play a free case', share: '📤 Share', look: '👀 Look', menu: 'Menu',
      caseNum: 'Case #{n}', caseDay: 'Case of {d}', same: 'same case for everyone',
      dailySub: '{level} · the same case for everyone', dailyDone: '✓ Solved in {t} {stars} · new case tomorrow', dailyBusy: 'In progress · {t}',
      best: 'Best {t}', statsSolved: '🔎 Cases solved: {n}', statsStreak: ' · 🔥 Daily streak: {n}',
      victimLine: '😵 {v} is the victim. Tap a person to see their clues.', theVictim: ' (the victim)',
      cellLabel: '{room}, row {r}, column {c}', marked: 'marked',
      tLocked: '🔒 {p} was placed by a hint.', tBlocked: 'Nobody can stand on {the}.', tSpot: '🔒 That spot is taken by a hint.',
      tDaily: '⏱ Case of the day: the clock keeps running, even if you leave.',
      rulesDaily: '<li>⏱ <b>Case of the day:</b> the clock keeps running, even when you leave the game.</li>',
      tAll: 'Everyone is placed. Who did it? 🔎', tRight: 'Everyone is in the right spot! Who did it? 🔎',
      tHint: '💡 {p} was here. +{s} s', tClear: 'Tap ↺ again to clear the board.', tClash: 'Two people share a row or column.',
      tWrong: function (v) { return 'Not quite! ' + v.n + (v.n === 1 ? ' person is' : ' people are') + ' in the wrong spot. +' + v.s + ' s'; },
      tNotHim: "Everyone is in the right spot, but {p} wasn't alone with the victim. +{s} s",
      tFail: "Couldn't make this case. Try another one.", tCopied: 'Copied! Paste it to a friend.',
      didIt: '{p} did it!', aloneWith: 'Alone with {v} {where}.', yourBest: 'Your best time ({level}): {t}',
      shareDay: '🔎 Polder Murder · case of {d}\nSolved in {t} {stars}\n{url}',
      shareFree: '🔎 Polder Murder · case #{n} ({level})\nI solved it in {t} {stars}. Can you beat me?\n{url}',
      // top 10 van de dag (board.js)
      lbBtn: '🏆 Top 10 today', lbBtnMe: '🏆 Top 10 today · you: #{r}', lbTitle: '🏆 Top 10 today',
      lbPlayers: function (v) { return v.n === 1 ? '1 player today' : v.n + ' players today'; },
      lbLoading: 'Loading…', lbError: "Couldn't load the top 10.", lbEmpty: "Nobody solved today's case yet. Be the first!",
      lbRuleOld: 'Fastest time wins. Every hint and every mistake adds 30 s. Only your first solve of the day counts.',
      lbRule: 'Fastest time wins. Hints add 30 s, 60 s, 90 s…, wrong guesses 15 s, 30 s, 45 s… Only your first solve of the day counts.',
      lbResets: 'New case in {t}', lbHm: '{h} h {m} min', lbM: '{m} min', lbOwner: 'Maker of Polder Murder',
      lbYou: 'You: ', lbCode: ' · name code ', lbShow: 'show', lbHide: 'hide',
      lbCodeHint: 'Same name and code as in Polder Dash, Ditch Jumper and Stampede. Keep the code secret, like a password.',
      lbNoName: 'Got a name from Polder Dash or another phone? Use it here with your name code.',
      lbChange: 'Change name · use a name code', lbHaveCode: 'I have a name code',
      lbNamePh: 'Your name', lbCodePh: 'Name code', lbSave: 'Save', lbPost: 'Put me on the list', lbBack: 'Back',
      lbPick: 'Pick a name to put your time on the list.',
      lbPriv: '🙈 Don\'t use your real name: everyone can see it.',
      lbSending: 'Sending your time…', lbWinRank: '🏆 #{r} of {n} today', lbWinRankDay: '🏆 #{r} of {n} · case of {d}',
      lbWinOld: 'You were already on the list. Only your first solve counts: #{r} of {n}.',
      lbJoin: '🏆 Put your time on the top 10', lbView: '🏆 Top 10', lbFirstOnly: 'Only your first solve of the day counts for the top 10.',
      lbOffline: 'No connection. Your time is sent later.', lbCant: "This time can't go on the top 10.",
      lbLate: "This time can't go on the top 10: there was no connection when you started.",
      lbTaken: "This name is taken. Is it yours? Enter your name code. You find it under 🏆 in Polder Dash, Ditch Jumper or Stampede. Not yours? Pick another name.",
      lbWrongCode: "That code doesn't match this name.", lbBadName: 'Pick another name: 3–12 letters or numbers, nothing rude.',
      lbBadCode: 'A name code has 8 letters and numbers, like ABCD-2345.', lbSlow: 'Too many tries. Try again later.',
      lbErr: 'Something went wrong. Try again later.', lbWelcome: 'Welcome back, {n}!', lbNamed: 'Your name is now {n}.',
    },
    nl: {
      title: 'Polder Murder: wie was het op de boerderij?',
      tag: 'Er is iemand vermoord op de boerderij.<br>Wie was het?',
      cont: '▶ Verder met je zaak', daily: '🗓 Zaak van de dag', free: 'Vrije zaken',
      newHint: 'Nieuw? Begin met Makkelijk.', howBtn: '❓ Zo speel je', more: 'Meer spellen van DDD Games',
      aMenu: 'Menu', aTime: 'Tijd', aHow: 'Zo speel je', aSound: 'Geluid aan/uit', aFarm: 'De boerderij', aPeople: 'Personen', aLang: 'Taal',
      hint: '💡 Hint', clear: '↺ Wissen', accuse: '🔎 Wie was het?', closed: '🏁 Opgelost',
      rulesTitle: 'Zo speel je',
      rules: '<li><b>In elke rij en in elke kolom staat precies één persoon.</b></li>' +
        '<li>Niemand kan op een 🐄 koe, 🌳 boom of 🚜 tractor staan. Op een 🪑 stoel of in de 🌷 tulpen <i>kan</i> dat wel.</li>' +
        '<li>Lees de aanwijzingen. <b>Naast</b> betekent links, rechts, boven of onder. <b>Hoger</b> betekent in een rij dichter bij de bovenkant.</li>' +
        '<li>De moordenaar was de <b>enige die alleen was met het slachtoffer</b> 😵 in een kamer.</li>',
      rulesHint: '<li>Vast? Een 💡 <b>hint</b> zet één persoon voor je neer: +30 s, de volgende +60 s, dan +90 s… Een foute gok kost minder: +15 s, dan +30 s, +45 s…</li>',
      how: '<b>Tik op een persoon</b> en dan op een vakje. Tik nog eens om die persoon weer op te pakken.<br>Tik op een leeg vakje voor een ✕. Tik op een aanwijzing om hem door te strepen.',
      gotIt: 'Begrepen!',
      accTitle: '🔎 Wie was het?', accSub: 'Wie was alleen met {v} 😵?', notSure: 'Weet ik nog niet',
      winTitle: 'ZAAK OPGELOST!', sTime: 'tijd', sHints: 'hints', sMist: 'fouten', newBest: 'NIEUW RECORD!',
      next: '▶ Volgende zaak', nextFree: '▶ Speel een vrije zaak', share: '📤 Delen', look: '👀 Bekijk', menu: 'Menu',
      caseNum: 'Zaak #{n}', caseDay: 'Zaak van {d}', same: 'dezelfde zaak voor iedereen',
      dailySub: '{level} · dezelfde zaak voor iedereen', dailyDone: '✓ Opgelost in {t} {stars} · morgen een nieuwe zaak', dailyBusy: 'Bezig · {t}',
      best: 'Record {t}', statsSolved: '🔎 Zaken opgelost: {n}', statsStreak: ' · 🔥 Dagen op rij: {n}',
      victimLine: '😵 {v} is het slachtoffer. Tik op een persoon om de aanwijzingen te zien.', theVictim: ' (het slachtoffer)',
      cellLabel: '{room}, rij {r}, kolom {c}', marked: 'gemarkeerd',
      tLocked: '🔒 {p} is door een hint neergezet.', tBlocked: 'Niemand kan op {the} staan.', tSpot: '🔒 Daar staat iemand van een hint.',
      tDaily: '⏱ Zaak van de dag: de klok loopt door, ook als je weggaat.',
      rulesDaily: '<li>⏱ <b>Zaak van de dag:</b> de klok loopt door, ook als je het spel even weglegt.</li>',
      tAll: 'Iedereen staat. Wie was het? 🔎', tRight: 'Iedereen staat goed! Wie was het? 🔎',
      tHint: '💡 {p} stond hier. +{s} s', tClear: 'Tik nog eens op ↺ om het bord leeg te maken.', tClash: 'Twee mensen staan in dezelfde rij of kolom.',
      tWrong: function (v) { return 'Bijna! ' + (v.n === 1 ? '1 persoon staat' : v.n + ' personen staan') + ' op de verkeerde plek. +' + v.s + ' s'; },
      tNotHim: 'Iedereen staat goed, maar {p} was niet alleen met het slachtoffer. +{s} s',
      tFail: 'Deze zaak lukte niet. Probeer een andere.', tCopied: 'Gekopieerd! Stuur het naar een vriend.',
      didIt: '{p} heeft het gedaan!', aloneWith: 'Alleen met {v} {where}.', yourBest: 'Jouw record ({level}): {t}',
      shareDay: '🔎 Polder Murder · zaak van {d}\nOpgelost in {t} {stars}\n{url}',
      shareFree: '🔎 Polder Murder · zaak #{n} ({level})\nIk loste hem op in {t} {stars}. Kun jij het sneller?\n{url}',
      lbBtn: '🏆 Top 10 van vandaag', lbBtnMe: '🏆 Top 10 van vandaag · jij: #{r}', lbTitle: '🏆 Top 10 van vandaag',
      lbPlayers: function (v) { return v.n === 1 ? '1 speler vandaag' : v.n + ' spelers vandaag'; },
      lbLoading: 'Laden…', lbError: 'De top 10 laden lukt niet.', lbEmpty: 'Nog niemand heeft de zaak van vandaag opgelost. Wees de eerste!',
      lbRuleOld: 'De snelste tijd wint. Elke hint en elke fout telt 30 s erbij. Alleen je eerste oplossing van de dag telt.',
      lbRule: 'De snelste tijd wint. Hints tellen 30 s, 60 s, 90 s… erbij, foute gokken 15 s, 30 s, 45 s… Alleen je eerste oplossing van de dag telt.',
      lbResets: 'Nieuwe zaak over {t}', lbHm: '{h} u {m} min', lbM: '{m} min', lbOwner: 'Maker van Polder Murder',
      lbYou: 'Jij: ', lbCode: ' · naamcode ', lbShow: 'toon', lbHide: 'verberg',
      lbCodeHint: 'Zelfde naam en code als in Polder Dash, Ditch Jumper en Stampede. Houd de code geheim, net als een wachtwoord.',
      lbNoName: 'Heb je al een naam uit Polder Dash of op een andere telefoon? Gebruik die hier met je naamcode.',
      lbChange: 'Andere naam · naamcode gebruiken', lbHaveCode: 'Ik heb een naamcode',
      lbNamePh: 'Je naam', lbCodePh: 'Naamcode', lbSave: 'Opslaan', lbPost: 'Zet me in de lijst', lbBack: 'Terug',
      lbPick: 'Kies een naam om je tijd in de lijst te zetten.',
      lbPriv: '🙈 Gebruik niet je echte naam: iedereen kan hem zien.',
      lbSending: 'Je tijd wordt verstuurd…', lbWinRank: '🏆 #{r} van {n} vandaag', lbWinRankDay: '🏆 #{r} van {n} · zaak van {d}',
      lbWinOld: 'Je stond al in de lijst. Alleen je eerste oplossing telt: #{r} van {n}.',
      lbJoin: '🏆 Zet je tijd in de top 10', lbView: '🏆 Top 10', lbFirstOnly: 'Alleen je eerste oplossing van de dag telt voor de top 10.',
      lbOffline: 'Geen verbinding. Je tijd wordt later verstuurd.', lbCant: 'Deze tijd kan niet in de top 10.',
      lbLate: 'Deze tijd kan niet in de top 10: er was geen verbinding toen je begon.',
      lbTaken: 'Deze naam is al bezet. Is hij van jou? Vul je naamcode in. Die staat onder 🏆 in Polder Dash, Ditch Jumper of Stampede. Niet van jou? Kies een andere naam.',
      lbWrongCode: 'Die code hoort niet bij deze naam.', lbBadName: 'Kies een andere naam: 3–12 letters of cijfers, niets grofs.',
      lbBadCode: 'Een naamcode heeft 8 letters en cijfers, zoals ABCD-2345.', lbSlow: 'Te veel pogingen. Probeer het later nog eens.',
      lbErr: 'Er ging iets mis. Probeer het later nog eens.', lbWelcome: 'Welkom terug, {n}!', lbNamed: 'Je naam is nu {n}.',
    },
    de: {
      title: 'Polder Murder: Wer war es auf dem Bauernhof?',
      tag: 'Auf dem Bauernhof wurde jemand ermordet.<br>Wer war es?',
      cont: '▶ Fall fortsetzen', daily: '🗓 Fall des Tages', free: 'Freie Fälle',
      newHint: 'Neu hier? Fang mit Leicht an.', howBtn: '❓ So geht’s', more: 'Mehr Spiele von DDD Games',
      aMenu: 'Menü', aTime: 'Zeit', aHow: 'So geht’s', aSound: 'Ton an/aus', aFarm: 'Der Bauernhof', aPeople: 'Personen', aLang: 'Sprache',
      hint: '💡 Tipp', clear: '↺ Löschen', accuse: '🔎 Wer war’s?', closed: '🏁 Gelöst',
      rulesTitle: 'So geht’s',
      rules: '<li><b>In jeder Reihe und in jeder Spalte steht genau eine Person.</b></li>' +
        '<li>Auf einer 🐄 Kuh, einem 🌳 Baum oder einem 🚜 Traktor kann niemand stehen. Auf einem 🪑 Stuhl oder in den 🌷 Tulpen <i>schon</i>.</li>' +
        '<li>Lies die Hinweise. <b>Neben</b> heißt links, rechts, oben oder unten. <b>Weiter oben</b> heißt in einer Reihe näher am oberen Rand.</li>' +
        '<li>Der Mörder war die <b>einzige Person, die allein mit dem Opfer</b> 😵 in einem Raum war.</li>',
      rulesHint: '<li>Festgefahren? Ein 💡 <b>Tipp</b> stellt eine Person für dich hin: +30 s, der nächste +60 s, dann +90 s… Eine falsche Vermutung kostet weniger: +15 s, dann +30 s, +45 s…</li>',
      how: '<b>Tippe auf eine Person</b>, dann auf ein Feld. Tippe sie nochmal an, um sie wieder aufzuheben.<br>Tippe auf ein leeres Feld für ein ✕. Tippe auf einen Hinweis, um ihn abzuhaken.',
      gotIt: 'Alles klar!',
      accTitle: '🔎 Wer war’s?', accSub: 'Wer war allein mit {v} 😵?', notSure: 'Noch nicht sicher',
      winTitle: 'FALL GELÖST!', sTime: 'Zeit', sHints: 'Tipps', sMist: 'Fehler', newBest: 'NEUER REKORD!',
      next: '▶ Nächster Fall', nextFree: '▶ Freien Fall spielen', share: '📤 Teilen', look: '👀 Ansehen', menu: 'Menü',
      caseNum: 'Fall #{n}', caseDay: 'Fall vom {d}', same: 'derselbe Fall für alle',
      dailySub: '{level} · derselbe Fall für alle', dailyDone: '✓ Gelöst in {t} {stars} · morgen ein neuer Fall', dailyBusy: 'Angefangen · {t}',
      best: 'Rekord {t}', statsSolved: '🔎 Gelöste Fälle: {n}', statsStreak: ' · 🔥 Tage in Folge: {n}',
      victimLine: '😵 {v} ist das Opfer. Tippe auf eine Person, um ihre Hinweise zu sehen.', theVictim: ' (das Opfer)',
      cellLabel: '{room}, Reihe {r}, Spalte {c}', marked: 'markiert',
      tLocked: '🔒 {p} wurde durch einen Tipp gesetzt.', tBlocked: 'Auf {the} kann niemand stehen.', tSpot: '🔒 Dieser Platz gehört zu einem Tipp.',
      tDaily: '⏱ Fall des Tages: Die Uhr läuft weiter, auch wenn du weggehst.',
      rulesDaily: '<li>⏱ <b>Fall des Tages:</b> Die Uhr läuft weiter, auch wenn du das Spiel verlässt.</li>',
      tAll: 'Alle stehen. Wer war’s? 🔎', tRight: 'Alle stehen richtig! Wer war’s? 🔎',
      tHint: '💡 {p} stand hier. +{s} s', tClear: 'Tippe nochmal auf ↺, um das Feld zu leeren.', tClash: 'Zwei Personen stehen in derselben Reihe oder Spalte.',
      tWrong: function (v) { return 'Fast! ' + (v.n === 1 ? '1 Person steht' : v.n + ' Personen stehen') + ' an der falschen Stelle. +' + v.s + ' s'; },
      tNotHim: 'Alle stehen richtig, aber {p} war nicht allein mit dem Opfer. +{s} s',
      tFail: 'Dieser Fall ging nicht. Versuch einen anderen.', tCopied: 'Kopiert! Schick es einem Freund.',
      didIt: '{p} war es!', aloneWith: 'Allein mit {v} {where}.', yourBest: 'Dein Rekord ({level}): {t}',
      shareDay: '🔎 Polder Murder · Fall vom {d}\nGelöst in {t} {stars}\n{url}',
      shareFree: '🔎 Polder Murder · Fall #{n} ({level})\nIch habe ihn in {t} gelöst {stars}. Schaffst du es schneller?\n{url}',
      lbBtn: '🏆 Top 10 von heute', lbBtnMe: '🏆 Top 10 von heute · du: #{r}', lbTitle: '🏆 Top 10 von heute',
      lbPlayers: function (v) { return v.n === 1 ? '1 Spieler heute' : v.n + ' Spieler heute'; },
      lbLoading: 'Lädt…', lbError: 'Die Top 10 konnte nicht geladen werden.', lbEmpty: 'Noch hat niemand den Fall von heute gelöst. Sei der Erste!',
      lbRuleOld: 'Die schnellste Zeit gewinnt. Jeder Tipp und jeder Fehler zählt 30 s dazu. Nur deine erste Lösung des Tages zählt.',
      lbRule: 'Die schnellste Zeit gewinnt. Tipps zählen 30 s, 60 s, 90 s… dazu, falsche Vermutungen 15 s, 30 s, 45 s… Nur deine erste Lösung des Tages zählt.',
      lbResets: 'Neuer Fall in {t}', lbHm: '{h} Std. {m} Min.', lbM: '{m} Min.', lbOwner: 'Macher von Polder Murder',
      lbYou: 'Du: ', lbCode: ' · Namenscode ', lbShow: 'zeigen', lbHide: 'verbergen',
      lbCodeHint: 'Gleicher Name und Code wie in Polder Dash, Ditch Jumper und Stampede. Halte den Code geheim, wie ein Passwort.',
      lbNoName: 'Hast du schon einen Namen aus Polder Dash oder auf einem anderen Handy? Nutze ihn hier mit deinem Namenscode.',
      lbChange: 'Anderer Name · Namenscode nutzen', lbHaveCode: 'Ich habe einen Namenscode',
      lbNamePh: 'Dein Name', lbCodePh: 'Namenscode', lbSave: 'Speichern', lbPost: 'Eintragen', lbBack: 'Zurück',
      lbPick: 'Wähle einen Namen, um deine Zeit einzutragen.',
      lbPriv: '🙈 Nimm nicht deinen echten Namen: Alle können ihn sehen.',
      lbSending: 'Deine Zeit wird gesendet…', lbWinRank: '🏆 Platz {r} von {n} heute', lbWinRankDay: '🏆 Platz {r} von {n} · Fall vom {d}',
      lbWinOld: 'Du stehst schon in der Liste. Nur deine erste Lösung zählt: Platz {r} von {n}.',
      lbJoin: '🏆 Trag deine Zeit in die Top 10 ein', lbView: '🏆 Top 10', lbFirstOnly: 'Nur deine erste Lösung des Tages zählt für die Top 10.',
      lbOffline: 'Keine Verbindung. Deine Zeit wird später gesendet.', lbCant: 'Diese Zeit kann nicht in die Top 10.',
      lbLate: 'Diese Zeit kann nicht in die Top 10: Beim Start gab es keine Verbindung.',
      lbTaken: 'Dieser Name ist vergeben. Ist es deiner? Gib deinen Namenscode ein. Du findest ihn unter 🏆 in Polder Dash, Ditch Jumper oder Stampede. Nicht deiner? Wähle einen anderen Namen.',
      lbWrongCode: 'Dieser Code passt nicht zu diesem Namen.', lbBadName: 'Wähle einen anderen Namen: 3–12 Buchstaben oder Zahlen, nichts Unhöfliches.',
      lbBadCode: 'Ein Namenscode hat 8 Buchstaben und Zahlen, z. B. ABCD-2345.', lbSlow: 'Zu viele Versuche. Versuch es später noch mal.',
      lbErr: 'Etwas ist schiefgelaufen. Versuch es später noch mal.', lbWelcome: 'Willkommen zurück, {n}!', lbNamed: 'Dein Name ist jetzt {n}.',
    },
  };

  var LEVELS = {
    en: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
    nl: { easy: 'Makkelijk', medium: 'Gemiddeld', hard: 'Moeilijk' },
    de: { easy: 'Leicht', medium: 'Mittel', hard: 'Schwer' },
  };

  // namen per id (engine.js); short = naam in de bak onder het bord
  var PEOPLE = {
    joop:  { en: 'Farmer Joop', nl: 'Boer Joop', de: 'Bauer Joop' },
    truus: { en: 'Granny Truus', nl: 'Oma Truus', de: 'Oma Truus' },
    lady:  { en: 'the White Lady', nl: 'de Witte Dame', de: 'die Weiße Frau', short: { en: 'Lady', nl: 'Dame', de: 'Frau' } },
    wolf:  { en: 'the Waterwolf', nl: 'de Waterwolf', de: 'der Wasserwolf' },
    stro:  { en: 'Scarecrow Stro', nl: 'Vogelverschrikker Stro', de: 'Vogelscheuche Stro' },
    dirk:  { en: 'Dirk the Duck', nl: 'Dirk de Eend', de: 'Dirk die Ente' },
    kees:  { en: 'Fisherman Kees', nl: 'Visser Kees', de: 'Fischer Kees' },
    ruud:  { en: 'Ruud the Rooster', nl: 'Ruud de Haan', de: 'Ruud der Hahn' },
    henk:  { en: 'Mayor Henk', nl: 'Burgemeester Henk', de: 'Bürgermeister Henk' },
    piet:  { en: 'Postman Piet', nl: 'Postbode Piet', de: 'Briefträger Piet' },
    wim:   { en: 'Cheese Judge Wim', nl: 'Kaaskeurder Wim', de: 'Käseprüfer Wim' },
    els:   { en: 'Teacher Els', nl: 'Juf Els', de: 'Lehrerin Els' },
    bep:   { en: 'Aunt Bep', nl: 'Tante Bep', de: 'Tante Bep' },
  };

  // kamers op hun Engelse naam (zo staan ze in engine.js); pre = woordjes ervoor ("in de", "im", "auf dem");
  // derde (optioneel): lange naam met een zacht afbreekstreepje, voor het label op het bord als het op twee regels moet
  var ROOMS = {
    Barn:    { nl: ['Schuur', 'in de '],      de: ['Scheune', 'in der '] },
    Kitchen: { nl: ['Keuken', 'in de '],      de: ['Küche', 'in der '] },
    Mill:    { nl: ['Molen', 'in de '],       de: ['Mühle', 'in der '] },
    Cellar:  { nl: ['Kelder', 'in de '],      de: ['Keller', 'im '] },
    Garden:  { nl: ['Tuin', 'in de '],        de: ['Garten', 'im '] },
    Stable:  { nl: ['Stal', 'in de '],        de: ['Stall', 'im '] },
    Coop:    { nl: ['Kippenhok', 'in het ', 'Kippen\u00ADhok'],  de: ['Hühnerstall', 'im ', 'Hühner\u00ADstall'] },
    Orchard: { nl: ['Boomgaard', 'in de ', 'Boom\u00ADgaard'],   de: ['Obstgarten', 'im ', 'Obst\u00ADgarten'] },
    Shed:    { nl: ['Loods', 'in de '],       de: ['Schuppen', 'im '] },
    Chapel:  { nl: ['Kapel', 'in de '],       de: ['Kapelle', 'in der '] },
    Pigsty:  { nl: ['Varkenshok', 'in het ', 'Varkens\u00ADhok'], de: ['Schweinestall', 'im ', 'Schweine\u00ADstall'] },
    Attic:   { nl: ['Zolder', 'op '],         de: ['Dachboden', 'auf dem ', 'Dach\u00ADboden'] },
  };

  // dingen: naam, lidwoord na "naast"/"met" (a), en "de/der/the ..." voor de melding als je erop tikt
  var THINGS = {
    cow:     { en: ['cow', 'a', 'the cow'], nl: ['koe', 'een', 'de koe'], de: ['Kuh', 'einer', 'der Kuh'] },
    tree:    { en: ['tree', 'a', 'the tree'], nl: ['boom', 'een', 'de boom'], de: ['Baum', 'einem', 'dem Baum'] },
    tractor: { en: ['tractor', 'a', 'the tractor'], nl: ['tractor', 'een', 'de tractor'], de: ['Traktor', 'einem', 'dem Traktor'] },
    chair:   { en: ['chair', 'a', 'the chair'], nl: ['stoel', 'een', 'de stoel'], de: ['Stuhl', 'einem', 'dem Stuhl'] },
    tulips:  { en: ['tulips', '', 'the tulips'], nl: ['tulpen', '', 'de tulpen'], de: ['Tulpen', '', 'den Tulpen'] },
  };

  // aanwijzingen: {A} {B} = personen, {R} = kamer, {T} = ding (worden labels); {pre} en {a} zijn gewone tekst
  var CLUES = {
    en: {
      in: '{A} was {pre}{R}.', notin: '{A} was not {pre}{R}.',
      on_chair: '{A} was sitting on a {T}.', on_tulips: '{A} was standing in the {T}.',
      next: '{A} was next to {a} {T}.', corner: '{A} was in a corner.',
      row0: '{A} was in the top row.', row1: '{A} was in the bottom row.',
      col0: '{A} was in the left column.', col1: '{A} was in the right column.',
      roomwith: '{A} was in a room with {a} {T}.', same: '{A} and {B} were in the same room.',
      diag: '{A} and {B} stood diagonally next to each other.',
      above: '{A} was higher up than {B}.', left: '{A} was further left than {B}.',
    },
    nl: {
      in: '{A} was {pre}{R}.', notin: '{A} was niet {pre}{R}.',
      on_chair: '{A} zat op een {T}.', on_tulips: '{A} stond in de {T}.',
      next: '{A} stond naast {a} {T}.', corner: '{A} stond in een hoek.',
      row0: '{A} stond in de bovenste rij.', row1: '{A} stond in de onderste rij.',
      col0: '{A} stond in de linkerkolom.', col1: '{A} stond in de rechterkolom.',
      roomwith: '{A} was in een kamer met {a} {T}.', same: '{A} en {B} waren in dezelfde kamer.',
      diag: '{A} en {B} stonden schuin naast elkaar.',
      above: '{A} stond hoger dan {B}.', left: '{A} stond verder naar links dan {B}.',
    },
    de: {
      in: '{A} war {pre}{R}.', notin: '{A} war nicht {pre}{R}.',
      on_chair: '{A} saß auf einem {T}.', on_tulips: '{A} stand in den {T}.',
      next: '{A} stand neben {a} {T}.', corner: '{A} stand in einer Ecke.',
      row0: '{A} stand in der obersten Reihe.', row1: '{A} stand in der untersten Reihe.',
      col0: '{A} stand in der linken Spalte.', col1: '{A} stand in der rechten Spalte.',
      roomwith: '{A} war in einem Raum mit {a} {T}.', same: '{A} und {B} waren im selben Raum.',
      diag: '{A} und {B} standen schräg nebeneinander.',
      above: '{A} stand weiter oben als {B}.', left: '{A} stand weiter links als {B}.',
    },
  };

  var MONTHS = {
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    nl: ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'],
    de: ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'],
  };

  // ---------- welke taal ----------
  function pickStart() {
    var m = /[?&]lang=(en|nl|de)\b/.exec(location.search);
    if (m) { save(m[1]); return m[1]; }
    try { var s = JSON.parse(localStorage.getItem('poldermurder.lang')); if (LANGS.indexOf(s) >= 0) return s; } catch (e) { /* */ }
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    for (var i = 0; i < list.length; i++) {
      var c = String(list[i] || '').slice(0, 2).toLowerCase();
      if (LANGS.indexOf(c) >= 0) return c;
    }
    return 'en';
  }
  function save(c) { try { localStorage.setItem('poldermurder.lang', JSON.stringify(c)); } catch (e) { /* privé-venster */ } }

  var code = pickStart(), fns = [];

  function fill(s, v) {
    return String(s).replace(/\{(\w+)\}/g, function (all, k) { return v && v[k] !== undefined ? v[k] : all; });
  }
  function t(key, v) {
    var s = UI[code][key];
    if (s === undefined) s = UI.en[key];
    if (typeof s === 'function') return s(v || {});
    return s === undefined ? key : fill(s, v);
  }
  function person(who) {
    var P = PEOPLE[who.id];
    return {
      name: P && P[code] ? P[code] : who.name,
      short: P && P.short && P.short[code] ? P.short[code] : who.short,
    };
  }
  function room(en) {
    var R = ROOMS[en];
    if (code === 'en' || !R || !R[code]) return { name: en, pre: 'in the ', label: en };
    return { name: R[code][0], pre: R[code][1], label: R[code][2] || R[code][0] };
  }
  function thing(key) {
    var T = THINGS[key][code] || THINGS[key].en;
    return { name: T[0], a: T[1], the: T[2] };
  }
  function level(lv) { return LEVELS[code][lv] || LEVELS.en[lv] || lv; }
  function day(s) {
    var p = s.split('-'), d = +p[2], mo = MONTHS[code][+p[1] - 1];
    return code === 'de' ? d + '. ' + mo : d + ' ' + mo;
  }
  // aanwijzing → stukjes: tekst, {person}, {room}, {thing}
  function clue(cl, roomNames) {
    var key = cl.t;
    if (key === 'on') key = cl.thing === 'chair' ? 'on_chair' : 'on_tulips';
    else if (key === 'row' || key === 'col') key += cl.v === 0 ? '0' : '1';
    var s = CLUES[code][key] || CLUES.en[key] || '';
    var v = {};
    if (cl.room !== undefined) v.pre = room(roomNames[cl.room]).pre;
    if (cl.thing) v.a = thing(cl.thing).a;
    s = s.replace(/\{(pre|a)\}/g, function (all, k) { return v[k] !== undefined ? v[k] : ''; });
    var out = [];
    s.split(/(\{[ABRT]\})/).forEach(function (bit) {
      if (bit === '{A}') out.push({ person: cl.p });
      else if (bit === '{B}') out.push({ person: cl.q });
      else if (bit === '{R}') out.push({ room: cl.room });
      else if (bit === '{T}') out.push({ thing: cl.thing });
      else if (bit) out.push(bit);
    });
    return out;
  }

  // vaste teksten in de pagina: data-t (tekst), data-th (eigen opmaak uit deze lijst), data-ta (aria-label), data-tp (placeholder)
  function apply() {
    document.documentElement.lang = code;
    document.title = t('title');
    var i, els = document.querySelectorAll('[data-t]');
    for (i = 0; i < els.length; i++) els[i].textContent = t(els[i].getAttribute('data-t'));
    els = document.querySelectorAll('[data-th]');
    for (i = 0; i < els.length; i++) els[i].innerHTML = t(els[i].getAttribute('data-th'));
    els = document.querySelectorAll('[data-ta]');
    for (i = 0; i < els.length; i++) els[i].setAttribute('aria-label', t(els[i].getAttribute('data-ta')));
    els = document.querySelectorAll('[data-tp]');
    for (i = 0; i < els.length; i++) els[i].setAttribute('placeholder', t(els[i].getAttribute('data-tp')));
    els = document.querySelectorAll('[data-lang]');
    for (i = 0; i < els.length; i++) {
      var on = els[i].getAttribute('data-lang') === code;
      els[i].classList.toggle('on', on);
      els[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  function set(c) {
    if (LANGS.indexOf(c) < 0 || c === code) return;
    code = c; save(c); apply();
    for (var i = 0; i < fns.length; i++) { try { fns[i](c); } catch (e) { if (window.console) console.warn(e); } }
  }

  window.PMLang = {
    list: LANGS,
    get: function () { return code; },
    set: set, onChange: function (fn) { fns.push(fn); }, apply: apply,
    t: t, person: person, room: room, thing: thing, level: level, day: day, clue: clue,
  };
})();
