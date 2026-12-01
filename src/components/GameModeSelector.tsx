import { useEffect, useRef } from 'react';
import type { PieceColor } from '../types';
import white from '../assets/chess-pieces/white-king.svg';
import black from '../assets/chess-pieces/black-king.svg';
import styles from './GameModeSelector.module.css';

export function GameModeSelector({ onSelect, onCancel }: {
  onSelect: (color: PieceColor) => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog className={styles.dialog} ref={dialog} aria-labelledby="choose-side" onCancel={onCancel}>
      <header><h2 id="choose-side">你想执哪一方？</h2><button className="close-book" onClick={onCancel} aria-label="关闭对战设置">×</button></header>
      <div className={styles.options}>
        {(['white', 'black'] as const).map(color => <button key={color} onClick={() => onSelect(color)}>
          <img src={color === 'white' ? white : black} alt="" />
          <strong>{color === 'white' ? '执白先走' : '执黑后走'}</strong>
          <small>{color === 'white' ? '你走第一步' : '电脑先落子'}</small>
        </button>)}
      </div>
    </dialog>
  );
}
