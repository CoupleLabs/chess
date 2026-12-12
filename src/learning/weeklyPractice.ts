import type { Assistance, PracticeJournal } from './practiceJournal';
import { readSetting, writeSetting } from './catalog/storage';

interface DayResult {
  task: string;
  day: string;
  firstCorrect: number;
  completed: number;
  assistance?: Assistance | null;
}

export interface Week {
  start: string;
  today: string;
  rows: DayResult[];
}

const slot = 'chess.weekly-practice.v1';

export function localWeek(learner: string, now = Date.now()): Week {
  const date = new Date(now + 8 * 3600000);
  const today = date.toISOString().slice(0, 10);
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  const start = date.toISOString().slice(0, 10);
  const saved = readSetting<DayResult[]>(learner, slot, []);
  const rows = Array.isArray(saved)
    ? saved.filter(row => typeof row?.task === 'string' && row.day >= start && row.day <= today)
    : [];
  return { start, today, rows };
}

export function localRecorder(learner: string): PracticeJournal['record'] {
  return (task, correct, assistance) => {
    const { today, rows } = localWeek(learner);
    const existing = rows.find(row => row.task === task && row.day === today);
    if (existing) {
      if (!correct || existing.completed) return;
      existing.completed = 1;
      existing.assistance = assistance;
    } else {
      rows.push({ task, day: today, firstCorrect: Number(correct), completed: Number(correct),
        assistance: correct ? assistance : undefined });
    }
    writeSetting(learner, slot, rows);
  };
}

interface TopicSummary {
  topic: string;
  samples: number;
  helped: number;
  missedAgain: number;
  priority: number;
  target: string;
}

export function summarizeWeek(week: Week, topicFor: (task: string) => string | undefined) {
  const topics = new Map<string, TopicSummary>();
  const missed = new Set<string>();
  const repeated = new Set<string>();
  const latest = new Map<string, DayResult>();
  for (const row of week.rows) {
    if (!row.firstCorrect) {
      if (missed.has(row.task)) repeated.add(row.task);
      missed.add(row.task);
    }
    latest.set(row.task, row);
  }
  let independent = 0, helped = 0, unknown = 0, unfinished = 0;
  for (const row of latest.values()) {
    const topic = topicFor(row.task);
    if (!topic) continue;
    const usedHelp = row.assistance === 'hint' || row.assistance === 'demo';
    if (!row.completed) unfinished++;
    else if (usedHelp) helped++;
    else if (row.assistance === 'none') independent++;
    else unknown++;

    const summary = topics.get(topic) ?? {
      topic, samples: 0, helped: 0, missedAgain: 0, priority: -1, target: row.task,
    };
    summary.samples++;
    if (usedHelp) summary.helped++;
    if (repeated.has(row.task)) summary.missedAgain++;
    const priority = !row.completed ? 4 : repeated.has(row.task) ? 3 : usedHelp ? 2 : !row.firstCorrect ? 1 : 0;
    if (priority > summary.priority) {
      summary.priority = priority;
      summary.target = row.task;
    }
    topics.set(topic, summary);
  }
  const ranked = [...topics.values()].sort((a, b) =>
    b.priority - a.priority || b.missedAgain - a.missedAgain || b.helped - a.helped || b.samples - a.samples);
  return { independent, helped, unfinished, unknown, total: independent + helped + unfinished + unknown, ranked };
}
