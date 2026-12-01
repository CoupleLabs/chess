import { useState } from 'react';
import { createLearner, readLearners, selectLearner, type Learner } from './profiles';

export function LearnerPicker({ current, change }: { current: Learner; change: (p: Learner) => void }) {
  const [list, setList] = useState(readLearners);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  function switchTo(learner: Learner) {
    try { selectLearner(learner.id); change(learner); setMessage(''); }
    catch { setMessage('浏览器无法保存学员，请允许本站使用本地存储。'); }
  }
  return <details className="learner-picker">
    <summary>学员 · {current.name}</summary>
    <div className="learner-menu">
      <label>本机学员<select value={current.id} onChange={e => {
        const next = list.find(p => p.id === e.target.value);
        if (next) switchTo(next);
      }}>{list.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <form onSubmit={e => {
        e.preventDefault();
        try { const result = createLearner(name); setList(result.list); setName(''); switchTo(result.learner); }
        catch (error) { setMessage(error instanceof Error && error.name === 'Error' ? error.message : '无法创建本机学员。'); }
      }}>
        <label>新学员昵称<input value={name} maxLength={24} onChange={e => setName(e.target.value)} /></label>
        <button className="action" type="submit">创建学员</button>
      </form>
      <small>课程和成绩保存在此浏览器。共用设备的人都可以切换学员。</small>
      {message && <p role="status">{message}</p>}
    </div>
  </details>;
}
