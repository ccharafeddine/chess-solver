import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import TamerlaneBoard from './TamerlaneBoard';
import { TamerlanePiece } from './TamerlanePiece';
import { formatTamerlaneEval, pieceTitle, tamerlaneEvalClass, whiteBarPercent } from './format';
import { TamerlaneEngine } from './engine';
import { DelayedMove } from '../engine/delayedMove';
import { useMoveKeys } from '../useMoveKeys';
import { cursorAfter, isActivateKey } from '../engine/moveKeys';
import type { WireLine, WorkerReply } from './tamerlane.worker';
import {
  ADVKING, CAMEL, ELEPHANT, ENGINE, GENERAL, GIRAFFE, KING, KNIGHT, PICKET, PRINCE, ROOK, VIZIER,
  P_CAMEL, P_ELEPHANT, P_ENGINE, P_GENERAL, P_GIRAFFE, P_KING, P_KNIGHT, P_PICKET, P_ROOK, P_VIZIER,
  PP_FRESH, PP_SECOND, PP_THIRD, PP_WAITING, BLACK, WHITE, B_CITADEL, W_CITADEL, ARRAY_LABEL, DEFAULT_ARRAY, START_ARRAYS,
  applyMove, gameResult, generateMoves, inCheck, isPawnType, moveNotation, parseFen, rankOf, startFen, startPosition, toFen,
  type Move, type Position, type Side, type StartArray,
} from './rules';
import { positionKey } from './search';
import { TAMERLANE_TOUR } from './tour';
import { RULE_SECTIONS, RULE_SOURCE } from './rulesText';

const RANK_LABELS = ['Best', '2nd', '3rd', '4th', '5th'];
const LINE_CHOICES = [1, 3, 5];
const kingsOnly = (array: StartArray) => `5k5/11/11/11/11/11/11/11/5K5/11 w wb -,- ${array}`;
const SETUP_KEY = 'chess-solver-tamerlane-setup';
const SETUP_NOTE: Record<StartArray, string> = {
  masculine: 'Standard. The best-known array (Bland 1850), the one chessvariants.com and Wikipedia show.',
  feminine: 'Bland\u2019s second array: king, general and vizier on the back rank, pawn of kings on f2.',
  third: 'From Ibn Arabshah\u2019s manuscripts: like the feminine, but rank 2 runs rook, knight, war engine, picket, giraffe.',
};
const BOARD_STYLE_KEY = 'chess-solver-tamerlane-board';
type BoardStyle = 'plain' | 'checkered';
function savedBoardStyle(): BoardStyle {
  try { return localStorage.getItem(BOARD_STYLE_KEY) === 'checkered' ? 'checkered' : 'plain'; } catch { return 'plain'; }
}
function savedSetup(): StartArray {
  try {
    const v = localStorage.getItem(SETUP_KEY);
    return START_ARRAYS.includes(v as StartArray) ? (v as StartArray) : DEFAULT_ARRAY;
  } catch { return DEFAULT_ARRAY; }
}

const PIECE_TOOLS = [KING, PRINCE, ADVKING, GENERAL, VIZIER, GIRAFFE, PICKET, KNIGHT, ROOK, ELEPHANT, CAMEL, ENGINE];
const PAWN_TOOLS = [P_KING, P_GENERAL, P_VIZIER, P_GIRAFFE, P_PICKET, P_KNIGHT, P_ROOK, P_ELEPHANT, P_CAMEL, P_ENGINE, PP_FRESH, PP_WAITING, PP_SECOND, PP_THIRD];

interface Game { startFen: string; moves: Move[]; cursor: number }
interface Analysis { fen: string; depth: number; nodes: number; elapsedMs: number; lines: WireLine[]; final: boolean; error?: string }

function positionFrom(fen: string): Position {
  const r = parseFen(fen, false);
  return r.ok ? r.value : startPosition();
}
function replay(game: Game, upTo: number): Position[] {
  const out = [positionFrom(game.startFen)];
  for (let i = 0; i < upTo; i++) out.push(applyMove(out[i], game.moves[i]));
  return out;
}
function formatNodes(n: number, ms: number): string {
  const nps = ms > 0 ? (n / ms) * 1000 : 0;
  if (nps >= 1_000_000) return `${(nps / 1_000_000).toFixed(1)} Mn/s`;
  if (nps >= 1_000) return `${Math.round(nps / 1_000)} kn/s`;
  return `${Math.round(nps)} n/s`;
}
const sameWire = (m: Move, l: { from: number; to: number; kind: number }) => m.from === l.from && m.to === l.to && m.kind === l.kind;

