import React, { useMemo } from "react";
import type { Piece, Position } from "../types";
import styles from "./Square.module.css";

import type { BoardAnimation } from './BoardView';

interface SquareProps {
  animation?: BoardAnimation;
  position: Position;
  piece: Piece | null;
  isSelected: boolean;
  isValidMove: boolean;
  isLight: boolean;
  isCheck: boolean; // 是否是被将军的国王
  isLastMoveSquare: boolean; // 是否是上一步移动的格子
  isMarked?: boolean;
  tabIndex: number;
  onClick: () => void;
  onFocus: () => void;
}

const Square: React.FC<SquareProps> = ({
  position,
  animation,
  piece,
  isSelected,
  isValidMove,
  isLight,
  isCheck,
  isLastMoveSquare,
  isMarked,
  tabIndex,
  onClick,
  onFocus,
}) => {
  // 获取棋子 SVG 图标路径
  const getPieceIcon = (piece: Piece): string => {
    const color = piece.color;
    const type = piece.type;
    // 使用 Vite 的动态导入路径，相对于 src 目录
    return new URL(
      `../assets/chess-pieces/${color}-${type}.svg`,
      import.meta.url,
    ).href;
  };

  const squareName = useMemo(() => {
    const file = String.fromCharCode(97 + position.col);
    const rank = 8 - position.row;
    return `${file}${rank}`;
  }, [position.col, position.row]);

  const squareLabel = useMemo(() => {
    const parts = [squareName];

    if (piece) {
      parts.push(`${piece.color} ${piece.type}`);
    } else {
      parts.push("empty square");
    }

    if (isSelected) {
      parts.push("selected");
    }

    if (isValidMove) {
      parts.push("valid move");
    }

    if (isCheck) {
      parts.push("king in check");
    }

    return parts.join(", ");
  }, [isCheck, isSelected, isValidMove, piece, squareName]);

  // 使用 useMemo 缓存 CSS 类名计算
  const squareClasses = useMemo(() => {
    return [
      styles.square,
      isMarked ? styles.marked : "",
      isLight ? styles.light : styles.dark,
      isSelected ? styles.selected : "",
      isValidMove ? styles.validMove : "",
      isCheck ? styles.check : "",
      isLastMoveSquare ? styles.lastMove : "",
    ]
      .filter(Boolean)
      .join(" ");
  }, [isMarked, isLight, isSelected, isValidMove, isCheck, isLastMoveSquare]);

  return (
    <button
      type="button"
      className={squareClasses}
      onClick={onClick}
      onFocus={onFocus}
      role="gridcell"
      tabIndex={tabIndex}
      aria-label={squareLabel}
      aria-selected={isSelected}
      aria-rowindex={position.row + 1}
      aria-colindex={position.col + 1}
      data-board-square="true"
      data-animating={animation ? true : undefined}
      data-row={position.row}
      data-col={position.col}
    >
      {piece && (
        <span className={animation ? styles.movingPiece : styles.pieceWrap} style={animation ? {
          '--end-x': `${(animation.to.col - position.col) * 100}%`,
          '--end-y': `${(animation.to.row - position.row) * 100}%`,
          '--mid-x': `${((animation.via?.col ?? (animation.to.col + position.col) / 2) - position.col) * 100}%`,
          '--mid-y': `${((animation.via?.row ?? (animation.to.row + position.row) / 2) - position.row) * 100}%`,
          animationDuration: `${animation.durationMs}ms`,
        } as React.CSSProperties : undefined}>
        <img
          src={getPieceIcon(piece)}
          alt=""
          className={styles.piece}
          draggable={false}
          aria-hidden="true"
        /></span>
      )}
      {isValidMove && (
        <span className={styles.moveIndicator} aria-hidden="true" />
      )}
    </button>
  );
};

// 使用 React.memo 优化 Square 组件，避免不必要的重新渲染
export default React.memo(Square);
