import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { Account, Finish, Learner, Methods } from './contracts';

interface Props {
  account: Account | null;
  methods: Methods | null;
  current?: string;
  update: (a: Account | null) => void;
  choose: (l: Learner) => void;
  close: () => void;
}
const pendingKey = 'chess.auth.proofs';
function remember(proofs: string[]) {
  if (proofs.length) sessionStorage.setItem(pendingKey, JSON.stringify(proofs));
  else sessionStorage.removeItem(pendingKey);
}
export function AccountScreen({ account, methods, current, update, choose, close }: Props) {
  const [email, setEmail] = useState(''),
    [code, setCode] = useState(''),
    [name, setName] = useState('');
  const [challenge, setChallenge] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const [proofs, setProofs] = useState<string[]>(() =>
    JSON.parse(sessionStorage.getItem(pendingKey) || '[]'),
  );
  const [mergeToken, setMergeToken] = useState('');
  const [merge, setMerge] = useState<Account[]>([]),
    [pair, setPair] = useState<{ request: string; code: string } | null>(null);
  const [approval, setApproval] = useState('');
  const [identityForm, setIdentityForm] = useState(false);
  const initialized = useRef(false);
  const working = useRef(false);
  const intent = { intent: account ? 'link' : 'login', account: account?.id };
  async function run(action: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '请求失败，请重试。');
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  function reset() {
    if (pair) void api('/auth/pair/cancel', { request: pair.request }).catch(() => {});
    remember([]);
    setProofs([]);
    setMerge([]);
    setPair(null);
    setChallenge('');
    setCode('');
  }
  async function finish(
    list: string[],
    options: { create?: boolean; merge?: string } = {},
    signingIn = !account,
  ) {
    const result = await api<Finish>('/auth/finish', { proofs: list, ...options });
    if (result.next === 'relogin') {
      reset();
      update(null);
      setMessage('账户已合并，请重新登录。');
      return;
    }
    if (result.next === 'done' && result.account) {
      reset();
      update(result.account);
      if (signingIn && result.account.learners.length === 1) choose(result.account.learners[0]);
      setIdentityForm(false);
      setMessage('账户已验证。');
    } else {
      remember(list);
      setProofs(list);
      setMerge(result.accounts ?? []);
      setMergeToken(result.mergeToken ?? '');
      setChallenge('');
      setCode('');
    }
  }
  useEffect(() => {
    if (initialized.current || !sessionStorage.getItem('chess.auth.return')) return;
    initialized.current = true;
    const signingIn = sessionStorage.getItem('chess.auth.return') === 'login';
    sessionStorage.removeItem('chess.auth.return');
    void run(async () => {
      const result = await api<{ proof?: string; error?: string }>('/auth/wechat/web/result', {});
      if (!result.proof) throw new Error(result.error ?? '微信授权已过期，请重试。');
      await finish([...proofs, result.proof], {}, signingIn);
    });
    // The redirect result is consumed once when this screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!pair) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const result = await api<{ account?: Account }>('/auth/pair/poll', { request: pair!.request });
        if (!active) return;
        if (result.account) {
          setPair(null);
          remember([]);
          setProofs([]);
          update(result.account);
          if (result.account.learners.length === 1) choose(result.account.learners[0]);
        } else timer = setTimeout(poll, 1800);
      } catch (e) {
        if (active) {
          setMessage((e as Error).message);
          setPair(null);
        }
      }
    }
    timer = setTimeout(poll, 1800);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pair, update, choose]);
  const useEmail = async () => {
    if (!challenge) {
      const r = await api<{ challenge: string }>('/auth/email/challenges', { email, ...intent });
      setChallenge(r.challenge);
      setMessage('验证码已发送，5 分钟内有效。');
    } else {
      const r = await api<{ proof: string }>('/auth/email/verify', { challenge, code });
      await finish([...proofs, r.proof]);
    }
  };
  const wx = async () => {
    const r = await api<{ url: string }>('/auth/wechat/web/start', intent);
    if (location.hash !== '#account') sessionStorage.setItem('chess.auth.back', location.hash);
    sessionStorage.setItem('chess.auth.return', intent.intent);
    location.assign(r.url);
  };
  return (
    <main className="account-shell">
      <div className="account-card">
        <header>
          <h1>{account ? '我的账户' : '登录棋境冒险'}</h1>
          <button
            className="back-home"
            onClick={() => {
              reset();
              close();
            }}
            disabled={busy || (!!account && !account.learners.length)}
          >
            返回
          </button>
        </header>
        {account && !merge.length && (
          <>
            <section>
              <h2>学员</h2>
              <div className="learner-list">
                {account.learners.map((l) => (
                  <button key={l.id} onClick={() => choose(l)}>
                    {l.name}
                    {current === l.id ? ' · 当前' : ' →'}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    const l = await api<Learner>('/me/learners', { name });
                    update({ ...account, learners: [...account.learners, l] });
                    choose(l);
                  });
                }}
              >
                <label>
                  新学员昵称
                  <input value={name} maxLength={24} required onChange={(e) => setName(e.target.value)} />
                </label>
                <button disabled={busy} className="action">
                  创建学员
                </button>
              </form>
            </section>
            <section>
              <h2>登录方式</h2>
              <p>邮箱 {account.emails.join('、') || '未绑定'}</p>
              <p>微信 {account.wechat ? '已绑定' : '未绑定'}</p>
              <button onClick={() => setIdentityForm(!identityForm)}>
                {identityForm ? '收起' : '管理登录方式'}
              </button>
              {identityForm &&
                account.wechat &&
                account.emails.length > 0 &&
                ['email', 'wechat'].map((kind) => (
                  <button
                    key={kind}
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        if (!window.confirm('解除此登录方式？')) return;
                        const r = await api<{ account: Account }>('/auth/unlink', { kind });
                        update(r.account);
                      })
                    }
                  >
                    解除{kind === 'email' ? '邮箱' : '微信'}
                  </button>
                ))}
            </section>
          </>
        )}
        {merge.length > 0 ? (
          <section>
            <h2>确认合并账户</h2>
            <p>合并后，这些学员将可用同一组登录方式访问。</p>
            {merge.map((a, i) => (
              <p key={a.id}>
                账户 {i + 1} · {a.learners.map((l) => l.name).join('、') || '暂无学员'}
              </p>
            ))}
            <button
              className="action"
              disabled={busy}
              onClick={() => void run(() => finish(proofs, { merge: mergeToken }))}
            >
              确认合并
            </button>
            <button onClick={reset}>取消</button>
          </section>
        ) : (
          (!account || identityForm) && (
            <section>
              {proofs.length > 0 && (
                <div>
                  <h2>首次验证此登录方式</h2>
                  <p>可以创建账户，也可以继续验证已有的邮箱或微信。</p>
                  <button
                    className="action"
                    disabled={busy}
                    onClick={() => void run(() => finish(proofs, { create: true }))}
                  >
                    创建新账户
                  </button>
                  <button onClick={reset}>重新开始</button>
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(useEmail);
                }}
              >
                <label>
                  邮箱
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    disabled={!!challenge}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                  />
                </label>
                {challenge && (
                  <label>
                    验证码
                    <input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </label>
                )}
                <button className="action" disabled={busy || !methods?.email}>
                  {challenge ? '验证邮箱' : '发送验证码'}
                </button>
                {challenge && (
                  <button
                    type="button"
                    onClick={() => {
                      setChallenge('');
                      setCode('');
                    }}
                  >
                    重新获取或更换邮箱
                  </button>
                )}
              </form>
              <button disabled={busy || !methods?.web} onClick={() => void run(wx)}>
                {account ? '验证或绑定微信' : '微信扫码登录'}
              </button>
              {!account && methods?.mini && !pair && proofs.length <= 1 && (
                <button
                  disabled={busy}
                  onClick={() =>
                    void run(async () => setPair(await api('/auth/pair/start', { proof: proofs[0] })))
                  }
                >
                  通过小程序确认
                </button>
              )}
              {pair && (
                <p role="status">
                  在小程序「我的」输入 <strong>{pair.code}</strong> 并确认。
                  <button
                    onClick={() =>
                      void run(async () => {
                        await api('/auth/pair/cancel', { request: pair.request });
                        setPair(null);
                      })
                    }
                  >
                    取消等待
                  </button>
                </p>
              )}
              {(!methods || (!methods.email && !methods.web && !methods.mini)) && (
                <p role="status">登录服务暂不可用，可返回棋盘继续本机练习。</p>
              )}
            </section>
          )
        )}
        {account && identityForm && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const x = await api<{ website: string; link: boolean }>('/auth/pair/inspect', {
                  code: approval,
                });
                if (window.confirm('将小程序刚验证的微信绑定到当前账户？ ' + x.website)) {
                  await api('/auth/pair/approve', { code: approval });
                  setApproval('');
                  setMessage('已确认，请返回小程序。');
                }
              });
            }}
          >
            <label>
              小程序配对码
              <input
                inputMode="numeric"
                pattern="[0-9]{8}"
                required
                value={approval}
                onChange={(e) => setApproval(e.target.value)}
              />
            </label>
            <button disabled={busy}>确认小程序绑定</button>
          </form>
        )}
        {message && <p role="status">{message}</p>}
        {account && (
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                if (!window.confirm('确认退出账户？请先确认练习已同步，本机未发送的进度将被清除。')) return;
                await api('/auth/logout', {});
                reset();
                update(null);
                close();
              })
            }
          >
            退出账户
          </button>
        )}
      </div>
    </main>
  );
}
