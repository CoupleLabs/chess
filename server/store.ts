import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';

export type Store = ReturnType<typeof openStore>;
export type Session = { id: string; account: string; verified: number };
export type IdentityKey = [kind: string, issuer: string, subject: string];

interface Challenges {
  proof: { keys: IdentityKey[]; session: string | null };
  merge: { signature: string };
  oauth: { session: string | null };
  result: { proof: string } | { error: string };
  email: { email: string; salt: string; mac: string; session: string | null };
  pair: { code: string; linkedProof: string | null; client: string; device: string; account?: string };
}

export const token = () => randomBytes(32).toString('base64url');
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export function requireValue(condition: unknown, status: number, message: string): asserts condition {
  if (!condition) throw Object.assign(new Error(message), { status });
}

export function openStore(path: string) {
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
    CREATE TABLE IF NOT EXISTS practice_events(learner TEXT NOT NULL REFERENCES learners, id TEXT NOT NULL,
      task TEXT NOT NULL, at INTEGER NOT NULL, day TEXT NOT NULL, correct INTEGER NOT NULL, PRIMARY KEY(learner,id));
    CREATE INDEX IF NOT EXISTS practice_events_day ON practice_events(learner,day,at);
    CREATE TABLE IF NOT EXISTS daily_plans(learner TEXT NOT NULL REFERENCES learners, day TEXT NOT NULL,
      tasks TEXT NOT NULL, source TEXT NOT NULL, PRIMARY KEY(learner,day));
    CREATE TABLE IF NOT EXISTS writes(learner TEXT REFERENCES learners, op TEXT, hash TEXT NOT NULL, version INTEGER NOT NULL,
      PRIMARY KEY(learner,op));
  `);
  const run = (sql: string, ...args: SQLInputValue[]) => db.prepare(sql).run(...args);
  const one = <T extends object>(sql: string, ...args: SQLInputValue[]) => db.prepare(sql).get(...args) as T | undefined;
  const all = <T extends object>(sql: string, ...args: SQLInputValue[]) => db.prepare(sql).all(...args) as T[];
  function transaction<T>(fn: () => T) {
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
  // NULL preserves unknown help on old attempts and plans created before reasons existed.
  transaction(() => {
    if (!one("SELECT 1 FROM pragma_table_info('practice_events') WHERE name='assistance'"))
      db.exec("ALTER TABLE practice_events ADD COLUMN assistance TEXT CHECK(assistance IN ('none','hint','demo'))");
    if (!one("SELECT 1 FROM pragma_table_info('daily_plans') WHERE name='reasons'"))
      db.exec('ALTER TABLE daily_plans ADD COLUMN reasons TEXT');
  });
  function issue<K extends keyof Challenges>(kind: K, owner: string, data: Challenges[K], ttl = 300_000) {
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
  function challenge<K extends keyof Challenges>(id: unknown, kind: K, owner: string) {
    const row = one<{ id: string; tries: number; data: string }>(
      'SELECT * FROM challenges WHERE id=? AND kind=? AND owner=? AND expires>?',
      digest(String(id)),
      kind,
      owner,
      Date.now(),
    );
    requireValue(row, 400, '验证已过期，请重新开始。');
    return { ...row, data: JSON.parse(row.data) as Challenges[K] };
  }
  function limit(key: string, max: number, ms: number) {
    const now = Date.now();
    run('DELETE FROM limits WHERE id=? AND expires<=?', key, now);
    run('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1', key, now + ms);
    requireValue(
      one<{ count: number }>('SELECT count FROM limits WHERE id=?', key)!.count <= max,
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
