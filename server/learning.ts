import { requireValue, type Store } from './store.ts';

const taskPattern = /^(academy\/[\w-]+\/[\w-]+|mate\/[\w-]+)$/;
const dayMs = 86400000;
const dayOf = (at: number) => new Date(at + 8 * 3600000).toISOString().slice(0, 10);

export function recordEvent(store: Store, learner: string, body: Record<string, unknown>) {
  const { id, task, at, correct } = body;
  requireValue(
    typeof id === 'string' &&
      /^[\w-]{12,100}$/.test(id) &&
      typeof task === 'string' &&
      task.length <= 160 &&
      taskPattern.test(task) &&
      typeof correct === 'boolean' &&
      typeof at === 'number' &&
      Number.isSafeInteger(at) &&
      at > 0 &&
      at <= Date.now() + 300000,
    400,
    '练习记录无效。',
  );
  const inserted = store.run(
    'INSERT OR IGNORE INTO practice_events VALUES(?,?,?,?,?,?)',
    learner,
    id,
    task,
    at,
    dayOf(at),
    Number(correct),
  );
  if (!inserted.changes)
    requireValue(
      store.one(
        'SELECT 1 FROM practice_events WHERE learner=? AND id=? AND task=? AND at=? AND correct=?',
        learner,
        id,
        task,
        at,
        Number(correct),
      ),
      409,
      '练习记录编号已使用。',
    );
}

type Summary = { task: string; attempts: number; successes: number; last: number };
type Focus = 'academy' | 'mate';
export async function magpieFocus(summary: Summary[], env = process.env): Promise<Focus | undefined> {
  if (!env.MAGPIE_BASE_URL || !summary.length) return;
  const evidence = ['academy', 'mate'].map((module) => {
    const rows = summary.filter((row) => row.task.startsWith(module + '/'));
    return {
      module,
      questions: rows.length,
      attempts: rows.reduce((n, r) => n + r.attempts, 0),
      successes: rows.reduce((n, r) => n + r.successes, 0),
    };
  });
  try {
    const res = await fetch(env.MAGPIE_BASE_URL.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      headers: {
        'Content-Type': 'application/json',
        ...(env.MAGPIE_API_KEY ? { Authorization: 'Bearer ' + env.MAGPIE_API_KEY } : {}),
      },
      body: JSON.stringify({
        model: env.MAGPIE_MODEL || 'group/agent',
        reasoning_effort: 'low',
        max_tokens: 256,
        messages: [
          {
            role: 'system',
            content:
              '你是国际象棋练习教练。根据近30天练习次数、正确次数与覆盖题数，选今日重点。只返回 academy 或 mate。',
          },
          { role: 'user', content: JSON.stringify(evidence) },
        ],
      }),
    });
    if (!res.ok) return;
    const focus = (await res.json()).choices?.[0]?.message?.content?.trim();
    if (focus === 'academy' || focus === 'mate') return focus;
  } catch {
    /* Use the deterministic plan when the upstream is unavailable. */
  }
}

export function learningService(store: Store, chooseFocus = magpieFocus) {
  const generating = new Map<string, Promise<void>>();
  return async (learner: string, candidates: unknown) => {
    requireValue(
      Array.isArray(candidates) &&
        candidates.length >= 3 &&
        candidates.length <= 200 &&
        candidates.every((t) => typeof t === 'string' && t.length <= 160 && taskPattern.test(t)) &&
        new Set(candidates).size === candidates.length &&
        ['academy', 'mate'].every((m) => candidates.filter((t) => t.startsWith(m + '/')).length >= 2),
      400,
      '推荐题单无效。',
    );
    const now = Date.now(),
      day = dayOf(now);
    const saved = () =>
      store.one<{ tasks: string; source: string }>(
        'SELECT tasks,source FROM daily_plans WHERE learner=? AND day=?',
        learner,
        day,
      );
    const key = learner + '/' + day;
    if (!saved()) {
      let job = generating.get(key);
      if (!job) {
        job = (async () => {
          const history = store.all<Summary>(
            'SELECT task,COUNT(*) AS attempts,SUM(correct) AS successes,MAX(at) AS last FROM practice_events WHERE learner=? AND at>=? GROUP BY task',
            learner,
            now - 30 * dayMs,
          );
          const byTask = new Map(history.map((r) => [r.task, r]));
          const priority = (t: string) => {
            const r = byTask.get(t);
            return r
              ? r.successes / r.attempts - 0.5 + 0.2 * Math.max(0, 1 - (now - r.last) / (7 * dayMs))
              : 0;
          };
          const ranked = [...(candidates as string[])].sort((a, b) => priority(a) - priority(b));
          const model = await chooseFocus(history);
          const focus = model ?? ranked[0].split('/')[0];
          const primary = ranked.filter((t) => t.startsWith(focus + '/'));
          const other = ranked.find((t) => !t.startsWith(focus + '/'))!;
          store.run(
            'INSERT OR IGNORE INTO daily_plans VALUES(?,?,?,?)',
            learner,
            day,
            JSON.stringify([primary[0], other, primary[1]]),
            model ? 'magpie' : 'rules',
          );
        })().finally(() => generating.delete(key));
        generating.set(key, job);
      }
      await job;
    }
    const plan = saved()!;
    const rows = store.all<{ task: string; correct: number }>(
      'SELECT task,correct FROM practice_events WHERE learner=? AND day=? ORDER BY at,rowid',
      learner,
      day,
    );
    const seen = new Set<string>(),
      completed = new Set<string>();
    let firstCorrect = 0;
    for (const row of rows) {
      if (!seen.has(row.task)) firstCorrect += row.correct;
      seen.add(row.task);
      if (row.correct) completed.add(row.task);
    }
    const recent = store.all<{ module: string; questions: number; accuracy: number }>(
      `
      WITH first_answers AS (
        SELECT task, correct, ROW_NUMBER() OVER (PARTITION BY task,day ORDER BY at,rowid) AS sequence
        FROM practice_events WHERE learner=? AND at>=?
      )
      SELECT substr(task,1,instr(task,'/')-1) AS module,COUNT(DISTINCT task) AS questions, AVG(correct) AS accuracy
      FROM first_answers WHERE sequence=1 GROUP BY module`,
      learner,
      now - 30 * dayMs,
    );
    const skills = ['academy', 'mate'].map((module) => {
      const row = recent.find((r) => r.module === module);
      const questions = row?.questions ?? 0;
      const level =
        !row || questions < 3
          ? '观察中'
          : row.accuracy >= 0.8
            ? '较稳定'
            : row.accuracy >= 0.5
              ? '巩固中'
              : '需复习';
      return { module, questions, level };
    });
    return {
      day,
      skills,
      tasks: JSON.parse(plan.tasks),
      source: plan.source,
      attempts: rows.length,
      distinct: seen.size,
      firstCorrect,
      completed: [...completed],
    };
  };
}
