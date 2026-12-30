import { useState, useSyncExternalStore } from 'react';
import { getPreferences, subscribePreferences, togglePreference } from '../preferences';
import { Sheet } from './Sky';
import { stopChessSound } from '../audio/browserSound';

export function Back({ label, back, text }: { label: string; back: () => void; text?: string }) {
  return (
    <button className="nav-back" aria-label={label} title={label} onClick={back}>
      <i aria-hidden="true" className="nav-glyph arrow" />
      {text && <span>{text}</span>}
    </button>
  );
}

const controls = [
  ['sound', '棋盘音效', '落子、吃子和对局结束时播放声音'],
  ['coordinates', '棋盘坐标', '显示棋盘边缘的字母和数字'],
  ['quiet', '减少动效', '减少走子和地图移动动画'],
] as const;

export function Settings() {
  const [open, setOpen] = useState(false);
  const [stored, setStored] = useState(true);
  const prefs = useSyncExternalStore(subscribePreferences, getPreferences);
  return (
    <>
      <button className="nav-settings" aria-label="设置" title="设置" onClick={() => setOpen(true)}>
        <i aria-hidden="true" className="nav-glyph gear" />
      </button>
      {open && (
        <Sheet title="游戏设置" close={() => setOpen(false)}>
          <div className="preferences">
            {controls.map(([key, title, description]) => (
              <button
                key={key}
                role="switch"
                aria-checked={prefs[key]}
                aria-label={title}
                onClick={() => {
                  setStored(togglePreference(key));
                  if (key === 'sound' && prefs.sound) stopChessSound();
                }}
              >
                <span>
                  {title}
                  <small>{description}</small>
                </span>
                <i aria-hidden="true" />
              </button>
            ))}
          </div>
          <small role="status">
            {stored ? '偏好会保存在本设备，适用于所有学员。' : '浏览器禁止存储，仅本次使用期间有效。'}
          </small>
          <button className="sky-primary" onClick={() => setOpen(false)}>
            完成
          </button>
        </Sheet>
      )}
    </>
  );
}
