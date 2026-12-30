import { useEffect, useRef, useState } from 'react';
import { Icon } from './Sky';
import type { PieceColor, SkillDepth } from '../types';
import white from '../assets/chess-pieces/white-king.svg';
import black from '../assets/chess-pieces/black-king.svg';
import styles from './GameModeSelector.module.css';

export function GameModeSelector({ onSelect, onCancel }: {
  onSelect: (color: PieceColor,depth:SkillDepth) => void;
  onCancel: () => void;
}) {
  const [depth,setDepth]=useState<SkillDepth>(2);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog className={styles.dialog} ref={dialog} aria-labelledby="choose-side" onCancel={onCancel}>
      <header><h2 id="choose-side">你想执哪一方？</h2><button className="close-book" onClick={onCancel} aria-label="关闭对战设置"><i aria-hidden="true" className="nav-glyph close-icon"/></button></header>
      <div className="opponent-icon"><Icon name="robot"/></div>
      <div className="ai-choices" role="group" aria-label="AI 难度">
        {([1,2,3] as const).map(n=><button key={n} aria-pressed={depth===n} onClick={()=>setDepth(n)}>{['入门','进阶','挑战'][n-1]}</button>)}
      </div>
      <p className="difficulty-note">{depth===1?'先练习走法，遇到困难可以问小马。':depth===2?'多想一步，随时可以请求提示。':'挑战模式关闭局内提示，结束后可复盘。'}</p>
      <div className={styles.options}>
        {(['white', 'black'] as const).map(color => <button key={color} onClick={() => onSelect(color,depth)}>
          <img src={color === 'white' ? white : black} alt="" />
          <strong>{color === 'white' ? '执白先走' : '执黑后走'}</strong>
          <small>{color === 'white' ? '你走第一步' : '电脑先落子'}</small>
        </button>)}
      </div>
    </dialog>
  );
}
