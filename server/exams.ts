import { type Store, requireValue } from './store.ts';

// Progress revisions and exam attempts are written in the same SQLite transaction.
export function storeBook(store: Store, learner: string, value: string) {
  let book: unknown;
  try {
    book = JSON.parse(value);
  } catch {
    /* rejected below */
  }
  requireValue(
    typeof book === 'object' && book !== null &&
      'results' in book && Array.isArray(book.results) &&
      'learned' in book && Array.isArray(book.learned) &&
      'mistakes' in book && Array.isArray(book.mistakes),
    400,
    '学习档案格式无效。',
  );
  const draft = 'draft' in book ? book.draft : null;
  const entries: unknown[] = [...book.results, ...(draft ? [draft] : [])];
  const ids = new Set<string>();
  const results: string[] = [];
  let draftId: string | null = null;
  for (const attempt of entries) {
    requireValue(
      typeof attempt === 'object' && attempt !== null &&
        'attemptId' in attempt && 'questions' in attempt && 'answers' in attempt &&
        typeof attempt.attemptId === 'string' &&
        /^[\w-]{12,100}$/.test(attempt.attemptId) &&
        Array.isArray(attempt.questions) &&
        attempt.questions.length === 4 &&
        Array.isArray(attempt.answers) &&
        attempt.answers.length <= 4 &&
        !ids.has(attempt.attemptId),
      400,
      '考试记录无效。',
    );
    ids.add(attempt.attemptId);
    const submitted = attempt !== draft;
    requireValue(
      submitted
        ? attempt.answers.length === 4 && 'date' in attempt && typeof attempt.date === 'string'
        : attempt.answers.length < 4,
      400,
      '考试状态无效。',
    );
    if (submitted) results.push(attempt.attemptId);
    else draftId = attempt.attemptId;
    const encoded = JSON.stringify(attempt);
    const old = store.one<{ submitted: number; data: string }>(
      'SELECT submitted,data FROM attempts WHERE learner=? AND id=?',
      learner,
      attempt.attemptId,
    );
    if (old?.submitted) {
      requireValue(old.data === encoded && submitted, 409, '已提交的考试记录发生冲突。');
    } else {
      store.run(
        'INSERT INTO attempts VALUES(?,?,?,?) ON CONFLICT(learner,id) DO UPDATE SET submitted=excluded.submitted,data=excluded.data',
        learner,
        attempt.attemptId,
        Number(submitted),
        encoded,
      );
    }
  }
  return JSON.stringify({
    ...book,
    results,
    draft: draftId,
  });
}

export function loadBook(store: Store, learner: string, value: string) {
  const book = JSON.parse(value);
  const attempts = new Map(
    store
      .all<{ id: string; data: string }>('SELECT id,data FROM attempts WHERE learner=?', learner)
      .map((row) => [row.id, JSON.parse(row.data)]),
  );
  return JSON.stringify({
    ...book,
    results: book.results.map((id: string) => attempts.get(id)),
    draft: book.draft ? attempts.get(book.draft) : null,
  });
}
