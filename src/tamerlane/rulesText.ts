/**
 * The rule set the Tamerlane tab plays, in plain words. Shown in the Rules
 * panel and mirrored in the README. Where the sources disagree or say nothing,
 * the choice is marked "Our choice".
 */
export interface RuleSection { title: string; items: string[] }

export const RULE_SOURCE =
  'Rules follow Hans Bodlaender\u2019s Tamerlane page on chessvariants.com, which draws on H. J. R. Murray\u2019s A History of Chess (1913) and John Gollon\u2019s Chess Variations (1968), with details checked against the Wikipedia summary of Cazaux and Knowlton\u2019s A World of Chess (2017). The three starting arrays follow the diagrams from that book and Jean-Louis Cazaux\u2019s page on history.chess.free.fr.';

export const RULE_SECTIONS: RuleSection[] = [
  {
    title: 'Board and setup',
    items: [
      'An uncheckered board of 11 files (a to k) and 10 ranks, plus two citadels: White\u2019s to the right of k2 and Black\u2019s to the left of a9. 112 squares in all.',
      'Each side has 28 pieces: king, general, vizier, two each of giraffe, picket, knight, rook, elephant, camel and war engine, and 11 pawns.',
      'Three historical starting arrays are known; pick one under Starting setup. All three keep every pawn on its own file and keep Black as White\u2019s array turned around, so both kings start on the f-file. White moves first.',
      'Masculine (the default). White, from a to k. Rank 1: elephant, gap, camel, gap, war engine, gap, war engine, gap, camel, gap, elephant. Rank 2: rook, knight, picket, giraffe, general, king, vizier, giraffe, picket, knight, rook. Rank 3: pawns of pawns, war engines, camels, elephants, generals, kings, viziers, giraffes, pickets, knights and rooks.',
      'Feminine. Rank 1: elephant, gap, camel, gap, general, king, vizier, gap, camel, gap, elephant. Rank 2: rook, knight, picket, giraffe, war engine, pawn of kings, war engine, giraffe, picket, knight, rook. Rank 3 as in the masculine array, but f3 is empty.',
      'Third (from Ibn Arabshah\u2019s manuscripts). As the feminine, but rank 2 is rook, knight, war engine, picket, giraffe, pawn of kings, giraffe, picket, war engine, knight, rook.',
      'Why masculine is the default: Jean-Louis Cazaux calls it the best known; it is the array chessvariants.com gives, the one Wikipedia lists first as "a common one", and the standard board on tamerlanechess.online, a site where people play the game today. The names masculine and feminine come from Nathaniel Bland (1850), who reported the first two; the diagrams here follow Cazaux and Knowlton (2017).',
      'Our choice: the citadels stay where the sources draw them in every array (White\u2019s right of k2, Black\u2019s left of a9). The Arabshah manuscript in Paris shows its array on a board without citadels.',
    ],
  },
  {
    title: 'How the pieces move',
    items: [
      'King: one step any way.',
      'General (ferz): one step diagonally.',
      'Vizier (wazir): one step straight.',
      'Giraffe: one step diagonally, then at least three squares straight on in one of the two directions that step pointed. It cannot jump: every square it passes must be empty.',
      'Picket (tali\u2019a): like a chess bishop, but always at least two squares. A piece right next to it blocks that diagonal.',
      'Knight: like a chess knight.',
      'Rook: like a chess rook.',
      'Elephant (alfil): jumps exactly two squares diagonally.',
      'Camel: jumps three squares one way and one to the side (a long knight).',
      'War engine (dabbaba): jumps exactly two squares straight.',
      'Pawns: one step forward, take one step diagonally forward. No double first step and no en passant. There is no castling.',
    ],
  },
  {
    title: 'Pawns and promotion',
    items: [
      'Every pawn belongs to a piece and is drawn as a small copy of it. On the last rank it becomes that piece: the pawn of rooks becomes a rook, the pawn of camels a camel, and so on.',
      'The pawn of kings becomes a prince, which moves like a king and is royal.',
    ],
  },
  {
    title: 'The pawn of pawns',
    items: [
      'First time on the last rank it stays there and cannot be taken (badge 1).',
      'From there it may jump to any square from which, as a pawn, it forks two enemy pieces, or attacks an enemy piece that has no move at all. Whatever stood on that square, friend or foe, is removed. It cannot jump onto a royal piece or a citadel. Our choice: the jump is allowed, not forced (chessvariants.com says "may"; some summaries say "must"), and "cannot escape" is read as "has no move", which the app can check exactly.',
      'Then it moves as a pawn again (badge 2). Second time on the last rank it is sent at once to the pawn of kings\u2019 start square: f3 for White or f8 for Black in the masculine array, f2 or f9 in the feminine and third, where that pawn starts a rank further back. Our choice, since the sources are silent: whatever stands there is removed, but it cannot be sent onto a royal piece, so that step is not allowed while one stands there.',
      'Third run (badge 3): on the last rank it becomes an adventitious king.',
    ],
  },
  {
    title: 'Kings, princes and adventitious kings',
    items: [
      'The king, prince and adventitious king are all royal. While you have two or more, any of them may be left attacked and taken like a normal piece; once you are down to one, it must be kept out of check.',
      'Once a game, when your king is in check (and it is your only royal piece), you may swap it with any of your own pieces instead of moving. Our choice: only when in check, as chessvariants.com has it (some summaries also allow it against stalemate), and a pawn may not be swapped onto its own last rank.',
    ],
  },
  {
    title: 'Citadels',
    items: [
      'If your king steps into the enemy citadel, the game is drawn at once. Only the king may go there; no other piece may enter the enemy citadel.',
      'Your own citadel is closed to everything except your adventitious king, which cannot be taken while it is inside and so keeps the enemy king out.',
      'Our choice: the draw is automatic. Cazaux and Knowlton add a variant where a king with a prince or adventitious king may swap with it there and play on; the app does not use it.',
    ],
  },
  {
    title: 'Winning and drawing',
    items: [
      'Checkmate your opponent\u2019s last royal piece to win.',
      'Stalemate also wins: a player with no legal move loses, in check or not.',
      'No bare-king rule (Gollon assumes none), no repetition or 50-move rule. The only draw is a king in the enemy citadel. The engine scores repeating a position as level so it does not go round in circles; that is an engine habit, not a rule.',
    ],
  },
];
