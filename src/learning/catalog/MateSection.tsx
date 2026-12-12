import type { SaveStorage } from '../../account/contracts';
import type { PracticeJournal } from '../practiceJournal';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { depthLabels, pieceLabels, mateGroupKey, selectedGroup, type Finisher, type MateDepth } from './mateGroups';
import { readSetting, writeSetting } from './storage';

const CatalogMate = lazy(() => import('./CatalogMate'));

export function MateSection({ learner, storage, depth, children, record }: {
  learner: string; storage?: SaveStorage; depth: MateDepth; children?: ReactNode; record?: PracticeJournal['record'];
}) {
  const key = mateGroupKey(depth);
  const [group, setGroup] = useState<Finisher | 'intro'>(() => {
    const saved = readSetting<string>(learner, key, '', storage);
    return selectedGroup(saved, depth);
  });
  const picker = <label className="course-select bank-group">{depthLabels[depth]}题组
      <select aria-label="按将死棋子选题" value={group} onChange={event => {
        const chosen = event.target.value as typeof group;
        setGroup(chosen);
        writeSetting(learner, key, chosen, storage);
      }}>
        {children && <option value="intro">精选闯关 · 18 题</option>}
        {Object.entries(pieceLabels).map(([piece, name]) => <option key={piece} value={piece}>{name}将死 · 100 题</option>)}
      </select>
    </label>;
  return <>
    {group === 'intro' ? <>{picker}{children}</> : <Suspense fallback={<p role="status">正在打开杀棋题组…</p>}>
      <CatalogMate storage={storage} key={group} learner={learner} depth={depth} piece={group} picker={picker} record={record} />
    </Suspense>}
  </>;
}
