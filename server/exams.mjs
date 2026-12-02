import { requireValue } from './store.mjs';

// Progress revisions and exam attempts are written in the same SQLite transaction.
export function storeBook(store, learner, value) {
  let book;
  try {
    book = JSON.parse(value);
  } catch {
    /* rejected below */
  }
  requireValue(
    book && Array.isArray(book.results) && Array.isArray(book.learned) && Array.isArray(book.mistakes),
    400,
    '学习档案格式无效。',
  );
  const ids = new Set();
  for (const attempt of [...book.results, ...(book.draft ? [book.draft] : [])]) {
    requireValue(
      attempt &&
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
    const submitted = attempt !== book.draft;
    requireValue(
      submitted
        ? attempt.answers.length === 4 && typeof attempt.date === 'string'
        : attempt.answers.length < 4,
      400,
      '考试状态无效。',
    );
    const encoded = JSON.stringify(attempt);
    const old = store.one(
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
    results: book.results.map((e) => e.attemptId),
    draft: book.draft?.attemptId ?? null,
  });
}

export function loadBook(store, learner, value) {
  const book = JSON.parse(value);
  const attempts = new Map(
    store
      .all('SELECT id,data FROM attempts WHERE learner=?', learner)
      .map((row) => [row.id, JSON.parse(row.data)]),
  );
  return JSON.stringify({
    ...book,
    results: book.results.map((id) => attempts.get(id)),
    draft: book.draft ? attempts.get(book.draft) : null,
  });
}
