import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const bundle = readFileSync(new URL('../dist/game.js', import.meta.url), 'utf8');
function start(width, height, storage = new Map(), network) {
  const handlers = {},
    texts = [],
    images = [],
    cells = [],
    frames = [],
    prompts = [];
  const c = {
    setTransform() {},
    translate() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    closePath() {},
    stroke() {},
    createLinearGradient() {
      return { addColorStop() {} };
    },
    save() {},
    restore() {},
    beginPath() {},
    rect() {},
    clip() {},
    fill() {},
    arc() {},
    strokeRect() {},
    fillRect(x, y, w, h) {
      if (w === width && h === height) {
        texts.length = images.length = cells.length = 0;
      }
      if (w === h && w >= 16) cells.push({ x, y, w, h });
    },
    measureText(text) {
      return { width: text.length * 12 };
    },
    fillText(label, x, y) {
      texts.push({ label, x, y });
    },
    drawImage(img, x, y, w, h) {
      images.push({ src: img.src, x, y, w, h });
    },
  };
  const wx = {
    createCanvas: () => ({ getContext: () => c }),
    createImage: () => ({
      width: 96,
      height: 96,
      set src(value) {
        this.path = value;
        this.onload?.();
      },
      get src() {
        return this.path;
      },
    }),
    getWindowInfo: () => ({
      windowWidth: width,
      windowHeight: height,
      pixelRatio: 2,
      safeArea: { left: 0, right: width, top: 8, bottom: height - 4 },
    }),
    getMenuButtonBoundingClientRect: () => ({ bottom: 34 }),
    getStorageSync: (k) => storage.get(k),
    setStorageSync: (k, v) => storage.set(k, v),
    removeStorageSync: (k) => storage.delete(k),
    getStorageInfoSync: () => ({ keys: [...storage.keys()] }),
    login: ({ success }) => success({ code: 'verified-code' }),
    request: (opts) => network(opts),
    showModal: (opts) => opts.success({ confirm: true, content: prompts.shift() ?? '' }),
  };
  for (const name of [
    'TouchStart',
    'TouchMove',
    'TouchEnd',
    'TouchCancel',
    'MouseDown',
    'MouseUp',
    'MouseMove',
    'Wheel',
    'KeyDown',
    'WindowResize',
    'Show',
  ])
    wx['on' + name] = (fn) => (handlers[name] ??= []).push(fn);
  function emit(name, e) {
    handlers[name]?.forEach((fn) => fn(e));
  }
  vm.runInNewContext(bundle, {
    wx,
    requestAnimationFrame: (fn) => frames.push(fn),
    setTimeout,
    clearTimeout,
    console,
  });
  async function settle() {
    await new Promise((resolve) => setImmediate(resolve));
    while (frames.length) frames.shift()();
  }
  const event = (x, y) => ({ changedTouches: [{ identifier: 1, clientX: x, clientY: y }] });
  async function tap(x, y) {
    emit('TouchStart', event(x, y));
    emit('TouchEnd', event(x, y));
    await settle();
  }
  function label(s) {
    const el = texts.find((t) => t.label === s);
    assert.ok(el, s + ' missing in ' + texts.map((t) => t.label));
    return el;
  }
  async function click(s) {
    const { x, y } = label(s);
    assert.ok(y > 0 && y < height, s + ' is offscreen');
    await tap(x, y);
  }
  async function cell(n) {
    const r = cells[n];
    assert.ok(r);
    await tap(r.x + r.w / 2, r.y + r.h / 2);
  }
  return { wx, settle, tap, click, label, cell, cells, texts, images, prompts, emit, event };
}
for (const [w, h] of [
  [1440, 900],
  [390, 844],
  [844, 390],
  [320, 568],
]) {
  test('play and restore a legal mate at ' + w + '×' + h, async () => {
    const disk = new Map(),
      g = start(w, h, disk);
    await g.click('一步杀');
    assert.equal(g.cells.length, 64);
    assert.ok(g.cells[0].w >= 20);
    await g.cell(60);
    await g.cell(4);
    g.label('下一关');
    const resumed = start(w, h, disk);
    await resumed.click('一步杀');
    resumed.label('下一关');
    await resumed.click('下一关');
    resumed.label('一步杀 · 第 2 关');
  });
}
test('dragging a landmark pans without entering, tapping opens the chapter', async () => {
  const g = start(390, 844);
  await g.click('成长地图');
  const { x, y } = g.label('新芽草原');
  g.emit('TouchStart', g.event(x, y));
  g.emit('TouchMove', g.event(x - 32, y));
  g.emit('TouchEnd', g.event(x - 32, y));
  await g.settle();
  g.label('成长地图');
  await g.click('新芽草原');
  g.label('安全吃子');
  g.label('安全吃子');
  await g.click('🎒 冒险背包');
  g.label('错题袋是空的');
  g.emit('KeyDown', { key: 'Escape' });
  await g.settle();
  g.label('安全吃子');
});
test('both colours can move on a fixed white-oriented match board', async () => {
  const g = start(390, 844);
  await g.click('同屏双人');
  await g.cell(52);
  await g.cell(36);
  g.label('黑方走棋');
  await g.cell(12);
  await g.cell(28);
  g.label('白方走棋');
});
test('WeChat nickname consent signs in, creates a profile, renames it and keeps its progress', async () => {
  const writes = [];
  const owner = { id: 'owner', learners: [], wechat: true, emails: [] };
  const network = (o) => {
    const path = new URL(o.url).pathname.replace('/api', '');
    const data =
      path === '/me'
        ? { methods: { mini: true }, account: null }
        : path === '/auth/device'
          ? { device: 'a-test-device' }
          : path === '/auth/wechat/mini'
            ? { proof: 'proof' }
            : path === '/auth/finish'
              ? o.data.create
                ? { next: 'done', account: owner, credentials: { access: 'access', refresh: 'refresh' } }
                : { next: 'choose' }
              : (path === '/me/learners/default' || path === '/me/learners/learner/name')
                ? { id: 'learner', name: o.data.name }
                : path.endsWith('/progress') && o.data
                  ? (writes.push(o.data), { version: o.data.version + 1 })
                  : path.endsWith('/progress')
                    ? {
                        'chess.mate-bank.group.3': { value: '"n"', version: 1 },
                        'chess.mate-bank.3n': { value: JSON.stringify({ '1tuWh': { history: ['d8h8', 'h3g2'], done: false } }), version: 1 },
                      }
                    : {};
    o.success({ data, statusCode: 200 });
  };
  const g = start(390, 844, new Map(), network);
  let tapProfile, destroyed = false;
  g.wx.createUserInfoButton = options => {
    assert.equal(options.withCredentials, false);
    return { onTap: fn => { tapProfile = fn; }, destroy: () => { destroyed = true; } };
  };
  await g.click('我的账户');
  g.label('微信登录并使用微信昵称');
  tapProfile({ errMsg: 'getUserInfo:fail auth deny' });
  await g.settle();
  g.label('使用游戏昵称登录');
  tapProfile({ errMsg: 'getUserInfo:ok', userInfo: { nickName: '微信小骑士' } });
  await g.settle();
  g.label('我的 · 微信小骑士');
  assert.ok(destroyed);
  await g.click('我的 · 微信小骑士');
  g.prompts.push('小骑士');
  await g.click('修改昵称');
  g.label('小骑士');
  g.emit('KeyDown', { key: 'Escape' });
  await g.settle();
  g.label('我的 · 小骑士');
  await g.click('一步杀');
  await g.cell(60);
  await g.cell(4);
  assert.ok(JSON.parse(writes.find((w) => w.slot === 'chess.mate-in-one.v1').value).solutions['back-rank']);
  g.emit('KeyDown', { key: 'Escape' });
  await g.settle();
  await g.click('三步杀');
  g.label('执黑 · 剩余 2 手');
  await playMove(g, 'h8h2', true);
  const continued = writes.find(w => w.slot === 'chess.mate-bank.3n');
  assert.deepEqual(JSON.parse(continued.value)['1tuWh'].history, ['d8h8', 'h3g2', 'h8h2', 'g2g1']);
  assert.equal(continued.version, 1);

});
test('the game worker evaluates the current board and replies with a playable move', async () => {
  const g = start(390, 844);
  const workerCode = readFileSync(new URL('../dist/workers/search.js', import.meta.url), 'utf8');
  let used = false;
  g.wx.createWorker = () => {
    let receive, reply;
    vm.runInNewContext(workerCode, {
      worker: { onMessage: (f) => (receive = f), postMessage: (data) => reply(data) },
    });
    return {
      onMessage: (f) => (reply = f),
      terminate() {},
      postMessage: (data) => {
        used = true;
        receive(data);
      },
    };
  };
  await g.click('人机对局');
  await g.cell(52);
  await g.cell(36);
  await new Promise((r) => setTimeout(r, 175));
  await g.settle();
  assert.ok(used);
  g.label('白方走棋');
});

