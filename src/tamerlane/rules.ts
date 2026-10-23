/**
 * Tamerlane chess (Shatranj al-Kabir) rules.
 *
 * Board: 11 files (a-k) by 10 ranks, plus two citadels. Squares 0-109 are the
 * main board (index = rank * 11 + file, a1 = 0). Square 110 is White's citadel,
 * to the right of k2; square 111 is Black's citadel, to the left of a9.
 *
 * The rule set is the one on chessvariants.com (Hans Bodlaender, after Murray
 * and Gollon), with the gaps it leaves filled as listed in RULE_NOTES and the
 * README. Every choice made here is shown in the app's Rules panel.
 */

export type Side = 1 | -1;
export const WHITE: Side = 1;
export const BLACK: Side = -1;

// Piece types. A board cell is type * side (positive White, negative Black).
export const KING = 1, PRINCE = 2, ADVKING = 3, GENERAL = 4, VIZIER = 5, GIRAFFE = 6, PICKET = 7,
  KNIGHT = 8, ROOK = 9, ELEPHANT = 10, CAMEL = 11, ENGINE = 12;
// Pawns, one for each piece they promote to.
export const P_KING = 13, P_GENERAL = 14, P_VIZIER = 15, P_GIRAFFE = 16, P_PICKET = 17, P_KNIGHT = 18,
  P_ROOK = 19, P_ELEPHANT = 20, P_CAMEL = 21, P_ENGINE = 22;
// The pawn of pawns at each stage of its life.
export const PP_FRESH = 23, PP_WAITING = 24, PP_SECOND = 25, PP_THIRD = 26;
export const TYPE_COUNT = 27;

export const FILES = 11, RANKS = 10;
export const W_CITADEL = 110, B_CITADEL = 111;
export const SQUARES = 112;

export interface Position {
  board: Int8Array;
  turn: Side;
  /** Bit 1: White may still swap its king; bit 2: Black may. */
  swaps: number;
  /** Which historical starting array the game began from (it decides where a second-run pawn of pawns is sent). */
  array: StartArray;
}

/** The three historical starting arrays (Bland 1850 reported the first two; the third is in Ibn Arabshah's manuscripts). */
export type StartArray = 'masculine' | 'feminine' | 'third';
export const START_ARRAYS: StartArray[] = ['masculine', 'feminine', 'third'];
export const DEFAULT_ARRAY: StartArray = 'masculine';
export const ARRAY_LABEL: Record<StartArray, string> = {
  masculine: 'Masculine (standard)',
  feminine: 'Feminine',
  third: 'Third (Arabshah)',
};

/** kind: 0 normal, 1 king swap, 2 pawn-of-pawns jump. */
export interface Move {
  from: number;
  to: number;
  kind: 0 | 1 | 2;
  piece: number; // cell value before the move
  captured: number; // cell value removed from `to` (0 if none; for a swap, the swapped piece)
  result: number; // cell value that ends up on the landing square
  /** A second-run pawn of pawns is sent to its pawn-of-kings square: where, and what it removed there. */
  sendTo: number;
  sendCaptured: number;
}

export const isRoyalType = (t: number) => t === KING || t === PRINCE || t === ADVKING;
export const isPawnType = (t: number) => t >= P_KING;

// ---------- geometry ----------
export const fileOf = (s: number) => (s === W_CITADEL ? 11 : s === B_CITADEL ? -1 : s % FILES);
export const rankOf = (s: number) => (s === W_CITADEL ? 1 : s === B_CITADEL ? 8 : Math.floor(s / FILES));
/** Main-board square at (file, rank), or -1. */
export function sq(f: number, r: number): number {
  return f >= 0 && f < FILES && r >= 0 && r < RANKS ? r * FILES + f : -1;
}
/** Like sq() but also finds the citadels. */
export function sqc(f: number, r: number): number {
  if (f === 11 && r === 1) return W_CITADEL;
  if (f === -1 && r === 8) return B_CITADEL;
  return sq(f, r);
}
const FILE_NAMES = 'abcdefghijk';
export function squareName(s: number): string {
  if (s === W_CITADEL) return 'White citadel';
  if (s === B_CITADEL) return 'Black citadel';
  return `${FILE_NAMES[fileOf(s)]}${rankOf(s) + 1}`;
}
/** The citadel a side's king must reach to force a draw (the other side's own citadel). */
export const enemyCitadel = (side: Side) => (side === WHITE ? B_CITADEL : W_CITADEL);
export const ownCitadel = (side: Side) => (side === WHITE ? W_CITADEL : B_CITADEL);
/**
 * Square a second-run pawn of pawns is sent to: the pawn of kings' start square in the
 * array being played (f3 / f8 in the masculine array, f2 / f9 in the other two).
 */
