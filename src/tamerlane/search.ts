/**
 * The Tamerlane engine: negamax alpha-beta with principal-variation search,
 * iterative deepening, a transposition table, killer and history move
 * ordering, a check extension and a capture-only quiescence search. Scores
 * are from the side to move's view, 100 = one pawn. See PIECE_VALUE for where
 * the material values come from.
 */
import {
  ADVKING, CAMEL, ELEPHANT, ENGINE, GENERAL, GIRAFFE, KNIGHT, PICKET, PRINCE, ROOK, VIZIER,
  P_KING, PP_FRESH, PP_WAITING, PP_SECOND, PP_THIRD, SQUARES, TYPE_COUNT, WHITE,
  fileOf, rankOf, generateMoves, inCheck, isLegalAfter, kingInEnemyCitadel, makeMove, unmakeMove,
  moveNotation, pseudoMoves, promotesTo, isPawnType,
  type Move, type Position, type Side,
} from './rules';

export const WIN = 100000;
const WIN_THRESHOLD = WIN - 1000;
const MAX_PLY = 64;

/**
 * Material values (100 = pawn). Short-range pieces: 300 x their average number
 * of moves on an empty Tamerlane board divided by the knight's (5.85). Long-range
 * pieces are anchored to chess instead, because empty-board counts overrate
 * sliders that are usually blocked: the rook keeps the chess rook's 500, the
 * picket is a chess bishop (325) scaled by its moves over a bishop's on this
 * board (8.73 / 12.0), and the giraffe is the rook scaled by its moves over the
 * rook's (16.8 / 19.0). Prince and adventitious king: a king's moves (6.89,
 * so 353) plus 50 for being a spare royal piece. The king itself is not counted.
 */
export const PIECE_VALUE: Record<number, number> = {
  [GENERAL]: 170, [VIZIER]: 185, [ELEPHANT]: 135, [ENGINE]: 165, [CAMEL]: 265, [KNIGHT]: 300,
  [PICKET]: 240, [GIRAFFE]: 440, [ROOK]: 500, [PRINCE]: 400, [ADVKING]: 400,
};
/** Pawns are 100; the pawn of kings and the pawn of pawns carry 20 more for their special promotions. */
function pawnValue(t: number): number {
  return t === P_KING || t === PP_FRESH || t === PP_SECOND || t === PP_THIRD ? 120 : t === PP_WAITING ? 150 : 100;
}
const VALUE = new Int32Array(TYPE_COUNT);
for (let t = 1; t < TYPE_COUNT; t++) VALUE[t] = isPawnType(t) ? pawnValue(t) : PIECE_VALUE[t] ?? 0;
export const valueOf = (t: number) => VALUE[t];

export interface RankedLine {
  move: Move;
  notation: string;
  score: number;
  winIn: number | null;
  pv: string[];
}
export interface SearchInfo { depth: number; nodes: number; elapsedMs: number; lines: RankedLine[] }
export interface SearchOptions {
  multiPV?: number;
  movetimeMs?: number;
  maxDepth?: number;
  history?: string[];
  onInfo?: (info: SearchInfo) => void;
}

// ---------- hashing ----------
let seed = 0x2545f491;
function rand32(): number {
  seed ^= seed << 13; seed >>>= 0;
  seed ^= seed >>> 17;
  seed ^= seed << 5; seed >>>= 0;
  return seed;
}
const ZLO = new Uint32Array(SQUARES * 64);
const ZHI = new Uint32Array(SQUARES * 64);
for (let i = 0; i < ZLO.length; i++) { ZLO[i] = rand32(); ZHI[i] = rand32(); }
const EXTRA_LO = [rand32(), rand32(), rand32(), rand32()];
const EXTRA_HI = [rand32(), rand32(), rand32(), rand32()];

