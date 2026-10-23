/**
 * Tamerlane pieces, drawn for this app in the same style as its chess set: a
 * filled, outlined body on the shared plinth, thin detail lines, small dots.
 * The king, rook and knight reuse the app's own chess shapes; the rest are new.
 * Pawns are small copies of their own piece on a low plinth, as the historical
 * sets made them. Coordinates are in a 45 x 45 box.
 */
import { PIECE_ART, type PieceShape } from '../components/pieceArt';
import {
  ADVKING, CAMEL, ELEPHANT, ENGINE, GENERAL, GIRAFFE, KING, KNIGHT, PICKET, PRINCE, ROOK, VIZIER,
} from './rules';

const BASE = 'M11 39.5 h23 a1.5 1.5 0 0 0 1.5 -1.5 v-1.2 a1.8 1.8 0 0 0 -1.8 -1.8 h-21.4 a1.8 1.8 0 0 0 -1.8 1.8 v1.2 a1.5 1.5 0 0 0 1.5 1.5 z';
const SKIRT = 'M13.5 35 C14.5 31 15.5 29.5 16 28 L29 28 C29.5 29.5 30.5 31 31.5 35 Z';
const SKIRT_LINE = 'M17.6 31.5 h9.8';

function star(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}

export const TAMERLANE_ART: Record<number, PieceShape> = {
  [KING]: PIECE_ART.K,
  [ROOK]: PIECE_ART.R,
  [KNIGHT]: PIECE_ART.N,
  // Prince: a low circlet with three points.
  [PRINCE]: {
    body: [BASE, SKIRT, 'M16 28 C13.6 24 14 19.6 17.4 18 L19.2 21.4 L22.5 15.6 L25.8 21.4 L27.6 18 C31 19.6 31.4 24 29 28 Z'],
    detail: ['M16.4 24.8 h12.2', SKIRT_LINE],
    dots: [[22.5, 13.2, 2]],
  },
  // Adventitious king: the king's dome crowned with a star.
  [ADVKING]: {
    body: [BASE, SKIRT,
      'M15.6 28 C12.4 23.6 12.2 18.4 16.6 16.2 C19.2 15 21.4 16 22.5 18 C23.6 16 25.8 15 28.4 16.2 C32.8 18.4 32.6 23.6 29.4 28 Z',
      star(22.5, 10.2, 5.6)],
    detail: ['M16.2 24.6 h12.6', 'M22.5 18.4 v6.2', SKIRT_LINE],
  },
  // General (ferz): a turban, with a diagonal sash for its diagonal step.
  [GENERAL]: {
    body: [BASE, SKIRT, 'M16 28 C13.8 22.4 15.4 17.2 22.5 15.2 C29.6 17.2 31.2 22.4 29 28 Z'],
    detail: ['M18.2 26 L27 18.4', SKIRT_LINE],
    dots: [[22.5, 12.6, 2.4]],
  },
  // Vizier (wazir): a tall hat, with a cross for its straight step.
  [VIZIER]: {
    body: [BASE, SKIRT, 'M17 28 L17.6 15 C17.8 11.4 27.2 11.4 27.4 15 L28 28 Z', 'M15.8 15.4 h13.4 a1.2 1.2 0 0 0 0 -2.4 h-13.4 a1.2 1.2 0 0 0 0 2.4 z'],
    detail: ['M22.5 17.4 v8', 'M18.6 21.4 h7.8', SKIRT_LINE],
  },
  // Giraffe: a long neck rising from the plinth, head turned left.
  [GIRAFFE]: {
    body: [BASE,
      'M16.6 35 L19 24.6 L18.6 14.2 L14.4 11.8 C13.2 11.1 13.4 9.2 14.8 8.8 L19.8 7.2 L20.6 4.4 L22.4 6.8 L24.4 5 L24.8 8.4 C26.8 10 26.2 13.2 25.2 16.2 L26.4 24.6 L29.4 35 Z'],
    detail: ['M20.4 18.6 h3', 'M20.6 23.2 h3.6', 'M20 28.4 h5.6'],
    dots: [[17.6, 9.8, 1]],
  },
  // Picket (tali'a, the scout): a figure with a pennant spear.
  [PICKET]: {
    body: [BASE,
      'M14.6 35 C15.6 30.4 17.4 28.2 18.6 26.4 L25.4 26.4 C26.4 28.2 27.6 30.4 28.4 35 Z',
      'M22 26.4 a4.8 4.8 0 1 1 0.01 0 z',
      'M30 35 V9.6 h1.6 V35 z',
      'M31.6 9.6 L37.4 12.2 L31.6 14.8 Z',
      'M30.8 4.2 L32.6 9.6 L29 9.6 Z'],
    detail: ['M17.6 31.5 h8.4'],
  },
  // Elephant: a head with broad ears, trunk and tusks.
  [ELEPHANT]: {
    body: [BASE,
      'M17.4 15.4 C10.6 12.4 8.4 20.6 14.8 23.8 Z',
      'M27.6 15.4 C34.4 12.4 36.6 20.6 30.2 23.8 Z',
      'M17 27.4 C14.6 21.6 15.8 14.2 22.5 13 C29.2 14.2 30.4 21.6 28 27.4 Z',
      'M20.8 26.2 L21 32.4 C21.2 34.6 24 35.2 25.4 33.6 L24.4 32.6 C23.9 33.1 23.2 33 23.2 32.2 L24.2 26.2 Z'],
    detail: ['M19.4 27 C18.6 29 17.6 30 16.4 30.2', 'M25.6 27 C26.4 29 27.4 30 28.6 30.2'],
    dots: [[19.8, 19.6, 1.1], [25.2, 19.6, 1.1]],
  },
  // Camel: side view with its hump and long neck.
  [CAMEL]: {
    body: [BASE,
      'M13 35 L14.2 27.6 C13 25.6 13.4 22.4 15.4 21.2 L13.4 14.4 L10.4 13 C9.2 12.4 9.2 10.8 10.4 10.2 L14.4 8.6 C16.4 8.6 17.4 10.2 17.6 12.2 L19.6 19.2 C21.6 15.2 24.6 13.8 27.4 15.8 C29.6 13.8 32.6 14.4 33.6 17.4 C35.4 20.6 34.8 25 33.2 27.4 L33.6 35 Z'],
    detail: ['M19.6 27.6 h10.6', 'M17 35 v-4', 'M30 35 v-4'],
    dots: [[12.6, 10.8, 0.9]],
  },
  // War engine (dabbaba): a siege frame on wheels with a throwing arm.
  [ENGINE]: {
    body: [BASE,
      'M13.4 33 L15.4 17.6 L29.6 17.6 L31.6 33 Z',
      'M21 18.8 L32.6 7.6 L34.6 9.6 L23 20.8 Z'],
    detail: ['M15.8 25.4 h13.4', 'M15.6 21.2 L29.4 29.8', 'M29.4 21.2 L15.6 29.8'],
    dots: [[34.2, 7.4, 2.4], [17, 34.6, 3.2], [28, 34.6, 3.2]],
  },
};

/** The plain pawn shape, used for the pawn of pawns. */
export const PAWN_ART: PieceShape = PIECE_ART.P;
/** Low plinth under a pawn's miniature. */
export const PAWN_PLINTH = 'M12.5 41 h20 a1.4 1.4 0 0 0 1.4 -1.4 v-1.4 a1.6 1.6 0 0 0 -1.6 -1.6 h-19.6 a1.6 1.6 0 0 0 -1.6 1.6 v1.4 a1.4 1.4 0 0 0 1.4 1.4 z';
