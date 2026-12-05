import { useCallback, useEffect, useMemo, useState } from "react";
import type { GameState, Position } from "../types";
import { positionsEqual } from "../types";
import { playChessSound, prepareChessSounds } from "../audio/browserSound";
import type { ChessSound } from "../audio/chessSounds";
import Square from "./Square";
import styles from "./ChessBoard.module.css";

type BoardState = Pick<GameState, "board" | "currentTurn" | "selectedSquare" | "validMoves" |
  "isCheck" | "isCheckmate" | "isStalemate" | "winner" | "lastMove">;

export interface BoardAnimation {
  from: Position;
  to: Position;
  via?: Position;
  durationMs: number;
  onLand: () => void;
}

interface BoardProps {
  flipped?: boolean;
  animation?: BoardAnimation;
  state: BoardState;
  onSquareClick: (position: Position) => ChessSound | void;
  markedSquares?: Position[];
  cue?: { position: Position; label: string };
}

const noMarks: Position[] = [];

export function BoardView({ state, onSquareClick, markedSquares = noMarks, animation, cue, flipped = false }: BoardProps) {
  const [focusedSquare, setFocusedSquare] = useState<Position>({
    row: flipped ? 7 : 0,
    col: flipped ? 7 : 0,
  });
  useEffect(prepareChessSounds, []);

  const handleSquareClick = useCallback((position: Position) => {
    const sound = onSquareClick(position);
    if (sound) playChessSound(sound);
  }, [onSquareClick]);

  // 判断格子是否为浅色
  const isLightSquare = useCallback((row: number, col: number): boolean => {
    return (row + col) % 2 === 0;
  }, []);

  // 获取列标记（a-h）
  const getColumnLabel = useCallback((col: number): string => {
    return String.fromCharCode(97 + col); // 97 是 'a' 的 ASCII 码
  }, []);

  // 获取行标记（1-8）
  const getRowLabel = useCallback((row: number): string => {
    return String(8 - row); // row 0 对应第 8 行
  }, []);

  const handleBoardKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const activeSquare = event.target as HTMLElement;

      if (activeSquare.getAttribute("role") !== "gridcell") {
        return;
      }

      const currentRow = Number(activeSquare.dataset.row);
      const currentCol = Number(activeSquare.dataset.col);

      if (Number.isNaN(currentRow) || Number.isNaN(currentCol)) {
        return;
      }

      const keyOffsets: Record<string, { row: number; col: number }> = {
        ArrowUp: { row: -1, col: 0 },
        ArrowDown: { row: 1, col: 0 },
        ArrowLeft: { row: 0, col: -1 },
        ArrowRight: { row: 0, col: 1 },
      };

      let nextRow = currentRow;
      let nextCol = currentCol;

      const offset = keyOffsets[event.key];
      if (offset) {
        nextRow = currentRow + offset.row * (flipped ? -1 : 1);
        nextCol = currentCol + offset.col * (flipped ? -1 : 1);
      } else if (event.key === "Home") {
        nextCol = flipped ? 7 : 0;
      } else if (event.key === "End") {
        nextCol = flipped ? 0 : 7;
      } else {
        return;
      }

      event.preventDefault();

      nextRow = Math.min(7, Math.max(0, nextRow));
      nextCol = Math.min(7, Math.max(0, nextCol));

      const nextSquare = event.currentTarget.querySelector<HTMLElement>(
        `[data-board-square="true"][data-row="${nextRow}"][data-col="${nextCol}"]`,
      );
      nextSquare?.focus();
    },
    [flipped],
  );

  const boardStatusText = useMemo(() => {
    if (state.isCheckmate) {
      const winner =
        state.winner === "white"
          ? "White"
          : state.winner === "black"
            ? "Black"
            : null;
      if (!winner) {
        return "Checkmate. Winner unknown.";
      }
      return `Checkmate. ${winner} wins.`;
    }

    if (state.isStalemate) {
      return "Stalemate. The game is a draw.";
    }

    const currentPlayer = state.currentTurn === "white" ? "White" : "Black";
    return state.isCheck
      ? `${currentPlayer} to move. ${currentPlayer} king is in check.`
      : `${currentPlayer} to move.`;
  }, [
    state.currentTurn,
    state.isCheck,
    state.isCheckmate,
    state.isStalemate,
    state.winner,
  ]);

  // 使用 useMemo 缓存棋盘格子的渲染，避免不必要的重新计算
  const boardSquares = useMemo(() => {
    return Array.from({ length: 8 }, (_, displayRow) => (
      <div
        key={displayRow}
        className={styles.boardRow}
        role="row"
        aria-rowindex={displayRow + 1}
      >
        {Array.from({ length: 8 }, (_, displayCol) => {
          const row = flipped ? 7 - displayRow : displayRow;
          const col = flipped ? 7 - displayCol : displayCol;
          const position: Position = { row, col };
          const piece = state.board[row][col];
          const isSelected =
            state.selectedSquare !== null &&
            positionsEqual(state.selectedSquare, position);
          const isValidMove = state.validMoves.some((move: Position) =>
            positionsEqual(move, position),
          );
          const isLight = isLightSquare(row, col);

          // 检查是否是被将军的国王
          const isCheck =
            state.isCheck &&
            piece !== null &&
            piece.type === "king" &&
            piece.color === state.currentTurn;

          // 检查是否是上一步移动的格子
          const isLastMoveSquare =
            state.lastMove !== null &&
            (positionsEqual(state.lastMove.from, position) ||
              positionsEqual(state.lastMove.to, position));

          return (
            <Square
              key={`${row}-${col}`}
              position={position}
              flipped={flipped}
              piece={piece}
              animation={animation && positionsEqual(animation.from, position) ? animation : undefined}
              isSelected={isSelected}
              isValidMove={isValidMove}
              isLight={isLight}
              isCheck={isCheck}
              isLastMoveSquare={isLastMoveSquare}
              cue={cue && positionsEqual(cue.position, position) ? cue.label : undefined}
              isMarked={markedSquares.some(square => positionsEqual(square, position))}
              tabIndex={positionsEqual(focusedSquare, position) ? 0 : -1}
              onClick={() => handleSquareClick(position)}
              onFocus={() => setFocusedSquare(position)}
            />
          );
        })}
      </div>
    ));
  }, [
    state.board,
    state.selectedSquare,
    state.validMoves,
    state.isCheck,
    state.currentTurn,
    state.lastMove,
    focusedSquare,
    flipped,
    markedSquares,
    cue,
    animation,
    isLightSquare,
    handleSquareClick,
  ]);

  return (
    <div className={styles.chessBoardContainer}>
      <p
        id="chess-board-status"
        className={styles.visuallyHidden}
        aria-live="polite"
      >
        {boardStatusText}
      </p>
      <p id="chess-board-instructions" className={styles.visuallyHidden}>
        Use Tab to enter or leave the chess board. Press arrow keys to move
        focus between squares. Press Home or End to jump to the start or end of
        the current row. Press Enter or Space to select a piece or make a valid
        move.
      </p>
      <div
        className={styles.chessBoard}
        role="grid"
        aria-label="Chess board"
        aria-describedby="chess-board-status chess-board-instructions"
        aria-rowcount={8}
        aria-colcount={8}
        onKeyDown={handleBoardKeyDown}
      >
        {/* 渲染 8x8 棋盘 */}
        {boardSquares}

        {/* 列标记（a-h） */}
        <div className={styles.columnLabels}>
          {Array.from({ length: 8 }, (_, col) => (
            <div key={col} className={styles.columnLabel}>
              {getColumnLabel(flipped ? 7 - col : col)}
            </div>
          ))}
        </div>

        {/* 行标记（1-8） */}
        <div className={styles.rowLabels}>
          {Array.from({ length: 8 }, (_, row) => (
            <div key={row} className={styles.rowLabel}>
              {getRowLabel(flipped ? 7 - row : row)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
