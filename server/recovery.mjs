import { randomUUID } from 'node:crypto';
import { digest, requireValue } from './store.mjs';
import { loadBook, storeBook } from './exams.mjs';

// Keep the original learner's server revision and the device's pending edits independently accessible.
export function recoverProgress(store, account, learner, body) {
  requireValue(
    typeof body.op === 'string' &&
      /^[\w-]{12,100}$/.test(body.op) &&
      Array.isArray(body.edits) &&
      body.edits.length > 0 &&
      body.edits.length <= 24,
    400,
    '没有可保存的修改。',
  );
  return store.transaction(() => {
    const source = store.one('SELECT name FROM learners WHERE account=? AND id=?', account, learner);
    requireValue(source, 404, '未找到学员。');
    const fingerprint = digest(JSON.stringify(body.edits));
    const old = store.one('SELECT * FROM recoveries WHERE source=? AND op=?', learner, body.op);
    if (old) {
      requireValue(old.fingerprint === fingerprint, 409, '恢复操作已变更。');
      return store.one('SELECT id,name FROM learners WHERE id=? AND account=?', old.target, account);
    }
    const values = new Map(
      store
        .all('SELECT slot,data FROM progress WHERE learner=?', learner)
        .map((row) => [
          row.slot,
          row.slot === 'chess.academy.v1'
            ? loadBook(store, learner, JSON.parse(row.data))
            : JSON.parse(row.data),
        ]),
    );
    for (const edit of body.edits) {
      requireValue(
        typeof edit?.slot === 'string' &&
          /^[a-zA-Z0-9.-]{1,80}$/.test(edit.slot) &&
          typeof edit.value === 'string',
        400,
        '恢复内容无效。',
      );
      values.set(edit.slot, edit.value);
    }
    const id = randomUUID(),
      name = source.name.slice(0, 17) + ' · 恢复副本';
    store.run('INSERT INTO learners VALUES(?,?,?)', id, account, name);
    for (const [slot, value] of values) {
      const data = slot === 'chess.academy.v1' ? storeBook(store, id, value) : value;
      store.run('INSERT INTO progress VALUES(?,?,1,?)', id, slot, JSON.stringify(data));
    }
    store.run('INSERT INTO recoveries VALUES(?,?,?,?)', learner, body.op, id, fingerprint);
    return { id, name };
  });
}