test('lobby actions fit the safe area, resume the last course, and keep the world map accessible', async () => {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1440, 900],
  ]) {
    const g = start(width, height);
    for (const name of [
      '我的账户',
      '成长地图',
      '开始冒险',
      '一步杀',
      '二步杀',
      '开局训练',
      '人机对局',
      '同屏双人',
    ]) {
      const { x, y } = g.label(name);
      assert.ok(x >= 0 && x < width && y >= 34 && y < height - 4, name + ' is outside the safe area');
    }
    await g.click('开始冒险');
    g.label('安全吃子');
    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    g.label('新芽草原');
    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    await g.click('成长地图');
    g.label('新芽草原');
    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    await g.click('一步杀');
    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    await g.click('继续一步杀');
    g.label('一步杀 · 第 1 关');
    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    g.emit('KeyDown', { key: 'Tab' });
    g.emit('KeyDown', { key: 'Enter' });
    await g.settle();
    g.label('新芽草原');
  }
});

test('opening story, demonstration and independent play share one saved course', async () => {
  const disk = new Map(),
    g = start(390, 844, disk);
  await g.click('开局训练');
  g.label('斜线上的萤火灯');
  await g.click('读故事');
  g.label('故事里的任务');
  await g.tap(34, 30);
  g.label('看小马示范');
  await g.click('看小马示范');
  await g.cell(52);
  await g.cell(36);
  assert.ok(!disk.has('chess.guest.chess.italian.v1'));
  await new Promise((resolve) => setTimeout(resolve, 940));
  await g.settle();
  for (const [from, to] of [
    [52, 36],
    [62, 45],
    [61, 34],
  ]) {
    await g.cell(from);
    await g.cell(to);
  }
  g.label('这一章完成啦！');
  await g.click('独立挑战');
  g.label('轮到你带路');
  assert.ok(!g.texts.some((t) => t.label === '看小马示范'));
  await g.click('换一本开局');
  g.label('开局故事书');
  await g.click('西班牙开局 · 0/3 步');
  g.label('谁守着栗子桥？');
});

