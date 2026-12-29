import { SkyBackground,Guide } from './Sky';
import { useEffect, useRef, useState } from 'react';
import Taro from '@tarojs/taro';
import { Button, Input, Text, View } from '@tarojs/components';
import type { Account, Finish, Learner } from '../../../../src/account/contracts';
import { request, credentials, saveSession } from '../../api';
import { Study } from './Study';

export default function Home() {
  const [account, setAccount] = useState<Account | null>(null),
    [learner, choose] = useState<Learner | null>(null);
  const [name, setName] = useState(''),
    [email, setEmail] = useState(''),
    [code, setCode] = useState(''),
    [challenge, setChallenge] = useState('');
  const [proofs, setProofs] = useState<string[]>([]),
    [merge, setMerge] = useState<Account[]>([]);
  const [mergeToken, setMergeToken] = useState('');
  const [pair, setPair] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const [pairing, setPairing] = useState<{ request: string; code: string } | null>(null);
  const lock = useRef(false);
  function enter(a: Account | null) {
    setAccount(a);
    if (a?.learners.length === 1) choose(a.learners[0]);
  }
  useEffect(() => {
    request<{ account: Account | null }>('/me')
      .then((r) => enter(r.account))
      .catch((e) => setMessage(e.message || '无法连接账户服务。'));
  }, []);
  const intent = { intent: account ? 'link' : 'login', account: account?.id };
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      await fn();
    } catch (e) {
      setMessage((e as Error).message || '操作失败，请重试。');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function reset() {
    if (pairing) void request('/auth/pair/cancel', { request: pairing.request }).catch(() => {});
    setPairing(null);
    setMerge([]);
    setProofs([]);
    setChallenge('');
    setCode('');
  }
  async function finish(list: string[], extra: object = {}) {
    const r = await request<Finish>('/auth/finish', { proofs: list, ...extra });
    if (r.next === 'relogin') {
      saveSession();
      reset();
      setAccount(null);
      setMessage('账户已合并，请重新登录。');
      return;
    }
    if (r.next === 'done' && r.account) {
      if (r.credentials) saveSession(r.credentials);
      reset();
      enter(r.account);
    } else {
      setProofs(list);
      setMerge(r.accounts ?? []);
      setMergeToken(r.mergeToken ?? '');
      setChallenge('');
      setCode('');
    }
  }
  async function wxLogin() {
    const login = await Taro.login();
    const r = await request<{ proof: string }>('/auth/wechat/mini', { code: login.code, ...intent });
    await finish([...proofs, r.proof]);
  }
  async function mailbox() {
    if (!challenge) {
      const r = await request<{ challenge: string }>('/auth/email/challenges', { email, ...intent });
      setChallenge(r.challenge);
      setMessage('请查收邮箱验证码。');
    } else {
      const r = await request<{ proof: string }>('/auth/email/verify', { challenge, code });
      await finish([...proofs, r.proof]);
    }
  }
  async function approve() {
    const info = await request<{ website: string; device: string; link: boolean }>('/auth/pair/inspect', {
      code: pair,
    });
    const confirmation = await Taro.showModal({
      title: info.link ? '绑定网页登录方式？' : '允许此设备登录？',
      content: info.website + '\n' + info.device + '\n请确认是你正在使用的浏览器。',
    });
    if (confirmation.confirm) {
      await request('/auth/pair/approve', { code: pair });
      setPair('');
      setMessage('已确认，请返回网页。');
    }
  }
  if (account && learner)
    return (
      <Study
        key={learner.id}
        account={account}
        learner={learner}
        back={() => {
          choose(null);
          void request<{ account: Account | null }>('/me')
            .then((r) => setAccount(r.account))
            .catch((e) => {
              if (!credentials()) setAccount(null);
              setMessage(e.message || '无法连接账户服务。');
            });
        }}
      />
    );
  return (
    <View className="sheet account">
      <SkyBackground/>
      <Guide text={account?'我的棋手证':'登录后，换设备也可以继续练习。'}/>
      <Text className="title">{account ? '我的账户' : '登录棋境冒险'}</Text>
      {merge.length > 0 ? (
        <>
          <Text>两边都已有账户，确认后保留下列全部学员。</Text>
          {merge.map((a, i) => (
            <Text key={a.id}>
              账户 {i + 1} · {a.learners.map((l) => l.name).join('、') || '暂无学员'}
            </Text>
          ))}
          <Button disabled={busy} onClick={() => void run(() => finish(proofs, { merge: mergeToken }))}>
            确认合并
          </Button>
          <Button onClick={reset}>取消</Button>
        </>
      ) : (
        <>
          {account && (
            <>
              <Text className="heading">学员</Text>
              {account.learners.map((l) => (
                <Button key={l.id} onClick={() => choose(l)}>
                  {l.name} →
                </Button>
              ))}
              <Input
                placeholder="新学员昵称"
                maxlength={24}
                value={name}
                onInput={(e) => setName(e.detail.value)}
              />
              <Button
                disabled={busy || !name.trim()}
                onClick={() =>
                  void run(async () => {
                    const l = await request<Learner>('/me/learners', { name });
                    setAccount({ ...account, learners: [...account.learners, l] });
                    choose(l);
                    setName('');
                  })
                }
              >
                创建学员
              </Button>
              <Text className="heading">登录方式</Text>
              <Text>
                {account.emails.join('、') || '邮箱未绑定'} · 微信{account.wechat ? '已绑定' : '未绑定'}
              </Text>
            </>
          )}
          <Button className="primary" disabled={busy} onClick={() => void run(wxLogin)}>
            {account ? '验证或绑定微信' : '微信登录'}
          </Button>
          {proofs.length > 0 && (
            <>
              <Text>首次验证此登录方式。可关联已有邮箱，或创建新账户。</Text>
              <Button
                disabled={busy || !!pairing}
                onClick={() =>
                  void run(async () => setPairing(await request('/auth/pair/start', { proof: proofs[0] })))
                }
              >
                关联已有网页账户
              </Button>
              {pairing && (
                <>
                  <Text>在已登录网页的「管理登录方式」输入 {pairing.code} 并确认。</Text>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        const r = await request<Finish>('/auth/pair/poll', { request: pairing.request });
                        if (r.account && r.credentials) {
                          saveSession(r.credentials);
                          reset();
                          enter(r.account);
                        } else setMessage('等待网页确认。');
                      })
                    }
                  >
                    已确认，继续登录
                  </Button>
                </>
              )}
              <Button
                disabled={busy || !!pairing}
                onClick={() => void run(() => finish(proofs, { create: true }))}
              >
                创建新账户
              </Button>
              <Button onClick={reset}>重新开始</Button>
            </>
          )}
          {(account || proofs.length > 0) && (
            <>
              <Input
                placeholder="邮箱地址"
                value={email}
                disabled={!!challenge}
                onInput={(e) => setEmail(e.detail.value)}
              />
              {challenge && (
                <Input
                  type="number"
                  maxlength={6}
                  placeholder="六位验证码"
                  value={code}
                  onInput={(e) => setCode(e.detail.value)}
                />
              )}
              <Button disabled={busy} onClick={() => void run(mailbox)}>
                {challenge ? '验证并关联邮箱' : '发送邮箱验证码'}
              </Button>
              {challenge && (
                <Button
                  onClick={() => {
                    setChallenge('');
                    setCode('');
                  }}
                >
                  重新获取
                </Button>
              )}
            </>
          )}
          {account && (
            <>
              {account.wechat &&
                account.emails.length > 0 &&
                ['email', 'wechat'].map((kind) => (
                  <Button
                    key={kind}
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        const label = kind === 'email' ? '邮箱' : '微信';
                        if (
                          (
                            await Taro.showModal({
                              title: '解除' + label + '绑定',
                              content: '今后请使用另一种方式登录。',
                            })
                          ).confirm
                        ) {
                          const r = await request<{ account: Account }>('/auth/unlink', { kind });
                          setAccount(r.account);
                        }
                      })
                    }
                  >
                    解除{kind === 'email' ? '邮箱' : '微信'}绑定
                  </Button>
                ))}
              <Text className="heading">确认网页登录</Text>
              <Input
                type="number"
                maxlength={8}
                placeholder="网页上的八位配对码"
                value={pair}
                onInput={(e) => setPair(e.detail.value)}
              />
              <Button disabled={busy || pair.length !== 8} onClick={() => void run(approve)}>
                查看登录请求
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    if (!(await Taro.showModal({title:'退出账户？',content:'请先确认练习进度已同步。退出后将清理本机待发记录。'})).confirm) return;
                    await request('/auth/logout', { refresh: credentials()?.refresh });
                    saveSession();
                    for (const k of Taro.getStorageInfoSync().keys)
                      if (k.startsWith('chess.pending.' + account.id + '.')) Taro.removeStorageSync(k);
                    setAccount(null);
                    setEmail('');
                    setPair('');
                    reset();
                  })
                }
              >
                退出账户
              </Button>
            </>
          )}
        </>
      )}
      {!!message && <Text>{message}</Text>}
    </View>
  );
}
