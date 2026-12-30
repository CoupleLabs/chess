import { SkyBackground, Guide, Badge, Strip, DeviceSettings, NavSymbol } from './Sky';
import { useEffect, useState, useSyncExternalStore } from 'react';
import Taro from '@tarojs/taro';
import { Button, Text, View } from '@tarojs/components';
import { type Account, type Learner, type Snapshot } from '../../../../src/account/contracts';
import { ProgressStore } from '../../../../src/account/progress';
import { request } from '../../api';
import { Academy } from './Academy';
import { Openings, Tactics } from './Courses';

const modules = { academy: '成长路线', openings: '开局训练', mate: '一步杀', mateInTwo: '二步杀' };
type Module = keyof typeof modules;
const deviceStorage = {
  getItem: (k: string) => Taro.getStorageSync(k) || null,
  setItem: (k: string, v: string) => Taro.setStorageSync(k, v),
  removeItem: (k: string) => Taro.removeStorageSync(k),
};
function Lessons({
  store,
  reload,
  learnerId,
}: {
  store: ProgressStore;
  reload: () => void;
  learnerId: string;
}) {
  const slot = 'chess.study-section';
  const saved = store.getItem(slot) as Module;
  const [module, setModule] = useState<Module>(Object.hasOwn(modules, saved) ? saved : 'academy');
  const [hub, showHub] = useState(true);
  const keys = Object.keys(modules) as Module[];
  function open(key: Module) {
    store.setItem(slot, key);
    setModule(key);
    showHub(false);
  }
  useSyncExternalStore(store.subscribe, store.currentRevision);
  useEffect(() => {
    store.start();
    return () => store.stop();
  }, [store]);
  return (
    <>
      {hub ? (
        <>
          <Guide text={'上次学习 · ' + modules[module]} />
          <View className="hub">
            {keys.map((key, i) => (
              <Button key={key} onClick={() => open(key)}>
                <Badge icon={[0, 4, 1, 10][i]} />
                {modules[key]}
              </Button>
            ))}
          </View>
          <Button className="primary" onClick={() => open(module)}>
            继续学习 →
          </Button>
        </>
      ) : (
        <>
          <View className="section-top">
            <Button onClick={() => showHub(true)} ariaLabel="返回课程">
              <NavSymbol back />
            </Button>
            <Strip items={Object.values(modules)} active={keys.indexOf(module)} choose={(i) => open(keys[i])} />
          </View>
          {module === 'academy' ? (
            <Academy storage={store} />
          ) : module === 'openings' ? (
            <Openings storage={store} />
          ) : (
            <Tactics key={module} two={module === 'mateInTwo'} storage={store} />
          )}
        </>
      )}
      {!!store.status && <Text>{store.status}</Text>}
      {store.status && store.status !== '正在保存…' && (
        <Button onClick={() => void store.flush()}>重试同步</Button>
      )}
      {store.conflict && (
        <Button
          onClick={() => void store.recover((body) => request('/me/learners/' + learnerId + '/recover', body))}
        >
          另存为学员副本
        </Button>
      )}
      {store.conflict && (
        <Button
          onClick={async () => {
            if ((await Taro.showModal({ title: '载入云端进度', content: '放弃本端未同步的修改？' })).confirm) {
              store.discard();
              reload();
            }
          }}
        >
          载入云端
        </Button>
      )}
    </>
  );
}
export function Study({ account, learner, back }: { account: Account; learner: Learner; back: () => void }) {
  const [store, setStore] = useState<ProgressStore | null>(null),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    const path = '/me/learners/' + learner.id + '/progress',
      journal = 'chess.pending.' + account.id + '.' + learner.id;
    request<Snapshot>(path)
      .then((snapshot) => {
        if (active)
          setStore(
            new ProgressStore(
              snapshot,
              journal,
              (w) => request(path, w),
              deviceStorage,
              () => 'mini-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
            ),
          );
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [account.id, learner.id, reload]);
  return (
    <View className="sheet">
      <SkyBackground />
      <View className="bar">
        <Button className="account-link" onClick={back}>
          我的 · {learner.name}
        </Button>
        <DeviceSettings />
      </View>
      {store ? (
        <Lessons
          learnerId={learner.id}
          store={store}
          reload={() => {
            setStore(null);
            setReload((v) => v + 1);
          }}
        />
      ) : (
        <Text>{error || '正在载入学员进度…'}</Text>
      )}
      {error && (
        <Button
          onClick={() => {
            setError('');
            setReload((v) => v + 1);
          }}
        >
          重新载入
        </Button>
      )}
    </View>
  );
}
