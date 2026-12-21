// Openings for the opening trainer: a small repertoire for White and for Black, made for learners.
// Each course is one colour; in every position of a colour you always play the same move (checked by tools/chess/check-openings.mjs),
// the other side may answer in different ways (the lines). Moves in English SAN, from the start position.
// Levels: how far a line goes (in moves of the whole game, both sides): beginner 6, intermediate 10, advanced the whole line.
export const OP_LEVELS = { beginner: 6, intermediate: 10, advanced: 99 };

export const COURSES = [
  {
    id: 'italian', side: 'w',
    name: { en: 'Italian Game', nl: 'Italiaanse partij', de: 'Italienische Partie' },
    about: {
      en: '1.e4 e5 2.Nf3 Nc6 3.Bc4: knight and bishop out fast, aim at f7, then castle. Also what to do when Black does not play 2...Nc6.',
      nl: '1.e4 e5 2.Pf3 Pc6 3.Lc4: paard en loper snel eruit, mikken op f7, dan rokeren. Ook wat je doet als zwart geen 2...Pc6 speelt.',
      de: '1.e4 e5 2.Sf3 Sc6 3.Lc4: Springer und Läufer schnell heraus, auf f7 zielen, dann rochieren. Auch was du tust, wenn Schwarz nicht 2...Sc6 spielt.',
    },
    lines: [
      ['Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3'],
      ['Two Knights', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3 Bg4 Nbd2'],
      ['Hungarian Defence', 'e4 e5 Nf3 Nc6 Bc4 Be7 d4 exd4 Nxd4 Nf6 Nc3 O-O O-O d6 h3'],
      ['Philidor Defence', 'e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O O-O Re1 c6 a4'],
      ['Petrov Defence', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7 c4'],
    ],
  },
  {
    id: 'e4other', side: 'w',
    name: { en: '1.e4: other answers', nl: '1.e4: andere antwoorden', de: '1.e4: andere Antworten' },
    about: {
      en: 'When Black does not play 1...e5: the Sicilian, French, Caro-Kann and Scandinavian. Take the centre with d4 and develop.',
      nl: 'Als zwart geen 1...e5 speelt: Siciliaans, Frans, Caro-Kann en Scandinavisch. Neem het centrum met d4 en ontwikkel.',
      de: 'Wenn Schwarz nicht 1...e5 spielt: Sizilianisch, Französisch, Caro-Kann und Skandinavisch. Nimm das Zentrum mit d4 und entwickle.',
    },
    lines: [
      ['Sicilian: Najdorf', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O'],
      ['Sicilian: ...Nc6', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5'],
      ['Sicilian: ...e6', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Nxc6 bxc6 e5 Nd5 Ne4'],
      ['French: Steinitz', 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5 Nf3 Nc6 Be3 cxd4 Nxd4 Bc5 Qd2'],
      ['French: Winawer', 'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7 Nf3 Qa5 Bd2 Nbc6 Be2'],
      ['French: Rubinstein', 'e4 e6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Nf3 Ngf6 Nxf6+ Nxf6 Bd3 c5 dxc5 Bxc5 O-O'],
      ['Caro-Kann', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3'],
      ['Scandinavian: ...Qxd5', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6 Qe2'],
      ['Scandinavian: ...Nf6', 'e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 c4 Nb6 Nc3 Bg7 h3'],
    ],
  },
  {
    id: 'qg', side: 'w',
    name: { en: "Queen's Gambit", nl: 'Damegambiet', de: 'Damengambit' },
    about: {
      en: '1.d4 d5 2.c4: you offer a pawn to win the centre. Against the Declined, the Slav and the Accepted.',
      nl: '1.d4 d5 2.c4: je biedt een pion aan om het centrum te winnen. Tegen het geweigerde, het Slavisch en het aangenomen gambiet.',
      de: '1.d4 d5 2.c4: du bietest einen Bauern an, um das Zentrum zu gewinnen. Gegen das abgelehnte, das slawische und das angenommene Gambit.',
    },
    lines: [
      ['Declined', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7'],
      ['Slav', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O Qe2'],
      ['Accepted', 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6 dxc5 Qxd1 Rxd1 Bxc5'],
    ],
  },
  {
    id: 'd4nf6', side: 'w',
    name: { en: '1.d4: Indian defences', nl: '1.d4: Indische verdedigingen', de: '1.d4: Indische Verteidigungen' },
    about: {
      en: 'When Black plays 1...Nf6 or 1...f5: the Nimzo-Indian, the King’s Indian and the Dutch. Space in the centre with c4 and Nc3.',
      nl: 'Als zwart 1...Pf6 of 1...f5 speelt: Nimzo-Indisch, Koningsindisch en Hollands. Ruimte in het centrum met c4 en Pc3.',
      de: 'Wenn Schwarz 1...Sf6 oder 1...f5 spielt: Nimzowitsch-Indisch, Königsindisch und Holländisch. Raum im Zentrum mit c4 und Sc3.',
    },
    lines: [
      ['Nimzo-Indian', 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6 a3 Bxc3 bxc3'],
      ["King's Indian", 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1'],
      ['Dutch', 'd4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6 Nc3'],
    ],
  },
  {
    id: 'e5', side: 'b',
    name: { en: '1.e4 e5 for Black', nl: '1.e4 e5 met zwart', de: '1.e4 e5 mit Schwarz' },
    about: {
      en: 'Answer 1.e4 with 1...e5, then knights out and the bishop to c5 or e7. Against the Italian, Spanish, Scotch, Four Knights, the gambits and more.',
      nl: 'Antwoord op 1.e4 met 1...e5, dan de paarden eruit en de loper naar c5 of e7. Tegen Italiaans, Spaans, Schots, Vierpaardenspel, de gambieten en meer.',
      de: 'Antworte auf 1.e4 mit 1...e5, dann die Springer heraus und den Läufer nach c5 oder e7. Gegen Italienisch, Spanisch, Schottisch, Vierspringer, die Gambits und mehr.',
    },
    lines: [
      ['Italian: quiet', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7'],
      ['Italian: with d4', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5 Qb3 Nce7'],
      ['Italian: Ng5', 'e4 e5 Nf3 Nc6 Bc4 Bc5 Ng5 Nh6 O-O O-O d3 d6'],
      ['Evans Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O Nge7'],
      ['Early queen: Qh5', 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Ne2 Bg7 Nbc3 d6'],
      ['Early queen: Qf3', 'e4 e5 Bc4 Nf6 Qf3 Nc6 Ne2 Bc5 c3 d6'],
      ['Spanish', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Bb7'],
      ['Spanish: Exchange', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4 c5 Nb3 Qxd1 Rxd1'],
      ['Scotch', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4 Ba6'],
      ['Four Knights', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6 Bg5 Bxc3 bxc3'],
      ["King's Gambit", 'e4 e5 f4 exf4 Nf3 d5 exd5 Nf6 Bc4 Nxd5 O-O Be7'],
      ['Vienna', 'e4 e5 Nc3 Nf6 Bc4 Nc6 d3 Bc5 Nf3 d6 O-O O-O'],
      ['Vienna Gambit', 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4 O-O Bd3 f5'],
      ['Centre Game', 'e4 e5 d4 exd4 Qxd4 Nc6 Qe3 Nf6 Nc3 Bb4 Bd2 O-O O-O-O Re8'],
      ["Bishop's Opening", 'e4 e5 Bc4 Nf6 d3 c6 Nf3 d5 Bb3 Bd6'],
    ],
  },
  {
    id: 'qgd', side: 'b',
    name: { en: '1.d4 d5 for Black', nl: '1.d4 d5 met zwart', de: '1.d4 d5 mit Schwarz' },
    about: {
      en: 'Answer 1.d4 with 1...d5 and ...e6: a solid wall in the centre (the Queen’s Gambit Declined). Also against the London and the Colle.',
      nl: 'Antwoord op 1.d4 met 1...d5 en ...e6: een stevige muur in het centrum (het geweigerd damegambiet). Ook tegen het Londen- en het Colle-systeem.',
      de: 'Antworte auf 1.d4 mit 1...d5 und ...e6: eine feste Mauer im Zentrum (das abgelehnte Damengambit). Auch gegen das London- und das Colle-System.',
    },
    lines: [
      ['Declined', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6'],
      ['Declined: Exchange', 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 c6 Bd3 Nbd7 Qc2 O-O'],
      ['Catalan', 'd4 d5 c4 e6 Nf3 Nf6 g3 Be7 Bg2 O-O O-O dxc4 Qc2 a6'],
      ['2.Nf3 and c4', 'd4 d5 Nf3 Nf6 c4 e6 Nc3 Be7 Bf4 O-O e3 c5'],
      ['London System', 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O Bd3'],
      ['Colle System', 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 b3 Nc6 O-O Bd6 Bb2 O-O'],
    ],
  },
  {
    id: 'flank', side: 'b',
    name: { en: 'Against 1.c4, 1.Nf3, 1.g3', nl: 'Tegen 1.c4, 1.Pf3, 1.g3', de: 'Gegen 1.c4, 1.Sf3, 1.g3' },
    about: {
      en: 'When White does not start with a centre pawn: take the centre yourself with ...e5 or ...d5 and develop quickly.',
      nl: 'Als wit niet met een centrumpion begint: neem zelf het centrum met ...e5 of ...d5 en ontwikkel snel.',
      de: 'Wenn Weiß nicht mit einem Zentrumsbauern beginnt: Nimm selbst das Zentrum mit ...e5 oder ...d5 und entwickle schnell.',
    },
    lines: [
      ['English', 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 d3 O-O'],
      ['English: g3 first', 'c4 e5 g3 Nf6 Bg2 d5 cxd5 Nxd5 Nc3 Nb6 Nf3 Nc6 O-O Be7'],
      ['1.g3', 'g3 d5 Bg2 e5 d3 Nf6 Nf3 Nc6 O-O Be7'],
      ['Réti', 'Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7 d3 O-O Nbd2 c5 e4 Nc6'],
      ['Réti: d4', 'Nf3 d5 d4 Nf6 c4 e6 Nc3 Be7 Bg5 O-O'],
    ],
  },
];
