import { randomUUID } from 'node:crypto';
import { type Store, type Session, token, digest, requireValue } from './store.ts';

const day = 86400000;
export function identityService(store: Store) {
  const { run, one, all, transaction } = store;
  const learners = (id: string) => all<{ id: string; name: string }>('SELECT id,name FROM learners WHERE account=? ORDER BY rowid', id);
  function describe(id: string) {
    const keys = all<{ kind: string; subject: string }>('SELECT kind,subject FROM identities WHERE account=?', id);
    const emails = keys
      .filter((x) => x.kind === 'email')
      .map((x) => x.subject.replace(/^(.).*(@.*)$/, '$1•••$2'));
    return { id, emails, wechat: keys.some((x) => x.kind === 'wechat'), learners: learners(id) };
  }
  function session(id: string, client: string, verified = Date.now()) {
    const access = token();
    const refresh = client === 'mini' ? token() : null;
    run(
      'INSERT INTO sessions VALUES(?,?,?,?,?,?,?)',
      digest(access),
      id,
      Date.now() + (refresh ? 900000 : 7 * day),
      verified,
      refresh ? digest(refresh) : null,
      Date.now() + (refresh ? 30 : 7) * day,
      client,
    );
    return { access, refresh };
  }
  function rotate(raw: unknown) {
    return transaction(() => {
      const old = one<Session>(
        'SELECT * FROM sessions WHERE refresh=? AND renew_until>?',
        digest(String(raw)),
        Date.now(),
      );
      requireValue(old, 401, '请重新登录。');
      run('DELETE FROM sessions WHERE id=?', old.id);
      return session(old.account, 'mini', old.verified);
    });
  }
  function finish(body: Record<string, unknown>, owner: string, current: Session | null, client: string, pairedAccount: string | null = null) {
    return transaction(() => {
      if (typeof body.merge === 'string') {
        const receipt = one<{ target: string }>(
          'SELECT target FROM merges WHERE id=? AND owner=? AND expires>?',
          digest(body.merge),
          owner,
          Date.now(),
        );
        if (receipt)
          return current?.account === receipt.target
            ? { next: 'done', account: describe(receipt.target) }
            : { next: 'relogin' };
      }
      requireValue(
        Array.isArray(body.proofs) && body.proofs.length >= 1 && body.proofs.length <= 2,
        400,
        '请验证登录方式。',
      );
      const proofs = body.proofs.map((id) => store.challenge(id, 'proof', owner));
      requireValue(
        proofs.every((p) => p.data.session === (current?.id ?? null)),
        409,
        '会话已变更，请重新验证。',
      );
      const keys = proofs.flatMap((p) => p.data.keys);
      const owners = new Set(
        keys
          .map(
            (k) =>
              one<{ account: string }>('SELECT account FROM identities WHERE kind=? AND issuer=? AND subject=?', ...k)?.account,
          )
          .filter((id): id is string => typeof id === 'string'),
      );
      if (pairedAccount) {
        requireValue(
          one('SELECT id FROM accounts WHERE id=?', pairedAccount),
          409,
          '账户已变更，请重新验证。',
        );
        requireValue(
          !owners.size || (owners.size === 1 && owners.has(pairedAccount)),
          409,
          '登录方式已归属其他账户。',
        );
        owners.add(pairedAccount);
      }
      const reverified = current && owners.has(current.account);
      if (current) {
        requireValue(reverified || Date.now() - current.verified < 300000, 403, '请先重新验证当前登录方式。');
        owners.add(current.account);
      }
      const ids = [...owners];
      if (!ids.length && !body.create) return { next: 'choose' };
      const signature = JSON.stringify([ids.slice().sort(), body.proofs, current?.id ?? null]);
      if (ids.length > 1) {
        if (!body.merge)
          return {
            next: 'merge',
            accounts: ids.map(describe),
            mergeToken: store.issue('merge', owner, { signature }),
          };
        const consent = store.challenge(body.merge, 'merge', owner);
        requireValue(consent.data.signature === signature, 409, '账户归属已变更，请重新确认。');
        run('DELETE FROM challenges WHERE id=?', consent.id);
      } else requireValue(!body.merge, 409, '账户已变更，请重新验证。');
      const target = current?.account ?? ids[0] ?? randomUUID();
      if (!ids.length) run('INSERT INTO accounts VALUES(?,?)', target, Date.now());
      if (ids.length > 1) {
        for (const id of ids.filter((id) => id !== target)) {
          run('UPDATE identities SET account=? WHERE account=?', target, id);
          run('UPDATE learners SET account=? WHERE account=?', target, id);
          run('DELETE FROM sessions WHERE account=?', id);
          run('DELETE FROM accounts WHERE id=?', id);
        }
        run('DELETE FROM sessions WHERE account=?', target);
        run('INSERT INTO merges VALUES(?,?,?,?)', digest(String(body.merge)), owner, target, Date.now() + 86400000);
      }
      for (const key of keys) run('INSERT OR IGNORE INTO identities VALUES(?,?,?,?)', ...key, target);
      for (const p of proofs) run('DELETE FROM challenges WHERE id=?', p.id);
      if (current) run('DELETE FROM sessions WHERE id=?', current.id);
      return { next: 'done', account: describe(target), credentials: session(target, client) };
    });
  }
  return { describe, learners, session, rotate, finish };
}
