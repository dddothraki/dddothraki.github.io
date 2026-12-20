// Lessons and challenges. Positions are FEN strings, moves are SAN ("Nf3", "exd5", "O-O").
// Step types:
//   show: an example. `line` is played move by move with a comment for each move (t).
//   try:  the player finds the move(s). `line` alternates player / opponent moves, starting with the player.
//         also: other first moves that are fine too ({ SAN: message }).
//         good: any player move within this many centipawns of the best move is accepted (checked by the computer).
//         anyMate: any checkmating move is accepted.
//         mateIn: the player must give mate in this many moves; the computer defends if the player leaves the line.
// Arrows: 'e2e4' (green), 'e2e4:r' (red), ':b' blue, ':y' yellow. Marks: 'e4:r' etc.

export const CHAPTERS = [
  { n: 1, title: 'Game plan', sub: 'What to do from the first move to the endgame' },
  { n: 2, title: 'Attack: common tactics', sub: 'Forks, pins, skewers and discovered attacks' },
  { n: 3, title: 'Defend', sub: 'How to answer threats, checks and early attacks' },
  { n: 4, title: 'Checkmate patterns', sub: 'The mates you will see again and again' },
  { n: 5, title: 'Combinations', sub: 'Several forcing moves in a row to win the game' },
];

