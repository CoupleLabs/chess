import React, { useCallback, useEffect, useRef } from "react";
import { BoardView } from "./BoardView";
import { useGame } from "../context/useGame";
import { positionsEqual } from "../types";
import type { Position, Move } from "../types";
import { playChessSound } from "../audio/browserSound";
import { moveSound, type ChessSound } from "../audio/chessSounds";

const ChessBoard: React.FC<{hint?:Move; showMove?:boolean}> = ({hint,showMove}) => {
  const { state, dispatch } = useGame();
  const previousPly = useRef(state.moveHistory.length);
  const { isCheckmate, isStalemate, lastMove } = state;
  const ply = state.moveHistory.length;
  useEffect(() => {
    if (ply === previousPly.current + 1 && lastMove) {
      playChessSound(moveSound({ move: lastMove, isCheckmate, isStalemate }));
    }
    previousPly.current = ply;
  }, [isCheckmate, isStalemate, lastMove, ply]);
  // 使用 useCallback 优化事件处理函数，避免每次渲染都创建新函数
  const handleSquareClick = useCallback(
    (position: Position): ChessSound | void => {
      // 如果游戏已结束，不处理点击
      if (state.isCheckmate || state.isStalemate) {
        return;
      }

      // 在 AI 模式下，如果不是玩家的回合，不处理点击
      if (state.gameMode === "ai" && state.playerColor !== state.currentTurn) {
        return;
      }

      // 在双人模式下，确保只有当前回合的玩家可以操作
      // 这个检查主要在 reducer 中进行，这里只是额外的前端验证
      const clickedPiece = state.board[position.row][position.col];

      // 如果有选中的格子且点击的是合法移动位置，执行移动
      if (
        state.selectedSquare &&
        state.validMoves.some((move: Position) =>
          positionsEqual(move, position),
        )
      ) {
        dispatch({
          type: "MAKE_MOVE",
          payload: {
            from: state.selectedSquare,
            to: position,
          },
        });
      } else {
        // 在双人模式下，如果点击的是对方的棋子，不做任何操作
        if (
          state.gameMode === "pvp" &&
          clickedPiece &&
          clickedPiece.color !== state.currentTurn
        ) {
          if (state.selectedSquare) return "invalid";
          return;
        }

        // 否则，选择/取消选择格子
        dispatch({
          type: "SELECT_SQUARE",
          payload: position,
        });
        if (state.selectedSquare && clickedPiece?.color !== state.currentTurn) return "invalid";
      }
    },
    [
      state.isCheckmate,
      state.isStalemate,
      state.gameMode,
      state.playerColor,
      state.currentTurn,
      state.board,
      state.selectedSquare,
      state.validMoves,
      dispatch,
    ],
  );

  return <BoardView markedSquares={hint?(showMove?[hint.from,hint.to]:[hint.from]):undefined} cue={hint?{position:hint.from,label:"试试我"}:undefined} flipped={state.gameMode === "ai" && state.playerColor === "black"} state={state} onSquareClick={handleSquareClick} />;
};

export default ChessBoard;
