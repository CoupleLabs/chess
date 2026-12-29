import React, { useReducer, useEffect, useMemo } from "react";
import type { GameState, PieceColor, MoveResult, Move } from "../types";
import { ChessEngine } from "../engine/ChessEngine";
import { AIEngine } from "../engine/AIEngine";
import { positionsEqual } from "../types";
import { GameContext } from "./GameContextValue";
import type { GameAction, GameContextType } from "./GameContextValue";

// ==================== Action Types ====================

// ==================== Initial State ====================

/**
 * 创建初始游戏状态
 */
function createInitialState(initialMode: GameState["gameMode"] = null): GameState {
  return {
    board: ChessEngine.initializeBoard(),
    currentTurn: "white",
    gameMode: initialMode,
    playerColor: undefined,
    selectedSquare: null,
    validMoves: [],
    moveHistory: [],
    isCheck: false,
    isCheckmate: false,
    isStalemate: false,
    winner: null,
    lastMove: null,
  };
}

// ==================== Reducer ====================

/**
 * 游戏状态 Reducer
 * 处理所有状态更新逻辑
 */
function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "SELECT_MODE": {
      // 选择游戏模式
      const { mode, playerColor } = action.payload;
      return {
        ...createInitialState(),
        gameMode: mode,
        depth: mode === "ai" ? action.payload.depth ?? 2 : undefined,
        playerColor: mode === "ai" ? playerColor : undefined,
      };
    }

    case "SELECT_SQUARE": {
      const position = action.payload;
      const piece = ChessEngine.getPieceAt(state.board, position);

      // 如果游戏已结束，不允许选择
      if (state.isCheckmate || state.isStalemate) {
        return state;
      }

      // 在 AI 模式下，只允许玩家在自己的回合操作
      if (state.gameMode === "ai" && state.playerColor !== state.currentTurn) {
        return state;
      }

      // 如果点击的是已选中的格子，取消选择
      if (
        state.selectedSquare &&
        positionsEqual(state.selectedSquare, position)
      ) {
        return {
          ...state,
          selectedSquare: null,
          validMoves: [],
        };
      }

      // 如果点击的是合法移动位置，执行移动
      if (
        state.selectedSquare &&
        state.validMoves.some((move) => positionsEqual(move, position))
      ) {
        // 这里不直接执行移动，而是通过 MAKE_MOVE action
        // 这个逻辑应该在组件层面处理
        return state;
      }

      // 如果点击的是己方棋子，选中它
      // 在双人模式下，只允许当前回合的玩家选择自己的棋子
      if (piece && piece.color === state.currentTurn) {
        const validMoves = ChessEngine.getValidMoves(
          state.board,
          position,
          state.lastMove,
        );
        return {
          ...state,
          selectedSquare: position,
          validMoves,
        };
      }

      // 其他情况，取消选择
      return {
        ...state,
        selectedSquare: null,
        validMoves: [],
      };
    }

    case "MAKE_MOVE": {
      const { from, to, promotionType } = action.payload;

      // 获取移动的棋子
      const movingPiece = ChessEngine.getPieceAt(state.board, from);

      // 验证是否是当前回合的玩家在移动
      if (!movingPiece || movingPiece.color !== state.currentTurn) {
        return state; // 不是当前回合的棋子，不执行
      }

      // 在 AI 模式下，只允许玩家在自己的回合移动
      if (state.gameMode === "ai" && state.playerColor !== state.currentTurn) {
        return state;
      }

      // 验证移动是否合法
      const validMoves = ChessEngine.getValidMoves(
        state.board,
        from,
        state.lastMove,
      );
      if (!validMoves.some((move) => positionsEqual(move, to))) {
        return state; // 非法移动，不执行
      }

      // 执行移动
      const moveResult = ChessEngine.makeMove(
        state.board,
        from,
        to,
        state.lastMove,
        promotionType,
      );

      // 更新游戏状态
      const newState: GameState = {
        ...state,
        board: moveResult.newBoard,
        currentTurn: state.currentTurn === "white" ? "black" : "white",
        selectedSquare: null,
        validMoves: [],
        moveHistory: [...state.moveHistory, moveResult.move],
        isCheck: moveResult.isCheck,
        isCheckmate: moveResult.isCheckmate,
        isStalemate: moveResult.isStalemate,
        winner: moveResult.isCheckmate
          ? state.currentTurn
          : moveResult.isStalemate
            ? "draw"
            : null,
        lastMove: moveResult.move,
      };

      return newState;
    }

    case "AI_MOVE": {
      const move = action.payload;

      // 执行 AI 移动
      const moveResult = ChessEngine.makeMove(
        state.board,
        move.from,
        move.to,
        state.lastMove,
        move.promotionType,
      );

      // 更新游戏状态
      const newState: GameState = {
        ...state,
        board: moveResult.newBoard,
        currentTurn: state.currentTurn === "white" ? "black" : "white",
        selectedSquare: null,
        validMoves: [],
        moveHistory: [...state.moveHistory, moveResult.move],
        isCheck: moveResult.isCheck,
        isCheckmate: moveResult.isCheckmate,
        isStalemate: moveResult.isStalemate,
        winner: moveResult.isCheckmate
          ? state.currentTurn
          : moveResult.isStalemate
            ? "draw"
            : null,
        lastMove: moveResult.move,
      };

      return newState;
    }

    case "UNDO_MOVE": {
      // 悔棋功能
      if (state.moveHistory.length === 0) {
        return state; // 没有可悔棋的移动
      }

      // 在 AI 模式下，悔棋需要撤销两步（玩家和 AI 的移动）
      const awaitingReply = state.gameMode === "ai" && state.currentTurn !== state.playerColor;
      const stepsToUndo = state.gameMode === "ai" && !awaitingReply ? 2 : 1;
      const actualStepsToUndo = Math.min(stepsToUndo, state.moveHistory.length);

      // 重建棋盘状态
      const newMoveHistory = state.moveHistory.slice(0, -actualStepsToUndo);
      let newBoard = ChessEngine.initializeBoard();
      let restored: MoveResult | undefined;

      // 重新执行所有移动
      for (const move of newMoveHistory) {
        restored = ChessEngine.makeMove(
          newBoard,
          move.from,
          move.to,
          restored?.move,
          move.promotionType,
        );
        newBoard = restored.newBoard;
      }

      // 计算当前回合
      const currentTurn: PieceColor =
        newMoveHistory.length % 2 === 0 ? "white" : "black";

      return {
        ...state,
        board: newBoard,
        currentTurn,
        selectedSquare: null,
        validMoves: [],
        moveHistory: newMoveHistory,
        isCheck: restored?.isCheck ?? false,
        isCheckmate: restored?.isCheckmate ?? false,
        isStalemate: restored?.isStalemate ?? false,
        winner: null,
        lastMove: restored?.move ?? null,
      };
    }

    case "NEW_GAME": {
      // 重新开始游戏，保持当前游戏模式
      return {
        ...createInitialState(),
        gameMode: state.gameMode,
        playerColor: state.playerColor,
        depth: state.depth,
      };
    }

    case "BACK_TO_MENU": {
      // 返回模式选择菜单
      return createInitialState();
    }

    default:
      return state;
  }
}

