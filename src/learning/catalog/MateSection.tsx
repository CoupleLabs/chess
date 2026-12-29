import { Sheet, Icon } from '../../components/Sky';
import type { SaveStorage } from '../../account/contracts';
import type { PracticeJournal } from '../practiceJournal';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import {
  depthLabels,
  pieceLabels,
  mateGroupKey,
  selectedGroup,
  type Finisher,
  type MateDepth,
} from './mateGroups';
import { isTheme, mateThemes, type Theme } from './mateThemes';
import { readSetting, writeSetting } from './storage';
import './mate.css';

const CatalogMate = lazy(() => import('./CatalogMate'));
type Group = Finisher | Theme | 'intro' | 'challenge';

interface Props {
  learner: string;
  storage?: SaveStorage;
  depth: MateDepth;
  children?: ReactNode;
  record?: PracticeJournal['record'];
  targetId?: string;
}

export function MateSection(props: Props) {
  return <MatePicker key={JSON.stringify([props.learner, props.depth, props.targetId])} {...props} />;
}

function MatePicker({ learner, storage, depth, children, record, targetId }: Props) {
  const key = mateGroupKey(depth);
  const [target, setTarget] = useState(depth === 1 ? targetId : undefined);
  const [group, setGroup] = useState<Group>(() => {
    const saved = readSetting<string>(learner, key, '', storage);
    if (isTheme(saved)) return saved;
    const selected = selectedGroup(saved, depth);
    return selected === 'intro' && !children ? 'r' : selected;
  });
  const [showGroups, setShowGroups] = useState(false);
  function selectGroup(chosen: Group) {
    setTarget(undefined);
    setGroup(chosen);
    setShowGroups(false);
    if (chosen !== 'challenge') writeSetting(learner, key, chosen, storage);
  }
  const picker = (value: Group) => (
    <>
      <button className="mate-picker" aria-label="选择杀棋题组" onClick={() => setShowGroups(true)}>
        <span className="dot-grid" aria-hidden="true" />
      </button>
      {showGroups && (
        <Sheet title={depthLabels[depth] + '题组'} close={() => setShowGroups(false)}>
          {children && (
            <button
              className="bank-option"
              aria-pressed={value === 'intro'}
              onClick={() => selectGroup('intro')}
            >
              <Icon name="cup" />
              精选闯关 · 18 题
            </button>
          )}
          <h3>按战术主题</h3>
          <div className="sky-levels">
            {Object.entries(mateThemes).map(([theme, { name, pairs }]) => (
              <button key={theme} aria-pressed={value === theme} onClick={() => selectGroup(theme as Theme)}>
                {name} · {pairs[depth].length * 2} 题
              </button>
            ))}
          </div>
          <h3>按将死棋子 · 各 100 题</h3>
          <div className="bank-pieces">
            {Object.entries(pieceLabels).map(([k, name]) => (
              <button key={k} aria-pressed={value === k} onClick={() => selectGroup(k as Finisher)}>
                {name}
              </button>
            ))}
          </div>
          {depth === 1 && (
            <button className="bank-option" onClick={() => selectGroup('challenge')}>
              <Icon name="timer" />3 分钟挑战
            </button>
          )}
        </Sheet>
      )}
    </>
  );
  if (!target && group === 'intro')
    return (
      <>
        {picker(group)}
        {children}
      </>
    );
  return (
    <Suspense fallback={<p role="status">正在打开杀棋题组…</p>}>
      <CatalogMate
        storage={storage}
        key={target ?? group}
        learner={learner}
        depth={depth}
        piece={group === 'intro' ? 'r' : group}
        picker={picker}
        record={record}
        targetId={target}
      />
    </Suspense>
  );
}
