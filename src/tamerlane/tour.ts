/** Tamerlane tour: each step points at part of the screen and can load a live example. */
import { START_FEN, startFen } from './rules';

const FEMININE_FEN = startFen('feminine');

export interface TourStep {
  target: string; // element id
  title: string;
  body: string;
  fen?: string;
  play?: boolean;
  /** Square to select, so its moves show as dots. */
  select?: string;
  rules?: boolean;
}

export const TAMERLANE_TOUR: TourStep[] = [
  {
    target: 'tm-board',
    title: 'The board',
    body: 'Tamerlane chess, the great chess of Timur\u2019s time: 11 by 10 squares, 28 pieces a side, and two extra squares, the citadels, sticking out on the left and right. White moves first. This is the masculine array, the best-known of the three.',
    fen: START_FEN,
  },
  {
    target: 'tm-analysis',
    title: 'Best moves, ranked',
    body: 'The engine ranks the moves. +1.00 means about a pawn ahead; "Win in 3" means a forced win. Click a line to play it, or hover it to see it on the board.',
    fen: START_FEN,
  },
  {
    target: 'tm-setup',
    title: 'Three starting setups',
    body: 'Three historical arrays are known. Masculine is the standard one. Feminine puts the general, king and vizier on the back rank and the pawn of kings on f2. The third, from Ibn Arabshah\u2019s manuscripts, is like the feminine but moves the war engines out to c2 and i2, next to the knights. Switching starts a new game.',
    fen: FEMININE_FEN,
  },
  {
    target: 'tm-board',
    title: 'New pieces',
    body: 'The giraffe on f5 steps one square diagonally, then runs three or more squares straight on; the dots show where it can land. Hover any piece for a one-line summary of its move.',
    fen: '11/1k9/11/11/11/5G5/11/2T8/11/K10 w wb -,-',
    select: 'f5',
  },
  {
    target: 'tm-board',
    title: 'Every pawn has a piece',
    body: 'Each pawn is a small copy of the piece it becomes. The pawn of rooks on h9 turns into a rook on the last rank; the pawn of kings on e9 becomes a prince.',
    fen: '11/4PK2PR3/10k/11/11/11/11/11/11/K10 w wb -,-',
    select: 'h9',
  },
  {
    target: 'tm-board',
    title: 'The pawn of pawns',
    body: 'The pawn of pawns waits on the last rank and cannot be taken. Then it may jump to a square where it forks two pieces, here e5, forking the rook and the picket. Whatever stood on that square is removed.',
    fen: '2P18/5k5/9f1/11/3r1t5/pr10/11/11/5K5/11 w wb -,-',
    select: 'c10',
  },
  {
    target: 'tm-board',
    title: 'Two royal pieces',
    body: 'A prince is a second royal piece. While you have two, either may be left attacked: here the prince may step off the file even though that uncovers the king.',
    fen: '11/9k1/4r6/11/4H6/11/4K6/11/11/11 w wb -,-',
    select: 'e6',
  },
  {
    target: 'tm-board',
    title: 'Citadels',
    body: 'A king that reaches the enemy citadel draws at once. White is in trouble here, but the king on a9 can step into Black\u2019s citadel on the left.',
    fen: '2r8/K10/3r7/11/11/11/11/11/11/10k w wb -,-',
    select: 'a9',
  },
  {
    target: 'tm-board',
    title: 'The king swap',
    body: 'Once a game, a king in check may swap places with one of its own pieces. Here the king on f2 can swap with the giraffe or the pawn.',
    fen: '10k/11/5r5/11/11/11/3G7/11/PR4K5/11 w w -,-',
    select: 'f2',
  },
  {
    target: 'tm-analysis',
    title: 'Stalemate wins',
    body: 'Leaving your opponent with no legal move wins, even without check. Here a rook move such as Ra8-a9 leaves Black stuck, and the engine shows it as a win in one.',
    fen: '10k/11/R10/11/11/11/11/11/11/K8R1 w wb -,-',
  },
  {
    target: 'tm-palette',
    title: 'Set up any position',
    body: 'Pick a colour and a piece, then click squares to place it. Pick it again to stop. Remove clears a square; Clear leaves just the two kings.',
  },
  {
    target: 'tm-mode',
    title: 'Play the engine',
    body: 'Choose Play as White or Play as Black to take a side. The engine moves on its own; turn on Hints for its advice.',
    fen: START_FEN,
    play: true,
  },
  {
    target: 'tm-controls',
    title: 'Undo and flip',
    body: 'Undo takes back your last move (and the engine\u2019s reply in Play). Flip turns the board around. The move list steps through the game.',
  },
  {
    target: 'tm-rules-btn',
    title: 'The rules',
    body: 'Rules lists every rule this tab plays, including the few places where the old sources disagree and which reading the app uses.',
    rules: true,
  },
];