export const LESSONS = [
  // ---------------------------------------------------------------- 1. Game plan
  {
    id: 'values', ch: 1, title: 'What are the pieces worth?',
    intro: [
      'Not all pieces are equal. Use these points to decide if a trade is good for you:',
      '**Pawn 1 · Knight 3 · Bishop 3 · Rook 5 · Queen 9.** The king has no price: if it is checkmated, the game is over.',
      'A good trade wins points. Giving a knight (3) for a rook (5) is good. Giving your queen (9) for a pawn (1) is a disaster.',
      'Before every capture ask two questions: **what do I win, and what can my opponent take back?**',
    ],
    steps: [
      { type: 'show', fen: '6k1/5p1p/4r1p1/8/5N2/8/5PPP/6K1 w - - 0 1', text: 'White\'s knight can take the rook on e6. The rook is defended by the pawn on f7. Is it still a good idea?',
        arrows: ['f4e6', 'f7e6:r'],
        line: [
          { m: 'Nxe6', t: 'The knight (3) takes the rook (5).' },
          { m: 'fxe6', t: 'Black takes back. White gave 3 points and won 5: **+2 for White**. A good trade!' },
        ] },
      { type: 'show', fen: '4k3/8/2p5/3p4/8/8/8/3QK3 w - - 0 1', text: 'Now a bad trade. The pawn on d5 is defended by the pawn on c6.',
        arrows: ['d1d5:r', 'c6d5:r'],
        line: [
          { m: 'Qxd5', t: 'The queen (9) grabs a pawn (1)...' },
          { m: 'cxd5', t: '...and is taken. White lost 9 and won 1. **Never do this!**' },
        ] },
      { type: 'try', fen: '6k1/5ppp/p7/1r2p3/3b4/2N5/5PPP/3Q2K1 w - - 0 1', task: 'White to move. Two captures are possible. Pick the one that **wins points**.',
        hint: 'The bishop on d4 is defended by a pawn, the rook on b5 too. Compare what you give and what you get.',
        line: ['Nxb5', 'axb5'], done: 'Yes! Knight (3) for rook (5). The queen taking the bishop would lose the queen to the pawn on e5.' },
      { type: 'try', fen: '6k1/5ppp/1n6/3b4/4P3/8/5PPP/3Q2K1 w - - 0 1', task: 'You can take the bishop on d5 with the pawn or with the queen. Which one?',
        hint: 'The knight on b6 defends d5. Take with your cheapest piece.',
        line: ['exd5', 'Nxd5'], done: 'Right: pawn (1) for bishop (3). Taking with the queen would lose her to the knight.' },
    ],
  },
  {
    id: 'opening', ch: 1, title: 'The opening: center, develop, castle',
    intro: [
      'The first ten moves decide a lot. Three simple rules:',
      '**1. Take the center.** Put pawns on e4/d4 (or e5/d5 for Black). Pieces in the center control more squares.',
      '**2. Develop.** Bring your knights and bishops out early, toward the center. A piece at home does nothing.',
      '**3. Castle early.** Your king is safer in the corner, and your rook joins the game.',
      'Try to avoid: moving the same piece twice, bringing your queen out too early, and pushing too many pawns.',
    ],
    steps: [
      { type: 'show', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', text: 'A model opening. Watch how both sides follow the three rules.',
        line: [
          { m: 'e4', t: 'A pawn in the center. It also opens lines for the queen and the bishop.', arrows: ['e4d5:y', 'e4f5:y'] },
          { m: 'e5', t: 'Black does the same.' },
          { m: 'Nf3', t: 'Develops a knight toward the center and attacks the pawn on e5.', arrows: ['f3e5:r'] },
          { m: 'Nc6', t: 'Develops and defends e5.', arrows: ['c6e5:g'] },
          { m: 'Bc4', t: 'The bishop aims at f7, the weakest square near the black king (only the king defends it).', arrows: ['c4f7:r'] },
          { m: 'Bc5', t: 'Black copies the idea and aims at f2.', arrows: ['c5f2:r'] },
          { m: 'O-O', t: 'White castles: the king is safe and the rook comes to f1.' },
          { m: 'Nf6', t: 'Another piece out, attacking e4.', arrows: ['f6e4:r'] },
          { m: 'd3', t: 'Defends e4 and opens the way for the bishop on c1.', arrows: ['d3e4:g'] },
          { m: 'd6', t: 'Same idea for Black.' },
          { m: 'c3', t: 'Prepares d4 later to win more space in the center.' },
          { m: 'O-O', t: 'Both kings are safe and all minor pieces are almost out. A healthy start for both!' },
        ] },
      { type: 'try', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', task: 'The game starts. Take the center with a pawn.',
        hint: 'Push the pawn in front of your king or queen two squares.',
        line: ['e4'], concept: true, also: { d4: 'Great! d4 takes the center just as well as e4.' }, done: 'Perfect. The pawn controls d5 and f5 and frees your bishop and queen.' },
      { type: 'try', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2', task: 'Develop a knight toward the center **and** attack Black\'s pawn on e5.',
        hint: 'The knight on g1 can jump to a square from where it attacks e5.',
        line: ['Nf3'], concept: true, done: 'Yes! Nf3 develops and makes a threat. Black now has to defend e5.' },
      { type: 'try', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', task: 'Your knight and bishop are out. Get your king to safety!',
        hint: 'There is nothing between your king and the rook on h1 anymore.',
        line: ['O-O'], concept: true, done: 'Castled! The king hides behind the pawns and the rook is ready to join the fight.' },
    ],
  },
  {
    id: 'hanging', ch: 1, title: 'Safe or hanging? Count!',
    intro: [
      'A piece is **hanging** when it can be taken for free. Many games are won just by taking hanging pieces, and lost by leaving them.',
      'Is a piece safe? **Count** how many pieces attack it and how many defend it. More attackers than defenders: it can usually be won.',
      'Also look at the values: a piece defended once can still be won if you take it with something cheaper.',
    ],
    steps: [
      { type: 'show', fen: '6k1/5ppp/8/8/1b6/8/3Q1PPP/6K1 w - - 0 1', text: 'The black bishop attacks the queen. But who defends the bishop?',
        arrows: ['b4d2:r'],
        line: [{ m: 'Qxb4', t: 'Nobody! The bishop was hanging and the queen simply takes it. Always check: is the attacker itself defended?' }] },
      { type: 'show', fen: '6k1/5ppp/2n5/4p3/8/3N1N2/5PPP/6K1 w - - 0 1', text: 'The pawn on e5 is attacked **twice** (both knights) and defended **once** (the knight on c6).',
        arrows: ['d3e5', 'f3e5', 'c6e5:r'],
        line: [
          { m: 'Nfxe5', t: 'First capture.' },
          { m: 'Nxe5', t: 'Black takes back.' },
          { m: 'Nxe5', t: 'And White takes again. Two attackers beat one defender: White won a pawn.' },
        ] },
      { type: 'try', fen: '6k1/4bppp/5q2/n7/8/5N2/PP1Q1PPP/6K1 w - - 0 1', task: 'One black piece is hanging. Find it and take it!',
        hint: 'Look at the knight on the edge of the board.',
        line: ['Qxa5'], done: 'Free knight! Nothing defended the knight on a5.' },
      { type: 'try', fen: '6k1/5ppp/5n2/3p4/8/2N2B2/5PPP/6K1 w - - 0 1', task: 'Can you win the pawn on d5? Count attackers and defenders, then start capturing.',
        hint: 'You attack d5 twice (knight and bishop), Black defends it once.',
        line: ['Nxd5', 'Nxd5', 'Bxd5'], also: { Bxd5: 'That works too! After Nxd5 Nxd5 you have won the pawn either way.' },
        done: 'Two against one: you won a pawn.' },
    ],
  },
  {
    id: 'special', ch: 1, title: 'Rules refresher: special moves',
    intro: [
      'Three special moves that many players forget.',
      '**Castling:** the king moves two squares toward a rook and the rook jumps over it. Only if neither has moved, nothing is in between, and the king is not in check and does not cross an attacked square.',
      '**Promotion:** a pawn that reaches the last row becomes a queen (or a rook, bishop or knight).',
      '**En passant:** if an enemy pawn moves two squares and lands right next to your pawn, you may take it as if it had moved only one square. Only on the very next move!',
    ],
    steps: [
      { type: 'show', fen: 'r3k2r/pppq1ppp/2npbn2/4p3/4P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1', text: 'Castling on both sides.',
        line: [
          { m: 'O-O', t: 'Short castling: king to g1, rook to f1.' },
          { m: 'O-O-O', t: 'Long castling: king to c8, rook to d8. Now the rook is already in the middle.' },
        ] },
      { type: 'show', fen: 'k7/3p4/8/4P3/8/8/8/K7 b - - 0 1', text: 'En passant: watch the black pawn.',
        line: [
          { m: 'd5', t: 'The pawn jumps two squares and lands next to the white pawn on e5.', marks: ['d6:y'] },
          { m: 'exd6', t: 'White takes it **en passant**: the pawn moves to d6 and the black pawn on d5 disappears.' },
        ] },
      { type: 'try', fen: 'k7/4P3/1K6/8/8/8/8/8 w - - 0 1', task: 'Promote your pawn, and give checkmate at the same time!',
        hint: 'Push the pawn to e8 and choose a piece that attacks along the row.',
        line: ['e8=Q#'], anyMate: true, done: 'Promotion with checkmate! The white king covers a7 and b7, the new piece covers the whole eighth row.' },
      { type: 'try', fen: 'k7/8/8/3pP3/8/8/8/K7 w - d6 0 1', task: 'Black just played d7-d5. Take the pawn en passant!',
        hint: 'Your pawn on e5 captures diagonally, to the square the black pawn jumped over.',
        line: ['exd6'], concept: true, done: 'En passant! Remember: it is only allowed right after the two-square move.' },
    ],
  },
  {
    id: 'phases', ch: 1, title: 'A plan for every phase',
    intro: [
      '**Opening:** center, develop, castle.',
      '**Middlegame:** look for tactics (chapter 2), attack weak points like an unsafe king, and keep your own pieces safe (chapter 3).',
      '**Endgame:** few pieces are left. Now the king becomes a fighter: bring it to the center. Passed pawns (no enemy pawn can stop them) are gold: push them!',
      '**Ahead in material? Trade pieces.** With fewer pieces on the board, your extra material counts more and your opponent has fewer tricks.',
    ],
    steps: [
      { type: 'show', fen: '3q1rk1/pp3ppp/8/8/8/5N2/PP3PPP/R2Q2K1 w - - 0 1', text: 'White is a knight up. What is the simple plan?',
        line: [
          { m: 'Qxd8', t: 'Trade the queens!' },
          { m: 'Rxd8', t: 'Now Black has no attacking chances and White\'s extra knight will decide the endgame.' },
        ] },
      { type: 'show', fen: '6k1/ppp5/8/8/8/8/PPP5/6K1 w - - 0 1', text: 'An endgame with only kings and pawns. Who gets to the center first?',
        line: [
          { m: 'Kf2', t: 'In the endgame the king walks to the center...' },
          { m: 'Kf7', t: '' },
          { m: 'Ke3', t: '...where it can attack pawns or support its own.' },
          { m: 'Ke6', t: '' },
          { m: 'Kd4', t: 'The white king is first. It is ready to go after the black pawns or escort its own.' },
        ] },
      { type: 'try', fen: '6k1/pp2qppp/2n5/8/8/2N5/PP1BQPPP/6K1 w - - 0 1', task: 'You are a bishop up. Play the simplest plan: trade the queens!',
        hint: 'Your queen can take the black queen. Black takes back with the knight.',
        line: ['Qxe7', 'Nxe7'], concept: true, done: 'Queens are gone. With your extra bishop the endgame is an easy win.' },
      { type: 'try', fen: '6k1/ppp5/8/8/8/8/PPP5/6K1 w - - 0 1', task: 'Endgame! Move your king toward the center as fast as possible.',
        hint: 'Diagonal steps get to the center fastest.',
        line: ['Kf2'], concept: true, also: { Kf1: 'OK, toward the center. Kf2 is a bit faster (diagonal!).', Kg2: 'OK. Kf2 is better: a diagonal step brings the king closer in two directions at once.' },
        done: 'Good. Kings belong in the center in the endgame.' },
    ],
  },

  // ---------------------------------------------------------------- 2. Attack
  {
    id: 'fork', ch: 2, title: 'The fork',
    intro: [
      'A **fork** is one piece attacking two enemy pieces at the same time. Your opponent can only save one of them.',
      'Knights are the best forkers: they jump, and their attack cannot be blocked. The strongest fork includes a **check**: the king must move, then you take the other piece.',
      'Pawns, queens and even kings can fork too.',
    ],
    steps: [
      { type: 'show', fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', text: 'A knight fork. Look at the black king and the rook on a8.',
        line: [
          { m: 'Nc7+', t: 'The knight gives check **and** attacks the rook.', arrows: ['c7e8:r', 'c7a8:r'] },
          { m: 'Ke7', t: 'Black must get out of check.' },
          { m: 'Nxa8', t: 'White takes the rook for free.' },
        ] },
      { type: 'show', fen: '6k1/5ppp/2n1b3/8/3PP3/8/5PPP/6K1 w - - 0 1', text: 'A pawn fork: one little pawn against two pieces.',
        line: [
          { m: 'd5', t: 'The pawn attacks the knight and the bishop.', arrows: ['d5c6:r', 'd5e6:r'] },
          { m: 'Ne5', t: 'Black saves the knight...' },
          { m: 'dxe6', t: '...and loses the bishop.' },
        ] },
      { type: 'try', fen: '3q3k/6pp/8/6N1/8/8/5PPP/6K1 w - - 0 1', task: 'Win the black queen with a knight fork.',
        hint: 'Find a knight move that gives check and attacks d8 at the same time.',
        line: ['Nf7+', 'Kg8', 'Nxd8'], done: 'Royal fork! Check plus attack on the queen.' },
      { type: 'try', fen: 'r5k1/6pp/8/8/8/8/5PPP/3Q2K1 w - - 0 1', task: 'The queen can fork too. Win the rook on a8!',
        hint: 'Find a queen move that checks the king and attacks a8 along a diagonal.',
        line: ['Qd5+', 'Kf8', 'Qxa8+'], done: 'The queen checked the king and hit the rook from the same square.' },
      { type: 'try', fen: '6k1/3r1p1p/6p1/8/4N3/8/5PPP/6K1 w - - 0 1', task: 'Find the knight fork.',
        hint: 'Which square attacks both g8 and d7?',
        line: ['Nf6+', 'Kg7', 'Nxd7'], done: 'The knight on f6 attacked the king and the rook. Nice!' },
    ],
  },
  {
    id: 'pin', ch: 2, title: 'The pin',
    intro: [
      'A **pin** is when a piece cannot (or should not) move, because a more valuable piece is standing behind it on the same line.',
      'If the king is behind it, the pinned piece is not allowed to move at all. Bishops, rooks and queens can pin.',
      'A pinned piece is a great target: attack it again, for example with a pawn. It cannot run away.',
    ],
    steps: [
      { type: 'show', fen: '4k3/5ppp/2n5/1B6/3P4/8/5PPP/6K1 w - - 0 1', text: 'The bishop pins the knight on c6 to the king on e8.',
        arrows: ['b5e8:r'],
        line: [
          { m: 'd5', t: 'Attack the pinned knight with a pawn! The knight may not move, because the king is behind it.', arrows: ['d5c6:r'] },
          { m: 'Kd7', t: 'Black defends the knight with the king...' },
          { m: 'dxc6+', t: '...but the pawn takes it anyway, with check. White won a knight.' },
        ] },
      { type: 'try', fen: '6k1/6pp/8/3q4/8/1P6/4BPPP/6K1 w - - 0 1', task: 'Pin the black queen to the king and win it.',
        hint: 'Put your bishop on the diagonal that runs through the queen to the king on g8.',
        line: ['Bc4', 'Qxc4', 'bxc4'], done: 'The queen was pinned. She had to take the bishop and was lost: 9 for 3.' },
      { type: 'try', fen: '4k3/ppp2ppp/4q3/8/8/8/PPP2KPP/R7 w - - 0 1', task: 'Use your rook to pin the queen to the king.',
        hint: 'The queen and the king are both on the e-file.',
        line: ['Re1', 'Qxe1+', 'Kxe1'], done: 'Rook (5) for queen (9). Your king defended e1, so the pin was deadly.' },
    ],
  },
  {
    id: 'skewer', ch: 2, title: 'The skewer',
    intro: [
      'A **skewer** is a pin the other way around: the valuable piece is in front. When it moves away, you take the piece behind it.',
      'Skewers usually start with a check: the king has to step aside and the piece behind it is lost.',
    ],
    steps: [
      { type: 'show', fen: 'q7/8/8/8/4k3/8/8/5B1K w - - 0 1', text: 'The black king and queen are on the same diagonal.',
        line: [
          { m: 'Bg2+', t: 'Check! And the queen is behind the king.', arrows: ['g2a8:r'] },
          { m: 'Kd4', t: 'The king must step off the diagonal.' },
          { m: 'Bxa8', t: 'And the queen falls. That\'s a skewer.' },
        ] },
      { type: 'try', fen: '7R/8/7K/3k4/8/8/8/3q4 w - - 0 1', task: 'Skewer the king and win the queen.',
        hint: 'King and queen are both on the d-file. Check from the far end.',
        line: ['Rd8+', 'Ke4', 'Rxd1'], done: 'Check on the file, the king steps away, the queen is gone.' },
      { type: 'try', fen: '6r1/8/8/3k4/8/8/8/1Q5K w - - 0 1', task: 'Win the rook on g8 with a queen skewer.',
        hint: 'The king on d5 and the rook on g8 are on one diagonal.',
        line: ['Qb3+', 'Ke5', 'Qxg8'], done: 'Skewered along the diagonal!' },
    ],
  },
  {
    id: 'discovered', ch: 2, title: 'Discovered attack',
    intro: [
      'A **discovered attack**: you move one piece out of the way and uncover an attack by the piece behind it.',
      'The piece that moves can make its own threat. Now there are two threats at once!',
      'If the uncovered attack is a check, it is a **discovered check**. If the moving piece also gives check, it is a **double check**: the king must move.',
    ],
    steps: [
      { type: 'show', fen: '3q4/6k1/8/8/3N4/8/1B6/6K1 w - - 0 1', text: 'The bishop on b2 aims at the black king, but the knight is in the way.',
        arrows: ['b2g7:y'],
        line: [
          { m: 'Nc6+', t: 'The knight jumps away: discovered check from the bishop. And the knight attacks the queen!', arrows: ['b2g7:r', 'c6d8:r'] },
          { m: 'Kg6', t: 'Black has to answer the check.' },
          { m: 'Nxd8', t: 'And the queen is lost.' },
        ] },
      { type: 'try', fen: '4k3/8/q7/8/4N3/8/8/4R1K1 w - - 0 1', task: 'Move the knight with discovered check and win the queen.',
        hint: 'The rook on e1 is waiting behind the knight. Which knight move attacks a6?',
        line: ['Nc5+', 'Kf7', 'Nxa6'], done: 'Discovered check plus an attack on the queen. Black could only deal with the check.' },
      { type: 'try', fen: '3q2k1/5ppp/8/8/8/3B4/5PPP/3R2K1 w - - 0 1', task: 'Your rook is behind your bishop, facing the black queen. Move the bishop with check!',
        hint: 'The bishop can take a pawn next to the king. Then the rook attacks the queen.',
        line: ['Bxh7+', 'Kxh7', 'Rxd8'], done: 'The bishop checked, the rook took the queen. Classic!' },
    ],
  },

  // ---------------------------------------------------------------- 3. Defend
  {
    id: 'attacked', ch: 3, title: 'Your piece is attacked: now what?',
    intro: [
      'When a piece is attacked, don\'t panic. You have four answers: **move it**, **defend it**, **block** the attack, or **capture the attacker**.',
      'First look at who attacks: if the attacker is cheaper than your piece (a pawn attacking a bishop), defending is not enough. Move it or take the attacker.',
      'Best of all: an answer that saves your piece **and** makes a threat. And always look for checks first!',
    ],
    steps: [
      { type: 'show', fen: '6k1/5ppp/8/4p3/3N4/8/5PPP/3Q2K1 w - - 0 1', text: 'The pawn on e5 attacks the knight. The knight is defended by the queen, but that does not help: pawn (1) for knight (3) is a good trade for Black.',
        arrows: ['e5d4:r'],
        line: [{ m: 'Nf5', t: 'So the knight moves to a safe square. On f5 it is also active.' }] },
      { type: 'try', fen: '6k1/5ppp/2n5/4p3/5B2/8/2P2PPP/6K1 w - - 0 1', task: 'Black\'s pawn attacks your bishop. Save it! (Careful: not every square is safe.)',
        hint: 'Taking on e5 loses the bishop to the knight. Just go back to a safe square.',
        line: ['Be3'], good: 60, done: 'Safe! Always check that the new square is not attacked.' },
      { type: 'try', fen: 'r5k1/5ppp/8/8/8/4n3/5PPP/3Q2K1 w - - 0 1', task: 'The knight attacks your queen. What is the best answer?',
        hint: 'Is the knight itself defended? Can you take it?',
        line: ['fxe3'], done: 'Capture the attacker! The knight was not defended.' },
      { type: 'try', fen: '6k1/5ppp/8/2p5/3R4/8/5PPP/6K1 w - - 0 1', task: 'Your rook is attacked by a pawn. Before you run away, look for checks...',
        hint: 'Black\'s king is stuck behind its own pawns.',
        line: ['Rd8#'], anyMate: true, done: 'The rook escaped with checkmate! Always look for checks first.' },
    ],
  },
  {
    id: 'check', ch: 3, title: 'Out of check: move, block or capture',
    intro: [
      'When you are in check you must get out of it. There are three ways: **move the king**, **block** the check, or **capture** the checking piece.',
      'Which is best? Capture if you can do it safely. Block with a cheap piece. Move the king to a square where it cannot be trapped.',
      'Careful: blocking with a piece that can be taken simply loses that piece.',
    ],
    steps: [
      { type: 'show', fen: '4k3/8/8/8/7q/5N2/8/4K3 w - - 0 1', text: 'Black\'s queen checks the white king. White can move the king or capture the queen. Capturing is much better.',
        arrows: ['h4e1:r'],
        line: [{ m: 'Nxh4', t: 'Capture the checking piece! You get out of check and win the queen.' }] },
      { type: 'try', fen: '6k1/5ppp/8/2b5/8/1N6/PP4PP/3Q1RK1 w - - 0 1', task: 'You are in check from the bishop. Find the best way out.',
        hint: 'Blocking on f2 or d4 costs material. Can something take the bishop?',
        line: ['Nxc5'], done: 'The knight takes the checking bishop. Out of check and a piece up!' },
      { type: 'try', fen: '4k3/ppp2ppp/8/8/1b6/3P4/PPP2PPP/3QK3 w - - 0 1', task: 'Check! Find the move that blocks the check **and** attacks the bishop.',
        hint: 'A pawn can block on c3.',
        line: ['c3'], concept: true, done: 'The pawn blocks and kicks the bishop. Blocking with the queen on d2 would have lost her.' },
    ],
  },
  {
    id: 'early', ch: 3, title: 'Stop early attacks',
    intro: [
      'Watch out for quick attacks on **f7** (f2 for White). At the start of the game only the king defends this square.',
      'The famous **Scholar\'s Mate**: White\'s queen and bishop both aim at f7. If Black is careless, it is checkmate in four moves!',
      'Defend by blocking the queen\'s line, defending f7, or attacking the queen with a developing move. Don\'t be scared of an early queen: chase it while you develop.',
    ],
    steps: [
      { type: 'show', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', text: 'This is how the Scholar\'s Mate works.',
        line: [
          { m: 'e4', t: '' },
          { m: 'e5', t: '' },
          { m: 'Bc4', t: 'The bishop aims at f7.', arrows: ['c4f7:r'] },
          { m: 'Nc6', t: '' },
          { m: 'Qh5', t: 'Now the queen also aims at f7. Two attackers, one defender (the king).', arrows: ['h5f7:r', 'c4f7:r'] },
          { m: 'Nf6', t: 'A mistake! It attacks the queen but does not stop the threat.' },
          { m: 'Qxf7#', t: 'Checkmate. The queen is protected by the bishop, so the king cannot take her.' },
        ] },
      { type: 'try', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', side: 'b', task: 'You play Black. White threatens Qxf7 mate. Stop it!',
        hint: 'You can block the queen\'s path with a pawn (and attack her at the same time), or defend f7 with your queen.',
        line: ['g6'], good: 60, done: 'Threat stopped! g6 even attacks the queen.' },
      { type: 'try', fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', side: 'b', task: 'You play Black. White\'s queen came out early and attacks your pawn on e5. Defend it while you develop.',
        hint: 'A knight can defend e5.',
        line: ['Nc6', 'Bc4', 'g6', 'Qf3', 'Nf6'], good: 60,
        done: 'You defended twice and developed your pieces. White\'s queen wasted time.' },
    ],
  },
  {
    id: 'backrank-def', ch: 3, title: 'Back-rank danger: give your king air',
    intro: [
      'A castled king behind three pawns is safe... until an enemy rook or queen reaches your back rank. Then it is checkmate: the king is trapped by its own pawns.',
      '**Prevention:** make "luft" (air): push one pawn (h3 or g3) so the king gets an escape square. Or keep a rook or queen guarding the back rank.',
    ],
    steps: [
      { type: 'show', fen: '4r1k1/5ppp/8/8/8/1B6/5PPP/6K1 w - - 0 1', text: 'Black threatens Re1, and that would be checkmate.',
        arrows: ['e8e1:r'],
        line: [
          { m: 'h3', t: 'White gives the king a window: h2 is now free.', marks: ['h2:g'] },
          { m: 'Re1+', t: 'Black checks anyway...' },
          { m: 'Kh2', t: '...but the king escapes. No mate!' },
        ] },
      { type: 'try', fen: '3r2k1/5ppp/8/8/8/8/1Q3PPP/6K1 w - - 0 1', task: 'Black threatens checkmate. Stop it!',
        hint: 'Black wants Rd1. Give your king an escape square, or guard your first row.',
        line: ['h3'], good: 60, done: 'Safe. Your king can breathe now.' },
      { type: 'try', fen: '6k1/r4ppp/8/8/8/8/5PPP/4R1K1 b - - 0 1', side: 'b', task: 'You play Black. White threatens Re8 mate. Defend!',
        hint: 'Make luft with a pawn, or guard the eighth row with your rook.',
        line: ['h6'], good: 60, done: 'Good defence. The back rank is safe.' },
    ],
  },
  {
    id: 'threats', ch: 3, title: 'What does my opponent want?',
    intro: [
      'Before **every** move, ask one question: what does my opponent\'s last move threaten?',
      'Typical threats: taking a piece, a fork, a check that wins something, or checkmate.',
      'Found a threat? Stop it first: move or defend the target, block the line, or remove the attacker. Only then continue with your own plan.',
    ],
    steps: [
      { type: 'show', fen: '4k3/ppp2ppp/8/8/3n4/8/PP3PPP/R3K2R w KQ - 0 1', text: 'Black\'s knight threatens to jump to c2: check to the king **and** an attack on the rook (a fork).',
        arrows: ['d4c2:r', 'c2e1:r', 'c2a1:r'],
        line: [{ m: 'O-O-O', t: 'Castling queenside solves it: the king now guards c2, and the rook on d1 even attacks the knight.', arrows: ['d1d4:g'] }] },
      { type: 'try', fen: '5rk1/ppp2ppp/3b4/8/7q/8/PPPN1PPP/R2Q1RK1 w - - 0 1', task: 'What does Black threaten? Stop it!',
        hint: 'The queen and bishop both aim at h2: Qxh2 would be checkmate. A knight can defend h2 and attack the queen.',
        line: ['Nf3'], good: 60, done: 'Nf3 defends h2 and attacks the queen. Threat gone!' },
      { type: 'try', fen: '4k3/ppp2ppp/8/8/1n6/8/PP3PPP/R3KB1R w KQ - 0 1', task: 'Black\'s knight threatens a fork on c2. Stop it!',
        hint: 'Guard the square c2: with your king or a rook.',
        line: ['Kd2'], good: 60, done: 'c2 is covered. No fork!' },
    ],
  },

  // ---------------------------------------------------------------- 4. Checkmate patterns
  {
    id: 'backrank', ch: 4, title: 'Back-rank mate',
    intro: [
      'The **back-rank mate** is the most common checkmate in real games. A rook or queen checks the king on its first row, and its own pawns block the escape.',
      'Look for it whenever the enemy king has castled and has no luft.',
      'Is the back rank defended once? Then attack it twice, or remove the defender.',
    ],
    steps: [
      { type: 'show', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', text: 'The black king has no escape square.',
        line: [{ m: 'Ra8#', t: 'Checkmate! The pawns on f7, g7 and h7 lock in their own king.' }] },
      { type: 'show', fen: 'r5k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1', text: 'Now the back rank is defended by the rook on a8. But White has two rooks.',
        line: [
          { m: 'Rd8+', t: 'Check!' },
          { m: 'Rxd8', t: 'Black takes...' },
          { m: 'Rxd8#', t: '...and the second rook mates. Two attackers beat one defender.' },
        ] },
      { type: 'try', fen: '6k1/5ppp/8/8/8/1Q6/5PPP/6K1 w - - 0 1', task: 'Mate in one move.',
        hint: 'Get the queen to the eighth row.',
        line: ['Qb8#'], anyMate: true, done: 'Back-rank mate with the queen!' },
      { type: 'try', fen: '4r1k1/4rppp/8/8/8/8/5PPP/R3R1K1 b - - 0 1', side: 'b', task: 'You play Black. Mate in two moves!',
        hint: 'Two black rooks against one white defender of the first row. Capture on e1 with check.',
        line: ['Rxe1+', 'Rxe1', 'Rxe1#'], mateIn: 2, done: 'The second rook finished it. Back rank!' },
    ],
  },
  {
    id: 'queenmate', ch: 4, title: 'Checkmate with king and queen',
    intro: [
      'With a queen and king against a lone king you can always win. The plan: use the queen to build a **box** around the enemy king and make the box smaller, step by step.',
      'When the king is on the edge, bring your own king close. Then the queen gives mate, protected by your king.',
      '**Watch out for stalemate!** If the enemy king cannot move and is NOT in check, the game is a draw. Always leave it a square until you give mate.',
    ],
    steps: [
      { type: 'show', fen: 'k7/8/2K5/8/8/8/8/1Q6 w - - 0 1', text: 'The final picture: the queen right next to the king, protected by your own king.',
        line: [{ m: 'Qb7#', t: 'Mate. The king on a8 cannot take the queen, because the white king protects her.' }] },
      { type: 'show', fen: '4k3/8/4K3/8/8/8/8/7Q w - - 0 1', text: 'Another typical mate: the kings stand opposite each other, the queen checks along the edge.',
        line: [{ m: 'Qh8#', t: 'Mate! The white king covers d7, e7 and f7; the queen covers the whole eighth row.' }] },
      { type: 'show', fen: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1', text: 'Careful here. Qc7 would leave Black without any move, but not in check: **stalemate**, a draw!',
        arrows: ['c1c7:r'],
        line: [{ m: 'Qc8#', t: 'This is the right way: check on the eighth row. Mate!' }] },
      { type: 'try', fen: '1k6/8/1K6/8/8/8/8/3Q4 w - - 0 1', task: 'Mate in one. Don\'t stalemate!',
        hint: 'Check along the eighth row, or right next to the king, protected by your king.',
        line: ['Qd8#'], anyMate: true, done: 'Mate! No stalemate.' },
      { type: 'try', fen: '7k/8/5K2/8/8/8/8/Q7 w - - 0 1', task: 'Mate in two. Be careful: some moves are stalemate!',
        hint: 'First take away squares without taking away all of them. Then mate.',
        line: ['Kf7+', 'Kh7', 'Qh1#'], mateIn: 2, done: 'That\'s the technique: restrict, then mate.' },
    ],
  },
  {
    id: 'ladder', ch: 4, title: 'Mate with two rooks (the ladder)',
    intro: [
      'Two rooks can mate a lone king without help from your own king. They climb like a **ladder**.',
      'One rook builds a wall that the king cannot cross. The other rook gives check one row further. Then the first rook steps over it, and so on, until the king is on the edge.',
      'Keep your rooks far away from the enemy king: if it comes too close, move that rook to the other side of the board.',
    ],
    steps: [
      { type: 'show', fen: '8/8/8/3k4/8/8/7R/R5K1 w - - 0 1', text: 'Watch the two rooks push the king to the eighth row.',
        line: [
          { m: 'Ra4', t: 'Wall on the fourth row. The king cannot go down anymore.', marks: ['a4:y', 'b4:y', 'c4:y', 'd4:y', 'e4:y', 'f4:y', 'g4:y', 'h4:y'] },
          { m: 'Ke5', t: '' },
          { m: 'Rh5+', t: 'Check on the fifth row: the king must go up.' },
          { m: 'Kd6', t: '' },
          { m: 'Ra6+', t: 'The other rook climbs over: check on the sixth row.' },
          { m: 'Kc7', t: '' },
          { m: 'Rh7+', t: 'Seventh row.' },
          { m: 'Kb8', t: 'The king is on the edge. But Ra8 would not be mate: the king is right next to a8 and would take the rook.' },
          { m: 'Rg6', t: 'So the rook moves far away to the other side first.' },
          { m: 'Kc8', t: '' },
          { m: 'Rg8#', t: 'Mate! The rook on h7 holds the seventh row, the rook on g8 checks on the eighth.' },
        ] },
      { type: 'try', fen: '1k6/7R/8/8/8/8/8/6RK w - - 0 1', task: 'Finish the ladder: mate in one.',
        hint: 'The rook on h7 holds the seventh row.',
        line: ['Rg8#'], anyMate: true, done: 'Mate on the edge.' },
      { type: 'try', fen: '4k3/8/8/8/8/8/R7/1R4K1 w - - 0 1', task: 'Mate in two with the ladder.',
        hint: 'First build the wall on the seventh row, far away from the king.',
        line: ['Ra7', 'Kf8', 'Rb8#'], mateIn: 2, done: 'Wall, then check: the ladder!' },
    ],
  },
  {
    id: 'smothered', ch: 4, title: 'Smothered mate',
    intro: [
      'The **smothered mate**: the king is surrounded by its own pieces and a knight gives check. Nobody can block a knight check, and the king has nowhere to go.',
      'It often happens with a king in the corner (h8) behind its pawns and a rook on g8.',
    ],
    steps: [
      { type: 'show', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', text: 'Look at the black king: all squares around it are taken by its own pieces.',
        line: [{ m: 'Nf7#', t: 'Smothered mate! The king is choked by its own rook and pawns.' }] },
      { type: 'try', fen: 'r6k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1', task: 'Mate in two. The famous queen sacrifice!',
        hint: 'Check with the queen on g8. The king cannot take her (the knight protects g8), so the rook must.',
        line: ['Qg8+', 'Rxg8', 'Nf7#'], mateIn: 2, done: 'Philidor\'s mate: the rook had to block its own king.' },
    ],
  },

  // ---------------------------------------------------------------- 5. Combinations
  {
    id: 'defender', ch: 5, title: 'Remove the defender',
    intro: [
      'Sometimes a piece or a square is defended by only **one** enemy piece. Capture that defender, chase it away or distract it, and the target falls.',
      'If the defender protects against checkmate, removing it gives mate.',
    ],
    steps: [
      { type: 'show', fen: '5rk1/5ppp/5n2/6BQ/8/3B4/5PPP/6K1 w - - 0 1', text: 'White wants Qxh7 mate, but the knight on f6 defends h7.',
        arrows: ['h5h7:r', 'd3h7:y', 'f6h7:b'],
        line: [
          { m: 'Bxf6', t: 'Take the defender!' },
          { m: 'gxf6', t: 'Black takes back...' },
          { m: 'Qxh7#', t: '...and h7 is no longer defended. Mate!' },
        ] },
      { type: 'try', fen: '6k1/p4npp/3b4/4N3/8/8/5PPP/3R2K1 w - - 0 1', task: 'Your rook attacks the bishop on d6, but the knight on f7 defends it. Remove the defender!',
        hint: 'Your knight can take the defender. After Kxf7 the bishop on d6 is alone.',
        line: ['Nxf7', 'Kxf7', 'Rxd6'], done: 'The defender is gone and the bishop falls. A piece up!' },
      { type: 'try', fen: '2kr3r/pp1n1ppp/2p5/8/5B2/8/2Q2PPP/5BK1 w - - 0 1', task: 'Mate in two! The pawn on c6 is the only thing protecting Black\'s king. Get rid of it.',
        hint: 'Sacrifice your queen on c6. After bxc6 your bishop has a free diagonal.',
        line: ['Qxc6+', 'bxc6', 'Ba6#'], mateIn: 2, done: 'Boden\'s mate: two bishops cross each other.' },
    ],
  },
  {
    id: 'decoy', ch: 5, title: 'Decoy: lure the king',
    intro: [
      'A **decoy** is a sacrifice that lures an enemy piece, often the king, onto a bad square. Then you strike with a fork, skewer or mate.',
      'It costs material first, so you have to calculate: after the sacrifice, what is the follow-up? It must be forcing (check!).',
    ],
    steps: [
      { type: 'show', fen: '6k1/pp3pp1/3q4/4N3/8/8/PP3PP1/6KR w - - 0 1', text: 'The black king is on g8, the queen on d6. A knight on f7 would attack h8 and d6...',
        line: [
          { m: 'Rh8+', t: 'Sacrifice the rook to lure the king to h8!' },
          { m: 'Kxh8', t: 'Forced: the king has to take.' },
          { m: 'Nxf7+', t: 'Fork! Check to the king on h8 and attack on the queen.', arrows: ['f7h8:r', 'f7d6:r'] },
          { m: 'Kg8', t: '' },
          { m: 'Nxd6', t: 'Rook (5) for queen (9). The decoy worked.' },
        ] },
      { type: 'try', fen: '4k2q/pp2pppp/8/6N1/8/8/PP3PPP/3R2K1 w - - 0 1', task: 'Lure the king to d8, then fork the king and queen with your knight!',
        hint: 'Give a rook check on d8. After Kxd8, which knight move checks d8 and attacks h8?',
        line: ['Rd8+', 'Kxd8', 'Nxf7+', 'Kc7', 'Nxh8'], done: 'Decoy plus fork: you won the queen.' },
    ],
  },
  {
    id: 'combos', ch: 5, title: 'Mating combinations',
    intro: [
      'A **combination** is a series of forcing moves (checks, captures, threats) that leads to a win, often after a sacrifice.',
      'Search in this order: **Checks, Captures, Threats.** Look at every check first, even crazy ones like a queen sacrifice.',
      'Then calculate: after my move, what can my opponent do? Is every answer still losing for them?',
    ],
    steps: [
      { type: 'show', fen: 'r3r1k1/2q2ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1', text: 'The rook on e8 is defended by the other rook. A queen sacrifice breaks the back rank.',
        line: [
          { m: 'Qxe8+', t: 'The queen takes on e8 with check.' },
          { m: 'Rxe8', t: 'Black must take back.' },
          { m: 'Rxe8#', t: 'Back-rank mate. The queen was a small price.' },
        ] },
      { type: 'show', fen: 'r6k/6pp/8/6N1/2Q5/8/8/6K1 w - - 0 1', text: 'A four-move combination: Philidor\'s legacy. Only checks!',
        line: [
          { m: 'Nf7+', t: 'Check. The knight also blocks the queen\'s diagonal for a moment.' },
          { m: 'Kg8', t: '' },
          { m: 'Nh6+', t: 'Double check! Knight and queen both give check. The king must move.', arrows: ['h6g8:r', 'c4g8:r'] },
          { m: 'Kh8', t: '(Kf8 would allow Qf7 mate.)' },
          { m: 'Qg8+', t: 'The queen sacrifice! The knight protects g8.' },
          { m: 'Rxg8', t: 'The rook has to take and blocks its own king.' },
          { m: 'Nf7#', t: 'Smothered mate!' },
        ] },
      { type: 'try', fen: '4r1k1/4qppp/8/8/8/8/5PPP/R3R1K1 b - - 0 1', side: 'b', task: 'You play Black. Mate in two!',
        hint: 'Checks first: your queen can take on e1.',
        line: ['Qxe1+', 'Rxe1', 'Rxe1#'], mateIn: 2, done: 'Queen sacrifice and back-rank mate!' },
      { type: 'try', fen: 'r6k/6pp/8/6N1/2Q5/8/8/6K1 w - - 0 1', task: 'Now you: play Philidor\'s legacy. Mate in four!',
        hint: 'Only checks: knight, knight (double check), queen sacrifice, knight.',
        line: ['Nf7+', 'Kg8', 'Nh6+', 'Kh8', 'Qg8+', 'Rxg8', 'Nf7#'], mateIn: 4, done: 'A beautiful smothered mate. You calculated four moves deep!' },
    ],
  },
  {
    id: 'pawns', ch: 5, title: 'Endgame: make a new queen',
    intro: [
      'In the endgame a pawn that promotes usually wins the game.',
      '**The square rule:** can the enemy king catch your pawn? Imagine a square from the pawn to the last row. If the king can step into it, it can catch the pawn. If not: push!',
      '**King in front:** when you escort a pawn, your king goes in front of it, not behind it.',
      '**Breakthrough:** sometimes you can sacrifice pawns so that one of them gets through.',
    ],
    steps: [
      { type: 'show', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', text: 'The white king is in front of its pawn. That is the winning setup.',
        line: [
          { m: 'Kf6', t: 'The king steps aside but keeps control of the squares in front of the pawn.' },
          { m: 'Kf8', t: '' },
          { m: 'e6', t: '' },
          { m: 'Ke8', t: '' },
          { m: 'e7', t: 'The pawn is protected by the king.' },
          { m: 'Kd7', t: '' },
          { m: 'Kf7', t: 'The king guards e8.' },
          { m: 'Kd6', t: '' },
          { m: 'e8=Q', t: 'A new queen! Now it is queen against king: a win.' },
        ] },
      { type: 'try', fen: '8/8/8/8/2k4P/8/8/K7 w - - 0 1', task: 'Can the black king catch your pawn? Use the square rule and win the race!',
        hint: 'Count: if you push now, the king is outside the square of the pawn.',
        line: ['h5', 'Kd5', 'h6', 'Ke6', 'h7', 'Kf7', 'h8=Q'], done: 'The king was too late. New queen!' },
      { type: 'try', fen: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1', task: 'Breakthrough! Three pawns against three. Find the move that makes a queen.',
        hint: 'Sacrifice the middle pawn: b6!',
        line: ['b6', 'axb6', 'c6', 'bxc6', 'a6'], concept: true, done: 'One pawn gets through. The black king is much too far away.' },
    ],
  },
];

