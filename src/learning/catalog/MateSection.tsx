import type { SaveStorage } from '../../account/contracts';
import type { PracticeJournal } from '../practiceJournal';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { depthLabels, pieceLabels, mateGroupKey, selectedGroup, type Finisher, type MateDepth } from './mateGroups';
import { isTheme, mateThemes, type Theme } from './mateThemes';
import { readSetting, writeSetting } from './storage';
import './mate.css';

const CatalogMate = lazy(() => import('./CatalogMate'));
type Group = Finisher | Theme | 'intro' | 'challenge';

interface Props {
  learner: string; storage?: SaveStorage; depth: MateDepth; children?: ReactNode;
  record?: PracticeJournal['record']; targetId?: string;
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
  const picker = (value: Group) => <label className="course-select bank-group mate-picker">{depthLabels[depth]}题组
    <select aria-label="选择杀棋题组" value={value} onChange={event => {
      const chosen = event.target.value as Group;
      setTarget(undefined);
      setGroup(chosen);
      if (chosen !== 'challenge') writeSetting(learner, key, chosen, storage);
    }}>
      {children && <option value="intro">精选闯关 · 18 题</option>}
      <optgroup label="按战术主题">
        {Object.entries(mateThemes).map(([theme, { name, pairs }]) =>
          <option key={theme} value={theme}>{name} · {pairs[depth].length * 2} 题</option>)}
      </optgroup>
      <optgroup label="按将死棋子">
        {Object.entries(pieceLabels).map(([piece, name]) => <option key={piece} value={piece}>{name}将死 · 100 题</option>)}
      </optgroup>
      {depth === 1 && <option value="challenge">3 分钟挑战</option>}
    </select>
  </label>;
  if (!target && group === 'intro') return <>{picker(group)}{children}</>;
  return <Suspense fallback={<p role="status">正在打开杀棋题组…</p>}>
    <CatalogMate storage={storage} key={target ?? group} learner={learner} depth={depth}
      piece={group === 'intro' ? 'r' : group} picker={picker} record={record} targetId={target} />
  </Suspense>;
}
