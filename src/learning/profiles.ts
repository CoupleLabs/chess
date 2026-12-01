// Keep pre-profile saves under their original keys for the default learner.
export function learnerKey(id: string, key: string) {
  return id === 'default' ? key : `chess.learner.${id}.${key}`;
}

export interface Learner { id: string; name: string }
const defaultLearner: Learner = { id: 'default', name: '默认学员' };
const directory = 'chess.learners.v1';

export function readLearners(): Learner[] {
  try {
    const list = JSON.parse(localStorage.getItem(directory) ?? '[]');
    return [defaultLearner, ...list.filter((p: Learner) => p && typeof p.name === 'string' &&
      typeof p.id === 'string' && p.id !== 'default')];
  } catch { return [defaultLearner]; }
}

export function currentLearner(list: Learner[]) {
  try { return list.find(p => p.id === localStorage.getItem('chess.current-learner')) ?? list[0]; }
  catch { return list[0]; }
}

export function selectLearner(id: string) {
  localStorage.setItem('chess.current-learner', id);
}

export function createLearner(name: string) {
  const list = readLearners();
  name = name.trim();
  if (!name || name.length > 24) throw new Error('请输入 1 至 24 个字符的昵称。');
  if (list.some(p => p.name.toLowerCase() === name.toLowerCase())) throw new Error('这个昵称已经存在，请直接选择该学员。');
  const learner = { id: crypto.randomUUID(), name };
  list.push(learner);
  localStorage.setItem(directory, JSON.stringify(list.slice(1)));
  return { learner, list };
}
