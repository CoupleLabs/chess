import { test } from 'node:test';
import assert from 'node:assert/strict';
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
