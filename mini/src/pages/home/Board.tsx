import { moveSound, type ChessSound } from '../../../../src/audio/chessSounds';
import { playChessSound } from '../../sound';
import { useState } from 'react';
import { Text, View } from '@tarojs/components';
import { tryMove, type Attempt, type Puzzle } from '../../../../src/learning/matePuzzles';
import { type Position, type MoveResult, type Move, positionsEqual } from '../../../../src/types';

const symbols = {
  white: { king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙' },
  black: { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' },
};
interface Props extends Pick<Puzzle, 'board' | 'side'> {
  lastMove?: Move | null;
  disabled?: boolean;
  onMove: (attempt: Attempt, result: MoveResult) => { message?: string; sound: ChessSound } | void;
}
export function Board({ board, side, lastMove, disabled, onMove }: Props) {
  const [selected, select] = useState<Position | null>(null),
    [message, setMessage] = useState('');
  function tap(to: Position) {
    if (disabled) return;
    if (board[to.row][to.col]?.color === side) {
      select(positionsEqual(selected, to) ? null : to);
      setMessage('');
      return;
    }
    if (!selected) return;
    const attempt = { from: selected, to },
      move = tryMove({ board, side }, attempt, lastMove);
    if (!move) {
      setMessage('请选择合法落点。');
      playChessSound('invalid');
      return;
    }
    select(null);
    const response = onMove(attempt, move);
    setMessage(response?.message ?? '');
    playChessSound(response?.sound ?? moveSound(move));
  }
  return (
    <>
      <View className="board">
        {Array.from({ length: 64 }, (_, i) => {
          const index = side === 'white' ? i : 63 - i,
            row = Math.floor(index / 8),
            col = index % 8,
            piece = board[row][col];
          return (
            <View
              key={index}
              ariaLabel={String.fromCharCode(97 + col) + (8 - row)}
              className={
                'square ' +
                ((row + col) % 2 ? 'dark ' : '') +
                (selected?.row === row && selected.col === col ? 'chosen' : '')
              }
              onClick={() => tap({ row, col })}
            >
              {piece ? symbols[piece.color][piece.type] : ''}
            </View>
          );
        })}
      </View>
      {!!message && <Text>{message}</Text>}
    </>
  );
}