export const kingPawnHome = (side: Side, array: StartArray = DEFAULT_ARRAY) => {
  const r = array === 'masculine' ? 2 : 1;
  return side === WHITE ? sq(5, r) : sq(5, 9 - r);
};
const lastRank = (side: Side) => (side === WHITE ? RANKS - 1 : 0);

const ORTH: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG: [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ALL8 = [...ORTH, ...DIAG];
const sym = (a: number, b: number): [number, number][] => {
  const out: [number, number][] = [];
  for (const [x, y] of [[a, b], [b, a]]) for (const sx of [1, -1]) for (const sy of [1, -1]) {
    if (!out.some(([p, q]) => p === x * sx && q === y * sy)) out.push([x * sx, y * sy]);
  }
  return out;
};

function table(offsets: [number, number][], citadels: boolean): Int16Array[] {
  const out: Int16Array[] = [];
  for (let s = 0; s < SQUARES; s++) {
    const list: number[] = [];
    for (const [df, dr] of offsets) {
      const t = citadels ? sqc(fileOf(s) + df, rankOf(s) + dr) : (s < 110 ? sq(fileOf(s) + df, rankOf(s) + dr) : -1);
      if (t >= 0) list.push(t);
    }
    out.push(Int16Array.from(list));
  }
  return out;
}
/** King steps, including into and out of the citadels. */
export const KING_STEPS = table(ALL8, true);
const FERZ = table(DIAG, false);
const WAZIR = table(ORTH, false);
const KNIGHT_L = table(sym(1, 2), false);
const ALFIL = table(sym(2, 2), false);
const CAMEL_L = table(sym(1, 3), false);
const DABBABA = table(sym(2, 0), false);
const LEAPS: Record<number, Int16Array[]> = {
  [GENERAL]: FERZ, [VIZIER]: WAZIR, [KNIGHT]: KNIGHT_L, [ELEPHANT]: ALFIL, [CAMEL]: CAMEL_L, [ENGINE]: DABBABA,
};

/** RAYS[s][d] = squares along direction d (ORTH then DIAG) from s, main board only. */
const RAYS: Int16Array[][] = [];
for (let s = 0; s < SQUARES; s++) {
  RAYS.push(ALL8.map(([df, dr]) => {
    const list: number[] = [];
    if (s < 110) for (let k = 1; ; k++) { const t = sq(fileOf(s) + df * k, rankOf(s) + dr * k); if (t < 0) break; list.push(t); }
    return Int16Array.from(list);
  }));
}
/**
 * Giraffe routes: one diagonal step, then a straight run of at least three.
 * Each route lists the diagonal square and the straight squares; landings start
 * at the third straight square.
 */
interface GiraffeRoute { diag: number; line: Int16Array }
const GIRAFFE_ROUTES: GiraffeRoute[][] = [];
for (let s = 0; s < SQUARES; s++) {
  const routes: GiraffeRoute[] = [];
  if (s < 110) for (const [df, dr] of DIAG) {
    const d = sq(fileOf(s) + df, rankOf(s) + dr);
    if (d < 0) continue;
    for (const [of, or] of [[df, 0], [0, dr]]) {
      const list: number[] = [];
      for (let k = 1; ; k++) { const t = sq(fileOf(d) + of * k, rankOf(d) + or * k); if (t < 0) break; list.push(t); }
      if (list.length >= 3) routes.push({ diag: d, line: Int16Array.from(list) });
    }
  }
  GIRAFFE_ROUTES.push(routes);
}

// ---------- start positions ----------
// White, from a to k, ranks 1 to 3. Black is the same array turned 180 degrees.
// In the feminine and third arrays the pawn of kings stands on f2 and f3 is empty.
const MASC_BACK = [ELEPHANT, 0, CAMEL, 0, ENGINE, 0, ENGINE, 0, CAMEL, 0, ELEPHANT];
const FEM_BACK = [ELEPHANT, 0, CAMEL, 0, GENERAL, KING, VIZIER, 0, CAMEL, 0, ELEPHANT];
const PAWNS = [PP_FRESH, P_ENGINE, P_CAMEL, P_ELEPHANT, P_GENERAL, P_KING, P_VIZIER, P_GIRAFFE, P_PICKET, P_KNIGHT, P_ROOK];
const PAWNS_KP_BACK = PAWNS.map((t) => (t === P_KING ? 0 : t));
export const ARRAY_ROWS: Record<StartArray, number[][]> = {
  masculine: [MASC_BACK, [ROOK, KNIGHT, PICKET, GIRAFFE, GENERAL, KING, VIZIER, GIRAFFE, PICKET, KNIGHT, ROOK], PAWNS],
  feminine: [FEM_BACK, [ROOK, KNIGHT, PICKET, GIRAFFE, ENGINE, P_KING, ENGINE, GIRAFFE, PICKET, KNIGHT, ROOK], PAWNS_KP_BACK],
  third: [FEM_BACK, [ROOK, KNIGHT, ENGINE, PICKET, GIRAFFE, P_KING, GIRAFFE, PICKET, ENGINE, KNIGHT, ROOK], PAWNS_KP_BACK],
};

export function emptyPosition(turn: Side = WHITE, array: StartArray = DEFAULT_ARRAY): Position {
  return { board: new Int8Array(SQUARES), turn, swaps: 3, array };
}
export function startPosition(array: StartArray = DEFAULT_ARRAY): Position {
  const p = emptyPosition(WHITE, array);
  ARRAY_ROWS[array].forEach((row, r) => {
    for (let f = 0; f < FILES; f++) {
      p.board[sq(f, r)] = row[f];
      p.board[sq(10 - f, 9 - r)] = -row[f];
    }
  });
  return p;
}
export const clonePosition = (p: Position): Position => ({ board: new Int8Array(p.board), turn: p.turn, swaps: p.swaps, array: p.array });

/** What a pawn becomes on reaching the last rank (pawn of pawns handled separately). */
export function promotesTo(t: number): number {
  switch (t) {
    case P_KING: return PRINCE;
    case P_GENERAL: return GENERAL;
    case P_VIZIER: return VIZIER;
    case P_GIRAFFE: return GIRAFFE;
    case P_PICKET: return PICKET;
    case P_KNIGHT: return KNIGHT;
    case P_ROOK: return ROOK;
    case P_ELEPHANT: return ELEPHANT;
    case P_CAMEL: return CAMEL;
    case P_ENGINE: return ENGINE;
    default: return t;
  }
}

// ---------- attacks ----------
/** True when a piece of `by` attacks main-board square s (citadels are never attacked: see rules). */
export function attacked(b: Int8Array, s: number, by: Side): boolean {
  if (s >= 110) return false;
  const f = fileOf(s), r = rankOf(s);
  // Pawns attack one square diagonally forward.
  const pr = r - by;
  for (const df of [-1, 1]) {
    const t = sq(f + df, pr);
    if (t >= 0) { const v = b[t] * by; if (v >= P_KING && v !== PP_WAITING) return true; }
  }
  for (const t of KING_STEPS[s]) { const v = b[t] * by; if (v > 0 && v <= ADVKING) return true; }
  for (const t of FERZ[s]) if (b[t] * by === GENERAL) return true;
  for (const t of WAZIR[s]) if (b[t] * by === VIZIER) return true;
  for (const t of KNIGHT_L[s]) if (b[t] * by === KNIGHT) return true;
  for (const t of ALFIL[s]) if (b[t] * by === ELEPHANT) return true;
  for (const t of CAMEL_L[s]) if (b[t] * by === CAMEL) return true;
  for (const t of DABBABA[s]) if (b[t] * by === ENGINE) return true;
  const rays = RAYS[s];
  for (let d = 0; d < 4; d++) {
    for (const t of rays[d]) { const v = b[t]; if (v === 0) continue; if (v * by === ROOK) return true; break; }
  }
  for (let d = 4; d < 8; d++) {
    const ray = rays[d];
    for (let k = 0; k < ray.length; k++) {
      const v = b[ray[k]];
      if (v === 0) continue;
      if (k >= 1 && v * by === PICKET) return true; // a picket moves at least two squares
      break;
    }
  }
  // Giraffes: walk back along each straight line from s; the diagonal square
  // must be at least three steps away and every square in between empty.
  for (const [of, or] of ORTH) {
    for (let k = 1; ; k++) {
      const d = sq(f - of * k, r - or * k);
      if (d < 0) break;
      if (b[d] !== 0) break;
      if (k < 3) continue;
      // The giraffe sits one diagonal step before d, moving with the line.
      const df = fileOf(d), dr = rankOf(d);
      const cands = of !== 0 ? [sq(df - of, dr - 1), sq(df - of, dr + 1)] : [sq(df - 1, dr - or), sq(df + 1, dr - or)];
      for (const g of cands) if (g >= 0 && b[g] * by === GIRAFFE) return true;
    }
  }
  return false;
}

/** Royal squares of a side (king, prince, adventitious king). */
export function royals(b: Int8Array, side: Side): number[] {
  const out: number[] = [];
  for (let s = 0; s < SQUARES; s++) { const v = b[s] * side; if (v > 0 && v <= ADVKING) out.push(s); }
  return out;
}

/**
 * A side is in check only when it has a single royal piece and that piece is
 * attacked. With two or more royals, any one of them may be taken like a normal piece.
 */
export function inCheck(p: Position, side: Side = p.turn): boolean {
  const r = royals(p.board, side);
  return r.length === 1 && royalExposed(p.board, r[0], side);
}
function royalExposed(b: Int8Array, s: number, side: Side): boolean {
  if (s >= 110) return false; // in a citadel: immune (own) or the game is over (enemy's)
  return attacked(b, s, (-side) as Side);
}

// ---------- move generation ----------
/** Can a piece of `side` land on t (empty, or an enemy that may be captured)? */
function canLand(b: Int8Array, t: number, side: Side): boolean {
  const v = b[t];
  if (v === 0) return true;
  if (Math.sign(v) === side) return false;
  return isCapturable(v, t);
}
/** A pawn of pawns waiting on its last rank, and anything in a citadel, cannot be taken. */
function isCapturable(v: number, t: number): boolean {
  return Math.abs(v) !== PP_WAITING && t < 110;
}

function push(out: Move[], b: Int8Array, from: number, to: number, piece: number, result: number) {
  out.push({ from, to, kind: 0, piece, captured: b[to], result, sendTo: -1, sendCaptured: 0 });
}

/** Moves for the piece on s, ignoring whether they leave the side's king attacked. */
export function pieceMoves(p: Position, s: number, out: Move[] = []): Move[] {
  const b = p.board;
  const v = b[s];
  if (v === 0) return out;
  const side = Math.sign(v) as Side;
  const t = v * side;
  if (t <= ADVKING) {
    for (const to of KING_STEPS[s]) {
      if (to >= 110) {
        // Only the king may enter the enemy citadel; only the adventitious king its own.
        if (b[to] !== 0) continue;
        if (t === KING && to === enemyCitadel(side)) push(out, b, s, to, v, v);
        else if (t === ADVKING && to === ownCitadel(side)) push(out, b, s, to, v, v);
        continue;
      }
      if (canLand(b, to, side)) push(out, b, s, to, v, v);
    }
    return out;
  }
  const leaps = LEAPS[t];
  if (leaps) {
    for (const to of leaps[s]) if (canLand(b, to, side)) push(out, b, s, to, v, v);
    return out;
  }
  if (t === ROOK || t === PICKET) {
    const rays = RAYS[s];
    const d0 = t === ROOK ? 0 : 4;
    for (let d = d0; d < d0 + 4; d++) {
      const ray = rays[d];
      for (let k = 0; k < ray.length; k++) {
        const to = ray[k];
        const w = b[to];
        if (t === ROOK || k >= 1) { if (canLand(b, to, side)) push(out, b, s, to, v, v); }
        if (w !== 0) break;
      }
    }
    return out;
  }
  if (t === GIRAFFE) {
    for (const route of GIRAFFE_ROUTES[s]) {
      if (b[route.diag] !== 0) continue;
      const line = route.line;
      for (let k = 0; k < line.length; k++) {
        const to = line[k];
        if (k >= 2 && canLand(b, to, side)) push(out, b, s, to, v, v);
        if (b[to] !== 0) break;
      }
    }
    return out;
  }
  if (t === PP_WAITING) {
    pawnOfPawnsJumps(p, s, side, out);
    return out;
  }
  // Pawns: one step forward, capture one step diagonally forward. No double step, no en passant.
  const f = fileOf(s), r = rankOf(s) + side;
  const pawnTo = (to: number) => {
    const last = rankOf(to) === lastRank(side);
    if (!last) { push(out, b, s, to, v, v); return; }
    if (t === PP_FRESH) { push(out, b, s, to, v, PP_WAITING * side); return; }
    if (t === PP_THIRD) { push(out, b, s, to, v, ADVKING * side); return; }
    if (t === PP_SECOND) {
      // Sent at once to the pawn of kings' start square, removing whatever is there unless it is royal.
      const home = kingPawnHome(side, p.array);
      const there = b[home];
      if (there !== 0 && isRoyalType(Math.abs(there))) return;
      out.push({ from: s, to, kind: 0, piece: v, captured: b[to], result: 0, sendTo: home, sendCaptured: there });
      return;
    }
    push(out, b, s, to, v, promotesTo(t) * side);
  };
  const fwd = sq(f, r);
  if (fwd >= 0 && b[fwd] === 0) pawnTo(fwd);
  for (const df of [-1, 1]) {
    const to = sq(f + df, r);
    if (to >= 0 && b[to] !== 0 && Math.sign(b[to]) !== side && isCapturable(b[to], to)) pawnTo(to);
  }
  return out;
}

/**
 * The waiting pawn of pawns may jump to any square (not a citadel, not one
 * holding a royal piece or another waiting pawn) from which, as a pawn, it
 * would fork two enemy pieces or attack an enemy piece that has no move at
 * all. Whatever stood on that square, friend or foe, is removed.
 */
function pawnOfPawnsJumps(p: Position, s: number, side: Side, out: Move[]) {
  const b = p.board;
  const v = b[s];
  for (let to = 0; to < 110; to++) {
    if (to === s) continue;
    const occ = b[to];
    if (occ !== 0 && (isRoyalType(Math.abs(occ)) || Math.abs(occ) === PP_WAITING)) continue;
    const f = fileOf(to), r = rankOf(to) + side;
    const hits: number[] = [];
    for (const df of [-1, 1]) {
      const t = sq(f + df, r);
      if (t >= 0 && b[t] !== 0 && Math.sign(b[t]) === -side && isCapturable(b[t], t)) hits.push(t);
    }
    if (hits.length === 0) continue;
    let ok = hits.length >= 2;
    if (!ok) {
      // Would the single target be stuck? Look with the pawn already standing there.
      const saveFrom = b[s], saveTo = b[to];
      b[s] = 0; b[to] = PP_SECOND * side;
      ok = pieceMoves(p, hits[0]).length === 0;
      b[s] = saveFrom; b[to] = saveTo;
    }
    if (ok) out.push({ from: s, to, kind: 2, piece: v, captured: occ, result: PP_SECOND * side, sendTo: -1, sendCaptured: 0 });
  }
}

/** King swap: once a game, a side whose lone king is in check may swap it with one of its own pieces. */
function swapMoves(p: Position, out: Move[]) {
  const side = p.turn;
  if (!(p.swaps & (side === WHITE ? 1 : 2))) return;
  const b = p.board;
  const r = royals(b, side);
  if (r.length !== 1 || b[r[0]] * side !== KING || !royalExposed(b, r[0], side)) return;
  const k = r[0];
  for (let s = 0; s < 110; s++) {
    const v = b[s];
    if (v === 0 || Math.sign(v) !== side || isRoyalType(v * side)) continue;
    const t = v * side;
    // A pawn may not be swapped onto its last rank (it would skip its promotion rules).
    if (isPawnType(t) && rankOf(k) === lastRank(side)) continue;
    if (t === PP_WAITING) continue;
    out.push({ from: k, to: s, kind: 1, piece: b[k], captured: v, result: b[k], sendTo: -1, sendCaptured: 0 });
  }
}

export function makeMove(p: Position, m: Move): void {
  const b = p.board;
  if (m.kind === 1) {
    b[m.to] = m.piece;
    b[m.from] = m.captured;
    p.swaps &= p.turn === WHITE ? ~1 : ~2;
  } else {
    b[m.from] = 0;
    if (m.sendTo >= 0) { b[m.to] = 0; b[m.sendTo] = PP_THIRD * p.turn; }
    else b[m.to] = m.result;
  }
  p.turn = (-p.turn) as Side;
}

export function unmakeMove(p: Position, m: Move): void {
  p.turn = (-p.turn) as Side;
  const b = p.board;
  if (m.kind === 1) {
    b[m.from] = m.piece;
    b[m.to] = m.captured;
    p.swaps |= p.turn === WHITE ? 1 : 2;
  } else {
    if (m.sendTo >= 0) b[m.sendTo] = m.sendCaptured;
    b[m.to] = m.captured;
    b[m.from] = m.piece;
  }
}

/** True when the move does not leave the mover's lone royal piece attacked. */
export function isLegalAfter(p: Position, mover: Side): boolean {
  const r = royals(p.board, mover);
  if (r.length >= 2) return true;
  if (r.length === 0) return false;
  return !royalExposed(p.board, r[0], mover);
}

export function pseudoMoves(p: Position): Move[] {
  const out: Move[] = [];
  const b = p.board;
  for (let s = 0; s < SQUARES; s++) {
    const v = b[s];
    if (v !== 0 && Math.sign(v) === p.turn) pieceMoves(p, s, out);
  }
  swapMoves(p, out);
  return out;
}

/** Every legal move for the side to move. */
export function generateMoves(p: Position): Move[] {
  if (isOver(p)) return [];
  const mover = p.turn;
  const out: Move[] = [];
  for (const m of pseudoMoves(p)) {
    makeMove(p, m);
    if (isLegalAfter(p, mover)) out.push(m);
    unmakeMove(p, m);
  }
  return out;
}

/** A king standing in the enemy citadel ends the game as a draw. */
export function kingInEnemyCitadel(p: Position): Side | 0 {
  if (p.board[B_CITADEL] === KING) return WHITE;
  if (p.board[W_CITADEL] === -KING) return BLACK;
  return 0;
}
function isOver(p: Position): boolean {
  return kingInEnemyCitadel(p) !== 0;
}

export function applyMove(p: Position, m: Move): Position {
  const q = clonePosition(p);
  makeMove(q, m);
  return q;
}

export function perft(p: Position, depth: number): number {
  if (depth === 0) return 1;
  const moves = generateMoves(p);
  if (depth === 1) return moves.length;
  let n = 0;
  for (const m of moves) { makeMove(p, m); n += perft(p, depth - 1); unmakeMove(p, m); }
  return n;
}

export type GameResult = { winner: Side | 0; message: string } | null;

/** The result when the game has ended, else null. Checkmate and stalemate both lose. */
export function gameResult(p: Position): GameResult {
  const c = kingInEnemyCitadel(p);
  if (c) return { winner: 0, message: `Draw: the ${c === WHITE ? 'White' : 'Black'} king reached the enemy citadel.` };
  if (generateMoves(p).length > 0) return null;
  const loser = p.turn === WHITE ? 'White' : 'Black';
  const winner = p.turn === WHITE ? 'Black' : 'White';
  return inCheck(p)
    ? { winner: (-p.turn) as Side, message: `${winner} wins: checkmate.` }
    : { winner: (-p.turn) as Side, message: `${winner} wins: ${loser} has no legal move (stalemate loses).` };
}

// ---------- names and text ----------
export const PIECE_CODE: Record<number, string> = {
  [KING]: 'K', [PRINCE]: 'H', [ADVKING]: 'A', [GENERAL]: 'F', [VIZIER]: 'V', [GIRAFFE]: 'G', [PICKET]: 'T',
  [KNIGHT]: 'N', [ROOK]: 'R', [ELEPHANT]: 'E', [CAMEL]: 'C', [ENGINE]: 'W',
  [P_KING]: 'PK', [P_GENERAL]: 'PF', [P_VIZIER]: 'PV', [P_GIRAFFE]: 'PG', [P_PICKET]: 'PT', [P_KNIGHT]: 'PN',
  [P_ROOK]: 'PR', [P_ELEPHANT]: 'PE', [P_CAMEL]: 'PC', [P_ENGINE]: 'PW',
  [PP_FRESH]: 'PP', [PP_WAITING]: 'P1', [PP_SECOND]: 'P2', [PP_THIRD]: 'P3',
};
export const PIECE_NAME: Record<number, string> = {
  [KING]: 'King', [PRINCE]: 'Prince', [ADVKING]: 'Adventitious king', [GENERAL]: 'General', [VIZIER]: 'Vizier',
  [GIRAFFE]: 'Giraffe', [PICKET]: 'Picket', [KNIGHT]: 'Knight', [ROOK]: 'Rook', [ELEPHANT]: 'Elephant',
  [CAMEL]: 'Camel', [ENGINE]: 'War engine',
  [P_KING]: 'Pawn of kings', [P_GENERAL]: 'Pawn of generals', [P_VIZIER]: 'Pawn of viziers', [P_GIRAFFE]: 'Pawn of giraffes',
  [P_PICKET]: 'Pawn of pickets', [P_KNIGHT]: 'Pawn of knights', [P_ROOK]: 'Pawn of rooks', [P_ELEPHANT]: 'Pawn of elephants',
  [P_CAMEL]: 'Pawn of camels', [P_ENGINE]: 'Pawn of war engines',
  [PP_FRESH]: 'Pawn of pawns', [PP_WAITING]: 'Pawn of pawns (waiting, cannot be taken)',
  [PP_SECOND]: 'Pawn of pawns (second run)', [PP_THIRD]: 'Pawn of pawns (third run)',
};
/** One-line move summaries for tooltips and the Rules panel. */
export const PIECE_MOVE_TEXT: Record<number, string> = {
  [KING]: 'One step any way. Once a game, when in check, may swap places with one of its own pieces.',
  [PRINCE]: 'Moves like a king. Also royal: while you have two royal pieces, either can be taken like a normal piece.',
  [ADVKING]: 'Moves like a king and is royal. The only piece that may enter its own citadel, where it cannot be taken.',
  [GENERAL]: 'One step diagonally.',
  [VIZIER]: 'One step straight (up, down or sideways).',
  [GIRAFFE]: 'One step diagonally, then at least three straight on, without jumping.',
  [PICKET]: 'Like a bishop, but always at least two squares.',
  [KNIGHT]: 'Like a chess knight: two one way, one to the side, jumping.',
  [ROOK]: 'Any distance straight, like a chess rook.',
  [ELEPHANT]: 'Jumps exactly two squares diagonally.',
  [CAMEL]: 'A long knight: jumps three one way and one to the side.',
  [ENGINE]: 'Jumps exactly two squares straight.',
};
export function pawnMoveText(t: number): string {
  if (t === P_KING) return 'Steps forward one, takes one diagonally forward. Becomes a prince (a second royal piece) on the last rank.';
  if (t === PP_FRESH) return 'Steps forward one, takes diagonally. On the last rank it waits there and cannot be taken, then may jump to a forking square.';
  if (t === PP_WAITING) return 'Cannot be taken. May jump to any square where it forks two enemy pieces or attacks one that cannot move, removing whatever was there.';
  if (t === PP_SECOND) return 'Second run. On reaching the last rank it is sent back to the pawn of kings\u2019 start square: f3 or f8 in the masculine setup, f2 or f9 in the feminine and third.';
  if (t === PP_THIRD) return 'Third run. On reaching the last rank it becomes an adventitious king.';
  return `Steps forward one, takes one diagonally forward. Becomes a ${PIECE_NAME[promotesTo(t)].toLowerCase()} on the last rank.`;
}
export const describePiece = (t: number) => (t >= P_KING ? pawnMoveText(t) : PIECE_MOVE_TEXT[t]);

const CODE_TO_TYPE: Record<string, number> = Object.fromEntries(Object.entries(PIECE_CODE).map(([t, c]) => [c, Number(t)]));

export function moveNotation(m: Move): string {
  const t = Math.abs(m.piece);
  if (m.kind === 1) return `K${squareName(m.from)}\u21c4${squareName(m.to)}`;
  if (m.kind === 2) return `PP${squareName(m.from)}\u2192${squareName(m.to)}${m.captured ? '*' : ''}`;
  const code = isPawnType(t) ? '' : PIECE_CODE[t];
  const sep = m.captured ? 'x' : '-';
  let s = `${code}${squareName(m.from)}${sep}${m.to >= 110 ? 'citadel' : squareName(m.to)}`;
  if (m.sendTo >= 0) s += `\u2192${squareName(m.sendTo)}`;
  else if (m.result !== m.piece) s += `=${PIECE_CODE[Math.abs(m.result)]}`;
  return s;
}

/**
 * Position text: ten ranks from 10 down to 1, '/' between them, pieces as their
 * codes (upper case White, lower case Black, pawns as two letters such as PR),
 * numbers for runs of empty squares; then side to move (w/b), the king swaps
 * still available (w, b, both or -), the citadels' contents (White's,Black's),
 * and the starting setup (masculine, feminine or third; masculine if left out).
 */
export function toFen(p: Position): string {
  const b = p.board;
  const rows: string[] = [];
  for (let r = RANKS - 1; r >= 0; r--) {
    let row = '', empty = 0;
    for (let f = 0; f < FILES; f++) {
      const v = b[sq(f, r)];
      if (v === 0) { empty++; continue; }
      if (empty) { row += empty; empty = 0; }
      const code = PIECE_CODE[Math.abs(v)];
      row += v > 0 ? code : code.toLowerCase();
    }
    if (empty) row += empty;
    rows.push(row);
  }
  const cit = (s: number) => { const v = b[s]; if (!v) return '-'; const c = PIECE_CODE[Math.abs(v)]; return v > 0 ? c : c.toLowerCase(); };
  const swaps = `${p.swaps & 1 ? 'w' : ''}${p.swaps & 2 ? 'b' : ''}` || '-';
  return `${rows.join('/')} ${p.turn === WHITE ? 'w' : 'b'} ${swaps} ${cit(W_CITADEL)},${cit(B_CITADEL)} ${p.array}`;
}

export type FenResult = { ok: true; value: Position } | { ok: false; error: string };

function readToken(s: string, i: number): [string, number] {
  if (/[Pp]/.test(s[i]) && i + 1 < s.length && /[A-Za-z0-9]/.test(s[i + 1]) && CODE_TO_TYPE[(s[i] + s[i + 1]).toUpperCase()]) {
    return [s.slice(i, i + 2), i + 2];
  }
  return [s[i], i + 1];
}
function cellOf(token: string): number {
  const t = CODE_TO_TYPE[token.toUpperCase()];
  if (!t) return 0;
  const upper = token === token.toUpperCase();
  return upper ? t : -t;
}

/** Reads position text. With check false it skips the sanity checks (for half-built setups). */
export function parseFen(text: string, check = true): FenResult {
  const parts = text.trim().split(/\s+/);
  const rows = parts[0]?.split('/') ?? [];
  if (rows.length !== RANKS) return { ok: false, error: 'The position needs 10 ranks separated by "/".' };
  const p = emptyPosition();
  for (let i = 0; i < RANKS; i++) {
    const r = RANKS - 1 - i;
    const row = rows[i];
    let f = 0, j = 0;
    while (j < row.length) {
      const num = /^\d+/.exec(row.slice(j));
      if (num) { f += parseInt(num[0], 10); j += num[0].length; continue; }
      const [tok, next] = readToken(row, j);
      const v = cellOf(tok);
      if (!v) return { ok: false, error: `"${tok}" on rank ${r + 1} is not a piece code.` };
      if (f >= FILES) return { ok: false, error: `Rank ${r + 1} has more than 11 squares.` };
      p.board[sq(f, r)] = v;
      f++;
      j = next;
    }
    if (f !== FILES) return { ok: false, error: `Rank ${r + 1} has ${f} squares, not 11.` };
  }
  const turn = parts[1] ?? 'w';
  if (turn !== 'w' && turn !== 'b') return { ok: false, error: 'Side to move must be w or b.' };
  p.turn = turn === 'w' ? WHITE : BLACK;
  const swaps = parts[2] ?? 'wb';
  p.swaps = (swaps.includes('w') ? 1 : 0) | (swaps.includes('b') ? 2 : 0);
  const cits = (parts[3] ?? '-,-').split(',');
  for (const [k, sqr] of [[0, W_CITADEL], [1, B_CITADEL]] as const) {
    const c = cits[k] ?? '-';
    if (c === '-' || c === '') continue;
    const v = cellOf(c);
    if (!v) return { ok: false, error: `"${c}" is not a piece code.` };
    p.board[sqr] = v;
  }
  const array = parts[4] ?? DEFAULT_ARRAY;
  if (!START_ARRAYS.includes(array as StartArray)) return { ok: false, error: `Starting setup must be ${START_ARRAYS.join(', ')} (got "${array}").` };
  p.array = array as StartArray;
  return check ? validate(p) : { ok: true, value: p };
}

/** Sanity checks for typed or edited positions. */
export function validate(p: Position): FenResult {
  for (const side of [WHITE, BLACK] as const) {
    if (royals(p.board, side).length === 0) return { ok: false, error: `${side === WHITE ? 'White' : 'Black'} needs a king (or a prince or adventitious king).` };
  }
  for (const [s, side] of [[W_CITADEL, WHITE], [B_CITADEL, BLACK]] as const) {
    const v = p.board[s];
    if (v === 0) continue;
    const ok = v === ADVKING * side || v === -KING * side;
    if (!ok) return { ok: false, error: 'A citadel can only hold its own adventitious king, or the enemy king.' };
  }
  for (let s = 0; s < 110; s++) {
    const v = p.board[s];
    const t = Math.abs(v);
    if (!isPawnType(t)) continue;
    const side = Math.sign(v) as Side;
    if (t !== PP_WAITING && rankOf(s) === lastRank(side)) return { ok: false, error: `The pawn on ${squareName(s)} is on its last rank; it should have promoted.` };
    if (t === PP_WAITING && rankOf(s) !== lastRank(side)) return { ok: false, error: `A waiting pawn of pawns must stand on its last rank (${squareName(s)} is not).` };
  }
  if (inCheck(p, (-p.turn) as Side)) return { ok: false, error: 'The side not to move is in check, so this position cannot happen.' };
  return { ok: true, value: p };
}

export const START_FEN = toFen(startPosition());
export const startFen = (array: StartArray) => toFen(startPosition(array));
