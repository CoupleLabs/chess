import React, { useMemo } from "react";
import type { Piece, Position } from "../types";
import styles from "./Square.module.css";

import { pieceIcon } from './pieceIcon';
import type { BoardAnimation } from './BoardView';

interface SquareProps {
  animation?: BoardAnimation;
  cue?: string;
  flipped: boolean;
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
  flipped,
  animation,
  cue,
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
      aria-label={cue ? `${squareLabel}, ${cue}` : squareLabel}
      aria-selected={isSelected}
      aria-rowindex={flipped ? 8 - position.row : position.row + 1}
      aria-colindex={flipped ? 8 - position.col : position.col + 1}
      data-board-square="true"
      data-animating={animation ? true : undefined}
      data-row={position.row}
      data-col={position.col}
    >
      {piece && (
        <span className={animation ? styles.movingPiece : styles.pieceWrap}
          data-knight-path={animation?.via ? true : undefined}
          onAnimationEnd={animation ? event => {
            if (event.target === event.currentTarget) animation.onLand();
          } : undefined}
          style={animation ? {
          '--end-x': `${(animation.to.col - position.col) * 100}%`,
          '--end-y': `${(animation.to.row - position.row) * 100}%`,
          '--mid-x': `${((animation.via?.col ?? (animation.to.col + position.col) / 2) - position.col) * 100}%`,
          '--mid-y': `${((animation.via?.row ?? (animation.to.row + position.row) / 2) - position.row) * 100}%`,
          animationDuration: `${animation.durationMs}ms`,
        } as React.CSSProperties : undefined}>
        <img
          src={pieceIcon(piece)}
          alt=""
          className={styles.piece}
          draggable={false}
          aria-hidden="true"
        /></span>
      )}
      {cue && <span className={styles.cue} aria-hidden="true">{cue}</span>}
      {isValidMove && (
        <span className={styles.moveIndicator} aria-hidden="true" />
      )}
    </button>
  );
};

// 使用 React.memo 优化 Square 组件，避免不必要的重新渲染
export default React.memo(Square);
