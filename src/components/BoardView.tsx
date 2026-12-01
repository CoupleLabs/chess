import { useCallback, useMemo, useState } from "react";
import type { GameState, PieceColor, Position } from "../types";
import { positionsEqual } from "../types";
import Square from "./Square";
import styles from "./ChessBoard.module.css";

type BoardState = Pick<GameState, "board" | "currentTurn" | "selectedSquare" | "validMoves" |
  "isCheck" | "isCheckmate" | "isStalemate" | "winner" | "lastMove">;

interface BoardProps {
  orientation?: PieceColor;
  state: BoardState;
  onSquareClick: (position: Position) => void;
  markedSquares?: Position[];
}

const noMarks: Position[] = [];

const whiteOrder = [0, 1, 2, 3, 4, 5, 6, 7];
const blackOrder = [...whiteOrder].reverse();

export function BoardView({ orientation = "white", state, onSquareClick, markedSquares = noMarks }: BoardProps) {
  const order = orientation === "black" ? blackOrder : whiteOrder;
  const [focusedSquare, setFocusedSquare] = useState<Position>({
    row: order[0],
    col: order[0],
  });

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

      const currentRow = Number(activeSquare.getAttribute("aria-rowindex")) - 1;
      const currentCol = Number(activeSquare.getAttribute("aria-colindex")) - 1;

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
        nextRow = currentRow + offset.row;
        nextCol = currentCol + offset.col;
      } else if (event.key === "Home") {
        nextCol = 0;
      } else if (event.key === "End") {
        nextCol = 7;
      } else {
        return;
      }

      event.preventDefault();

      nextRow = Math.min(7, Math.max(0, nextRow));
      nextCol = Math.min(7, Math.max(0, nextCol));

      const nextSquare = event.currentTarget.querySelector<HTMLElement>(
        `[data-board-square="true"][aria-rowindex="${nextRow + 1}"][aria-colindex="${nextCol + 1}"]`,
      );
      nextSquare?.focus();
    },
    [],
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
    return order.map((row, displayRow) => (
      <div
        key={row}
        className={styles.boardRow}
        role="row"
        aria-rowindex={displayRow + 1}
      >
        {order.map((col, displayCol) => {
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
              displayRow={displayRow}
              displayCol={displayCol}
              piece={piece}
              isSelected={isSelected}
              isValidMove={isValidMove}
              isLight={isLight}
              isCheck={isCheck}
              isLastMoveSquare={isLastMoveSquare}
              isMarked={markedSquares.some(square => positionsEqual(square, position))}
              tabIndex={positionsEqual(focusedSquare, position) ? 0 : -1}
              onClick={() => onSquareClick(position)}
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
    order,
    focusedSquare,
    markedSquares,
    isLightSquare,
    onSquareClick,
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
          {order.map(col => (
            <div key={col} className={styles.columnLabel}>
              {getColumnLabel(col)}
            </div>
          ))}
        </div>

        {/* 行标记（1-8） */}
        <div className={styles.rowLabels}>
          {order.map(row => (
            <div key={row} className={styles.rowLabel}>
              {getRowLabel(row)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