test('coordinate rails stay outside the hit grid, centred in both perspectives', async () => {
  const g = start(390, 844);
  await g.click('一步杀');
  function rails(files, ranks) {
    for (let n = 0; n < 8; n++) {
      const file = g.label(files[n]),
        bottom = g.cells[n + 56],
        left = g.cells[n * 8];
      assert.equal(file.x, bottom.x + bottom.w / 2);
      assert.ok(file.y > bottom.y + bottom.h);
      assert.ok(g.texts.some((t) => t.label === ranks[n] && t.x < left.x && t.y === left.y + left.h / 2));
    }
  }
  rails('ABCDEFGH', '87654321');
  await g.cell(60);
  await g.cell(4);
  await g.click('下一关');
  await g.cell(36);
  await g.cell(63);
  await g.click('下一关');
  rails('HGFEDCBA', '12345678');
  await g.click('底线将杀');
  g.label('点亮了一颗星！');
  await g.click('下一关');
  g.label('一步杀 · 第 2 关');
});

test('rank practice records an actual mistake and its correction in the adventure bag', async () => {
  const disk = new Map(),
    g = start(390, 844, disk);
  const back = async () => {
    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
  };
  await g.click('分级训练');
  for (const rank of ['新手', '初级', '中级', '高级', '大师研习']) g.label(rank);
  await g.click('新手');
  await g.click('车走直线');
  await g.cell(48);
  await g.cell(40);
  const record = () => JSON.parse(disk.get('chess.guest.chess.ranked-camp.v1'));
  assert.deepEqual(record().mistakes, ['basics/rook-road']);
  await back();
  await back();
  await back();
  await g.click('成长地图');
  await g.click('🎒 冒险背包');
  await g.click('重练此题');
  await g.cell(48);
  await g.cell(24);
  await g.click('收好错题');
  assert.deepEqual(record().cleared, ['basics/rook-road']);
  assert.deepEqual(record().mistakes, []);
  g.label('错题袋是空的');
  await g.click('成绩');
  g.label('第一枚星章等着你');
  await g.click('挑战城堡');
  g.label('城堡验收');
});