function hashOf(p: Position): [number, number] {
  let lo = 0, hi = 0;
  const b = p.board;
  for (let s = 0; s < SQUARES; s++) {
    const v = b[s];
    if (v !== 0) { const i = s * 64 + v + 32; lo ^= ZLO[i]; hi ^= ZHI[i]; }
  }
  if (p.turn !== WHITE) { lo ^= EXTRA_LO[0]; hi ^= EXTRA_HI[0]; }
  if (p.swaps & 1) { lo ^= EXTRA_LO[1]; hi ^= EXTRA_HI[1]; }
  if (p.swaps & 2) { lo ^= EXTRA_LO[2]; hi ^= EXTRA_HI[2]; }
  return [lo >>> 0, hi >>> 0];
}
export function positionKey(p: Position): string {
  const [lo, hi] = hashOf(p);
  return `${hi.toString(16)}:${lo.toString(16)}`;
}

// ---------- evaluation ----------
const CENTRE = new Int8Array(SQUARES);
for (let s = 0; s < 110; s++) {
  const df = Math.abs(fileOf(s) - 5), dr = Math.abs(rankOf(s) - 4.5);
  CENTRE[s] = Math.round((5 - Math.max(df, dr)) * 2);
}

/** Static score from White's view. */
function evaluateWhite(b: Int8Array): number {
  let score = 0;
  for (let s = 0; s < SQUARES; s++) {
    const v = b[s];
    if (v === 0) continue;
    const side = v > 0 ? 1 : -1;
    const t = v * side;
    if (t === 1) continue; // the king: priceless, not counted
    let x = VALUE[t];
    if (s < 110) {
      if (isPawnType(t) && t !== PP_WAITING) {
        const adv = side === 1 ? rankOf(s) - 2 : 7 - rankOf(s);
        x += adv * 4;
        // Close to promotion, part of the new piece's worth shows.
        if (adv >= 5) x += Math.round((VALUE[promotesTo(t)] - 100) * (adv - 4) / 12);
      } else if (t !== PRINCE && t !== ADVKING) x += CENTRE[s];
    }
    score += x * side;
  }
  return score;
}
export function evaluate(p: Position): number {
  return evaluateWhite(p.board) * p.turn;
}

// ---------- search ----------
const TT_BITS = 20;
const TT_SIZE = 1 << TT_BITS;
const TT_MASK = TT_SIZE - 1;
const EXACT = 1, LOWER = 2, UPPER = 3;

const isNoisy = (m: Move) => m.kind !== 1 && ((m.captured !== 0 && Math.sign(m.captured) !== Math.sign(m.piece)) || m.result !== m.piece || m.sendTo >= 0);
function gain(m: Move): number {
  let g = 0;
  if (m.kind !== 1 && m.captured !== 0 && Math.sign(m.captured) !== Math.sign(m.piece)) g += VALUE[Math.abs(m.captured)] * 16 - VALUE[Math.abs(m.piece)];
  if (m.kind === 0 && m.result !== m.piece) g += VALUE[Math.abs(m.result)] * 8;
  return g;
}

class Searcher {
  ttKey = new Uint32Array(TT_SIZE);
  ttScore = new Int32Array(TT_SIZE);
  ttDepth = new Int8Array(TT_SIZE);
  ttFlag = new Uint8Array(TT_SIZE);
  ttMove = new Int16Array(TT_SIZE);
  history = new Int32Array(SQUARES * SQUARES);
  killers = new Int32Array(MAX_PLY * 2).fill(-1);
  nodes = 0;
  deadline = Infinity;
  stopped = false;
  path: string[] = [];
  gameHistory = new Set<string>();

  code(m: Move): number { return m.from * SQUARES + m.to; }

  order(moves: Move[], ttIndex: number, ply: number): number[] {
    const scores = moves.map((m, i) => {
      if (i === ttIndex) return 1e9;
      if (isNoisy(m)) return 1e8 + gain(m);
      const c = this.code(m);
      if (this.killers[ply * 2] === c) return 9e7;
      if (this.killers[ply * 2 + 1] === c) return 8e7;
      return this.history[c];
    });
    return moves.map((_, i) => i).sort((a, b) => scores[b] - scores[a]);
  }

