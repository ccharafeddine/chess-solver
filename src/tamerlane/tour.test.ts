import { describe, expect, it } from 'vitest';
import { TAMERLANE_TOUR } from './tour';
import { applyMove, gameResult, generateMoves, parseFen, squareName, B_CITADEL } from './rules';
import { RULE_SECTIONS } from './rulesText';
import { analyse } from './search';

describe('Tamerlane tour', () => {
  for (const [i, step] of TAMERLANE_TOUR.entries()) {
    if (!step.fen) continue;
    it(`step ${i + 1} (${step.title}) loads a legal position`, () => {
      const r = parseFen(step.fen!);
      expect(r.ok, r.ok ? '' : r.error).toBe(true);
      if (!r.ok) return;
      if (step.select) {
        const from = generateMoves(r.value).filter((m) => squareName(m.from) === step.select);
        expect(from.length).toBeGreaterThan(0);
      }
    });
  }

  it('the citadel step really offers the citadel', () => {
    const step = TAMERLANE_TOUR.find((s) => s.title === 'Citadels')!;
    const r = parseFen(step.fen!);
    expect(r.ok && generateMoves(r.value).some((m) => m.to === B_CITADEL)).toBe(true);
  });

  it('the pawn of pawns step jumps to e5', () => {
    const step = TAMERLANE_TOUR.find((s) => s.title === 'The pawn of pawns')!;
    const r = parseFen(step.fen!);
    expect(r.ok && generateMoves(r.value).filter((m) => m.kind === 2).map((m) => squareName(m.to))).toEqual(['e5']);
  });

  it('the stalemate step is a win in one, as the text says', () => {
    const step = TAMERLANE_TOUR.find((s) => s.title === 'Stalemate wins')!;
    const r = parseFen(step.fen!);
    if (!r.ok) throw new Error(r.error);
    const best = analyse(r.value, { movetimeMs: 1500, maxDepth: 3 }).lines[0];
    expect(best.winIn).toBe(1);
    const a9 = generateMoves(r.value).find((m) => squareName(m.from) === 'a8' && squareName(m.to) === 'a9')!;
    expect(gameResult(applyMove(r.value, a9))?.winner).toBe(1);
  });

  it('the setup step shows the feminine array, and the tour ends back on the masculine one', () => {
    const step = TAMERLANE_TOUR.find((s) => s.title === 'Three starting setups')!;
    const r = parseFen(step.fen!);
    expect(r.ok && r.value.array).toBe('feminine');
    const later = TAMERLANE_TOUR.slice(TAMERLANE_TOUR.indexOf(step) + 1).filter((s) => s.fen);
    expect(later.every((s) => { const q = parseFen(s.fen!); return q.ok && q.value.array === 'masculine'; })).toBe(true);
  });

  it('the rules list covers every topic', () => {
    expect(RULE_SECTIONS.map((s) => s.title)).toEqual([
      'Board and setup', 'How the pieces move', 'Pawns and promotion', 'The pawn of pawns',
      'Kings, princes and adventitious kings', 'Citadels', 'Winning and drawing',
    ]);
  });
});
