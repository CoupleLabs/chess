import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BoardView } from '../components/BoardView';
import { ChessEngine } from '../engine/ChessEngine';
import type { MoveReview } from '../engine/AIEngine';
import { includesPosition, positionsEqual, type Move, type Position, type PromotionPieceType } from '../types';
import { advance, bestReply, keyReason, names, notation, solved, squareName, type Challenge, type Frame } from './replay';
import './MatchReplay.css';

interface Props {
  frames: Frame[];
  moves: Move[];
  reviews: Map<Move, MoveReview>;
  challenge: Challenge | null;
  flipped: boolean;
  save?: () => string;
  onGrade?: (independent: boolean) => string;
  close: () => void;
}

type View = 'before' | 'original' | 'counter' | 'trial' | 'reply';
type Trial = { after: Frame; reply: Frame | null };

function describe(frame: Frame) {
  if (frame.isCheckmate) return '将死';
  if (frame.isStalemate) return '僵局';
  if (frame.isCheck) return '将军';
  if (frame.lastMove?.isCastling) return '王车易位';
  if (frame.lastMove?.isEnPassant) return '吃过路兵';
  if (frame.lastMove?.capturedPiece) return '吃' + names[frame.lastMove.capturedPiece.type];
  return '';
}

export function MatchReplay({ frames, moves, reviews, challenge, flipped, close, save, onGrade }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  const [index, setIndex] = useState(challenge?.index ?? 0);
  const [selected, setSelected] = useState<Position | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [promotion, setPromotion] = useState<Position | null>(null);
  const [hint, setHint] = useState(0);
  const [trial, setTrial] = useState<Trial | null>(null);
  const [view, setView] = useState<View>('before');

  const [notice, setNotice] = useState('');
  const [error, setError] = useState(false);
  function record(action: () => string) {
    try {
      setNotice(action());
      setError(false);
    } catch { setError(true); }
  }

  // Only the first legal attempt or explicit hint counts, even after a retry.
  function grade(independent: boolean) {
    if (onGrade && !notice && !error) record(() => onGrade(independent));
  }

  const before = frames[index];
  const original = frames[index + 1];
  const played = moves[index];
  const response = reviews.get(played)?.reply;
  const counter = useMemo(() => challenge ? challenge.reply : response ? advance(original, response) : null,
    [challenge, original, response]);
  const keyMoves = useMemo(() => moves.flatMap((move, i) => {
    const reason = keyReason(frames[i + 1], reviews.get(move));
    return reason ? [{ i, reason, move }] : [];
  }), [frames, moves, reviews]);

  const positions = { before, original, counter, trial: trial?.after, reply: trial?.reply };
  const frame = positions[view] ?? before;
  const validMoves = selected ? ChessEngine.getValidMoves(before.board, selected, before.lastMove) : [];
  const side = before.currentTurn === 'white' ? '白方' : '黑方';
  const showLines = !!played && (!challenge || !!trial);
  const clue = challenge && hint && !trial ? challenge.hint : null;

  function preview(next: View) {
    setView(next);
    setSelected(null);
    setInvalid(false);
    setPromotion(null);
  }

  function jump(next: number) {
    preview('before');
    setIndex(next);
    setTrial(null);
    setHint(0);
  }

  function attempt(to: Position, promotionType?: PromotionPieceType) {
    const after = advance(before, { from: selected!, to, promotionType });
    const reply = bestReply(after);
    if (challenge) grade(solved(challenge.goal, after, reply));
    setTrial({ after, reply });
    preview('trial');
  }

  function click(position: Position) {
    if (!played || view !== 'before' || promotion) return;
    setInvalid(false);
    if (selected && includesPosition(validMoves, position)) {
      if (before.board[selected.row][selected.col]?.type === 'pawn' && [0, 7].includes(position.row)) {
        setPromotion(position);
      } else attempt(position);
    } else if (ChessEngine.getPieceAt(before.board, position)?.color === before.currentTurn) {
      setSelected(positionsEqual(selected, position) ? null : position);
    } else {
      setInvalid(true);
      return 'invalid' as const;
    }
  }

  function line(id: Exclude<View, 'before'>, label: string) {
    const target = positions[id];
    if (!target?.lastMove) return null;
    const branch = id === 'counter' ? '原着' : id === 'reply' ? '试走' : '';
    return <button aria-label={`${branch}${label} ${notation(target.lastMove)} ${describe(target)}`} aria-pressed={view === id} onClick={() => preview(id)}>
      <small>{label} {describe(target)}</small>
      {notation(target.lastMove)}
    </button>;
  }

  function guidance() {
    if (!played) return before.isCheckmate ? '终局 · 将死' : '终局 · 僵局和棋';
    if (promotion) return '兵已走到底线，请选择升变棋子。';
    if (invalid) return selected ? '不能走到这里，请选合法落点。' : `请先选一枚${side}棋子。`;
    if (view === 'original') return '原着后的局面';
    if (view === 'counter') return counter?.isCheckmate ? '走出原着，对手就能一步将死。' : '原着后的反击';
    if (view === 'reply') return trial?.reply?.isCheckmate ? '这次试走仍会被一步将死。' : '试走后的反击';
    if (challenge && trial) {
      const won = solved(challenge.goal, trial.after, trial.reply);
      if (challenge.goal === 'missed') return won ? '走对了！这一步直接将死。' : '还没有将死，再找找机会。';
      return won ? '走对了！对手已不能一步将死。' : '对手仍能一步将死，看看反击。';
    }
    if (clue) return hint === 1 ? `看看 ${squareName(clue.from)} 的${names[clue.piece.type]}。` : `可以试试 ${notation(clue)}。`;
    if (challenge) return challenge.goal === 'missed' ? '怎样一步将死对手？' : '怎样避免被对手一步将死？';
    if (view === 'trial') return '试走后的局面';
    return '可在棋盘上试走另一着。';
  }

  return <dialog className="match-replay" ref={dialog} aria-labelledby="replay-title" onCancel={close}>
    <header>
      <h2 id="replay-title">{challenge ? '重走关键一步' : '整盘回放'}</h2>
      {view !== 'before' && <button onClick={() => jump(index)}>回到落子前再试</button>}
      <button onClick={close}>{onGrade ? '返回背包' : '返回原局'}</button>
    </header>
    <div className="replay-body">
      <div className="board-stage">
        <BoardView flipped={flipped} state={{ ...frame, selectedSquare: selected, validMoves }}
          onSquareClick={click} markedSquares={clue ? hint === 1 ? [clue.from] : [clue.from, clue.to] : []} />
      </div>
      <section className="replay-tools" aria-label="复盘操作">
        {!challenge && <nav aria-label="回放导航">
          <select aria-label="跳到关键手" value={keyMoves.some(item => item.i === index) ? index : ''}
            onChange={event => jump(Number(event.target.value))}>
            <option disabled value="">跳到关键手</option>
            {keyMoves.map(({ i, reason, move }) => <option key={i} value={i}>
              第 {i + 1} 手 · {reason} · {notation(move)}
            </option>)}
          </select>
          <div className="replay-steps">
            <button disabled={!index} onClick={() => jump(0)}>开局</button>
            <button disabled={!index} onClick={() => jump(index - 1)}>上一手</button>
            <button disabled={!played} onClick={() => jump(index + 1)}>下一手</button>
            <button disabled={!played} onClick={() => jump(moves.length)}>终局</button>
          </div>
          <input type="range" min={0} max={moves.length} aria-label="已走手数" value={index}
            onChange={event => jump(Number(event.target.value))} />
        </nav>}
        <div className="replay-guide" role="status">
          <strong>{played ? `第 ${index + 1} 手 · ${side}` : `共 ${index} 手`}</strong>
          <p>{guidance()}</p>
        </div>
        {promotion ? <div className="replay-steps">
          {(['queen', 'rook', 'bishop', 'knight'] as const).map(piece =>
            <button key={piece} onClick={() => attempt(promotion, piece)}>升{names[piece]}</button>)}
          <button onClick={() => setPromotion(null)}>取消</button>
        </div> : <>
          {challenge && !trial && <div className="replay-steps">
            {hint < 2 && <button onClick={() => { setInvalid(false); grade(false); setHint(hint + 1); }}>{hint ? '看走法' : '提示棋子'}</button>}
            {hint > 0 && <button onClick={() => setHint(0)}>隐藏提示</button>}
          </div>}
          {save && !notice && <button onClick={() => record(save)}>收进背包</button>}
          {notice && <small role="status">{notice}</small>}
          {error && <small role="alert">保存失败，请检查存储设置。</small>}
          {showLines && <>
            <div className="replay-lines">
              {line('original', '原着')}{line('counter', '反击')}
              {line('trial', '试走')}{line('reply', '反击')}
            </div>
            <small>反击由引擎举例，试走不改棋谱。</small>
          </>}
        </>}
      </section>
    </div>
  </dialog>;
}