  tick() {
    if ((++this.nodes & 1023) === 0 && Date.now() > this.deadline) this.stopped = true;
  }

  quiesce(p: Position, alpha: number, beta: number, ply: number): number {
    this.tick();
    if (this.stopped) return 0;
    if (kingInEnemyCitadel(p)) return 0;
    const stand = evaluate(p);
    if (ply >= MAX_PLY) return stand;
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    const mover = p.turn;
    const noisy = pseudoMoves(p).filter(isNoisy).sort((a, b) => gain(b) - gain(a));
    let best = stand;
    for (const m of noisy) {
      makeMove(p, m);
      if (!isLegalAfter(p, mover)) { unmakeMove(p, m); continue; }
      const s = -this.quiesce(p, -beta, -alpha, ply + 1);
      unmakeMove(p, m);
      if (this.stopped) return 0;
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    return best;
  }

  search(p: Position, depth: number, alpha: number, beta: number, ply: number): number {
    this.tick();
    if (this.stopped) return 0;
    if (kingInEnemyCitadel(p)) return 0;

    const [lo, hi] = hashOf(p);
    const key = `${hi}:${lo}`;
    if (ply > 0 && (this.path.includes(key) || this.gameHistory.has(key))) return 0;

    const moves = generateMoves(p);
    // No legal move loses, whether it is checkmate or stalemate.
    if (moves.length === 0) return -(WIN - ply);
    if (ply >= MAX_PLY) return evaluate(p);
    const checked = inCheck(p);
    if (checked) depth++;
    if (depth <= 0) return this.quiesce(p, alpha, beta, ply);

    const idx = lo & TT_MASK;
    let ttIndex = -1;
    if (this.ttKey[idx] === hi && this.ttFlag[idx] !== 0) {
      ttIndex = this.ttMove[idx];
      if (ply > 0 && this.ttDepth[idx] >= depth) {
        let s = this.ttScore[idx];
        if (s > WIN_THRESHOLD) s -= ply; else if (s < -WIN_THRESHOLD) s += ply;
        const f = this.ttFlag[idx];
        if (f === EXACT || (f === LOWER && s >= beta) || (f === UPPER && s <= alpha)) return s;
      }
    }

    const order = this.order(moves, ttIndex < moves.length ? ttIndex : -1, ply);
    const alpha0 = alpha;
    let best = -Infinity, bestIdx = order[0];
    this.path.push(key);
    for (let n = 0; n < order.length; n++) {
      const i = order[n];
      const m = moves[i];
      makeMove(p, m);
      let s: number;
      // Late quiet moves are searched one ply shallower first.
      const reduce = n >= 4 && depth >= 3 && !checked && !isNoisy(m) ? 1 : 0;
      if (n === 0) s = -this.search(p, depth - 1, -beta, -alpha, ply + 1);
      else {
        s = -this.search(p, depth - 1 - reduce, -alpha - 1, -alpha, ply + 1);
        if (s > alpha && reduce) s = -this.search(p, depth - 1, -alpha - 1, -alpha, ply + 1);
        if (s > alpha && s < beta) s = -this.search(p, depth - 1, -beta, -alpha, ply + 1);
      }
      unmakeMove(p, m);
      if (this.stopped) break;
      if (s > best) { best = s; bestIdx = i; }
      if (s > alpha) alpha = s;
      if (alpha >= beta) {
        if (!isNoisy(m)) {
          const c = this.code(m);
          this.history[c] += depth * depth;
          if (this.killers[ply * 2] !== c) { this.killers[ply * 2 + 1] = this.killers[ply * 2]; this.killers[ply * 2] = c; }
        }
        break;
      }
    }
    this.path.pop();
    if (this.stopped) return 0;

    let stored = best;
    if (stored > WIN_THRESHOLD) stored += ply; else if (stored < -WIN_THRESHOLD) stored -= ply;
    this.ttKey[idx] = hi;
    this.ttScore[idx] = stored;
    this.ttDepth[idx] = Math.max(-1, Math.min(127, depth));
    this.ttFlag[idx] = best <= alpha0 ? UPPER : best >= beta ? LOWER : EXACT;
    this.ttMove[idx] = bestIdx;
    return best;
  }

  pvFrom(p: Position, first: Move): string[] {
    const out = [moveNotation(first)];
    const done: Move[] = [first];
    makeMove(p, first);
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const [lo, hi] = hashOf(p);
      const key = `${hi}:${lo}`;
      if (seen.has(key)) break;
      seen.add(key);
      const idx = lo & TT_MASK;
      if (this.ttKey[idx] !== hi || this.ttFlag[idx] === 0) break;
      const m = generateMoves(p)[this.ttMove[idx]];
      if (!m) break;
      out.push(moveNotation(m));
      makeMove(p, m);
      done.push(m);
    }
    for (let i = done.length - 1; i >= 0; i--) unmakeMove(p, done[i]);
    return out;
  }
}

