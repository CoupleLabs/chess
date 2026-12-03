import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';

export const token = () => randomBytes(32).toString('base64url');
export const digest = (value) => createHash('sha256').update(value).digest('hex');
export function requireValue(condition, status, message) {
  if (!condition) throw Object.assign(new Error(message), { status });
}

export function openStore(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS identities(kind TEXT, issuer TEXT, subject TEXT, account TEXT NOT NULL REFERENCES accounts,
      PRIMARY KEY(kind,issuer,subject));
    CREATE TABLE IF NOT EXISTS learners(id TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts, name TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts, expires INTEGER NOT NULL,
      verified INTEGER NOT NULL, refresh TEXT UNIQUE, renew_until INTEGER NOT NULL, client TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS challenges(id TEXT PRIMARY KEY, kind TEXT NOT NULL, owner TEXT NOT NULL, data TEXT NOT NULL,
      expires INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS merges(id TEXT PRIMARY KEY, owner TEXT NOT NULL, target TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS limits(id TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts(learner TEXT REFERENCES learners, id TEXT, submitted INTEGER NOT NULL, data TEXT NOT NULL,
      PRIMARY KEY(learner,id));
    CREATE TABLE IF NOT EXISTS progress(learner TEXT REFERENCES learners, slot TEXT, version INTEGER NOT NULL, data TEXT NOT NULL,
      PRIMARY KEY(learner,slot));
    CREATE TABLE IF NOT EXISTS recoveries(source TEXT REFERENCES learners, op TEXT, target TEXT REFERENCES learners,
      fingerprint TEXT NOT NULL, PRIMARY KEY(source,op));
    CREATE TABLE IF NOT EXISTS writes(learner TEXT REFERENCES learners, op TEXT, hash TEXT NOT NULL, version INTEGER NOT NULL,
      PRIMARY KEY(learner,op));
  `);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  function issue(kind, owner, data, ttl = 300_000) {
    const id = token();
    run(
      'INSERT INTO challenges(id,kind,owner,data,expires) VALUES(?,?,?,?,?)',
      digest(id),
      kind,
      owner,
      JSON.stringify(data),
      Date.now() + ttl,
    );
    return id;
  }
  function challenge(id, kind, owner) {
    const row = one(
      'SELECT * FROM challenges WHERE id=? AND kind=? AND owner=? AND expires>?',
      digest(String(id)),
      kind,
      owner,
      Date.now(),
    );
    requireValue(row, 400, '验证已过期，请重新开始。');
    return { ...row, data: JSON.parse(row.data) };
  }
  function limit(key, max, ms) {
    const now = Date.now();
    run('DELETE FROM limits WHERE id=? AND expires<=?', key, now);
    run('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1', key, now + ms);
    requireValue(
      one('SELECT count FROM limits WHERE id=?', key).count <= max,
      429,
      '操作太频繁，请稍后重试。',
    );
  }
  function cleanup() {
    for (const table of ['limits', 'challenges', 'merges'])
      run('DELETE FROM ' + table + ' WHERE expires<=?', Date.now());
    run('DELETE FROM sessions WHERE renew_until<=?', Date.now());
  }
  return { db, run, one, all, transaction, issue, challenge, limit, cleanup };
}