async function playMove(game, uci, black = false) {
  for (const square of [uci.slice(0, 2), uci.slice(2)]) {
    const n = (8 - Number(square[1])) * 8 + square.charCodeAt(0) - 97;
    await game.cell(black ? 63 - n : n);
  }
}

test('searches the ECO catalogue and persists guided and independent opening rounds in the shared slots', async () => {
  const disk = new Map();
  const g = start(390, 844, disk);
  await g.click('开局训练');
  await g.click('完整开局目录');
  g.prompts.push('A00 Amar Opening');
  await g.click('搜索开局');
  await g.click('A00 · 阿马尔开局 · Amar Opening');
  await playMove(g, 'g1h3');
  g.label('跟练完成');
  await g.click('独立挑战');
  const resumed = start(390, 844, disk);
  await resumed.click('继续开局目录');
  resumed.label('独立挑战');
  await playMove(resumed, 'g1h3');
  resumed.label('开局成功');
  const progress = JSON.parse(disk.get('chess.guest.chess.opening-book.courses'));
  assert.deepEqual(progress['11b2d1f4d723/white'], { phase: 'challenge', step: 1, mastered: true });
  await resumed.click('开局目录');
  resumed.prompts.push('B90 纳道尔夫');
  await resumed.click('搜索开局');
  assert.ok(resumed.texts.some(t => t.label.includes('西西里防御')));
  assert.ok(!resumed.texts.some(t => t.label.includes('阿马尔开局')));
});

test('restores a three-move puzzle and accepts an alternate knight finish, then picks another puzzle', async () => {
  const disk = new Map();
  const g = start(390, 844, disk);
  await g.click('三步杀');
  await g.click('更换题组');
  for (const piece of ['车', '马', '象', '后', '兵']) g.label(piece + '将死');
  await g.click('马将死');
  await playMove(g, 'd8h8', true);
  const resumed = start(390, 844, disk);
  await resumed.click('继续三步杀');
  resumed.label('执黑 · 剩余 2 手');
  await playMove(resumed, 'h8h2', true);
  await playMove(resumed, 'd4f3', true);
  resumed.label('将死，本题通过');
  assert.deepEqual(JSON.parse(disk.get('chess.guest.chess.mate-bank.3n'))['1tuWh'], {
    history: ['d8h8', 'h3g2', 'h8h2', 'g2g1', 'd4f3'], done: true,
  });
  await resumed.click('重练本题');
  resumed.label('第 1 题 · 本组 1/100');
  await resumed.click('选题');
  await resumed.click('下一页');
  const ninth = resumed.texts.find(t => t.label.startsWith('第 9 题 · '));
  await resumed.click(ninth.label);
  resumed.label('第 9 题 · 本组 1/100');
});

