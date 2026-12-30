import { Icon,Rail } from '../components/Sky';
import { useEffect, useRef, useState } from 'react';
import { playChessSound } from '../audio/browserSound';
import type { ChessSound } from '../audio/chessSounds';
import { BoardView, type BoardAnimation } from '../components/BoardView';
import { pieceIcon } from '../components/pieceIcon';
import { ChessEngine } from '../engine';
import { positionsEqual, type MoveResult, type PieceType, type Position } from '../types';
import type { Answer } from './assessment';
import {
  beginnerEventKey,
  beginnerGuides,
  beginnerUnits,
  beginnerWorldTrail,
  findBeginnerStation,
  nextBeginnerStationKey,
  pieceLabel,
  promotionNames,
  recommendedBeginnerUnit,
  recordBeginnerAnswer,
  totalBeginnerStations,
  type BeginnerProgress,
  type BeginnerStation,
  type BeginnerUnit,
  type PromotionPiece,
} from './beginnerCourse';
import { coordinates } from './courseTasks';
import { MapCanvas } from './MapCanvas';
import type { MapView } from './mapCamera';
import { tryMove, type Attempt } from './matePuzzles';
import { square } from './openings';

type Pocket = 'guide' | 'mistakes' | 'progress';

const lessonPieces: PieceType[] = ['pawn', 'knight', 'bishop', 'queen'];

interface Props {
  progress: BeginnerProgress;
  change: (next: BeginnerProgress) => void;
  record?: (task: string, correct: boolean) => void;
  onGraduate: () => void;
  onOpenings: () => void;
}

function BeginnerHandbook({
  progress,
  pocket,
  choose,
  close,
  enterUnit,
  retry,
  onGraduate,
  onOpenings,
}: {
  progress: BeginnerProgress;
  pocket: Pocket;
  choose: (next: Pocket) => void;
  close: () => void;
  enterUnit: (unitId: string) => void;
  retry: (key: string, sequence: boolean) => void;
  onGraduate: () => void;
  onOpenings: () => void;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const tabs = [
    { id: 'guide' as const, icon: 'manual' as const, title: '棋规图鉴' },
    { id: 'mistakes' as const, icon: 'book' as const, title: `待巩固（${progress.mistakes.length}）` },
    { id: 'progress' as const, icon: 'cup' as const, title: '启蒙进度' },
  ];

  const entries =
    pocket === 'guide'
      ? beginnerGuides.length
      : pocket === 'mistakes'
        ? progress.mistakes.length
        : beginnerUnits.length;
  const page = Math.min(index, Math.max(0, entries - 1));
  const guide = beginnerGuides[page];
  const mistakeKey = progress.mistakes[page];
  const mistakeEntry = mistakeKey ? findBeginnerStation(mistakeKey) : undefined;
  const unitSummary = beginnerUnits[page];

  return (
    <section className="bag-screen" aria-label="新手入门手册">
      <header className="atlas-heading">
        <button className="back-home" onClick={close}>
          ← 返回地图
        </button>
        <h1>📖 新手手册</h1>
      </header>
      <Rail className="bag-pockets" label="手册分类" active={pocket}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            aria-pressed={tab.id === pocket}
            onClick={() => {
              setIndex(0);
              choose(tab.id);
            }}
          >
            <Icon name={tab.icon}/>
            <span>{tab.title}</span>
          </button>
        ))}
      </Rail>
      <article className="bag-card">
        <span className="bag-stamp" aria-hidden="true">
          <Icon name={tabs.find(t=>t.id===pocket)!.icon}/>
        </span>
        <div className="bag-copy">
          {pocket === 'guide' && guide && (
            <>
              <small>{guide.badge}</small>
              <h2>{guide.title}</h2>
              <p>
                <strong>{guide.summary}</strong>
              </p>
              <p>{guide.detail}</p>
              <button className="action" onClick={() => enterUnit(guide.unitId)}>
                去本课地图练一练 →
              </button>
            </>
          )}
          {pocket === 'mistakes' &&
            (mistakeEntry && mistakeKey ? (
              <>
                <small>
                  {mistakeEntry.unit.name} · {mistakeEntry.station.topic}
                </small>
                <h2>{mistakeEntry.station.prompt}</h2>
                <button className="action" onClick={() => retry(mistakeKey, false)}>
                  重练此题
                </button>
                <button className="hint-button" onClick={() => retry(progress.mistakes[0], true)}>
                  依次重练
                </button>
              </>
            ) : (
              <>
                <h2>待巩固已清空</h2>
                <p>启蒙练习中试错的题目会暂存在这里，重新走对后会自动移除。</p>
              </>
            ))}
          {pocket === 'progress' && unitSummary && (
            <>
              <small>
                已完成 {progress.completed.length} / {totalBeginnerStations} 站（全部营地自由选学）
              </small>
              <h2>
                {unitSummary.name} · {unitSummary.region}
              </h2>
              <p>{unitSummary.goal}</p>
              <p>
                本课已学{' '}
                {
                  unitSummary.stations.filter((s) =>
                    progress.completed.includes(`${unitSummary.id}/${s.id}`),
                  ).length
                }{' '}
                / {unitSummary.stations.length} 站
              </p>
              <div className="beginner-bag-actions">
                <button className="action" onClick={() => enterUnit(unitSummary.id)}>
                  进入{unitSummary.region} →
                </button>
                <button className="hint-button" onClick={onGraduate}>
                  前往成长路线（十级）→
                </button>
                <button className="hint-button" onClick={onOpenings}>
                  体验开局故事课 →
                </button>
              </div>
            </>
          )}
        </div>
      </article>
      {entries > 1 && (
        <nav className="bag-pages" aria-label="手册翻页">
          <button disabled={page === 0} onClick={() => setIndex(page - 1)}>
            ← 上一页
          </button>
          <span>
            {page + 1} / {entries}
          </span>
          <button disabled={page === entries - 1} onClick={() => setIndex(page + 1)}>
            下一页 →
          </button>
        </nav>
      )}
    </section>
  );
}