interface Props {
  boardWidth: number;
  thinkTimeSec: number;
  multiPV: number;
  onMultiPVChange: (n: number) => void;
}

export default function TamerlaneView({ boardWidth, thinkTimeSec, multiPV, onMultiPVChange }: Props) {
  const [game, setGame] = useState<Game>(() => ({ startFen: startFen(savedSetup()), moves: [], cursor: 0 }));
  const [pendingSetup, setPendingSetup] = useState<StartArray | null>(null);
  const [boardStyle, setBoardStyleState] = useState<BoardStyle>(savedBoardStyle);
  const setBoardStyle = (v: BoardStyle) => {
    setBoardStyleState(v);
    try { localStorage.setItem(BOARD_STYLE_KEY, v); } catch { /* private mode: not remembered */ }
  };
  const [flipped, setFlipped] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [tool, setTool] = useState<number | 'remove' | null>(null);
  const [toolSide, setToolSide] = useState<Side>(WHITE);
  const [mode, setMode] = useState<'analyze' | 'play'>('analyze');
  const [humanSide, setHumanSide] = useState<Side>(WHITE);
  const [showHints, setShowHints] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [hover, setHover] = useState<number[]>([]);
  const [fenDraft, setFenDraft] = useState<{ base: string; text: string }>(() => ({ base: game.startFen, text: game.startFen }));
  const [fenError, setFenError] = useState<string | null>(null);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const engineRef = useRef<TamerlaneEngine | null>(null);
  // The engine's move in Play is shown for a moment before it is played. If the
  // position changes in that moment (Undo, a jump, a new setup), drop it.
  const [playDelay] = useState(() => new DelayedMove());

  const positions = useMemo(() => replay(game, game.cursor), [game]);
  const pos = positions[positions.length - 1];
  const fen = useMemo(() => toFen(pos), [pos]);
  const legal = useMemo(() => generateMoves(pos), [pos]);
  const invalid = useMemo(() => { const r = parseFen(fen); return r.ok ? null : r.error; }, [fen]);
  const result = useMemo(() => (invalid ? null : gameResult(pos)), [pos, invalid]);
  const checked = useMemo(() => inCheck(pos), [pos]);
  const historyKeys = useMemo(() => positions.slice(0, -1).map(positionKey), [positions]);
  const engineToMove = mode === 'play' && pos.turn !== humanSide && !result && game.cursor === game.moves.length;
  const wantAnalysis = !result && !invalid && (mode === 'analyze' || engineToMove || showHints);

  if (fenDraft.base !== fen) setFenDraft({ base: fen, text: fen });

  useEffect(() => {
    const engine = new TamerlaneEngine();
    engineRef.current = engine;
    return () => {
      engine.stop();
      playDelay.cancel();
    };
  }, [playDelay]);

  const playMove = useCallback((m: Move) => {
    setGame((g) => ({ ...g, moves: [...g.moves.slice(0, g.cursor), m], cursor: g.cursor + 1 }));
    setSelected(null);
    setHover([]);
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!wantAnalysis) { engine.stop(); return; }
    const movetimeMs = engineToMove ? Math.min(thinkTimeSec, 3) * 1000 : thinkTimeSec * 1000;
    const timer = setTimeout(() => {
      engine.analyse({ fen, multiPV: engineToMove ? 1 : multiPV, movetimeMs, history: historyKeys }, (r: WorkerReply) => {
        setAnalysis({ fen, depth: r.depth, nodes: r.nodes, elapsedMs: r.elapsedMs, lines: r.lines, final: r.type !== 'info', error: r.error });
        if (r.type === 'done' && engineToMove && r.lines[0]) {
          const best = generateMoves(positionFrom(fen)).find((m) => sameWire(m, r.lines[0]));
          if (best) {
            playDelay.schedule(() => playMove(best), 250);
          }
        }
      });
    }, 60);
    return () => { clearTimeout(timer); engine.stop(); playDelay.cancel(); };
  }, [fen, wantAnalysis, engineToMove, multiPV, thinkTimeSec, historyKeys, playMove, refreshTick, playDelay]);

  const fresh = analysis && analysis.fen === fen ? analysis : null;
  const lines = fresh && !engineToMove ? fresh.lines : [];
  const thinking = wantAnalysis && !(fresh?.final);

  // ---------- board clicks ----------
  const fromSelected = useMemo(() => (selected === null ? [] : legal.filter((m) => m.from === selected)), [legal, selected]);
  const targets = useMemo(() => fromSelected.map((m) => m.to), [fromSelected]);
  const movable = useMemo(() => new Set(legal.map((m) => m.from)), [legal]);
  const humanMayMove = !result && !invalid && !(mode === 'play' && pos.turn !== humanSide);

  const loadPosition = (p: Position) => {
    setGame({ startFen: toFen(p), moves: [], cursor: 0 });
    setSelected(null);
    setFenError(null);
  };
  const loadFen = (text: string): boolean => {
    const r = parseFen(text);
    if (!r.ok) { setFenError(r.error); return false; }
    loadPosition(r.value);
    return true;
  };

  const editSquare = (s: number) => {
    const next: Position = { board: new Int8Array(pos.board), turn: pos.turn, swaps: pos.swaps, array: pos.array };
    if (tool === 'remove') next.board[s] = 0;
    else if (tool !== null) {
      let t = tool;
      const last = toolSide === WHITE ? 9 : 0;
      // Keep the board possible: pawns cannot stand on their last rank except the waiting pawn of pawns, which must.
      if (isPawnType(t) && t !== PP_WAITING && rankOf(s) === last) { setFenError('A pawn on its last rank would already have promoted. Place it lower.'); return; }
      if (t === PP_WAITING && rankOf(s) !== last) t = PP_FRESH;
      if ((s === W_CITADEL || s === B_CITADEL) && !(t === ADVKING || t === KING)) { setFenError('Only a king or an adventitious king can stand in a citadel.'); return; }
      const cell = t * toolSide;
      next.board[s] = next.board[s] === cell ? 0 : cell;
    }
    // Half-built setups are kept as they are; the panel says what is missing and the engine waits.
    setGame({ startFen: toFen(next), moves: [], cursor: 0 });
    setSelected(null);
    setFenError(null);
  };

  const onSquareClick = (s: number) => {
    if (tool !== null) { editSquare(s); return; }
    if (!humanMayMove) return;
    if (selected !== null) {
      const m = fromSelected.find((x) => x.to === s);
      if (m) { playMove(m); return; }
    }
    if (movable.has(s)) { setSelected(s === selected ? null : s); return; }
    setSelected(null);
  };

  const undo = () => {
    setGame((g) => {
      let cursor = g.cursor - 1;
      if (mode === 'play') {
        const ps = replay(g, Math.max(0, cursor));
        while (cursor > 0 && ps[cursor].turn !== humanSide) cursor--;
      }
      cursor = Math.max(0, cursor);
      return { ...g, moves: g.moves.slice(0, cursor), cursor };
    });
    setSelected(null);
  };
  const jump = (cursor: number) => {
    setGame((g) => ({ ...g, cursor: Math.max(0, Math.min(g.moves.length, cursor)) }));
    setSelected(null);
  };
  // Left/Right arrows step through the move list, Home/End jump to its ends.
  useMoveKeys((action) => jump(cursorAfter(action, game.cursor, game.moves.length)));
  // ---------- starting setup ----------
  const applySetup = (array: StartArray) => {
    try { localStorage.setItem(SETUP_KEY, array); } catch { /* private mode: not remembered */ }
    loadPosition(startPosition(array));
    setTool(null);
    setPendingSetup(null);
  };
  const chooseSetup = (array: StartArray) => {
    if (array === pos.array && game.moves.length === 0 && game.startFen === startFen(array)) return;
    // Nothing to lose when the board is still the untouched start of the current setup.
    const untouched = game.moves.length === 0 && game.startFen === startFen(pos.array);
    if (untouched) applySetup(array);
    else setPendingSetup(array);
  };

  const startPlay = (side: Side) => {
    setMode('play');
    setHumanSide(side);
    setTool(null);
    setFlipped(side === BLACK);
  };

  // ---------- tour ----------
  useEffect(() => {
    if (tourStep === null) return;
    const el = document.getElementById(TAMERLANE_TOUR[tourStep].target);
    el?.classList.add('tour-target');
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return () => el?.classList.remove('tour-target');
  }, [tourStep]);
  const goTour = (i: number | null) => {
    setTourStep(i);
    setRulesOpen(false);
    if (i === null) return;
    const step = TAMERLANE_TOUR[i];
    setTool(null);
    if (step.play) startPlay(WHITE);
    else if (step.fen) { setMode('analyze'); setFlipped(false); }
    if (step.fen) loadFen(step.fen);
    if (step.select) {
      const name = step.select;
      const s = (name.charCodeAt(0) - 97) + (parseInt(name.slice(1), 10) - 1) * 11;
      setTimeout(() => setSelected(s), 0);
    }
    if (step.rules) setRulesOpen(true);
  };

  const lastPlayed = game.cursor > 0 ? game.moves[game.cursor - 1] : null;
  const lastMove = lastPlayed ? [lastPlayed.from, lastPlayed.sendTo >= 0 ? lastPlayed.sendTo : lastPlayed.to] : [];
  const sideName = pos.turn === WHITE ? 'White' : 'Black';

  let header = `Top moves for ${sideName}`;
  if (result) header = 'Game over';
  else if (mode === 'play' && engineToMove) header = 'Engine is thinking';
  else if (mode === 'play' && !showHints) header = 'Your move';

  const rows: { n: number; a?: Move; ai: number; b?: Move; bi?: number }[] = [];
  const firstTurn = positionFrom(game.startFen).turn;
  game.moves.forEach((m, i) => {
    const ply = i + (firstTurn === BLACK ? 1 : 0);
    const n = Math.floor(ply / 2) + 1;
    if (ply % 2 === 0) rows.push({ n, a: m, ai: i + 1 });
    else {
      const last = rows[rows.length - 1];
      if (last && last.n === n && !last.b) { last.b = m; last.bi = i + 1; } else rows.push({ n, ai: -1, b: m, bi: i + 1 });
    }
  });

  return (
    <>
      <div className="board-section">
        <div id="tm-board">
          <TamerlaneBoard
            board={pos.board}
            flipped={flipped}
            checkered={boardStyle === 'checkered'}
            boardWidth={boardWidth}
            selected={selected}
            targets={targets}
            lastMove={lastMove}
            hint={hover}
            onSquareClick={onSquareClick}
          />
        </div>
        <div className="board-controls" id="tm-controls">
          <button
            className="control-btn turn-btn"
            onClick={() => loadPosition({ board: pos.board, turn: (-pos.turn) as Side, swaps: pos.swaps, array: pos.array })}
            disabled={mode === 'play'}
            title="Switch the side to move"
          >
            <span className="turn-indicator" style={{ backgroundColor: pos.turn === WHITE ? 'var(--pc-w-fill)' : 'var(--pc-b-fill)' }} />
            {sideName} to move
          </button>
          <button className="control-btn flip-btn" onClick={() => setFlipped((f) => !f)} title="Turn the board around">
            <span className="flip-icon">&#8693;</span>
            Flip
          </button>
          <button className="control-btn" id="tm-undo" onClick={undo} disabled={game.cursor === 0}>Undo</button>
          <button className="control-btn" onClick={() => { setMode('analyze'); loadFen(startFen(pos.array)); }} title="Back to the start of the current setup">Reset</button>
          <button className="control-btn" onClick={() => { setMode('analyze'); loadFen(kingsOnly(pos.array)); }} title="Leave only the two kings">Clear</button>
        </div>
        <div className="piece-selector tm-palette" id="tm-palette">
          <div className="piece-row tm-palette-head">
            <div className="lines-selector" role="radiogroup" aria-label="Colour to place">
              {([WHITE, BLACK] as const).map((s) => (
                <button key={s} role="radio" aria-checked={toolSide === s} className={`lines-btn ck-mode-btn ${toolSide === s ? 'lines-btn-active' : ''}`} onClick={() => setToolSide(s)}>
                  {s === WHITE ? 'White' : 'Black'}
                </button>
              ))}
            </div>
            <span className="ck-palette-hint">{tool !== null ? 'Click squares to place. Pick again to stop.' : 'Pick a piece to edit the board.'}</span>
            <button
              className={`piece-btn piece-btn-remove${tool === 'remove' ? ' piece-btn-active' : ''}`}
              onClick={() => { setTool(tool === 'remove' ? null : 'remove'); setMode('analyze'); setSelected(null); }}
              aria-pressed={tool === 'remove'}
            >
              Remove
            </button>
          </div>
          {[PIECE_TOOLS, PAWN_TOOLS].map((group, gi) => (
            <div key={gi} className="piece-row tm-tool-row" role="group" aria-label={gi === 0 ? 'Pieces' : 'Pawns'}>
              {group.map((t) => {
                const cell = t * toolSide;
                return (
                  <button
                    key={t}
                    className={`piece-btn tm-tool${tool === t ? ' piece-btn-active' : ''}`}
                    onClick={() => { setTool(tool === t ? null : t); setMode('analyze'); setSelected(null); }}
                    title={pieceTitle(cell)}
                    aria-label={pieceTitle(cell)}
                    aria-pressed={tool === t}
                  >
                    <TamerlanePiece cell={cell} size="100%" />
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="analysis-section">
        <div className="ck-mode-row" id="tm-mode">
          <div className="lines-selector" role="radiogroup" aria-label="Mode">
            <button role="radio" aria-checked={mode === 'analyze'} className={`lines-btn ck-mode-btn ${mode === 'analyze' ? 'lines-btn-active' : ''}`} onClick={() => setMode('analyze')}>Analyze</button>
            <button role="radio" aria-checked={mode === 'play' && humanSide === WHITE} className={`lines-btn ck-mode-btn ${mode === 'play' && humanSide === WHITE ? 'lines-btn-active' : ''}`} onClick={() => startPlay(WHITE)}>Play as White</button>
            <button role="radio" aria-checked={mode === 'play' && humanSide === BLACK} className={`lines-btn ck-mode-btn ${mode === 'play' && humanSide === BLACK ? 'lines-btn-active' : ''}`} onClick={() => startPlay(BLACK)}>Play as Black</button>
          </div>
          <label className={`ck-hints${mode === 'play' ? '' : ' ck-hidden'}`}>
            <input type="checkbox" checked={showHints} onChange={(e) => setShowHints(e.target.checked)} /> Hints
          </label>
          <button className="control-btn ck-tour-btn" id="tm-rules-btn" onClick={() => setRulesOpen((o) => !o)} aria-expanded={rulesOpen}>Rules</button>
          <button className="control-btn" onClick={() => goTour(0)}>Tour</button>
        </div>

        <div className="analysis-panel" id="tm-analysis">
          <div className="analysis-header">
            <h2>{header}</h2>
            <div className="analysis-header-right">
              <div className="lines-selector" title="Number of moves to rank (fewer = deeper)">
                {LINE_CHOICES.map((n) => (
                  <button key={n} className={`lines-btn ${multiPV === n ? 'lines-btn-active' : ''}`} onClick={() => onMultiPVChange(n)}>{n}</button>
                ))}
              </div>
              {thinking && lines.length === 0 && <span className="analyzing-spinner" />}
              {fresh && fresh.depth > 0 && (
                <span className="depth-badge">D{fresh.depth}<span className="nps-sub"> · {formatNodes(fresh.nodes, fresh.elapsedMs)}</span></span>
              )}
              <button className="refresh-btn" onClick={() => { setAnalysis(null); setRefreshTick((t) => t + 1); }} title="Refresh analysis">&#8635;</button>
            </div>
          </div>
          <div className="analysis-body">
            {result && <div className="game-end-bar">{result.message}</div>}
            {invalid && <div className="position-warning"><span>{invalid}</span></div>}
            {fresh?.error && <div className="position-warning"><span>{fresh.error}</span></div>}
            {!result && checked && (
              <div className="opening-bar">
                {sideName} is in check.{legal.some((m) => m.kind === 1) ? ' The king may use its one swap.' : ''}
              </div>
            )}
            {mode === 'play' && !result && !engineToMove && !showHints && (
              <p className="ck-note">Your turn. Click a piece, then a dotted square. Turn on Hints to see the engine's advice.</p>
            )}
            {mode === 'play' && engineToMove && <p className="ck-note">The engine is choosing its move…</p>}
            <div className="analysis-lines">
              {lines.map((line, i) => {
                const move = legal.find((m) => sameWire(m, line));
                return (
                  <div
                    key={line.notation + i}
                    className="analysis-line analysis-line-clickable"
                    role="button"
                    tabIndex={0}
                    aria-label={`Play ${line.notation}`}
                    onClick={() => move && humanMayMove && playMove(move)}
                    onKeyDown={(e) => {
                      if (!isActivateKey(e.key)) return;
                      e.preventDefault();
                      if (move && humanMayMove) playMove(move);
                    }}
                    onFocus={() => setHover([line.from, line.to])}
                    onBlur={() => setHover([])}
                    onMouseEnter={() => setHover([line.from, line.to])}
                    onMouseLeave={() => setHover([])}
                  >
                    <div className="line-rank">
                      <span className={i === 0 ? 'rank-label rank-best' : 'rank-label'}>{RANK_LABELS[i]}</span>
                    </div>
                    <div className="eval-bar-mini">
                      <div className="eval-bar-white" style={{ height: `${whiteBarPercent(line.score, line.winIn, pos.turn === WHITE)}%` }} />
                    </div>
                    <div className="line-content">
                      <div className="line-main">
                        <span className="line-san">{line.notation}</span>
                        <span className={`line-eval ${tamerlaneEvalClass(line.score, line.winIn)}`}>{formatTamerlaneEval(line.score, line.winIn)}</span>
                      </div>
                      <div className="line-pv">{line.pv.slice(0, 8).join(' ')}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <section className="notation-panel" aria-label="Position and game">
          <div className="tm-setup-row" id="tm-setup">
            <div className="notation-label">Starting setup</div>
            <div className="lines-selector" role="radiogroup" aria-label="Starting setup">
              {START_ARRAYS.map((a) => (
                <button
                  key={a}
                  role="radio"
                  aria-checked={pos.array === a}
                  className={`lines-btn ck-mode-btn ${pos.array === a ? 'lines-btn-active' : ''}`}
                  onClick={() => chooseSetup(a)}
                  title={SETUP_NOTE[a]}
                >
                  {a === 'masculine' ? 'Masculine' : a === 'feminine' ? 'Feminine' : 'Third'}
                </button>
              ))}
            </div>
          </div>
          <p className="tm-setup-note">{SETUP_NOTE[pos.array]}</p>
          <div className="tm-setup-row tm-style-row" id="tm-board-style">
            <div className="notation-label">Board</div>
            <div className="lines-selector" role="radiogroup" aria-label="Board style">
              {(['plain', 'checkered'] as const).map((v) => (
                <button
                  key={v}
                  role="radio"
                  aria-checked={boardStyle === v}
                  className={`lines-btn ck-mode-btn ${boardStyle === v ? 'lines-btn-active' : ''}`}
                  onClick={() => setBoardStyle(v)}
                  title={v === 'plain' ? 'One colour for every square, as on the historical boards' : 'Two-tone squares, easier to read diagonals on'}
                >
                  {v === 'plain' ? 'Plain (historical)' : 'Checkered'}
                </button>
              ))}
            </div>
          </div>
          <div className="notation-label">Position</div>
          <form className="fen-row" onSubmit={(e) => { e.preventDefault(); loadFen(fenDraft.text); }}>
            <input
              className="fen-input"
              aria-label="Position text"
              aria-invalid={fenError ? true : undefined}
              spellCheck={false}
              value={fenDraft.text}
              onChange={(e) => setFenDraft({ base: fen, text: e.target.value })}
            />
            <button type="submit" className="control-btn">Load</button>
            <button type="button" className="control-btn" onClick={() => navigator.clipboard?.writeText(fen).catch(() => {})}>Copy</button>
          </form>
          {fenError && <p className="notation-error" role="alert">{fenError}</p>}
          <div className="notation-heading">
            <div className="notation-label">Moves</div>
            <span className="notation-count">{game.cursor}/{game.moves.length}</span>
          </div>
          <div className="move-list" role="list">
            {game.moves.length === 0 && <p className="notation-empty">No moves yet. Play on the board or click a ranked move.</p>}
            {rows.map((row, ri) => (
              <div key={ri} className="move-row" role="listitem">
                <span className="move-num">{row.n}.</span>
                {row.a ? (
                  <button type="button" className={game.cursor === row.ai ? 'move-san move-san-active' : 'move-san'} onClick={() => jump(row.ai)}>{moveNotation(row.a)}</button>
                ) : <span className="move-san ck-ellipsis">…</span>}
                {row.b && row.bi !== undefined ? (
                  <button type="button" className={game.cursor === row.bi ? 'move-san move-san-active' : 'move-san'} onClick={() => jump(row.bi!)}>{moveNotation(row.b)}</button>
                ) : <span />}
              </div>
            ))}
          </div>
          <div className="notation-nav">
            <button type="button" className="control-btn" onClick={() => jump(0)} disabled={game.cursor === 0} title="Start">|◀</button>
            <button type="button" className="control-btn" onClick={() => jump(game.cursor - 1)} disabled={game.cursor === 0} title="Back">◀</button>
            <button type="button" className="control-btn" onClick={() => jump(game.cursor + 1)} disabled={game.cursor >= game.moves.length} title="Forward">▶</button>
            <button type="button" className="control-btn" onClick={() => jump(game.moves.length)} disabled={game.cursor >= game.moves.length} title="End">▶|</button>
          </div>
        </section>
      </div>

      {rulesOpen && (
        <div className="tm-rules" role="dialog" aria-label="Tamerlane rules">
          <div className="tour-head">
            <span className="card-label">Tamerlane chess · the rules this tab plays</span>
            <button className="icon-btn tour-close" onClick={() => setRulesOpen(false)} aria-label="Close rules">×</button>
          </div>
          <div className="tm-rules-body">
            <p className="tm-rules-source">{RULE_SOURCE}</p>
            <div className="tm-rules-pieces">
              {[...PIECE_TOOLS, ...PAWN_TOOLS].map((t) => (
                <div key={t} className="tm-rules-piece" title={pieceTitle(t)}>
                  <span className="tm-rules-icon"><TamerlanePiece cell={t} size="100%" /></span>
                  <span className="tm-rules-text">{pieceTitle(t).replace(/^White /, '').replace(/^./, (c) => c.toUpperCase())}</span>
                </div>
              ))}
            </div>
            {RULE_SECTIONS.map((sec) => (
              <section key={sec.title}>
                <h3>{sec.title}</h3>
                <ul>{sec.items.map((it, i) => <li key={i}>{it}</li>)}</ul>
              </section>
            ))}
          </div>
        </div>
      )}

      {pendingSetup && (
        <div className="tour-card tm-confirm" role="alertdialog" aria-label="Change the starting setup">
          <div className="tour-head">
            <span className="card-label">Starting setup</span>
            <button className="icon-btn tour-close" onClick={() => setPendingSetup(null)} aria-label="Keep the current game">×</button>
          </div>
          <h3>Start a new game from the {ARRAY_LABEL[pendingSetup]} setup?</h3>
          <p>This resets the board and clears the moves of the current game.</p>
          <div className="tour-actions">
            <button className="control-btn" onClick={() => setPendingSetup(null)}>Cancel</button>
            <button className="control-btn primary" onClick={() => applySetup(pendingSetup)}>Start new game</button>
          </div>
        </div>
      )}

      {tourStep !== null && (
        <div className="tour-card" role="dialog" aria-label="Tamerlane tour">
          <div className="tour-head">
            <span className="card-label">Tour · {tourStep + 1} of {TAMERLANE_TOUR.length}</span>
            <button className="icon-btn tour-close" onClick={() => goTour(null)} aria-label="Close tour">×</button>
          </div>
          <h3>{TAMERLANE_TOUR[tourStep].title}</h3>
          <p>{TAMERLANE_TOUR[tourStep].body}</p>
          <div className="tour-actions">
            <button className="control-btn" onClick={() => goTour(tourStep - 1)} disabled={tourStep === 0}>Back</button>
            {tourStep < TAMERLANE_TOUR.length - 1 ? (
              <button className="control-btn primary" onClick={() => goTour(tourStep + 1)}>Next</button>
            ) : (
              <button className="control-btn primary" onClick={() => goTour(null)}>Done</button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
