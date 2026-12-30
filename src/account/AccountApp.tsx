import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { PracticeJournal } from '../learning/practiceJournal';
import App, { ChessRoom } from '../App';
import { AccountScreen } from './AccountScreen';
import { api } from './api';
import type { Account, Learner, Methods, Snapshot } from './contracts';
import { ProgressStore } from './progress';
import './account.css';

function returnToGame() {
  if (location.hash !== '#account') return;
  const hash = sessionStorage.getItem('chess.auth.back');
  sessionStorage.removeItem('chess.auth.back');
  location.hash =
    hash && ['#week','#training','#arena','#matches','#bag','#academy/region','#daily', '#beginner', '#academy', '#learn', '#mate', '#mateInTwo', '#mateInThree', '#openingBook', '#specialty', '#play', '#pvp'].includes(hash) ? hash : 'home';
}
function Room({ store, learner, open }: { store: ProgressStore; learner: Learner; open: () => void }) {
  const [journal] = useState(() => new PracticeJournal('chess.events.' + learner.id + '.', {
    keys: () => Object.keys(localStorage), getItem: key => localStorage.getItem(key),
    setItem: (key,value) => localStorage.setItem(key,value), removeItem: key => localStorage.removeItem(key),
  }, event => api('/me/learners/' + learner.id + '/practice-events', event)));
  useEffect(() => {
    const retry = () => { void journal.flush().catch(() => {}); };
    retry();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [journal]);
  const message = useSyncExternalStore(store.subscribe, store.snapshot);
  useEffect(() => {
    store.start();
    return () => store.stop();
  }, [store]);
  return (
    <>
      <ChessRoom
        key={learner.id}
        learner={learner}
        storage={store}
        journal={journal}
        accountButton={
          <button className="back-home cloud-learner" onClick={open}>
            {learner.name} · 我的
          </button>
        }
      />
      {message && (
        <aside className="sync-notice" role="status">
          {message}
          {message !== '正在保存…' && (
            <>
              <button onClick={() => void store.flush()}>重试</button>
              {store.conflict && (
                <button
                  onClick={() =>
                    void store.recover((body) => api('/me/learners/' + learner.id + '/recover', body))
                  }
                >
                  另存为学员副本
                </button>
              )}
              {store.conflict ? (
                <button
                  onClick={() => {
                    if (confirm('放弃本页未同步的修改并载入云端进度？')) {
                      store.discard();
                      location.reload();
                    }
                  }}
                >
                  载入云端
                </button>
              ) : (
                <button onClick={open}>我的账户</button>
              )}
            </>
          )}
        </aside>
      )}
    </>
  );
}
function CloudLearner({
  accountId,
  learner,
  open,
}: {
  accountId: string;
  learner: Learner;
  open: () => void;
}) {
  const [store, setStore] = useState<ProgressStore | null>(null),
    [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    const path = '/me/learners/' + learner.id + '/progress';
    sessionStorage.setItem('chess.last.' + accountId, learner.id);
    api<Snapshot>(path)
      .then((snapshot) => {
        if (active)
          setStore(
            new ProgressStore(snapshot, 'chess.outbox.' + accountId + '.' + learner.id, (w) => api(path, w)),
          );
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [accountId, learner.id, retry]);
  return store ? (
    <Room store={store} learner={learner} open={open} />
  ) : (
    <main className="account-shell">
      <div className="account-card" role="status">
        {error || '正在载入学员进度…'}
        {error && (
          <button
            onClick={() => {
              setError('');
              setRetry((x) => x + 1);
            }}
          >
            重试
          </button>
        )}
        <button onClick={open}>我的账户</button>
      </div>
    </main>
  );
}
export default function AccountApp() {
  const [account, setAccount] = useState<Account | null>(null),
    [methods, setMethods] = useState<Methods | null>(null);
  const [panel, setPanel] = useState(location.hash === '#account');
  const [learner, setLearner] = useState<Learner | null>(null);

  const accountRequest = useRef(0);
  const choose = useCallback((l: Learner) => {
    setLearner(l);
    setPanel(false);
    returnToGame();
  }, []);
  const update = useCallback((next: Account | null) => {
    accountRequest.current++;
    setAccount(next);
    setLearner(
      (old) =>
        next?.learners.find((l) => l.id === old?.id) ??
        next?.learners.find((l) => l.id === sessionStorage.getItem('chess.last.' + next.id)) ??
        next?.learners[0] ??
        null,
    );
    if (next && !next.learners.length) setPanel(true);
  }, []);
  const refreshAccount = useCallback((signal?: AbortSignal) => {
    const id = ++accountRequest.current;
    void api<{ account: Account | null; methods: Methods }>('/me')
      .then((r) => {
        if (!signal?.aborted && id === accountRequest.current) {
          update(r.account);
          setMethods(r.methods);
        }
      })
      .catch(() => {});
  }, [update]);
  useEffect(() => {
    const pending = new AbortController();
    refreshAccount(pending.signal);
    return () => pending.abort();
  }, [refreshAccount]);
  const id = learner?.id,
    accountId = account?.id;
  const open = () => {
    setPanel(true);
    refreshAccount();
  };
  if (panel || (account && !learner))
    return (
      <AccountScreen
        account={account}
        methods={methods}
        current={id}
        update={(next) => {
          if (!next && accountId) {
            for (const key of Object.keys(sessionStorage))
              if (key.startsWith('chess.outbox.' + accountId + '.') || key === 'chess.last.' + accountId)
                sessionStorage.removeItem(key);
          }
          update(next);
        }}
        choose={choose}
        close={() => {
          setPanel(false);
          returnToGame();
        }}
      />
    );
  if (account && learner)
    return (
      <CloudLearner key={account.id + learner.id} accountId={account.id} learner={learner} open={open} />
    );
  return (
    <App
      accountButton={
        <button className="back-home account-entry" onClick={open}>
          登录
        </button>
      }
    />
  );
}
