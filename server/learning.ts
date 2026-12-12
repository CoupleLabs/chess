import { requireValue, type Store } from './store.ts';

const taskPattern = /^(academy\/[\w-]+\/[\w-]+|mate\/[\w-]+)$/;
const dayMs = 86400000;
const dayOf = (at: number) => new Date(at + 8 * 3600000).toISOString().slice(0, 10);

export function weeklyPractice(store: Store, learner: string) {
  const today = dayOf(Date.now());
  const date = new Date(today);
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  const start = date.toISOString().slice(0, 10);
  // Keep only the first answer and first success per task per day, even after many retries.
  const rows = store.all(`
    WITH attempts AS (
      SELECT task, day, correct, assistance,
        ROW_NUMBER() OVER (PARTITION BY task, day ORDER BY at, rowid) AS first_try,
        ROW_NUMBER() OVER (PARTITION BY task, day ORDER BY correct DESC, at, rowid) AS first_win
      FROM practice_events WHERE learner=? AND day BETWEEN ? AND ?
    )
    SELECT task, day, MAX(CASE WHEN first_try=1 THEN correct END) AS firstCorrect,
      MAX(correct) AS completed, MAX(CASE WHEN first_win=1 AND correct=1 THEN assistance END) AS assistance
    FROM attempts GROUP BY task, day ORDER BY day, task`, learner, start, today);
  return { start, today, rows };
}

