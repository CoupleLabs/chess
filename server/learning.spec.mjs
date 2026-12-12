import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore } from './store.ts';
import { learningService, recordEvent, magpieFocus } from './learning.ts';

test('每日计划跨端固定，重试去重，首次成绩与订正分开，学员数据隔离', async (t) => {
  const db = openStore(':memory:');
  t.after(() => db.db.close());
  db.run("INSERT INTO accounts VALUES('a',0)");
  for (const id of ['p', 'q']) db.run("INSERT INTO learners VALUES(?,'a',?)", id, id);
  const candidates = ['academy/s/one', 'academy/s/two', 'mate/three', 'mate/four'];
  let calls = 0;
  const daily = learningService(db, async () => {
    calls++;
    return 'mate';
  });
  const [a, b] = await Promise.all([daily('p', candidates), daily('p', [...candidates].reverse())]);
  assert.deepEqual(a.tasks, b.tasks);
  assert.equal(calls, 1);
  assert.deepEqual(a.tasks, ['mate/three', 'academy/s/one', 'mate/four']);
  const event = { id: 'practice-event-1', task: a.tasks[0], correct: false, at: Date.now() };
  recordEvent(db, 'p', event);
  recordEvent(db, 'p', event);
  assert.throws(() => recordEvent(db, 'p', { ...event, correct: true }), { status: 409 });
  recordEvent(db, 'p', { ...event, id: 'practice-event-2', correct: true });
  const result = await daily('p', candidates);
  assert.deepEqual([result.attempts, result.distinct, result.firstCorrect], [2, 1, 0]);
  assert.deepEqual(result.completed, [event.task]);
  assert.deepEqual((await daily('q', candidates)).completed, []);
  assert.equal(await magpieFocus([], {}), undefined);
});

test('Magpie 只接收分模块的汇总，只接受允许的训练重点', async (t) => {
  const { createServer } = await import('node:http');
  const requests = [];
  let focus = 'mate';
  const upstream = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    requests.push({ path: req.url, auth: req.headers.authorization, body: JSON.parse(raw) });
    res.end(JSON.stringify({ choices: [{ message: { content: focus } }] }));
  });
  await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => upstream.close(r)));
  const env = {
    MAGPIE_BASE_URL: 'http://127.0.0.1:' + upstream.address().port + '/v1/',
    MAGPIE_API_KEY: 'test-key',
  };
  const history = [{ task: 'mate/private-task-id', attempts: 2, successes: 1, last: Date.now() }];
  assert.equal(await magpieFocus(history, env), 'mate');
  const [request] = requests;
  assert.equal(request.path, '/v1/chat/completions');
  assert.equal(request.auth, 'Bearer test-key');
  assert.equal(request.body.model, 'group/agent');
  assert.ok(!JSON.stringify(request.body).includes('private-task-id'));
  focus = 'invalid';
  assert.equal(await magpieFocus(history, env), undefined);
});

test('规则推荐优先安排近期薄弱题，在新题单中保留另一类练习', async t => {
  const store = openStore(':memory:');
  t.after(() => store.db.close());
  store.run("INSERT INTO accounts VALUES('a',0)");
  store.run("INSERT INTO learners VALUES('p','a','学员')");
  const history = ['mate/one','mate/two','mate/three'];
  history.forEach((task,i) => recordEvent(store,'p',{
    id:'previous-day-'+i, at:Date.now()-86400000, task, correct:i === 0,
  }));
  const daily = learningService(store,async () => undefined);
  const result = await daily('p',['academy/s/one','academy/s/two',...history]);
  assert.deepEqual(result.tasks,['mate/two','academy/s/one','mate/three']);
  assert.equal(result.source,'rules');
  assert.equal(result.attempts,0);
  assert.equal(result.skills.find(s => s.module === 'mate').level,'需复习');
});

const dayMs = 86400000;
const midnight = Date.parse('2026-12-01T00:00:00+08:00');
const older = 'academy/old/one';
const request = {
  candidates: ['academy/previous/two', 'academy/new/one', 'mate/three', 'mate/four'],
  reviewCandidates: [older],
  current: ['academy/new/one'],
};

function practiceStore(t) {
  const store = openStore(':memory:');
  t.after(() => store.db.close());
  store.run("INSERT INTO accounts VALUES('a',0)");
  for (const id of ['p', 'q']) store.run("INSERT INTO learners VALUES(?,'a',?)", id, id);
  return store;
}