function BeginnerStationLesson({
  unit,
  station,
  backLabel,
  nextLabel,
  allDone,
  onBack,
  onAnswer,
  onNext,
  onGraduate,
}: {
  unit: BeginnerUnit;
  station: BeginnerStation;
  backLabel: string;
  nextLabel: string;
  allDone: boolean;
  onBack: () => void;
  onAnswer: (correct: boolean, answer: Answer) => void;
  onNext: () => void;
  onGraduate: () => void;
}) {
  const [selected, select] = useState<Position | null>(null);
  const [response, setResponse] = useState<Answer | null>(null);
  const [position, setPosition] = useState<MoveResult | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<Attempt | null>(null);
  const [notice, setNotice] = useState('');
  const [hint, setHint] = useState(false);
  const [demoPhase, setDemoPhase] = useState<'idle' | 'moving' | 'pause'>('idle');
  const [guidePage, setGuidePage] = useState(() =>
    Math.max(
      0,
      beginnerGuides.findIndex((g) => g.unitId === unit.id),
    ),
  );
  const quickGuide = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (demoPhase !== 'pause') return;
    const timer = window.setTimeout(() => setDemoPhase('idle'), station.kind === 'spot' ? 800 : 550);
    return () => window.clearTimeout(timer);
  }, [demoPhase, station.kind]);

  function openQuickGuide() {
    const first = beginnerGuides.findIndex((g) => g.unitId === unit.id);
    if (first >= 0) setGuidePage(first);
    quickGuide.current?.showModal();
  }

  function submitChoice(text: string, correct: boolean) {
    const result = { text, correct };
    setResponse(result);
    setNotice('');
    playChessSound(correct ? 'finish' : 'invalid');
    onAnswer(correct, result);
  }

  function startDemo() {
    if (station.kind === 'choice') return;
    if (demoPhase !== 'idle') {
      setDemoPhase('idle');
      return;
    }
    select(null);
    setPendingPromotion(null);
    setNotice('');
    setDemoPhase(station.kind === 'spot' ? 'pause' : 'moving');
  }

  function clickSpot(to: Position): ChessSound | void {
    if (station.kind !== 'spot' || response?.correct || demoPhase !== 'idle') return;
    const sq = String.fromCharCode(97 + to.col) + (8 - to.row);
    const correct = station.targets.includes(sq);
    if (correct) {
      select(to);
      const answer = { text: sq, correct: true };
      setResponse(answer);
      setNotice('');
      onAnswer(true, answer);
      return 'finish';
    }
    select(null);
    const piece = station.board[to.row][to.col];
    const custom = station.wrongHints?.[sq];
    setNotice(
      custom ??
        `你点的是 ${sq.toUpperCase()}（${piece ? `这里是${pieceLabel(piece)}` : '这是空格'}）。再找找题目要求的目标吧！`,
    );
    const answer = { text: sq, correct: false };
    setResponse(answer);
    onAnswer(false, answer);
    return 'invalid';
  }

  function finishBoardMove(move: Attempt, result: MoveResult): ChessSound {
    if (station.kind !== 'board') return 'invalid';
    const correct = station.accepts(move, result);
    if (correct) setPosition(result);
    const answer = { text: coordinates(move), correct };
    setResponse(answer);
    setNotice((!correct && station.feedbackFor?.(move, result)) || '');
    onAnswer(correct, answer);
    return correct ? 'finish' : 'invalid';
  }

  function clickSquare(to: Position): ChessSound | void {
    if (station.kind !== 'board' || response?.correct || demoPhase !== 'idle') return;
    if (station.board[to.row][to.col]?.color === station.side) {
      setPendingPromotion(null);
      select(positionsEqual(selected, to) ? null : to);
      setNotice('');
      return;
    }
    if (pendingPromotion) {
      setNotice('请先在面板中选择要升变成为哪个棋子。');
      return 'invalid';
    }
    if (!selected) return;
    const move = { from: selected, to };
    const legal = ChessEngine.getValidMoves(station.board, selected, station.lastMove);
    if (!legal.some((p) => positionsEqual(p, to))) {
      setNotice('这个落点不符合该棋子的走法规则，请再观察一次。');
      return 'invalid';
    }
    const piece = station.board[selected.row][selected.col];
    const promotionRow = piece?.color === 'white' ? 0 : 7;
    if (station.promotionChoices?.length && piece?.type === 'pawn' && to.row === promotionRow) {
      select(null);
      setPendingPromotion(move);
      setNotice('');
      return 'move';
    }
    select(null);
    const result = tryMove(station, move, station.lastMove);
    if (!result) return 'invalid';
    return finishBoardMove(move, result);
  }

  function choosePromotion(kind: PromotionPiece) {
    if (station.kind !== 'board' || !pendingPromotion) return;
    const move = pendingPromotion;
    setPendingPromotion(null);
    const result = ChessEngine.makeMove(station.board, move.from, move.to, station.lastMove, kind);
    const sound = finishBoardMove(move, result);
    playChessSound(sound);
  }

  const quickCard = beginnerGuides[guidePage] ?? beginnerGuides[0];
  let boardElement: React.ReactNode = null;
  let boardControls: React.ReactNode = null;

  if (station.kind === 'spot') {
    const targetPositions = station.targets.map(square);
    const showCue = demoPhase !== 'idle' || (hint && !response?.correct);
    boardElement = (
      <div className="study-board-slot">
        <BoardView
          flipped={station.side === 'black'}
          onSquareClick={clickSpot}
          markedSquares={showCue ? targetPositions : []}
          cue={showCue ? { position: targetPositions[0], label: `点 ${station.targets[0]}` } : undefined}
          state={{
            board: station.board,
            currentTurn: station.side ?? 'white',
            selectedSquare: response?.correct ? selected : null,
            validMoves: [],
            lastMove: null,
            isCheck: false,
            isCheckmate: false,
            isStalemate: false,
            winner: null,
          }}
        />
      </div>
    );
    boardControls = !response?.correct && (
      <div className="lesson-actions">
        <button
          className="action"
          aria-label={demoPhase !== 'idle' ? '结束示范，自己点选' : '示范目标格'}
          onClick={startDemo}
        >
          {demoPhase !== 'idle' ? '我来点选' : '▶ 看示范'}
        </button>
        <button
          className="hint-button"
          disabled={demoPhase !== 'idle'}
          aria-pressed={hint}
          aria-label={hint ? '收起棋盘提示' : '在棋盘上提示'}
          onClick={() => {
            setHint((h) => !h);
            setNotice('');
          }}
        >
          {hint ? '收起提示' : '提示'}
        </button>
      </div>
    );
  } else if (station.kind === 'board') {
    const demoFrom = square(station.demo.from);
    const demoTo = square(station.demo.to);
    const demoPreview =
      demoPhase === 'pause'
        ? ChessEngine.makeMove(
            station.board,
            demoFrom,
            demoTo,
            station.lastMove,
            station.expectedPromotion,
          )
        : null;
    const animation: BoardAnimation | undefined =
      demoPhase === 'moving'
        ? {
            from: demoFrom,
            to: demoTo,
            via: station.demo.via ? square(station.demo.via) : undefined,
            durationMs: 680,
            onLand: () => setDemoPhase('pause'),
          }
        : undefined;
    const picked = positionsEqual(selected, demoFrom);
    const cue =
      hint && !response?.correct && !pendingPromotion && demoPhase === 'idle'
        ? {
            position: picked ? demoTo : demoFrom,
            label: picked ? `② ${station.demo.to}` : `① ${station.demo.from}`,
          }
        : undefined;
    const markedSquares =
      demoPhase !== 'idle'
        ? [demoFrom, demoTo]
        : hint && !response?.correct && !pendingPromotion
          ? [demoFrom, demoTo]
          : [];
    const activeResult = position ?? demoPreview;
    const opponent = station.side === 'white' ? 'black' : 'white';

    boardElement = (
      <div className="study-board-slot">
        <BoardView
          flipped={station.side === 'black'}
          onSquareClick={clickSquare}
          animation={animation}
          markedSquares={markedSquares}
          cue={cue}
          state={{
            board: activeResult?.newBoard ?? station.board,
            currentTurn: activeResult ? opponent : station.side,
            selectedSquare: demoPhase === 'idle' ? selected : null,
            validMoves:
              demoPhase === 'idle' && selected
                ? ChessEngine.getValidMoves(station.board, selected, station.lastMove)
                : [],
            lastMove: activeResult?.move ?? station.lastMove ?? null,
            isCheck: activeResult?.isCheck ?? ChessEngine.isInCheck(station.board, station.side),
            isCheckmate: !!activeResult?.isCheckmate,
            isStalemate: !!activeResult?.isStalemate,
            winner: activeResult?.isCheckmate ? station.side : null,
          }}
        />
      </div>
    );

    boardControls = !response?.correct && (
      <>
        {pendingPromotion && station.promotionChoices ? (
          <div className="promotion-picker" role="group" aria-label="选择升变棋子">
            <strong>兵到底线了，选择要升变成为的棋子：</strong>
            <div className="promotion-options">
              {station.promotionChoices.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className="action promotion-choice"
                  onClick={() => choosePromotion(kind)}
                >
                  <img
                    src={pieceIcon({ type: kind, color: station.side, hasMoved: true })}
                    alt=""
                  />
                  <span>变{promotionNames[kind]}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="lesson-actions">
            <button
              className="action"
              aria-label={demoPhase !== 'idle' ? '结束示范，自己试走' : '示范这一步'}
              onClick={startDemo}
            >
              {demoPhase !== 'idle' ? '我来试试' : '▶ 看示范'}
            </button>
            <button
              className="hint-button"
              disabled={demoPhase !== 'idle'}
              aria-pressed={hint}
              aria-label={hint ? '收起棋盘提示' : '在棋盘上提示'}
              onClick={() => {
                setHint((h) => !h);
                setNotice('');
              }}
            >
              {hint ? '收起提示' : '提示'}
            </button>
          </div>
        )}
      </>
    );
  }

  const panel = (
    <section className="lesson-panel">
      <h2>{station.prompt}</h2>
      {station.kind === 'choice' && (
        <div className="answers">
          {station.options.map((opt, i) => (
            <button
              key={opt}
              disabled={response?.correct}
              onClick={() => submitChoice(opt, i === station.answer)}
            >
              {opt}
            </button>
          ))}
        </div>
      )}
      {boardControls}
      {(notice || response) && (
        <div role="status" className="feedback">
          {notice ? (
            notice
          ) : (
            <>
              <strong>{response?.correct ? '答对了。' : '再试一次。'}</strong>
              {response?.correct
                ? station.why
                : '再结合口诀与棋盘路线想一想，也可以点“▶ 看示范”或“提示”。'}
            </>
          )}
        </div>
      )}
      {response?.correct && (
        <div className="lesson-actions">
          <button className="action" onClick={onNext}>
            {nextLabel} →
          </button>
          {allDone && (
            <button className="hint-button" onClick={onGraduate}>
              前往成长路线（十级）→
            </button>
          )}
        </div>
      )}
      <p className="beginner-intro">{station.intro}</p>
    </section>
  );

  return (
    <>
      <div className="beginner-station-head">
        <button className="back-home" onClick={onBack}>
          ← {backLabel}
        </button>
        <p className="quest-breadcrumb">
          {unit.name} · {unit.region} › {station.topic}
        </p>
        <button className="handbook-button" onClick={openQuickGuide}>
          <span aria-hidden="true">📖</span> 棋规速查
        </button>
      </div>
      {boardElement ? (
        <div className="lesson-layout">
          {boardElement}
          {panel}
        </div>
      ) : (
        panel
      )}
      <dialog ref={quickGuide} className="handbook" aria-labelledby="beginner-quick-title">
        <header>
          <h2 id="beginner-quick-title">📖 棋规速查</h2>
          <button
            className="close-book"
            autoFocus
            onClick={() => quickGuide.current?.close()}
            aria-label="关闭棋规速查"
          >
            <i aria-hidden="true" className="nav-glyph close-icon"/>
          </button>
        </header>
        <nav aria-label="速查页码">
          <button disabled={guidePage === 0} onClick={() => setGuidePage(guidePage - 1)}>
            ← 上一页
          </button>
          <span>
            {guidePage + 1} / {beginnerGuides.length}
          </span>
          <button
            disabled={guidePage === beginnerGuides.length - 1}
            onClick={() => setGuidePage(guidePage + 1)}
          >
            下一页 →
          </button>
        </nav>
        <div className="book-page">
          <small>{quickCard.badge}</small>
          <h3>{quickCard.title}</h3>
          <p>
            <strong>{quickCard.summary}</strong>
          </p>
          <p>{quickCard.detail}</p>
        </div>
      </dialog>
    </>
  );
}