export function recordEvent(store: Store, learner: string, body: Record<string, unknown>) {
  const { id, task, at, correct, assistance } = body;
  requireValue(
    typeof id === 'string' &&
      /^[\w-]{12,100}$/.test(id) &&
      typeof task === 'string' &&
      task.length <= 160 &&
      taskPattern.test(task) &&
      typeof correct === 'boolean' &&
      (assistance === undefined || assistance === 'none' || assistance === 'hint' || assistance === 'demo') &&
      typeof at === 'number' &&
      Number.isSafeInteger(at) &&
      at > 0 &&
      at <= Date.now() + 300000,
    400,
    '练习记录无效。',
  );
  const inserted = store.run(
    'INSERT OR IGNORE INTO practice_events(learner,id,task,at,day,correct,assistance) VALUES(?,?,?,?,?,?,?)',
    learner,
    id,
    task,
    at,
    dayOf(at),
    Number(correct),
    assistance ?? null,
  );
  if (!inserted.changes)
    requireValue(
      store.one(
        'SELECT 1 FROM practice_events WHERE learner=? AND id=? AND task=? AND at=? AND correct=? AND assistance IS ?',
        learner,
        id,
        task,
        at,
        Number(correct),
        assistance ?? null,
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

function taskList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 200 &&
    value.every((t) => typeof t === 'string' && t.length <= 160 && taskPattern.test(t)) &&
    new Set(value).size === value.length;
}

type Review = { due: number; interval: number; reason: string };

function reviewSchedule(store: Store, learner: string, day: string, tasks: string[]) {
  // Only the last two practice days are needed to distinguish a 3-day from a 7-day interval.
  // Include overdue items even if they have fallen outside Magpie's 30-day summary.
  const rows = store.all<{
    task: string; day: string; correct: number; assistance: string | null; help: number;
  }>(`
    WITH attempts AS (
      SELECT task, day, correct, assistance,
        ROW_NUMBER() OVER (PARTITION BY task,day ORDER BY at,rowid) AS sequence,
        MAX(CASE assistance WHEN 'demo' THEN 2 WHEN 'hint' THEN 1 ELSE 0 END)
          OVER (PARTITION BY task,day) AS help
      FROM practice_events
      WHERE learner=? AND day<=? AND task IN (SELECT value FROM json_each(?))
    ), days AS (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY task ORDER BY day DESC) AS recency
      FROM attempts WHERE sequence=1
    )
    SELECT task,day,correct,assistance,help FROM days WHERE recency<=2 ORDER BY day`,
    learner, day, JSON.stringify(tasks),
  );
  const reviews = new Map<string, Review>();
  for (const row of rows) {
    const last = Date.parse(row.day);
    const previous = reviews.get(row.task);
    if (row.help || !row.correct) {
      const when = Date.parse(day) - last === dayMs ? '昨天' : '上次';
      const why = row.help === 2 ? '看过示范' : row.help ? '用过提示' : '答错了';
      reviews.set(row.task, { due: last + dayMs, interval: 1, reason: when + why });
    } else if (row.assistance === 'none') {
      const interval = previous && previous.interval >= 3 ? 7 : 3;
      reviews.set(row.task, { due: last + interval * dayMs, interval, reason: interval + ' 天复习' });
    } else {
      reviews.delete(row.task); // A legacy correct answer does not prove independent success.
    }
  }
  return reviews;
}

type DailyRequest = { candidates: string[]; reviewCandidates: string[]; current?: string[] };

function selectTasks(
  { candidates, current, reviewCandidates }: DailyRequest,
  reviews: Map<string, Review>,
  history: Summary[],
  now: number,
  model?: Focus,
) {
  const today = Date.parse(dayOf(now));
  const byTask = new Map(history.map((r) => [r.task, r]));
  const priority = (t: string) => {
    const r = byTask.get(t);
    return r
      ? r.successes / r.attempts - 0.5 + 0.2 * Math.max(0, 1 - (now - r.last) / (7 * dayMs))
      : 0;
  };
  const early = (t: string) => (reviews.get(t)?.due ?? 0) > today;
  const ranked = [...candidates].sort((a, b) => priority(a) - priority(b));
  const available = ranked.filter((t) => !early(t));
  const focus = model ?? (available[0] ?? ranked[0]).split('/')[0];
  const preferred = (t: string) => Number(t.startsWith(focus + '/'));
  const dueAt = (t: string) => reviews.get(t)?.due ?? Infinity;
  const due = [...candidates, ...reviewCandidates]
    .filter((t) => dueAt(t) <= today)
    .sort((a, b) => dueAt(a) - dueAt(b) || preferred(b) - preferred(a) || priority(a) - priority(b));
  const tasks: string[] = [];
  const reasons: Record<string, string> = {};
  const add = (task?: string) => {
    if (!task || tasks.includes(task)) return;
    tasks.push(task);
    const review = reviews.get(task);
    if (review && review.due <= today) reasons[task] = review.reason;
    else if (task.startsWith('mate/')) reasons[task] = '一步杀';
    else reasons[task] = current?.includes(task) ? '当前地区' : '课程练习';
  };
  if (!current && !due.length) {
    // Older clients omit the current region and expect the focus module first.
    add(available.find((t) => preferred(t)));
    add(available.find((t) => !preferred(t)));
  } else {
    const course = (t: string) => current ? current.includes(t) : t.startsWith('academy/');
    add(due[0]);
    add(available.find((t) => !tasks.includes(t) && course(t)));
    add(available.find((t) => !tasks.includes(t) && t.startsWith('mate/')));
  }
  // Only repeat a not-yet-due exercise if there are fewer than three alternatives.
  available.sort((a, b) => preferred(b) - preferred(a));
  for (const task of [...available, ...ranked.filter(early)]) {
    if (tasks.length === 3) break;
    add(task);
  }
  return { tasks, reasons };
}

export function learningService(store: Store, chooseFocus = magpieFocus) {
  const generating = new Map<string, Promise<void>>();
  return async (learner: string, request: Record<string, unknown> | string[]) => {
    const { candidates, reviewCandidates = [], current } = Array.isArray(request) ? { candidates: request } : request;
    requireValue(
      taskList(candidates) && candidates.length >= 3 &&
        taskList(reviewCandidates) && reviewCandidates.every((t) => t.startsWith('academy/')) &&
        (current === undefined || (taskList(current) &&
          current.every((t) => t.startsWith('academy/') && candidates.includes(t)))),
      400,
      '推荐题单无效。',
    );
    const now = Date.now(),
      day = dayOf(now);
    const saved = () =>
      store.one<{ tasks: string; source: string; reasons: string | null }>(
        'SELECT tasks,source,reasons FROM daily_plans WHERE learner=? AND day=?',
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
          const reviews = reviewSchedule(store, learner, day, [...candidates, ...reviewCandidates]);
          const model = await chooseFocus(history);
          const { tasks, reasons } = selectTasks({ candidates, current, reviewCandidates }, reviews, history, now, model);
          store.run(
            'INSERT OR IGNORE INTO daily_plans(learner,day,tasks,source,reasons) VALUES(?,?,?,?,?)',
            learner,
            day,
            JSON.stringify(tasks),
            model ? 'magpie' : 'rules',
            JSON.stringify(reasons),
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
      ...(plan.reasons ? { reasons: JSON.parse(plan.reasons) } : {}),
      source: plan.source,
      attempts: rows.length,
      distinct: seen.size,
      firstCorrect,
      completed: [...completed],
    };
  };
}
