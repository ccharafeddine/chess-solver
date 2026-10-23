import { describe, expect, it } from 'vitest';
import {
  applyMove, gameResult, generateMoves, inCheck, moveNotation, parseFen, perft, squareName, startPosition, toFen,
  B_CITADEL, W_CITADEL, START_FEN, START_ARRAYS, BLACK, WHITE, startFen,
  type Position,
} from './rules';

/** Build position text from a square → code map (upper case White, lower case Black). */
function fen(pieces: Record<string, string>, turn = 'w', swaps = 'wb', cits = '-,-', array = ''): string {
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
  return `${rows.join('/')} ${turn} ${swaps} ${cits}${array ? ` ${array}` : ''}`;
}
const pos = (text: string): Position => {
  const r = parseFen(text);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const destinations = (p: Position, from: string) =>
  generateMoves(p).filter((m) => squareName(m.from) === from && m.kind === 0).map((m) => squareName(m.to)).sort();
const names = (p: Position) => generateMoves(p).map(moveNotation).sort();
const sorted = (xs: string[]) => [...xs].sort();

// Kings out of the way for single-piece checks.
const KINGS = { a1: 'K', b10: 'k' };

describe('start position', () => {
  it('has 28 pieces a side on an 11x10 board in the chessvariants.com array', () => {
    const p = startPosition();
    const white = [...p.board].filter((v) => v > 0).length;
    const black = [...p.board].filter((v) => v < 0).length;
    expect([white, black]).toEqual([28, 28]);
    expect(START_FEN).toBe('e1c1w1w1c1e/rntgvkfgtnr/prpnptpgpvpkpfpepcpwpp/11/11/11/11/PPPWPCPEPFPKPVPGPTPNPR/RNTGFKVGTNR/E1C1W1W1C1E w wb -,- masculine');
    expect(toFen(pos(START_FEN))).toBe(START_FEN);
    // Older position text without the setup field still loads, as the masculine array.
    expect(toFen(pos(START_FEN.replace(/ masculine$/, '')))).toBe(START_FEN);
  });

  it('opens with 24 moves for White', () => {
    expect(names(startPosition())).toEqual(sorted([
      'Cc1-b4', 'Cc1-d4', 'Ci1-h4', 'Ci1-j4', 'Nb2-a4', 'Nb2-c4', 'Nb2-d1', 'Nj2-h1', 'Nj2-i4', 'Nj2-k4',
      'Fe2-d1', 'Fe2-f1', 'Kf2-f1',
      'a3-a4', 'b3-b4', 'c3-c4', 'd3-d4', 'e3-e4', 'f3-f4', 'g3-g4', 'h3-h4', 'i3-i4', 'j3-j4', 'k3-k4',
    ]));
  });
});

describe('the three starting arrays', () => {
  // Transcribed by hand from the diagrams in Cazaux & Knowlton (2017) as shown on
  // Wikipedia's "Great chess" page; Black is White's array turned 180 degrees.
  const ARRAYS: Record<string, string> = {
    masculine: 'e1c1w1w1c1e/rntgvkfgtnr/prpnptpgpvpkpfpepcpwpp/11/11/11/11/PPPWPCPEPFPKPVPGPTPNPR/RNTGFKVGTNR/E1C1W1W1C1E w wb -,- masculine',
    feminine: 'e1c1vkf1c1e/rntgwpkwgtnr/prpnptpgpv1pfpepcpwpp/11/11/11/11/PPPWPCPEPF1PVPGPTPNPR/RNTGWPKWGTNR/E1C1FKV1C1E w wb -,- feminine',
    third: 'e1c1vkf1c1e/rnwtgpkgtwnr/prpnptpgpv1pfpepcpwpp/11/11/11/11/PPPWPCPEPF1PVPGPTPNPR/RNWTGPKGTWNR/E1C1FKV1C1E w wb -,- third',
  };
  for (const a of START_ARRAYS) {
    it(`${a}: matches the hand transcription, 28 pieces a side`, () => {
      const p = startPosition(a);
      expect(startFen(a)).toBe(ARRAYS[a]);
      expect(toFen(pos(ARRAYS[a]))).toBe(ARRAYS[a]);
      expect([[...p.board].filter((v) => v > 0).length, [...p.board].filter((v) => v < 0).length]).toEqual([28, 28]);
      for (let s = 0; s < 110; s++) expect(p.board[109 - s] + p.board[s]).toBe(0); // 180-degree turn
    });
  }

  it('feminine opens with 24 moves for White (counted by hand)', () => {
    expect(names(startPosition('feminine'))).toEqual(sorted([
      'Cc1-b4', 'Cc1-d4', 'Ci1-h4', 'Ci1-j4', 'Nb2-a4', 'Nb2-c4', 'Nb2-d1', 'Nj2-h1', 'Nj2-i4', 'Nj2-k4',
      'We2-e4', 'Wg2-g4', 'Vg1-h1', 'f2-f3',
      'a3-a4', 'b3-b4', 'c3-c4', 'd3-d4', 'e3-e4', 'g3-g4', 'h3-h4', 'i3-i4', 'j3-j4', 'k3-k4',
    ]));
  });

  // Checked against scripts/tamerlane_perft_check.py (python3 scripts/tamerlane_perft_check.py "<text>" 3).
  const counts: [string, number[]][] = [
    ['masculine', [24, 576, 14518]],
    ['feminine', [24, 576, 14494]],
    ['third', [32, 980, 30641]],
  ];
  for (const [a, ns] of counts) {
    ns.forEach((n, i) => it(`${a} start, depth ${i + 1} = ${n}`, () => expect(perft(pos(ARRAYS[a]), i + 1)).toBe(n)));
  }

  it('in the feminine and third arrays a second-run pawn of pawns is sent to f2 / f9', () => {
    const w = pos(fen({ e1: 'K', b9: 'P2', c10: 'n', f2: 'w', k10: 'k', h4: 'pv' }, 'w', 'wb', '-,-', 'feminine'));
    expect(generateMoves(w).filter((m) => m.sendTo >= 0).map((m) => [moveNotation(m), squareName(m.sendTo)]))
      .toEqual([['b9-b10\u2192f2', 'f2'], ['b9xc10\u2192f2', 'f2']]);
    const b = pos(fen({ a1: 'K', j2: 'p2', f9: 'W', k10: 'k' }, 'b', 'wb', '-,-', 'feminine'));
    expect(generateMoves(b).filter((m) => m.sendTo >= 0).map((m) => squareName(m.sendTo))).toEqual(['f9']);
  });

  const special: [string, string, number[]][] = [
    ['feminine: second run sent to f2', fen({ e1: 'K', b9: 'P2', c10: 'n', f2: 'w', k10: 'k', h4: 'pv' }, 'w', 'wb', '-,-', 'feminine'), [6, 53, 345]],
    ['third: second run blocked by a royal on f2', fen({ g1: 'K', b9: 'P2', f10: 'k', f2: 'h', a4: 'pp' }, 'w', 'wb', '-,-', 'third'), [4, 48, 325]],
    ['feminine: Black second run sent to f9', fen({ a1: 'K', j2: 'p2', f9: 'W', k10: 'k' }, 'b', 'wb', '-,-', 'feminine'), [4, 21, 136]],
  ];
  for (const [name, text, ns] of special) {
    ns.forEach((n, i) => it(`${name}, depth ${i + 1} = ${n}`, () => expect(perft(pos(text), i + 1)).toBe(n)));
  }

  it('rejects an unknown starting setup', () => {
    const r = parseFen(START_FEN.replace('masculine', 'mixed'));
    expect(r.ok).toBe(false);
  });
});

describe('perft', () => {
  // Our own counts. Fairy-Stockfish does not support Tamerlane chess (its issue #818
  // is open), so these were checked against scripts/tamerlane_perft_check.py, a
  // separately written move counter, which gives the same numbers.
  const start = [1, 24, 576, 14518, 365893];
  start.forEach((n, d) => it(`start position, depth ${d} = ${n}`, () => expect(perft(startPosition(), d)).toBe(n)));

  const special: [string, string, number[]][] = [
    ['pawn of pawns jump', fen({ f2: 'K', c10: 'P1', f9: 'k', d6: 'r', f6: 'n', a5: 'pr', j8: 'f' }), [9, 306, 1906]],
    ['second run sent home', fen({ f1: 'K', b9: 'P2', c10: 'n', f3: 'w', k10: 'k', h4: 'pv' }), [8, 84, 560]],
    ['second run blocked by a royal', fen({ g1: 'K', b9: 'P2', f10: 'k', f3: 'h', a4: 'pp' }), [3, 42, 210]],
    ['third run', fen({ f1: 'K', c9: 'P3', k5: 'k', d10: 'r' }), [7, 147, 1113]],
    ['king swap', fen({ f2: 'K', f8: 'r', d4: 'G', a2: 'PR', k10: 'k', b9: 'pk' }, 'w', 'w'), [8, 182, 3305]],
    ['king swap used up', fen({ f2: 'K', f8: 'r', d4: 'G', a2: 'PR', k10: 'k', b9: 'pk' }, 'w', 'b'), [6, 138, 2375]],
    ['citadel entry', fen({ a9: 'K', c10: 'r', k1: 'k', k3: 'PE' }), [5, 92, 550]],
    ['adventitious king by its citadel', fen({ k2: 'A', f5: 'K', d8: 'k', e3: 't', b1: 'n' }, 'b'), [21, 294, 5737]],
    ['two royal pieces', fen({ e4: 'K', e6: 'H', e8: 'r', j9: 'k', c1: 'c' }), [16, 412, 6098]],
    ['every leaper and rider', fen({ f5: 'G', b2: 'T', j3: 'C', e8: 'E', h6: 'W', c7: 'N', a1: 'K', k10: 'k', f7: 'g', d5: 't', f9: 'pg' }), [37, 722, 23235]],
    ['Black pawn promotions', fen({ a1: 'K', c2: 'pk', e2: 'pr', g2: 'pp', i2: 'p3', k10: 'k', d1: 'N', b5: 'PT' }, 'b'), [9, 51, 611]],
  ];
  for (const [name, text, counts] of special) {
    it(`${name}: ${counts.join(', ')}`, () => counts.forEach((n, i) => expect(perft(pos(text), i + 1)).toBe(n)));
  }
});

describe('piece moves, checked by hand', () => {
  const from = (code: string, extra: Record<string, string> = {}) => destinations(pos(fen({ ...KINGS, f5: code, ...extra })), 'f5');

  it('general: one step diagonally', () => expect(from('F')).toEqual(sorted(['e4', 'g4', 'e6', 'g6'])));
  it('vizier: one step straight', () => expect(from('V')).toEqual(sorted(['f4', 'f6', 'e5', 'g5'])));
  it('knight', () => expect(from('N')).toEqual(sorted(['d4', 'd6', 'h4', 'h6', 'e3', 'g3', 'e7', 'g7'])));
  it('elephant: jumps two diagonally, over pieces', () =>
    expect(from('E', { e4: 'pr', g6: 'PR' })).toEqual(sorted(['d3', 'h3', 'd7', 'h7'])));
  it('camel: jumps 3 and 1', () => expect(from('C')).toEqual(sorted(['e2', 'g2', 'e8', 'g8', 'c4', 'c6', 'i4', 'i6'])));
  it('war engine: jumps two straight, over pieces', () =>
    expect(from('W', { f6: 'n' })).toEqual(sorted(['f3', 'f7', 'd5', 'h5'])));
  it('rook: any distance straight, stopped by pieces', () =>
    expect(from('R', { f8: 'n', h5: 'PR' })).toEqual(sorted(['f1', 'f2', 'f3', 'f4', 'f6', 'f7', 'f8', 'a5', 'b5', 'c5', 'd5', 'e5', 'g5'])));
  it('picket: like a bishop but at least two squares', () =>
    expect(from('T')).toEqual(sorted(['h7', 'i8', 'j9', 'k10', 'd7', 'c8', 'b9', 'a10', 'h3', 'i2', 'j1', 'd3', 'c2', 'b1'])));
  it('picket: a piece next to it blocks the whole diagonal', () =>
    expect(from('T', { g6: 'n' })).not.toContain('h7'));
  it('giraffe: one diagonal, then three or more straight', () =>
    expect(from('G')).toEqual(sorted(['g9', 'g10', 'j6', 'k6', 'e9', 'e10', 'b6', 'a6', 'g1', 'j4', 'k4', 'e1', 'b4', 'a4'])));
  it('giraffe: blocked on its diagonal step or its straight run, captures at the end', () => {
    const d = from('G', { g7: 'PR', j6: 'n', e4: 'PN' });
    expect(d).not.toContain('g9');
    expect(d).toContain('j6');
    expect(d).not.toContain('k6');
    for (const s of ['e1', 'b4', 'a4']) expect(d).not.toContain(s); // e4 blocks the south-west diagonal step
  });
  it('king: one step any way', () =>
    expect(destinations(pos(fen({ f5: 'K', b10: 'k' })), 'f5')).toEqual(sorted(['e4', 'f4', 'g4', 'e5', 'g5', 'e6', 'f6', 'g6'])));
});

describe('pawns', () => {
  it('step one square, no double step, take diagonally forward', () => {
    expect(destinations(pos(fen({ ...KINGS, e3: 'PF', d4: 'n', f4: 'PR' })), 'e3')).toEqual(['d4', 'e4']);
  });
  it('promote to the piece they belong to', () => {
    const p = pos(fen({ ...KINGS, h9: 'PR' }));
    expect(names(p)).toContain('h9-h10=R');
  });
  it('the pawn of kings becomes a prince', () => {
    expect(names(pos(fen({ ...KINGS, e9: 'PK' })))).toContain('e9-e10=H');
  });
  it('Black pawns move down the board', () => {
    expect(names(pos(fen({ ...KINGS, e2: 'pc' }, 'b')))).toContain('e2-e1=C');
  });
});

describe('the pawn of pawns', () => {
  it('first time on the last rank it stays there and cannot be taken', () => {
    const p = pos(fen({ ...KINGS, d9: 'PP' }));
    expect(names(p)).toContain('d9-d10=P1');
    const rookCannotTake = pos(fen({ a1: 'K', b8: 'k', d10: 'P1', h10: 'r' }, 'b'));
    expect(destinations(rookCannotTake, 'h10')).not.toContain('d10');
  });
  it('then jumps to a square where it forks two enemy pieces, removing what stood there', () => {
    const p = pos(fen({ f2: 'K', c10: 'P1', f9: 'k', d6: 'r', f6: 'n', e5: 'pr' }));
    const jumps = generateMoves(p).filter((m) => m.kind === 2).map((m) => squareName(m.to));
    expect(jumps).toEqual(['e5']);
    const after = applyMove(p, generateMoves(p).find((m) => m.kind === 2)!);
    expect(toFen(after).split(' ')[0]).toContain('P2'); // now on its second run
  });
  it('or where it attacks an enemy piece that has no move', () => {
    // The Black elephant on b10 can only go to d8, which its own general holds.
    const p = pos(fen({ a1: 'K', h10: 'P1', k5: 'k', b10: 'e', d8: 'f' }));
    const jumps = generateMoves(p).filter((m) => m.kind === 2).map((m) => squareName(m.to)).sort();
    expect(jumps).toEqual(['a9', 'c9']);
  });
  it('second time on the last rank it is sent to the pawn of kings square (f3), removing what is there', () => {
    const p = pos(fen({ f1: 'K', b9: 'P2', f3: 'w', k10: 'k' }));
    const m = generateMoves(p).find((x) => squareName(x.from) === 'b9')!;
    expect(moveNotation(m)).toBe('b9-b10\u2192f3');
    expect(toFen(applyMove(p, m)).split('/')[7]).toBe('5P35');
  });
  it('cannot be sent home onto a royal piece', () => {
    const p = pos(fen({ g1: 'K', b9: 'P2', f10: 'k', f3: 'h' }));
    expect(generateMoves(p).some((x) => squareName(x.from) === 'b9')).toBe(false);
  });
  it('third time it becomes an adventitious king', () => {
    expect(names(pos(fen({ f1: 'K', c9: 'P3', k5: 'k' })))).toContain('c9-c10=A');
  });
});

describe('kings, citadels and results', () => {
  it('a checked king may swap places with one of its own pieces, once a game', () => {
    const p = pos(fen({ f2: 'K', f8: 'r', d4: 'G', a2: 'PR', k10: 'k' }, 'w', 'w'));
    expect(inCheck(p)).toBe(true);
    const swaps = generateMoves(p).filter((m) => m.kind === 1).map((m) => squareName(m.to)).sort();
    expect(swaps).toEqual(['a2', 'd4']);
    const after = applyMove(p, generateMoves(p).find((m) => m.kind === 1)!);
    expect(toFen(after).split(' ')[2]).toBe('-');
    const used = pos(fen({ f2: 'K', f8: 'r', d4: 'G', a2: 'PR', k10: 'k' }, 'w', 'b'));
    expect(generateMoves(used).some((m) => m.kind === 1)).toBe(false);
  });
  it('the king may enter the enemy citadel, which draws the game', () => {
    const p = pos(fen({ a9: 'K', k1: 'k' }));
    const m = generateMoves(p).find((x) => x.to === B_CITADEL)!;
    expect(m).toBeTruthy();
    const r = gameResult(applyMove(p, m));
    expect(r?.winner).toBe(0);
  });
  it('a king may not enter its own citadel, and no other piece may enter either', () => {
    expect(generateMoves(pos(fen({ a1: 'K', a9: 'k' }, 'b'))).some((m) => m.to === B_CITADEL)).toBe(false);
    expect(generateMoves(pos(fen({ a1: 'K', k5: 'k', a10: 'H', a8: 'R', b9: 'N' }))).some((m) => m.to >= 110)).toBe(false);
  });
  it('the adventitious king may enter its own citadel, where it cannot be taken', () => {
    const p = pos(fen({ k3: 'A', f5: 'K', d8: 'k' }));
    expect(generateMoves(p).some((m) => m.to === W_CITADEL)).toBe(true);
    const inside = pos(fen({ f5: 'K', d8: 'k', k3: 'r' }, 'b', 'wb', 'A,-'));
    expect(generateMoves(inside).some((m) => m.to === W_CITADEL)).toBe(false);
  });
  it('with two royal pieces, either may be left en prise', () => {
    const p = pos(fen({ e4: 'K', e6: 'H', e8: 'r', j9: 'k' }));
    expect(destinations(p, 'e6')).toContain('d6'); // uncovers the king, which is allowed
    const lone = pos(fen({ e4: 'K', e6: 'V', e8: 'r', j9: 'k' }));
    expect(destinations(lone, 'e6')).toEqual(['e5', 'e7']);
  });
  it('checkmate loses', () => {
    const p = pos(fen({ f1: 'K', a9: 'R', b10: 'R', k10: 'k' }, 'b'));
    expect(gameResult(p)).toEqual({ winner: WHITE, message: 'White wins: checkmate.' });
  });
  it('stalemate also loses', () => {
    const p = pos(fen({ a1: 'K', j1: 'R', a9: 'R', k10: 'k' }, 'b'));
    expect(inCheck(p)).toBe(false);
    expect(gameResult(p)?.winner).toBe(WHITE);
  });
});

describe('position text', () => {
  it('round-trips citadels, swaps and every pawn stage', () => {
    const t = fen({ a1: 'K', b10: 'k', c3: 'PP', d10: 'P1', e5: 'P2', f6: 'p3', g4: 'H' }, 'b', 'w', 'A,-', 'third');
    expect(toFen(pos(t))).toBe(t);
  });
  it('rejects a broken position in plain words', () => {
    const r = parseFen('11/11 w');
    expect(r.ok).toBe(false);
    const noKing = parseFen(fen({ a1: 'K' }));
    expect(noKing.ok).toBe(false);
  });
  it('Black is the start array turned around', () => {
    const p = startPosition();
    for (let s = 0; s < 110; s++) expect(p.board[109 - s] + p.board[s]).toBe(0);
    expect(p.turn).toBe(WHITE);
    expect(BLACK).toBe(-1);
  });
});