test('旧库升级保留未知帮助、重复上传和当日题单，重开不重复迁移', async (t) => {
  t.mock.method(Date, 'now', () => midnight);
  const dir = mkdtempSync(join(tmpdir(), 'chess-learning-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'old.sqlite');
  const old = new DatabaseSync(file);
  old.exec(`
    CREATE TABLE practice_events(learner TEXT,id TEXT,task TEXT,at INTEGER,day TEXT,correct INTEGER,PRIMARY KEY(learner,id));
    CREATE TABLE daily_plans(learner TEXT,day TEXT,tasks TEXT,source TEXT,PRIMARY KEY(learner,day));
  `);
  const event = { id: 'legacy-attempt', task: older, at: midnight - 1, correct: true };
  old.prepare('INSERT INTO practice_events VALUES(?,?,?,?,?,?)').run('p', event.id, older, event.at, '2026-11-30', 1);
  const tasks = request.candidates.slice(1);
  old.prepare('INSERT INTO daily_plans VALUES(?,?,?,?)').run('p', '2026-12-01', JSON.stringify(tasks), 'magpie');
  old.close();
  openStore(file).db.close();
  const store = openStore(file);
  t.after(() => store.db.close());
  recordEvent(store, 'p', event);
  assert.equal(store.one('SELECT assistance FROM practice_events').assistance, null);
  assert.throws(() => recordEvent(store, 'p', { ...event, assistance: 'none' }), { status: 409 });
  const report = await learningService(store)('p', request);
  assert.deepEqual(report.tasks, tasks);
  assert.equal(report.source, 'magpie');
  assert.equal(report.reasons, undefined);
});

test('北京时间跨日后复习提示题，同日记录或候选变化不改题单与理由，跨学员隔离', async (t) => {
  t.mock.method(Date, 'now', () => midnight);
  const store = practiceStore(t);
  const event = { id: 'practice-event-1', task: older, at: midnight - 1, correct: true, assistance: 'hint' };
  recordEvent(store, 'p', event);
  recordEvent(store, 'p', event);
  assert.throws(() => recordEvent(store, 'p', { ...event, assistance: 'demo' }), { status: 409 });
  for (const assistance of [null, 'unknown', false])
    assert.throws(() => recordEvent(store, 'p', { ...event, assistance }), { status: 400 });
  assert.equal(store.one('SELECT COUNT(*) AS n FROM practice_events').n, 1);
  const daily = learningService(store, async () => 'mate');
  const plan = await daily('p', request);
  assert.equal(plan.source, 'magpie');
  assert.deepEqual(plan.tasks, [older, 'academy/new/one', 'mate/three']);
  assert.deepEqual(plan.reasons, {
    [older]: '昨天用过提示', 'academy/new/one': '当前地区', 'mate/three': '一步杀',
  });
  recordEvent(store, 'p', { ...event, id: 'practice-event-2', at: midnight, assistance: 'none' });
  const again = await learningService(store)('p', { candidates: request.candidates });
  assert.deepEqual(again.tasks, plan.tasks);
  assert.deepEqual(again.reasons, plan.reasons);
  assert.deepEqual(again.completed, [older]);
  const fresh = await daily('q', request);
  assert.deepEqual(fresh.tasks, ['academy/new/one', 'mate/three', 'mate/four']);
});

test('独立首答按练习日从三天延长到七天，答错当日订正仍在次日复习', async (t) => {
  let now = midnight;
  t.mock.method(Date, 'now', () => now);
  const store = practiceStore(t);
  const daily = learningService(store, async () => undefined);
  const onDay = (offset) => {
    now = midnight + dayMs * offset;
    return daily('p', request);
  };
  const answer = (id, correct, at = now) => recordEvent(store, 'p', {
    id: 'practice-event-' + id, task: older, correct, assistance: 'none', at,
  });
  answer(1, true);
  answer(2, true);
  assert.ok(!(await onDay(2)).tasks.includes(older));
  assert.equal((await onDay(3)).reasons[older], '3 天复习');
  answer(3, true);
  assert.ok(!(await onDay(9)).tasks.includes(older));
  assert.equal((await onDay(10)).reasons[older], '7 天复习');
  now += 1000;
  // An offline first answer may arrive after the correction.
  answer(4, true);
  answer(5, false, now - 1);
  assert.equal((await onDay(11)).reasons[older], '昨天答错了');
  answer(6, true);
  assert.equal((await onDay(14)).reasons[older], '3 天复习');
});

test('旧答对不算独立，示范后完成次日复习，候选不足一类时补足三道不同的题', async (t) => {
  t.mock.method(Date, 'now', () => midnight);
  const store = practiceStore(t);
  const daily = learningService(store, async () => undefined);
  const event = { task: older, correct: true, id: 'practice-event-1', at: midnight - 4 * dayMs };
  recordEvent(store, 'p', event);
  const candidates = ['academy/s/one', 'academy/s/two', 'academy/s/three'];
  const plan = await daily('p', { ...request, candidates, current: [] });
  assert.deepEqual(plan.tasks, candidates);
  recordEvent(store, 'q', { ...event, at: midnight - 2, correct: false });
  recordEvent(store, 'q', { ...event, id: 'practice-event-2', at: midnight - 1, assistance: 'demo' });
  const review = await daily('q', request);
  assert.equal(review.reasons[older], '昨天看过示范');
});

test('当前地区的独立答对题未到期时先用其他候选补位，到期后只入选一次', async (t) => {
  let now = midnight;
  t.mock.method(Date, 'now', () => now);
  const store = practiceStore(t);
  const daily = learningService(store, async () => undefined);
  const task = request.current[0];
  recordEvent(store, 'p', { id: 'current-event-1', task, correct: true, assistance: 'none', at: now - 1 });
  const before = await daily('p', request);
  assert.deepEqual(new Set(before.tasks), new Set(['academy/previous/two', 'mate/three', 'mate/four']));
  now += 2 * dayMs;
  const due = await daily('p', request);
  assert.equal(due.tasks[0], task);
  assert.equal(due.tasks.length, 3);
  assert.equal(new Set(due.tasks).size, 3);
  assert.deepEqual(Object.keys(due.reasons), due.tasks);
});