// Challenges: win from a position against the computer. goal 'mate' = checkmate the computer.
// stars: [3-star max moves, 2-star max moves]; a win is always at least 1 star.
// ai: thinking settings for the computer (timeMs, maxDepth, noise).
export const CHALLENGES = [
  { id: 'kqk', title: 'Queen and king', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', side: 'w', stars: [10, 16], ai: { timeMs: 400 },
    text: 'Checkmate the lone king with your queen and king. Build a box, bring your king, and don\'t stalemate!', lesson: 'queenmate' },
  { id: 'krrk', title: 'Two rooks', fen: '8/8/8/3k4/8/8/8/R3K2R w - - 0 1', side: 'w', stars: [8, 12], ai: { timeMs: 400 },
    text: 'Use the ladder: one rook builds a wall, the other checks.', lesson: 'ladder' },
  { id: 'krk', title: 'Rook and king', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', side: 'w', stars: [20, 30], ai: { timeMs: 400 },
    text: 'Harder: one rook is not enough on its own. Use the rook as a wall and your king to push the enemy king to the edge. Mate with the kings facing each other.', lesson: 'ladder' },
  { id: 'kpk', title: 'Make a queen', fen: '4k3/8/4K3/8/4P3/8/8/8 w - - 0 1', side: 'w', stars: [16, 24], ai: { timeMs: 400 },
    text: 'Promote your pawn and checkmate. Keep your king in front of the pawn!', lesson: 'pawns' },
  { id: 'defend', title: 'Defend first, then win', fen: '5rk1/ppp2ppp/3b4/8/7q/8/PPPN1PPP/R2QRBK1 w - - 0 1', side: 'w', stars: [30, 45], ai: { timeMs: 500, noise: 30 },
    text: 'You have more pieces, but Black threatens checkmate. Find the threat, stop it, and then win the game.', lesson: 'threats' },
  { id: 'extraq', title: 'A queen up', fen: 'r1b2rk1/ppp2ppp/2n5/8/8/5N2/PPP2PPP/R1BQ1RK1 w - - 0 1', side: 'w', stars: [25, 40], ai: { timeMs: 500, noise: 30 },
    text: 'You have an extra queen. Keep your pieces safe, trade when you can, and checkmate.', lesson: 'phases' },
  { id: 'black', title: 'Win with Black', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP4/PPP2PPP/R1BQK1NR b KQkq - 0 1', side: 'b', stars: [35, 50], ai: { timeMs: 400, maxDepth: 3, noise: 80 },
    text: 'You play Black from a normal opening against a weak computer. Develop, castle, find tactics, and win!', lesson: 'opening' },
];

// Free games against the computer
// rating: the level's strength in Elo points, for your level (rating.js). Measured by letting the levels play each other
// (tools/chess/levels.mjs in the notes): easy-medium about 800 and medium-hard about 640 Elo apart (2026-12-20).
// Engine-vs-engine gaps are larger than against people, so they are scaled down (x 0.6).
// Beginner plays 1 in 5 moves without looking: about 1000 below easy, a guess of 250 (the scale ends at 100).
// The score server (leaderboard, CHESS_LEVELS) uses the same numbers: change them there too.
export const LEVELS = {
  beginner: { label: 'Beginner', rating: 250, ai: { timeMs: 300, maxDepth: 1, noise: 200, blunder: 0.2 } },
  easy: { label: 'Easy', rating: 700, ai: { timeMs: 300, maxDepth: 2, noise: 140 } },
  medium: { label: 'Medium', rating: 1200, ai: { timeMs: 500, maxDepth: 4, noise: 40 } },
  hard: { label: 'Hard', rating: 1600, ai: { timeMs: 1500, noise: 0 } },
};