// ==================== Provider ====================

/**
 * 游戏状态提供者组件
 */
export function GameProvider({ children, initialMode = null }: { children: React.ReactNode; initialMode?: "pvp" | null }) {
  const [state, dispatch] = useReducer(gameReducer, initialMode, createInitialState);

  // AI 自动移动逻辑
  useEffect(() => {
    // 只在 AI 模式下，且轮到 AI 回合时执行
    if (
      state.gameMode === "ai" &&
      state.playerColor !== state.currentTurn &&
      !state.isCheckmate &&
      !state.isStalemate
    ) {
      let worker: Worker | undefined;
      let live = true;
      function play(move: Move | null) {
        if (live && move) dispatch({ type: "AI_MOVE", payload: move });
      }
      function runLocally() {
        if (live) play(AIEngine.calculateBestMove(state.board, state.currentTurn, Math.min(2, state.depth ?? 2), state.lastMove));
      }
      const timer = setTimeout(() => {
        if (typeof Worker === "undefined") return runLocally();
        try {
          worker = new Worker(new URL("../engine/ai.worker.ts", import.meta.url), { type: "module" });
          worker.onmessage = (event: MessageEvent<Move | null>) => play(event.data);
          worker.onerror = () => { worker?.terminate(); runLocally(); };
          worker.postMessage({ depth:state.depth,board: state.board, color: state.currentTurn, lastMove: state.lastMove });
        } catch {
          runLocally();
        }
      }, 350);
      return () => {
        live = false;
        clearTimeout(timer);
        worker?.terminate();
      };
    }
  }, [
    state.gameMode,
    state.depth,
    state.playerColor,
    state.currentTurn,
    state.isCheckmate,
    state.isStalemate,
    state.board,
    state.lastMove,
    dispatch,
  ]);

  // 使用 useMemo 缓存 context value，避免不必要的重新渲染
  const value: GameContextType = useMemo(
    () => ({
      state,
      dispatch,
    }),
    [state, dispatch],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}