export function BeginnerSection({ progress, change, record, onGraduate, onOpenings }: Props) {
  const [views] = useState(() => new Map<string, MapView>());
  const [world, setWorld] = useState(true);
  const [pocket, setPocket] = useState<Pocket | null>(null);
  const [retry, setRetry] = useState<{ key: string; sequence: boolean } | null>(null);
  const [stationKey, setStationKey] = useState<string | null>(null);
  const anchor = useRef<HTMLDivElement>(null);

  const activeUnit = beginnerUnits.find((u) => u.id === progress.unit) ?? beginnerUnits[0];
  const recommended = recommendedBeginnerUnit(progress);
  const allDone = progress.completed.length === totalBeginnerStations;

  useEffect(() => {
    const viewport = anchor.current?.closest('.study-page');
    if (viewport) viewport.scrollTop = 0;
  }, [world, pocket, stationKey, retry?.key, activeUnit.id]);

  function enterUnit(unitId: string) {
    setPocket(null);
    setRetry(null);
    setStationKey(null);
    setWorld(false);
    if (progress.unit !== unitId) change({ ...progress, unit: unitId });
  }

  function openStation(key: string) {
    setPocket(null);
    setRetry(null);
    setStationKey(key);
  }

  const activeKey = retry?.key ?? stationKey;
  const activeEntry = activeKey ? findBeginnerStation(activeKey) : undefined;
  if (activeKey && activeEntry) {
    const { unit, station, index } = activeEntry;
    const nextInUnit = unit.stations[index + 1];
    const backLabel = retry ? (pocket ? '新手手册' : '新手村地图') : unit.region;
    const nextLabel = retry
      ? progress.mistakes.length > 1
        ? '重练下一题'
        : '完成重练'
      : nextInUnit
        ? `下一站：${nextInUnit.topic}`
        : `完成${unit.region}，返回地图`;

    return (
      <div ref={anchor} className="academy beginner-station">
        <BeginnerStationLesson
          key={activeKey}
          unit={unit}
          station={station}
          backLabel={backLabel}
          nextLabel={nextLabel}
          allDone={allDone}
          onBack={() => {
            setRetry(null);
            setStationKey(null);
          }}
          onAnswer={(correct) => {
            record?.(beginnerEventKey(unit.id, station.id), correct);
            change(recordBeginnerAnswer({ ...progress, unit: unit.id }, activeKey, correct));
          }}
          onNext={() => {
            if (retry) {
              const remaining = progress.mistakes.filter((m) => m !== activeKey);
              if (retry.sequence && remaining[0]) {
                setRetry({ key: remaining[0], sequence: true });
              } else {
                setRetry(null);
              }
              return;
            }
            if (nextInUnit) {
              setStationKey(`${unit.id}/${nextInUnit.id}`);
            } else {
              setStationKey(null);
            }
          }}
          onGraduate={onGraduate}
        />
      </div>
    );
  }

  if (pocket) {
    return (
      <div ref={anchor} className="academy">
        <BeginnerHandbook
          progress={progress}
          pocket={pocket}
          choose={setPocket}
          close={() => setPocket(null)}
          enterUnit={enterUnit}
          retry={(key, sequence) => setRetry({ key, sequence })}
          onGraduate={onGraduate}
          onOpenings={onOpenings}
        />
      </div>
    );
  }

  const nextKey = nextBeginnerStationKey(activeUnit, progress);
  const nextEntry = nextKey ? findBeginnerStation(nextKey) : undefined;
  const nextIndex = Math.max(
    0,
    activeUnit.stations.findIndex((s) => !progress.completed.includes(`${activeUnit.id}/${s.id}`)),
  );
  const worldStart = Math.max(
    0,
    beginnerUnits.findIndex((u) => u.id === recommended.id),
  );

  const pins = world
    ? beginnerUnits.map((unit) => {
        const doneCount = unit.stations.filter((s) =>
          progress.completed.includes(`${unit.id}/${s.id}`),
        ).length;
        const done = doneCount === unit.stations.length;
        return {
          title: unit.region,
          label: unit.name,
          piece: unit.emblem,
          done,
          locked: false,
          current: !allDone && unit.id === recommended.id,
          name: `${unit.name} · ${unit.region}（${doneCount}/${unit.stations.length}）`,
          action: () => enterUnit(unit.id),
        };
      })
    : activeUnit.stations.map((station, i) => {
        const key = `${activeUnit.id}/${station.id}`;
        const done = progress.completed.includes(key);
        return {
          title: station.topic,
          label: '',
          piece: lessonPieces[i % lessonPieces.length],
          done,
          locked: false,
          current: nextKey === key,
          name: `${station.topic} · ${
            station.kind === 'spot' ? '棋盘认子' : station.kind === 'board' ? '棋盘微课' : '规则判断'
          }`,
          action: () => openStation(key),
        };
      });

  const points = world ? beginnerWorldTrail : activeUnit.trail;
  let guidePlace = `${recommended.name} · ${recommended.region}`;
  let guideHeading = recommended.goal;
  let guideActionLabel = `进入${recommended.region}`;
  let guideAction = () => enterUnit(recommended.id);

  if (allDone) {
    guidePlace = '新手村结业';
    guideHeading = `${totalBeginnerStations} 站全部完成！去成长路线挑战十级吧`;
    guideActionLabel = '前往成长路线（十级）';
    guideAction = onGraduate;
  } else if (!world) {
    if (nextEntry) {
      guidePlace = `${activeUnit.name} · ${activeUnit.region}`;
      guideHeading = activeUnit.goal;
      guideActionLabel = `开始：${nextEntry.station.topic}`;
      guideAction = () => openStation(nextKey!);
    } else {
      guidePlace = `${activeUnit.name} · 已全部学完`;
      guideHeading = `${recommended.region}还有新的启蒙课程`;
      guideActionLabel = `前往${recommended.region}`;
      guideAction = () => enterUnit(recommended.id);
    }
  }

  return (
    <div ref={anchor} className="academy map-screen">
      <section className="quest-atlas" aria-label="新手村地图">
        <header className="atlas-heading">
          <div>
            {!world && (
              <button className="atlas-back" onClick={() => setWorld(true)}>
                ← 新手村地图
              </button>
            )}
            <h1>{world ? '新手村启蒙地图' : `${activeUnit.name} · ${activeUnit.region}`}</h1>
          </div>
          <div className="map-tools">
            <button className="bag-trigger" aria-label="棋规手册" onClick={() => setPocket('guide')}>
              <Icon name="manual"/> <span>棋规手册</span>
            </button>
            <button
              className="atlas-score"
              title="查看待巩固与启蒙进度"
              onClick={() => setPocket(progress.mistakes.length ? 'mistakes' : 'progress')}
              aria-label={`启蒙进度 ${progress.completed.length} / ${totalBeginnerStations}，待巩固 ${progress.mistakes.length} 题`}
            >
              <span>{progress.mistakes.length ? `待巩固 ${progress.mistakes.length}` : '已学'}</span>
              <strong>
                {progress.completed.length} / {totalBeginnerStations}
              </strong>
            </button>
          </div>
        </header>
        <div className="atlas-spread">
          <div className="map-frame">
            <MapCanvas
              views={views}
              key={world ? 'beginner-world' : `beginner/${activeUnit.id}`}
              viewId={world ? 'beginner-world' : `beginner/${activeUnit.id}`}
              region={world ? 'beginner' : activeUnit.terrain}
              label={world ? '新手村营地' : `${activeUnit.region}练习地图`}
              pins={pins}
              points={points}
              start={world ? worldStart : nextIndex}
            />
            <div className="map-hud">
              <span>✥ 全部营地开放 · 拖动探索，点地面行走</span>
              <strong>
                {world
                  ? `已学 ${progress.completed.length} / ${totalBeginnerStations} 站`
                  : `本课已完成 ${
                      activeUnit.stations.filter((s) =>
                        progress.completed.includes(`${activeUnit.id}/${s.id}`),
                      ).length
                    } / ${activeUnit.stations.length} 站`}
              </strong>
            </div>
          </div>
          <aside className="quest-guide">
            <div className="guide-art illustrated" aria-hidden="true" />
            <div className="guide-copy">
              <p className="guide-place">{guidePlace}</p>
              <h2>{guideHeading}</h2>
              <button className="action" onClick={guideAction}>
                {guideActionLabel} →
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
