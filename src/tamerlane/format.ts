import { WIN } from './search';
import { PIECE_NAME, describePiece } from './rules';

/** Tooltip text for a piece: colour, name and how it moves. */
export function pieceTitle(cell: number): string {
  const t = Math.abs(cell);
  const name = PIECE_NAME[t];
  return `${cell > 0 ? 'White' : 'Black'} ${name.charAt(0).toLowerCase()}${name.slice(1)}: ${describePiece(t)}`;
}

/** Eval in pawns (100 = one pawn) from the side to move's view, or a forced result in moves. */
export function formatTamerlaneEval(score: number, winIn: number | null): string {
  if (winIn !== null) {
    const moves = Math.ceil(Math.abs(winIn) / 2);
    return winIn > 0 ? `Win in ${moves}` : `Loss in ${moves}`;
  }
  const v = score / 100;
  return `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(2)}`;
}

export function tamerlaneEvalClass(score: number, winIn: number | null): string {
  if (winIn !== null) return winIn > 0 ? 'eval-winning' : 'eval-losing';
  if (score >= 150) return 'eval-winning';
  if (score >= 40) return 'eval-slight-advantage';
  if (score > -40) return 'eval-equal';
  if (score > -150) return 'eval-slight-disadvantage';
  return 'eval-losing';
}

/** Percent of the bar that is White's, 0-100. */
export function whiteBarPercent(scoreForMover: number, winIn: number | null, moverIsWhite: boolean): number {
  const sign = moverIsWhite ? 1 : -1;
  if (winIn !== null) return (winIn > 0 ? 1 : -1) * sign > 0 ? 100 : 0;
  const s = Math.max(-800, Math.min(800, scoreForMover * sign));
  return Math.round(50 + (s / 800) * 50);
}

export const isWinScore = (s: number) => Math.abs(s) > WIN - 1000;

/** Checkered board style: a1 is dark, as on a chess board. Citadels are outside the pattern. */
export const isDarkSquare = (file: number, rank: number) => (file + rank) % 2 === 0;