function winInOf(score: number): number | null {
  if (score > WIN_THRESHOLD) return WIN - score;
  if (score < -WIN_THRESHOLD) return -(WIN + score);
  return null;
}

/** Ranks the legal moves. Reports after every finished depth; returns the deepest complete ranking. */
export function analyse(input: Position, opts: SearchOptions = {}): SearchInfo {
  const p: Position = { board: new Int8Array(input.board), turn: input.turn, swaps: input.swaps, array: input.array };
  const multiPV = Math.max(1, opts.multiPV ?? 1);
  const maxDepth = Math.min(opts.maxDepth ?? 40, 40);
  const start = Date.now();
  const s = new Searcher();
  s.deadline = start + (opts.movetimeMs ?? 2000);
  for (const k of opts.history ?? []) s.gameHistory.add(k.split(':').map((h) => parseInt(h, 16)).join(':'));

  const rootMoves = generateMoves(p);
  let result: SearchInfo = { depth: 0, nodes: 0, elapsedMs: 0, lines: [] };
  if (rootMoves.length === 0) return result;
  const [rlo, rhi] = hashOf(p);
  const rootKey = `${rhi}:${rlo}`;
  let order = rootMoves.slice();
  for (let depth = 1; depth <= maxDepth; depth++) {
    const scores: { m: Move; score: number; exact: boolean }[] = [];
    const k = Math.min(multiPV, order.length);
    s.path = [rootKey];
    for (const m of order) {
      const exactSoFar = scores.filter((x) => x.exact).map((x) => x.score).sort((a, b) => b - a);
      const alpha = exactSoFar.length >= k ? exactSoFar[k - 1] : -Infinity;
      makeMove(p, m);
      const score = 0 - s.search(p, depth - 1, -Infinity, alpha === -Infinity ? Infinity : -alpha, 1);
      unmakeMove(p, m);
      if (s.stopped) break;
      scores.push({ m, score, exact: alpha === -Infinity || score > alpha });
    }
    if (s.stopped && depth > 1) break;
    if (s.stopped && scores.length === 0) break;
    scores.sort((a, b) => (b.exact ? 1 : 0) - (a.exact ? 1 : 0) || b.score - a.score);
    order = [...scores.map((x) => x.m), ...order.filter((m) => !scores.some((x) => x.m === m))];
    const lines = scores.filter((x) => x.exact).slice(0, k).map((x) => ({
      move: x.m,
      notation: moveNotation(x.m),
      score: x.score,
      winIn: winInOf(x.score),
      pv: s.pvFrom(p, x.m),
    }));
    result = { depth, nodes: s.nodes, elapsedMs: Date.now() - start, lines };
    opts.onInfo?.(result);
    if (s.stopped) break;
    // Stop early once every top line is a forced result.
    if (lines.length && lines.every((l) => l.winIn !== null) && depth > 2 * Math.abs(lines[0].winIn ?? 0) + 2) break;
  }
  result.elapsedMs = Date.now() - start;
  return result;
}

export type { Side };
