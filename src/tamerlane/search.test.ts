import { describe, expect, it } from 'vitest';
import { analyse, evaluate, PIECE_VALUE, valueOf } from './search';
import { parseFen, startPosition, ROOK, KNIGHT, GIRAFFE, P_ROOK, type Position } from './rules';

function fen(pieces: Record<string, string>, turn = 'w', swaps = 'wb', cits = '-,-'): string {
  const rows: string[] = [];
  for (let r = 10; r >= 1; r--) {
    let row = '', e = 0;
    for (const f of 'abcdefghijk') {
      const c = pieces[`${f}${r}`];
      if (!c) { e++; continue; }
      if (e) { row += e; e = 0; }
      row += c;
    }
    if (e) row += e;
    rows.push(row);
  }
  return `${rows.join('/')} ${turn} ${swaps} ${cits}`;
}
const pos = (text: string): Position => {
  const r = parseFen(text);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

describe('evaluation', () => {
  it('scores the start position as level', () => expect(evaluate(startPosition())).toBe(0));
  it('uses the documented values', () => {
    expect(valueOf(ROOK)).toBe(500);
    expect(valueOf(KNIGHT)).toBe(300);
    expect(valueOf(GIRAFFE)).toBe(PIECE_VALUE[GIRAFFE]);
    expect(valueOf(P_ROOK)).toBe(100);
  });
});

describe('search', () => {
  it('finds a mate in one', () => {
    const r = analyse(pos(fen({ f1: 'K', a9: 'R', b1: 'R', k10: 'k' })), { movetimeMs: 2000, maxDepth: 4 });
    expect(r.lines[0].notation).toBe('Rb1-b10');
    expect(r.lines[0].winIn).toBe(1);
  });

  it('knows a stalemate wins', () => {
    // Ra8-a9 leaves Black with no move and not in check: in Tamerlane chess that is a win.
    const r = analyse(pos(fen({ a1: 'K', j1: 'R', a8: 'R', k10: 'k' })), { movetimeMs: 2000, maxDepth: 4 });
    expect(r.lines[0].winIn).toBe(1);
  });

  it('takes a free rook', () => {
    const r = analyse(pos(fen({ a1: 'K', d4: 'N', e6: 'r', k10: 'k', h8: 'pr' })), { movetimeMs: 1500, maxDepth: 4 });
    expect(r.lines[0].notation).toBe('Nd4xe6');
  });

  it('a lost king runs for the enemy citadel to draw', () => {
    const r = analyse(pos(fen({ k3: 'k', a1: 'K', c5: 'R', d6: 'R', e7: 'G', f8: 'G' }, 'b')), { movetimeMs: 1500, maxDepth: 4 });
    expect(r.lines[0].notation).toBe('Kk3-citadel');
    expect(r.lines[0].score).toBe(0);
  });

  it('ranks several moves with scores and lines', () => {
    const r = analyse(startPosition(), { multiPV: 3, movetimeMs: 800, maxDepth: 3 });
    expect(r.depth).toBeGreaterThanOrEqual(1);
    expect(r.lines).toHaveLength(3);
    for (let i = 1; i < r.lines.length; i++) expect(r.lines[i - 1].score).toBeGreaterThanOrEqual(r.lines[i].score);
    expect(r.lines[0].pv.length).toBeGreaterThanOrEqual(1);
  });

  it('reports each finished depth', () => {
    const depths: number[] = [];
    analyse(startPosition(), { movetimeMs: 600, maxDepth: 3, onInfo: (i) => depths.push(i.depth) });
    expect(depths.slice(0, 2)).toEqual([1, 2]);
  });
});
