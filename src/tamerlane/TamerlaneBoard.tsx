import { TamerlanePiece } from './TamerlanePiece';
import { isDarkSquare, pieceTitle } from './format';
import { B_CITADEL, W_CITADEL, sqc, squareName } from './rules';

interface Props {
  board: Int8Array;
  flipped: boolean;
  /** Two-tone squares. The historical board is plain (uncheckered), which stays the default. */
  checkered?: boolean;
  boardWidth: number;
  selected: number | null;
  targets: number[];
  lastMove: number[];
  hint: number[];
  onSquareClick: (square: number) => void;
}

const FILES = 'abcdefghijk';

/**
 * 11 x 10 board with a citadel column on each side: Black's citadel sits left
 * of a9 and White's right of k2. Flipped turns the whole picture around.
 */
export default function TamerlaneBoard({ board, flipped, checkered = false, boardWidth, selected, targets, lastMove, hint, onSquareClick }: Props) {
  const sqSize = Math.floor(boardWidth / 13);
  const cells: React.ReactNode[] = [];
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 13; j++) {
      const file = flipped ? 11 - j : j - 1;
      const rank = flipped ? i : 9 - i;
      const s = sqc(file, rank);
      if (s < 0) { cells.push(<div key={`${i}-${j}`} className="tm-void" />); continue; }
      const citadel = s === W_CITADEL || s === B_CITADEL;
      const v = board[s];
      // a1 is a dark square, as on a chess board; the citadels sit outside the pattern.
      const dark = checkered && !citadel && isDarkSquare(file, rank);
      const cls = [
        'tm-sq',
        dark ? 'tm-dark' : '',
        citadel ? `tm-citadel ${s === W_CITADEL ? 'tm-citadel-w' : 'tm-citadel-b'}` : '',
        lastMove.includes(s) || hint.includes(s) ? 'tm-hl' : '',
        selected === s ? 'tm-selected' : '',
      ].join(' ');
      const showFile = !citadel && i === 9;
      const showRank = !citadel && j === (flipped ? 11 : 1);
      const label = `${squareName(s)}${v ? `, ${pieceTitle(v)}` : ''}`;
      cells.push(
        <button key={`${i}-${j}`} type="button" className={cls} onClick={() => onSquareClick(s)} aria-label={label} title={v ? pieceTitle(v) : citadel ? `${squareName(s)}: only the enemy king (a draw) or its own adventitious king may enter` : undefined}>
          {showRank && <span className="tm-coord tm-rank" style={{ fontSize: Math.max(8, sqSize * 0.16) }}>{rank + 1}</span>}
          {showFile && <span className="tm-coord tm-file" style={{ fontSize: Math.max(8, sqSize * 0.16) }}>{FILES[file]}</span>}
          {citadel && !v && (
            <svg className="tm-citadel-mark" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 21 V9 h3 v3 h2.5 V9 h3 v3 H16 V9 h3 v12 Z" />
            </svg>
          )}
          <TamerlanePiece cell={v} size="88%" />
          {targets.includes(s) && <span className={v ? 'tm-target tm-target-capture' : 'tm-target'} aria-hidden="true" />}
        </button>,
      );
    }
  }
  return (
    <div className={`board-frame tm-frame${checkered ? ' tm-checkered' : ''}`} style={{ width: sqSize * 13 + 24 }}>
      <div className="tm-board" style={{ width: sqSize * 13, height: sqSize * 10, gridTemplateColumns: `repeat(13, ${sqSize}px)`, gridTemplateRows: `repeat(10, ${sqSize}px)` }} role="grid" aria-label="Tamerlane chess board">
        {cells}
      </div>
    </div>
  );
}