test('all mate depths expose the five piece groups and preserve original challenges', async () => {
  for (const size of [[1440,900],[390,844],[844,390],[320,568]]) {
    const g = start(...size);
    for (const depth of ['一步杀', '二步杀', '三步杀']) {
      await g.click(depth);
      await g.click(depth === '三步杀' ? '更换题组' : '分类题库');
      await g.click('兵将死');
      assert.equal(g.cells.length, 64);
      assert.ok(g.cells[0].w >= 20);
      g.label('兵 · ' + depth);
      g.emit('KeyDown', {key: 'Escape'});
      await g.settle();
    }
  }
});

test('an existing WeChat session opens its empty passport automatically and keeps a renamed profile on return', async () => {
  const disk = new Map([['https://chess.couplelabs.cn/api:chess.session', { access: 'access', refresh: 'refresh' }]]);
  const profiles = [];
  let created = 0;
  function network(o) {
    const path = new URL(o.url).pathname.replace('/api', '');
    let data = {};
    if (path === '/auth/device') data = { device: 'existing-device' };
    if (path === '/me') data = { account: { id: 'existing', wechat: true, emails: [], learners: [...profiles] } };
    if (path === '/me/learners/default') {
      created++;
      data = { id: 'original', name: o.data.name };
      profiles.push(data);
    }
    o.success({ data, statusCode: 200 });
  }
  let g = start(390, 844, disk, network);
  await g.settle();
  g.label('我的 · 微信棋手');
  profiles[0].name = '自己的昵称';
  g = start(390, 844, disk, network);
  await g.settle();
  g.label('我的 · 自己的昵称');
  assert.equal(created, 1);
  assert.equal(disk.get('game.last.existing'), 'original');
});

test('the native WeChat consent button stays in the safe area and is removed when leaving', async () => {
  for (const [w,h] of [[320,568],[390,844],[844,390],[1440,900]]) {
    const g = start(w,h);
    let style, removed = false;
    g.wx.createUserInfoButton = options => {
      style = options.style;
      return { onTap() {}, destroy() { removed = true; } };
    };
    await g.click('我的账户');
    assert.ok(style && style.left >= 0 && style.top >= 34 && style.left + style.width <= w && style.top + style.height <= h - 4);
    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    assert.equal(removed, true);
  }
});

test('云端棋手可在今日题单里完成一步杀，再次打开显示已完成', async () => {
  const disk = new Map([['https://chess.couplelabs.cn/api:chess.session',{access:'access',refresh:'refresh'}]]);
  const attempts = [];
  const g = start(390,844,disk,o => {
    const path = new URL(o.url).pathname;
    let data = {};
    if (path.endsWith('/auth/device')) data = {device:'test-device'};
    if (path.endsWith('/me')) data = {account:{id:'a',learners:[{id:'p',name:'棋手'}]}};
    if (path.endsWith('/daily-plan')) {
      assert.ok(o.data.candidates.includes('mate/back-rank'));
      data = { day:'2026-12-05', attempts:attempts.length, distinct:attempts.length, firstCorrect:attempts.length,
        completed:attempts.map(a => a.task), skills:[], tasks:['mate/back-rank','academy/meadow/safe-capture','mate/smothered'],source:'rules' };
    }
    if (path.endsWith('/practice-events')) attempts.push(o.data);
    o.success({statusCode:200,data});
  });
  await g.settle();
  await g.click('我的 · 棋手');
  await g.click('今日练习');
  await g.click('开始 · 底线将杀');
  await g.cell(60);
  await g.cell(4);
  await g.click('完成练习');
  g.label('✓ 复习 · 底线将杀');
  assert.equal(attempts.length,1);
  assert.equal(attempts[0].correct,true);
});
