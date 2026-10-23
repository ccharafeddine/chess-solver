import { GLOSS_PATH, type PieceShape } from '../components/pieceArt';
import { PAWN_ART, PAWN_PLINTH, TAMERLANE_ART } from './pieceArt';
import { PP_FRESH, PP_SECOND, PP_THIRD, PP_WAITING, isPawnType, promotesTo } from './rules';

function Shape({ art, fill, stroke, detail, dotFill }: { art: PieceShape; fill: string; stroke: string; detail: string; dotFill: string }) {
  const sw = 'var(--pc-stroke-w)';
  return (
    <>
      {art.body.map((d, i) => <path key={i} d={d} style={{ fill, stroke, strokeWidth: sw }} strokeLinejoin="round" />)}
      {art.detail.map((d, i) => <path key={`d${i}`} d={d} fill="none" style={{ stroke: detail, strokeWidth: sw }} strokeLinecap="round" />)}
      {art.dots?.map(([cx, cy, r], i) => <circle key={`o${i}`} cx={cx} cy={cy} r={r} style={{ fill: r < 1.5 ? dotFill : fill, stroke, strokeWidth: r < 1.5 ? 0 : sw }} />)}
    </>
  );
}

const STAGE: Record<number, string> = { [PP_WAITING]: '1', [PP_SECOND]: '2', [PP_THIRD]: '3' };

/** One Tamerlane piece in the active theme's colours. `cell` is signed: positive White, negative Black. */
export function TamerlanePiece({ cell, size = '100%' }: { cell: number; size?: number | string }) {
  if (cell === 0) return null;
  const side = cell > 0 ? 'w' : 'b';
  const t = Math.abs(cell);
  const fill = `var(--pc-${side}-fill)`;
  const stroke = `var(--pc-${side}-stroke)`;
  const detail = `var(--pc-${side}-detail)`;
  const dotFill = side === 'w' ? stroke : detail;
  const colours = { fill, stroke, detail, dotFill };
  if (!isPawnType(t)) {
    return (
      <svg viewBox="0 0 45 45" width={size} height={size} className="piece-svg tm-piece" aria-hidden="true">
        <Shape art={TAMERLANE_ART[t]} {...colours} />
        <path d={GLOSS_PATH} style={{ fill: '#fff', opacity: 'var(--pc-gloss)' }} />
      </svg>
    );
  }
  const pp = t >= PP_FRESH;
  const mini = pp ? PAWN_ART : TAMERLANE_ART[promotesTo(t)];
  const stage = STAGE[t];
  return (
    <svg viewBox="0 0 45 45" width={size} height={size} className="piece-svg tm-piece" aria-hidden="true">
      <path d={PAWN_PLINTH} style={{ fill, stroke, strokeWidth: 'var(--pc-stroke-w)' }} strokeLinejoin="round" />
      <g transform="translate(7.65 10.3) scale(0.66)">
        <Shape art={mini} {...colours} />
      </g>
      {stage && (
        <g>
          <circle cx="35.4" cy="9.6" r="6" style={{ fill: detail, stroke, strokeWidth: 'var(--pc-stroke-w)' }} />
          <text x="35.4" y="13" textAnchor="middle" fontSize="9" fontWeight="800" fontFamily="var(--font)" style={{ fill }}>{stage}</text>
        </g>
      )}
    </svg>
  );
}
