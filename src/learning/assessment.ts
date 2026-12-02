import { encodeBook, decodeBook } from './cloudFormat';
import type { SaveStorage } from '../account/contracts';
import { stages, type Task } from './curriculum';
import { learnerKey } from './profiles';

export interface Answer { text: string; correct: boolean }
export interface Exam { attemptId?: string; stage: number; questions: string[]; answers: Answer[] }
export interface Result extends Exam { date: string }
export interface RecordBook {
  stage: number;
  chapter: string;
  learned: string[];
  results: Result[];
  draft: Exam | null;
  mistakes: string[];
}

// Original fixed papers, in their original order. Old saves have no question IDs.
const originalPapers = [
  ['knight-capture', 'knight-check', 'stalemate', 'recapture'],
  ['knight-fork', 'forcing-check', 'win-material', 'avoid-fork'],
  ['bishop-skewer', 'absolute-pin', 'discovery', 'open-file'],
  ['opposition', 'isolated-pawn', 'simplify', 'reserve-tempo'],
  ['forced-mate', 'refutation', 'make-plan', 'review-game'],
];

export const score = (exam: Exam) => Math.round(100 * exam.answers.filter(a => a.correct).length / exam.questions.length);
export const passed = (exam: Exam) => exam.answers.length === exam.questions.length && score(exam) >= 75 &&
  exam.questions.every((id, i) => stages[exam.stage].exam[id].kind !== 'board' || exam.answers[i]?.correct);

export function levelReached(book: RecordBook) {
  const next = stages.findIndex((_, i) => !book.results.some(r => r.stage === i && passed(r)));
  return next === -1 ? stages.length : next;
}
export const bestScore = (book: RecordBook, stage: number) => Math.max(0, ...book.results.filter(r => r.stage === stage).map(score));

// Each distinct question carries up to two stars. Rebuild from submitted
// exams so historical records and fresh answers follow the same rule.
export function mastery(book: RecordBook, stage: number) {
  const streaks = new Map<string, number>();
  for (const result of book.results) {
    if (result.stage !== stage) continue;
    result.questions.forEach((id, i) => {
      const previous = streaks.get(id) ?? 0;
      streaks.set(id, result.answers[i].correct ? Math.min(2, previous + 1) : 0);
    });
  }
  const count = Object.keys(stages[stage].exam).length;
  const stars = [...streaks.values()].reduce((sum, value) => sum + value, 0);
  return { stars, possible: count * 2, seen: streaks.size, count };
}

function shuffle<T>(values: T[]): T[] {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startExam(stage: number, results: Result[]): Exam {
  const bank = stages[stage].exam;
  const times = new Map<string, number>();
  for (const result of results.filter(r => r.stage === stage)) {
    for (const id of result.questions) times.set(id, (times.get(id) ?? 0) + 1);
  }
  // Random ties, least-used first: a learner sees the whole pool before repeats.
  const pool = shuffle(Object.keys(bank)).sort((a, b) => (times.get(a) ?? 0) - (times.get(b) ?? 0));
  const board = pool.find(id => bank[id].kind === 'board')!;
  const choices = pool.filter(id => bank[id].kind === 'choice').slice(0, 3);
  const attemptId = globalThis.crypto?.randomUUID?.() ?? ('exam-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
  return { attemptId, stage, questions: shuffle([board, ...choices]), answers: [] };
}

export function retryTask(key: string): Task | undefined {
  const [stageId, source, id] = key.split('/');
  const stage = stages[Number(stageId)];
  if (!stage || !id) return;
  if (source === 'exam' && Object.hasOwn(stage.exam, id)) return stage.exam[id];
  if (source === 'practice') return stage.practice[Number(id)];
}

export function addMistakes(current: string[], keys: string[]) {
  return [...new Set([...current, ...keys])];
}
export function examMistakes(exam: Exam) {
  return exam.questions.flatMap((q, i) => exam.answers[i]?.correct === false ? [`${exam.stage}/exam/${q}`] : []);
}

export function recordExamAnswer(book: RecordBook, answer: Answer): RecordBook {
  const draft=book.draft;
  if(!draft) return book;
  const attempt={...draft,answers:[...draft.answers,answer]};
  if(attempt.answers.length<attempt.questions.length) return {...book,draft:attempt};
  const result={...attempt,date:new Date().toISOString()};
  return {...book,draft:null,results:[...book.results,result],mistakes:addMistakes(book.mistakes,examMistakes(result))};
}

function restoreExam(raw: Partial<Exam> | null): Exam | null {
  if (!raw || typeof raw.stage !== 'number' || !Number.isInteger(raw.stage) || !stages[raw.stage]) return null;
  const stage = raw.stage;
  const questions = raw.questions === undefined ? originalPapers[stage] : raw.questions;
  if (!Array.isArray(questions) || questions.length !== 4 || new Set(questions).size !== 4 ||
    !questions.every(q => typeof q === 'string' && Object.hasOwn(stages[stage].exam, q)) ||
    questions.filter(q => stages[stage].exam[q].kind === 'board').length !== 1 ||
    !Array.isArray(raw.answers) || raw.answers.length > questions.length ||
    !raw.answers.every(a => a && typeof a.text === 'string' && typeof a.correct === 'boolean')) return null;
  return { ...(typeof raw.attemptId==='string' && {attemptId:raw.attemptId}), stage, questions, answers: raw.answers };
}

export function readBook(id: string, storage?: SaveStorage): RecordBook {
  const empty: RecordBook = { stage: 0, chapter: 'base', learned: [], results: [], draft: null, mistakes: [] };
  try {
    const rawBook = JSON.parse((storage ?? localStorage).getItem(learnerKey(id, 'chess.academy.v1')) ?? 'null');
    const saved = storage && rawBook ? decodeBook(rawBook) : rawBook;
    if (!saved || !Array.isArray(saved.results) || !Array.isArray(saved.learned)) return empty;
    const results: Result[] = [];
    for (const raw of saved.results) {
      const exam = restoreExam(raw);
      if (exam && exam.answers.length === exam.questions.length && typeof raw.date === 'string') results.push({ ...exam, date: raw.date });
    }
    const mistakes = Array.isArray(saved.mistakes) ? saved.mistakes.filter((k: unknown) => typeof k === 'string' && retryTask(k)) : results.flatMap(examMistakes);
    const book = { ...empty, learned: saved.learned.filter((s: unknown) => typeof s === 'string'), results, mistakes: addMistakes([], mistakes) };
    const unlocked = levelReached(book);
    const stage = Number.isInteger(saved.stage) && stages[saved.stage] && saved.stage <= unlocked ? saved.stage : 0;
    const draft = restoreExam(saved.draft);
    const chapter = stages[stage].chapters.find(c => c.id === saved.chapter) ?? stages[stage].chapters[0];
    return { ...book, stage, chapter: chapter.id, draft: draft && draft.stage <= unlocked && draft.answers.length < draft.questions.length ? draft : null };
  } catch { return empty; }
}

export function saveBook(id: string, book: RecordBook, storage?: SaveStorage) {
  try { (storage ?? localStorage).setItem(learnerKey(id, 'chess.academy.v1'), JSON.stringify(storage ? encodeBook(book) : book)); }
  catch { /* The learner can continue the current session in memory. */ }
}
