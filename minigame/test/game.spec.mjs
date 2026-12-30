import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const bundle = readFileSync(new URL('../dist/game.js', import.meta.url), 'utf8');
test('the Android WeChat startup bundle contains no Unicode property escapes', () => {
  assert.doesNotMatch(bundle, /\\[pP]\{/);
});

function start(width, height, storage = new Map(), network) {
  const handlers = {},
    texts = [],
    images = [],
    cells = [],
    highlights = [],
    frames = [],
    sounds = [],
    prompts = [],
    feedback = [];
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
    strokeRect(x, y, w) {
      if (this.strokeStyle === '#a66320') highlights.push({ x, y, w });
    },
    fillRect(x, y, w, h) {
      if (w === width && h === height) {
        texts.length = images.length = cells.length = highlights.length = 0;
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
    createInnerAudioContext: () => ({
      stop() {},
      play() { sounds.push(this.src); },
    }),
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
    showToast: ({ title }) => feedback.push(title),
    showLoading: ({ title }) => feedback.push(title),
    hideLoading: () => feedback.push('hide'),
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
    'NeedPrivacyAuthorization',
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
  return { wx, settle, tap, click, label, cell, cells, highlights, texts, images, sounds, prompts, feedback, emit, event };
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
    await g.click('训练');
    await g.click('一步杀');
    assert.equal(g.cells.length, 64);
    for (const cell of g.cells) {
      assert.ok(cell.w >= 20 && cell.x >= 0 && cell.x + cell.w <= w);
      assert.ok(cell.y >= 49 && cell.y + cell.h <= h - 4);
    }
    for (const key of ['Tab', 'ArrowLeft', 'Enter']) {
      g.emit('KeyDown', { key });
      await g.settle();
    }
    assert.equal(g.highlights.length, 0);
    await g.click('提示棋子');
    const from = g.cells[60];
    assert.deepEqual(g.highlights, [{ x: from.x + 3, y: from.y + 3, w: from.w - 6 }]);
    await g.cell(60);
    assert.equal(g.highlights.length, 0, 'candidate cue does not reveal the destination');
    await g.cell(4);
    g.label('下一关');
    const resumed = start(w, h, disk);
    await resumed.click('训练');
    await resumed.click('一步杀');
    resumed.label('下一关');
    await resumed.click('下一关');
    resumed.label('一步杀 · 第 2 关');
  });
}
test('dragging a landmark pans without entering, tapping opens the chapter', async () => {
  const g = start(390, 844);
  await g.click('地图');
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
  await g.click('对弈');
  await g.click('同屏双人');
  await g.cell(52);
  await g.cell(36);
  g.label('黑方走棋');
  await g.cell(12);
  await g.cell(28);
  g.label('白方走棋');
});
test('plays one packaged cue per move, capture, illegal attempt and checkmate', async () => {
  const g = start(390, 844);
  await g.click('对弈');
  await g.click('同屏双人');
  await g.cell(52);
  assert.deepEqual(g.sounds, []);
  await g.cell(28); // e2–e5 is illegal
  await g.cell(36); // e2–e4, using the same selection
  await playMove(g, 'd7d5');
  await playMove(g, 'e4d5');
  const file = cue => 'sounds/' + cue + '.mp3';
  assert.deepEqual(g.sounds, ['invalid', 'move', 'move', 'capture'].map(file));

  const mate = start(390, 844);
  await mate.click('对弈');
  await mate.click('同屏双人');
  for (const move of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) await playMove(mate, move);
  mate.label('黑方胜');
  await mate.cell(60);
  assert.deepEqual(mate.sounds, ['move', 'move', 'move', 'finish'].map(file));

  const lesson = start(390, 844);
  await lesson.click('训练');
  await lesson.click('一步杀');
  await playMove(lesson, 'e1e2');
  await playMove(lesson, 'e1e8');
  lesson.label('下一关');
  assert.deepEqual(lesson.sounds, ['invalid', 'finish'].map(file));
  for (const sound of new Set([...g.sounds, ...mate.sounds]))
    assert.ok(readFileSync(new URL('../dist/' + sound, import.meta.url)).length > 0);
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
  let tapProfile, native, destroyed = false;
  g.wx.createUserInfoButton = options => {
    native = options;
    assert.equal(options.withCredentials, false);
    return { onTap: fn => { tapProfile = fn; }, destroy: () => { destroyed = true; } };
  };
  await g.click('我的');
  assert.equal(native.text, '微信登录');
  tapProfile({ errMsg: 'getUserInfo:fail auth deny' });
  await g.settle();
  g.label('继续登录');
  await g.click('暂不登录');
  await g.click('我的');
  destroyed = false;
  // Some WeChat clients deliver the canvas touch and native tap in the same tick.
  const { left, top, width, height } = native.style;
  const touch = g.event(left + width / 2, top + height / 2);
  g.emit('TouchStart', touch);
  g.emit('TouchEnd', touch);
  tapProfile({ errMsg: 'getUserInfo:ok', userInfo: { nickName: '微信小骑士' } });
  tapProfile({ errMsg: 'getUserInfo:ok', userInfo: { nickName: '重复点击' } });
  await g.settle();
  assert.deepEqual(g.feedback, ['微信登录中…', 'hide', '登录成功 · 微信小骑士']);
  g.label('微信小骑士');
  assert.ok(destroyed);
  g.label('设置');
  g.prompts.push('小骑士');
  await g.click('修改昵称');
  g.label('小骑士');
  g.emit('KeyDown', { key: 'Escape' });
  await g.settle();
  g.label('我的 · 小骑士');
  await g.click('训练');
  await g.click('一步杀');
  await g.cell(60);
  await g.cell(4);
  assert.ok(JSON.parse(writes.find((w) => w.slot === 'chess.mate-in-one.v1').value).solutions['back-rank']);
  g.emit('KeyDown', { key: 'Escape' });
  await g.settle();
  await g.click('训练');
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
  await g.click('对弈');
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
    for (const [target,names] of [
      [null,['我的','地图','开始冒险','训练','对弈']],
      ['训练',['新手入门','分级训练','一步杀','二步杀','三步杀','开局训练']],
      ['对弈',['人机对局','同屏双人']],
    ]){
      if(target)await g.click(target)
      for(const name of names){
        const {x,y}=g.label(name)
        assert.ok(x>=0&&x<width&&y>=34&&y<height-4,name+' is outside the safe area')
      }
    }
    await g.click('地图')
    await g.click('开始冒险');
    g.label('安全吃子');
    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    g.label('新芽草原');
    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    await g.click('地图');
    g.label('新芽草原');
    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    await g.click('训练');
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
    g.label('登录棋境冒险');
    await escape(g);
    g.label('继续一步杀');
    g.label('新芽草原');
  }
});

test('opening story, demonstration and independent play share one saved course', async () => {
  const disk = new Map(),
    g = start(390, 844, disk);
  await g.click('训练');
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
  await g.click('训练');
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
  await g.click('1');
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
  await g.click('训练');
  await g.click('分级训练');
  for (const rank of ['新手', '初级', '中级', '高级', '大师研习']) g.label(rank);
  await g.click('新手');
  await g.click('十二级');
  await g.click('开始闯关');
  await g.cell(48);
  await g.cell(40);
  const record = () => JSON.parse(disk.get('chess.guest.chess.ranked-camp.v1'));
  assert.deepEqual(record().mistakes, ['basics/rook-road']);
  await back();
  await back();
  await back();
  await back();
  await g.click('地图');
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

const campSlot = 'chess.guest.chess.ranked-camp.v1';

for (const [w, h] of [[1440, 900], [390, 844], [844, 390], [320, 568]]) {
  test('rank guide and an interactive grade fit at ' + w + '×' + h, async () => {
    const g = start(w, h);
    const key = async (key) => {
      g.emit('KeyDown', { key });
      await g.settle();
    };
    await g.click('训练');
    await g.click('分级训练');
    g.label('12 级 · 126 关');
    await key('Tab'); // Fixed back control.
    await key('Tab'); // Guide shortcut.
    await key('Enter');
    g.label('新手 · 1 / 5');
    await key('Escape');
    await g.click('初级');
    await g.click('十级');
    await g.click('开始闯关');
    assert.equal(g.cells.length, 64);
    for (const square of g.cells) {
      assert.ok(square.w >= 20 && square.x >= 0 && square.x + square.w <= w);
      assert.ok(square.y >= 49 && square.y + square.h <= h - 4);
    }
    const first = g.cells[0], edge = first.w * 8;
    if (w < h) {
      assert.equal(first.x + edge / 2, w / 2);
      assert.ok(Math.abs(first.y + edge / 2 - h / 2) <= 45, 'board stays near the portrait viewport center');
    } else {
      assert.ok(edge >= (h > 650 ? 640 : 208), 'board uses the available landscape height');
    }
    await playMove(g, 'c1a3');
    await g.click('下一关');
    g.label('马将军怎么办');
    await key('Escape');
    g.label('应将与安全吃子');
  });
}

test('the initial checkpoint unlocks after practice, resumes from storage and opens the next grade', async () => {
  const disk = new Map();
  const g = start(390, 844, disk);
  await g.click('训练');
  await g.click('分级训练');
  await g.click('初级');
  await g.click('十级');
  g.emit('Wheel', { x: 180, y: 500, deltaY: 1300 });
  await g.settle();
  await g.click('找到安全逃格');
  assert.equal(g.cells.length, 0, 'checkpoint is still locked');
  g.emit('Wheel', { x: 180, y: 500, deltaY: -1300 });
  await g.settle();
  await g.click('开始闯关');
  await playMove(g, 'c1a3');
  await g.click('下一关');
  await g.click('安全地移王');
  await g.click('下一关');
  await g.click('通常亏子');
  await g.click('下一关');
  await playMove(g, 'a2g2');
  await g.click('下一关');
  await playMove(g, 'g3e1');
  await g.click('下一关');
  await playMove(g, 'e2g2');
  await g.click('下一关');
  await g.click('用马换后的你');
  await g.click('下一关');
  await g.click('王的合法移动，包括王自己吃子');
  await g.click('开始验收');
  const resumed = start(390, 844, disk);
  await resumed.click('继续分级训练');
  resumed.label('十级 · 验收 · 第 1 题');
  await playMove(resumed, 'h1g1');
  await resumed.click('下一题验收');
  resumed.label('十级 · 验收 · 第 2 题');
  await playMove(resumed, 'g1h1');
  await resumed.click('查看通关结果');
  resumed.label('十级通关');
  await resumed.click('挑战九级');
  resumed.label('开局三件事');
  assert.equal(JSON.parse(disk.get(campSlot)).current, '九级');
});

test('advanced pawn breakthrough plays the response and only clears after the continuation', async () => {
  const disk = new Map([[campSlot, JSON.stringify({
    current: '三级', cleared: [
      'chain-base', 'outside-passer', 'race', 'opposite-capture', 'press-base', 'make-passer', 'check-declining',
    ].map(id => 'endings/' + id), mistakes: [],
  })], ['chess.guest.chess.study-section', 'camp']]);
  const g = start(390, 844, disk);
  await g.click('继续分级训练');
  g.label('走出三兵突破');
  await playMove(g, 'b5b6');
  g.label('对手已应手 · 第 2 手');
  const book = () => JSON.parse(disk.get(campSlot));
  assert.ok(!book().cleared.includes('endings/breakthrough'));
  await playMove(g, 'a5a6');
  assert.deepEqual(book().mistakes, ['endings/breakthrough']);
  await playMove(g, 'c5c6');
  assert.ok(book().cleared.includes('endings/breakthrough'));
  assert.deepEqual(book().mistakes, []);
  await g.click('开始验收');
  g.label('升变抢到先手');
});

test('master finale requires all three moves and clears a failed attempt after correction', async () => {
  const drillId = 'analysis/three-ply-mixed';
  const cleared = [
    'check-first', 'find-refutation', 'choose-plan', 'review',
    'intermediate-capture', 'pawn-check', 'reti-race', 'saavedra-promotion',
    'perpetual-checks', 'quiet-mate', 'minor-piece-mate', 'checkpoint-一级',
    'endgame-double-threat', 'three-ply-white', 'three-ply-black',
  ].map(id => 'analysis/' + id);
  const disk = new Map([
    [campSlot, JSON.stringify({ current: '一级', cleared, mistakes: [] })],
    ['chess.guest.chess.study-section', 'camp'],
  ]);
  const g = start(390, 844, disk);
  const book = () => JSON.parse(disk.get(campSlot));
  await g.click('继续分级训练');
  g.label('还需 3 步');
  await playMove(g, 'f5d4', true);
  assert.deepEqual(book().mistakes, [drillId]);
  for (const [move, remaining] of [['f5g3', '还需 2 步'], ['h5h3', '还需 1 步']]) {
    await playMove(g, move, true);
    g.label(remaining);
    assert.ok(!book().cleared.includes(drillId));
  }
  await playMove(g, 'c5f2', true);
  g.label('将死，本题通过');
  assert.ok(book().cleared.includes(drillId));
  assert.deepEqual(book().mistakes, []);
  await g.click('查看通关结果');
  g.label('一级通关');
});

test('searches the ECO catalogue and persists guided and independent opening rounds in the shared slots', async () => {
  const disk = new Map();
  const g = start(390, 844, disk);
  await g.click('训练');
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

test('replaying a solved puzzle preserves the first result recorded on the Web', async () => {
  const first = { transfer: true, result: 'independent' };
  const key = 'chess.guest.chess.mate-bank.1q';
  const disk = new Map([
    ['chess.guest.chess.mate-bank.group.1', '"q"'],
    [key + '.current', '"00eiu"'],
    [key, JSON.stringify({ '00eiu': { history: ['b5f1'], done: true, first } })],
  ]);
  const g = start(390, 844, disk);
  await g.click('训练');
  await g.click('一步杀');
  await g.click('重练本题');
  assert.deepEqual(JSON.parse(disk.get(key))['00eiu'], { history: [], done: true, first });
});

test('restores a three-move puzzle and accepts an alternate knight finish, then picks another puzzle', async () => {
  const disk = new Map();
  const g = start(390, 844, disk);
  await g.click('训练');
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
      await g.click('训练');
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
  assert.deepEqual(g.feedback, ['正在载入棋手证…', 'hide']);
  g.label('我的 · 微信棋手');
  profiles[0].name = '自己的昵称';
  g = start(390, 844, disk, network);
  await g.settle();
  g.label('我的 · 自己的昵称');
  assert.equal(created, 1);
  assert.equal(disk.get('game.last.existing'), 'original');
});

function signInGame(names, { width = 390, height = 844, disk = new Map(), intercept } = {}) {
  const requests = [];
  const account = {
    id: 'owner', wechat: true, emails: [],
    learners: names.map((name, i) => ({ id: 'player-' + i, name })),
  };
  const g = start(width, height, disk, o => {
    const path = new URL(o.url).pathname.replace('/api', '');
    requests.push(path);
    if (intercept?.(path, o, account)) return;
    const responses = {
      '/auth/device': { device: 'test-device' },
      '/me': { methods: { mini: true }, account: null },
      '/auth/wechat/mini': { proof: 'proof' },
      '/auth/finish': { next: 'done', account, credentials: { access: 'access', refresh: 'refresh' } },
      '/me/learners/default': { id: 'player-0', name: o.data?.name },
      '/me/learners/player-0/name': { id: 'player-0', name: o.data?.name },
    };
    o.success({ statusCode: 200, data: responses[path] ?? {} });
  });
  let consent;
  g.wx.createUserInfoButton = () => ({ onTap(fn) { consent = fn; }, destroy() {} });
  return { ...g, disk, requests, consent: nickName => consent({ errMsg: 'getUserInfo:ok', userInfo: { nickName } }) };
}

test('nickname login upgrades only a single default profile, keeping the original learner and progress', async () => {
  for (const names of [['微信棋手'], ['我的名字'], ['微信棋手', '小黑']]) {
    const g = signInGame(names);
    await g.click('我的');
    g.consent('  小马  ');
    await g.settle();
    const upgrade = names.length === 1 && names[0] === '微信棋手';
    g.label(upgrade ? '小马' : names[0]);
    assert.ok(g.requests.includes('/me/learners/player-0/progress'));
    assert.equal(g.requests.includes('/me/learners/player-0/name'), upgrade);
    assert.ok(!g.requests.includes('/me/learners/default'));
  }
});

test('the WeChat privacy prompt reports cancellation and consent without starting login', async () => {
  const g = signInGame([]);
  let sheet;
  g.wx.showActionSheet = options => { sheet = options; };
  await g.click('我的');
  const events = [];
  const report = ({ event }) => events.push(event);
  g.emit('NeedPrivacyAuthorization', report);
  assert.match(sheet.alertText, /昵称/);
  sheet.fail();
  g.emit('NeedPrivacyAuthorization', report);
  sheet.success({ tapIndex: sheet.itemList.indexOf('同意并继续') });
  assert.deepEqual(events, ['exposureAuthorization', 'disagree', 'exposureAuthorization', 'agree']);
  assert.deepEqual(g.requests, []);
  g.consent('小白');
  await g.settle();
  g.label('小白');
});

test('declining nickname access waits for an explicit second tap and opens a clean profile', async () => {
  const g = signInGame([]);
  g.wx.getSetting = () => assert.fail('nickname access was not requested');
  g.wx.getUserInfo = () => assert.fail('nickname access was not requested');
  await g.click('我的');
  g.consent('微信用户');
  await g.settle();
  assert.deepEqual(g.requests, []);
  await g.click('继续登录');
  g.label('微信棋手');
  g.label('我的训练足迹');
  g.label('修改昵称');
  assert.doesNotMatch(g.texts.map(t => t.label).join(''), /邮箱|登录|微信已绑定|使用微信昵称|验证微信|关联已有/);
  await g.click('设置');
  g.label('绑定邮箱');
  g.label('退出登录');
  assert.doesNotMatch(g.texts.map(t => t.label).join(''), /微信已绑定|微信昵称|验证微信|网页登录|棋手账号/);
  await escape(g);
  g.label('微信棋手');
});

test('broken native button falls back to login, handles missing code and reuses granted nickname on retry', async () => {
  const g = signInGame([]);
  g.wx.createUserInfoButton = () => { throw new Error('not supported'); };
  g.wx.getSetting = o => o.success({ authSetting: { 'scope.userInfo': true } });
  g.wx.getUserInfo = o => o.success({ userInfo: { nickName: '小绿' } });
  const login = g.wx.login;
  g.wx.login = o => o.success({});
  await g.click('我的');
  await g.click('微信登录');
  assert.deepEqual(g.feedback, ['微信登录中…', 'hide', '未取得微信登录凭证，请重试。']);
  assert.ok(!g.requests.includes('/auth/wechat/mini'));
  g.wx.login = login;
  await g.click('微信登录');
  g.label('小绿');
});

test('the native WeChat consent button stays in the safe area and is removed when leaving', async () => {
  for (const [w,h] of [[320,568],[390,844],[844,390],[1440,900]]) {
    const g = start(w,h);
    let style, removed = false, shown = false, tap;
    g.wx.createUserInfoButton = options => {
      style = options.style;
      return { onTap(fn) { tap = fn; }, show() { shown = true; }, destroy() { removed = true; } };
    };
    await g.click('我的');
    assert.ok(shown);
    assert.ok(style && style.left >= 0 && style.top >= 34 && style.left + style.width <= w && style.top + style.height <= h - 4);
    for (const key of ['Tab', 'Tab', 'Enter']) {
      g.emit('KeyDown', { key });
      await g.settle();
    }
    g.label('我的');
    assert.equal(removed, true);
    tap({ userInfo: { nickName: '迟到的授权' } });
    await g.settle();
    assert.equal(g.feedback.length, 0);
  }
});

test('游客可直接练习，登录和退出弹窗拦截底层点击，退出可取消且不会唤起输入框', async () => {
  for (const [width, height] of [[320,568],[390,844],[844,390],[1440,900]]) {
    const g = signInGame(['棋士'], { width, height });
    const labels = () => g.texts.map(t => t.label).join('');
    g.wx.showModal = () => assert.fail('退出登录不使用系统输入框');
    await g.click('训练');
    await g.click('一步杀');
    await escape(g);
    const mine = g.label('我的');
    await g.click('我的');
    g.label('登录棋境冒险');
    assert.doesNotMatch(labels(), /邮箱|管理登录方式|关联已有|创建新账户/);
    await g.tap(mine.x, mine.y);
    g.label('登录棋境冒险');
    await escape(g);
    assert.doesNotMatch(labels(), /登录棋境冒险/);
    assert.deepEqual(g.requests, []);
    await g.click('我的');
    g.consent('微信昵称');
    await g.settle();
    g.label('棋士');
    await g.click('设置');
    await g.click('退出登录');
    g.label('退出登录？');
    await g.click('取消');
    assert.ok(!g.requests.includes('/auth/logout'));
    await g.click('退出登录');
    await escape(g);
    assert.ok(!g.requests.includes('/auth/logout'));
    await g.click('退出登录');
    for (const label of ['确认退出', '取消']) {
      const { x, y } = g.label(label);
      assert.ok(x >= 0 && x < width && y >= 52 && y < height - 4);
    }
    const { x, y } = g.label('确认退出');
    for (let i = 0; i < 2; i++) {
      g.emit('TouchStart', g.event(x, y));
      g.emit('TouchEnd', g.event(x, y));
    }
    await g.settle();
    assert.equal(g.requests.filter(p => p === '/auth/logout').length, 1);
    assert.equal(g.feedback.at(-1), '已退出登录');
    assert.ok(![...g.disk.keys()].some(k => k.endsWith('chess.session')));
    g.label('我的');
    assert.doesNotMatch(labels(), /棋士|登录棋境冒险/);
    await g.click('我的');
    g.label('登录棋境冒险');
    await g.click('暂不登录');
    await g.click('训练');
    await g.click('一步杀');
    assert.equal(g.cells.length, 64);
  }
});

test('退出请求仍在等待服务器时重启，不会恢复旧会话', async () => {
  const disk = new Map();
  let revoke;
  const g = signInGame(['小马'], { disk, intercept(path, o) {
    if (path !== '/auth/logout') return;
    revoke = o;
    return true;
  } });
  await g.click('我的');
  g.consent('小马');
  await g.settle();
  await g.click('设置');
  await g.click('退出登录');
  await g.click('确认退出');
  assert.equal(revoke.header.Authorization, 'Bearer access');
  assert.equal(revoke.data.refresh, 'refresh');
  const restarted = signInGame([], { disk });
  await restarted.settle();
  assert.deepEqual(restarted.requests, []);
  restarted.label('我的');
  revoke.success({ statusCode: 200, data: {} });
  await g.settle();
  assert.equal(g.feedback.at(-1), '已退出登录');
});

test('断网退出只清除本机会话，保留同一棋手待同步进度，重启后不会自动登录', async () => {
  const disk = new Map();
  const g = signInGame(['棋士'], {
    disk, intercept(path, o) {
      if (path === '/auth/logout' || (path.endsWith('/progress') && o.data)) {
        o.fail();
        return true;
      }
    },
  });
  await g.click('我的');
  g.consent('棋士');
  await g.settle();
  await escape(g);
  await g.click('训练');
  await g.click('一步杀');
  await escape(g);
  await g.click('我的 · 棋士');
  await g.click('设置');
  await g.click('退出登录');
  await g.click('确认退出');
  assert.equal(g.feedback.at(-1), '已退出本机，未能通知服务器');
  const queue = 'game.pending.owner.player-0';
  assert.ok(disk.has(queue));
  const guest = signInGame(['棋士'], { disk });
  await guest.settle();
  assert.deepEqual(guest.requests, []);
  guest.label('开始冒险');
  await guest.click('我的');
  guest.consent('棋士');
  await guest.settle();
  assert.ok(!disk.has(queue));
  await escape(guest);
  guest.label('继续一步杀');
});

test('设置中绑定邮箱，验证码可重试，旧会话按需验证且无需额外按钮', async () => {
  const g = signInGame(['原名'], {
    intercept(path, o, account) {
      const reply = (data, statusCode = 200) => { o.success({ data, statusCode }); return true; };
      if (path === '/auth/email/challenges') {
        assert.equal(o.data.intent, 'link');
        assert.equal(o.data.account, 'owner');
        return reply({ challenge: 'email-challenge' });
      }
      if (path === '/auth/email/verify') {
        if (o.data.code !== '123456') return reply({ error: '验证码不正确。' }, 400);
        return reply({ proof: 'email' });
      }
      if (path === '/auth/finish' && !o.data.create) {
        if (o.data.proofs.length === 1) return reply({ error: '请先重新验证当前登录方式。' }, 403);
        assert.deepEqual([...o.data.proofs], ['email', 'proof']);
        return reply({ next: 'done', account: { ...account, emails: ['m•••@example.com'] } });
      }
    },
  });
  await g.click('我的');
  g.consent('小马');
  await g.settle();
  await g.click('设置');
  g.prompts.push('me@example.com', '111111', '123456');
  await g.click('绑定邮箱');
  assert.equal(g.feedback.at(-1), '验证码不正确。');
  await g.click('填写验证码');
  g.label('已绑定邮箱');
  g.label('m•••@example.com');
  assert.equal(g.requests.filter(p => p === '/auth/email/challenges').length, 1);
  assert.equal(g.feedback.at(-1), '邮箱已绑定');
  await escape(g);
  g.label('原名');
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
  assert.equal(attempts[0].assistance, 'none');
});

const capture = 'academy/meadow/safe-capture';
function practiceCloud() {
  const disk = new Map([['https://chess.couplelabs.cn/api:chess.session', { access: 'access', refresh: 'refresh' }]]);
  const learners = [{ id: 'a', name: '小白' }, { id: 'b', name: '小黑' }];
  const snapshots = { a: {}, b: {} }, events = { a: [], b: [] }, plans = [];
  const state = {
    offline: false, disk, events, plans,
    bookSlot: id => Object.values(snapshots[id]).find(row => row.value.includes('"learned"')),
    book: id => JSON.parse(state.bookSlot(id)?.value ?? 'null'),
    async open() {
      const g = start(390, 844, disk, o => {
        const path = new URL(o.url).pathname;
        const id = path.split('/').at(-2);
        let data = {};
        if (path.endsWith('/auth/device')) data = { device: 'device' };
        if (path.endsWith('/me')) data = { account: { id: 'owner', learners, emails: [] } };
        if (path.endsWith('/progress') || path.endsWith('/practice-events')) {
          if (o.data && state.offline) return o.fail();
          if (path.endsWith('/practice-events')) events[id].push(o.data);
          else if (!o.data) data = snapshots[id];
          else {
            const { slot, value, version } = o.data;
            snapshots[id][slot] = { value, version: version + 1 };
            data = { version: version + 1 };
          }
        }
        if (path.endsWith('/daily-plan')) {
          plans.push(o.data);
          data = {
            day: '2026-12-05', attempts: events[id].length, distinct: 0, firstCorrect: 0, skills: [],
            completed: events[id].filter(e => e.correct).map(e => e.task),
            tasks: [capture, 'academy/meadow/evade-check', 'mate/back-rank'],
            reasons: { [capture]: '昨天用过提示', 'academy/meadow/evade-check': '当前地区', 'mate/back-rank': '一步杀' },
          };
        }
        o.success({ statusCode: 200, data });
      });
      await g.settle();
      return g;
    },
  };
  return state;
}

async function escape(g) {
  g.emit('KeyDown', { key: 'Escape' });
  await g.settle();
}

test('每日题单显示理由，错题可离线记录、恢复并从背包订正，多个学员互不影响', async () => {
  const cloud = practiceCloud();
  let g = await cloud.open();
  await g.click('我的 · 小白');
  await g.click('今日练习');
  assert.ok(cloud.plans[0].current.includes(capture));
  assert.equal(cloud.plans[0].reviewCandidates.length, 0);
  for (const reason of ['昨天用过提示', '当前地区', '一步杀']) g.label(reason);
  await g.click('开始 · 安全吃子');
  cloud.offline = true;
  await playMove(g, 'c4d5');
  g.label('提示棋子');
  assert.doesNotMatch(g.texts.map(t => t.label).join(''), /f7/);
  const pending = [...cloud.disk.keys()].find(key => key.startsWith('game.events.a.'));
  const event = JSON.parse(cloud.disk.get(pending));
  assert.equal(event.assistance, 'none');
  await escape(g);
  await g.click('回到地图');
  await g.click('🎒 冒险背包');
  g.label('重练此题');

  cloud.offline = false;
  g = await cloud.open();
  assert.equal(cloud.disk.has(pending), false);
  assert.deepEqual(cloud.events.a.map(e => e.id), [event.id]);
  assert.deepEqual(cloud.book('a').mistakes, [['meadow', 'practice', 'safe-capture']]);
  await g.click('我的 · 小白');
  await g.click('小黑');
  await g.click('地图');
  await g.click('🎒 冒险背包');
  g.label('错题袋是空的');
  await escape(g);
  await escape(g);
  await g.click('我的 · 小黑');
  await g.click('小白');
  await g.click('地图');
  await g.click('🎒 冒险背包');
  await g.click('重练此题');
  await g.click('查看提示');
  await g.click('提示棋子');
  await g.click('看小马示范');
  await new Promise(resolve => setTimeout(resolve, 940));
  await g.settle();
  await playMove(g, 'c4f7');
  await g.click('收好错题');
  g.label('错题袋是空的');
  assert.deepEqual(cloud.events.a.map(e => [e.task, e.correct, e.assistance]), [
    [capture, false, 'none'], [capture, true, 'demo'],
  ]);
  assert.deepEqual(cloud.book('a').learned, [['meadow', 'safe-capture']]);
  assert.deepEqual(cloud.book('a').mistakes, []);
  assert.deepEqual(cloud.events.b, []);
  assert.equal(cloud.book('b'), null);
  g = await cloud.open();
  await g.click('地图');
  await g.click('🎒 冒险背包');
  g.label('错题袋是空的');
  assert.equal(cloud.events.a.length, 2);
});

test('每日答对后回到原地图章节，验收草稿按首次合法作答推进，交卷后才能看解析', async () => {
  const cloud = practiceCloud();
  let g = await cloud.open();
  await g.click('地图');
  await g.click('新芽草原');
  await g.click('风车哨站');
  const book = cloud.book('a');
  const slot = cloud.bookSlot('a');
  const draft = { stage: 'meadow', questions: ['knight-capture', 'knight-check', 'stalemate', 'recapture'], answers: [] };
  slot.value = JSON.stringify({ ...book, draft });
  g = await cloud.open();
  await g.click('我的 · 小白');
  await g.click('今日练习');
  await g.click('开始 · 安全吃子');
  await playMove(g, 'c4f7');
  await g.click('回到地图');
  g.label('风车挡将');
  assert.deepEqual(cloud.book('a').learned, [['meadow', 'safe-capture']]);
  assert.deepEqual(cloud.book('a').draft, draft);
  g = await cloud.open();
  await g.click('继续阶段验收');
  assert.ok(!g.texts.some(t => t.label === '查看提示'));
  await playMove(g, 'e5f3', true);
  g.label('第 2 / 4 题');
  assert.deepEqual(cloud.book('a').draft.answers, [{ text: 'e5–f3', correct: false }]);
  assert.ok(!g.texts.some(t => t.label.includes('d3')));
  await g.click('在马和王之间垫子');
  await g.click('逼和');
  await g.click('黑方的回吃');
  assert.equal(cloud.book('a').draft, null);
  assert.equal(cloud.book('a').results.length, 1);
  assert.equal(cloud.events.a.length, 1);
  assert.ok(g.texts.some(t => t.label.includes('d3')));
});

test('精选与分类一步杀按稳定题号记录，非法落点不计次，自动线索与主动提示分开', async () => {
  const cloud = practiceCloud(), g = await cloud.open();
  await g.click('训练');
  await g.click('一步杀');
  await playMove(g, 'e1d2');
  g.label('请选择合法落点。');
  g.label('查看提示');
  assert.equal(cloud.events.a.length, 0);
  await g.cell(52); // e2, using the same selection
  g.label('提示棋子');
  await playMove(g, 'e1e8');
  await g.click('分类题库');
  await g.click('车将死');
  await playMove(g, 'd4d3', true);
  await g.click('提示棋子');
  const clues = g.texts.map(t => t.label).join('');
  assert.match(clues, /d4/);
  assert.doesNotMatch(clues, /d1/);
  await playMove(g, 'd4d1', true);
  await g.click('重练本题');
  g.label('查看提示');
  await playMove(g, 'd4d1', true);
  assert.deepEqual(cloud.events.a.map(e => [e.task, e.correct, e.assistance]), [
    ['mate/back-rank', false, 'none'], ['mate/back-rank', true, 'none'],
    ['mate/catalog-01ZiW', false, 'none'], ['mate/catalog-01ZiW', true, 'hint'], ['mate/catalog-01ZiW', true, 'none'],
  ]);
});

test('地图与题单共用题号，普通重做保留待订正项，换题后提示归零', async () => {
  const cloud = practiceCloud(), g = await cloud.open();
  await g.click('地图');
  await g.click('新芽草原');
  await g.click('安全吃子');
  await playMove(g, 'c4d5');
  await g.click('提示棋子');
  await playMove(g, 'c4f7');
  await g.click('回到地图');
  await escape(g);
  await escape(g);
  await g.click('我的 · 小白');
  await g.click('今日练习');
  await g.click('✓ 复习 · 安全吃子');
  g.label('查看提示');
  await playMove(g, 'c4f7');
  await g.click('完成练习');
  await g.click('开始 · 底线将杀');
  await g.click('查看提示');
  await playMove(g, 'e1e8');
  await g.click('回到地图');
  assert.deepEqual(cloud.events.a.map(e => [e.task, e.correct, e.assistance]), [
    [capture, false, 'none'], [capture, true, 'hint'], [capture, true, 'none'], ['mate/back-rank', true, 'hint'],
  ]);
  assert.deepEqual(cloud.book('a').learned, [['meadow', 'safe-capture']]);
  assert.deepEqual(cloud.book('a').mistakes, [['meadow', 'practice', 'safe-capture']]);
});

for (const [w, h] of [
  [1440, 900],
  [390, 844],
  [844, 390],
  [320, 568],
]) {
  test('beginner village map, spot board, promotion picker and micro-lessons work cleanly at ' + w + '×' + h, async () => {
    const disk = new Map();
    const g = start(w, h, disk);
    await g.click('训练');
    await g.click('新手入门');
    g.label('新手村地图');
    const pin = g.label('棋盘广场');
    g.emit('TouchStart', g.event(pin.x, pin.y));
    g.emit('TouchMove', g.event(pin.x - 32, pin.y));
    g.emit('TouchEnd', g.event(pin.x - 32, pin.y));
    await g.settle();
    g.label('新手村地图');
    await g.click('棋盘广场');
    await g.click('摆正棋盘');
    assert.equal(g.cells.length, 64);
    for (const square of g.cells) {
      assert.ok(square.w >= 20 && square.x >= 0 && square.x + square.w <= w);
      assert.ok(square.y >= 49 && square.y + square.h <= h - 4);
    }
    await g.click('看小马示范');
    await new Promise((resolve) => setTimeout(resolve, 940));
    await g.settle();
    await g.cell(58); // c1 white bishop
    const saved = () => JSON.parse(disk.get('chess.guest.chess.beginner.v1'));
    assert.deepEqual(saved().mistakes, ['setup/board-corner']);
    await g.cell(63); // h1 light corner
    assert.deepEqual(saved().completed, ['setup/board-corner']);
    assert.deepEqual(saved().mistakes, []);

    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    await g.click('秘法哨塔');
    await g.click('短易位（王翼易位）');
    await g.click('看小马示范');
    await new Promise((resolve) => setTimeout(resolve, 940));
    await g.settle();
    await g.click('提示');
    await playMove(g, 'e1f1');
    assert.deepEqual(saved().mistakes, ['specials/short-castle']);

    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    g.label('秘法哨塔');
    await g.click('📖 入门手册');
    await g.click('下一页');
    g.label('六大兵种与子力参考分 · 2/10');
    await g.click('待巩固 (1)');
    await g.click('重练此题');
    await playMove(g, 'e1g1');
    await g.click('收好错题');
    assert.ok(saved().completed.includes('specials/short-castle'));
    assert.deepEqual(saved().mistakes, []);

    g.emit('KeyDown', { key: 'Escape' });
    await g.settle();
    const mapAnchor = g.label('短易位（王翼易位）');
    g.emit('TouchStart', g.event(mapAnchor.x + 60, mapAnchor.y - 20));
    g.emit('TouchMove', g.event(mapAnchor.x - 280, mapAnchor.y - 20));
    g.emit('TouchEnd', g.event(mapAnchor.x - 280, mapAnchor.y - 20));
    await g.settle();
    await g.click('斜吃升变与“变马”奇招');
    await playMove(g, 'f7g8');
    await g.click('变马');
    assert.ok(saved().completed.includes('specials/capture-underpromotion'));

    const resumed = start(w, h, disk);
    await resumed.click('继续新手入门');
    resumed.label('新手村地图');
  });
}


test('sky navigation scrolls the 18 stops, opens the grid and ignores drags', async () => {
  const g=start(320,568);
  await g.click('训练');
  await g.click('二步杀');
  const origin=g.label('1');
  g.emit('TouchStart',g.event(origin.x+210,origin.y));
  g.emit('TouchMove',g.event(origin.x+40,origin.y));
  g.emit('TouchEnd',g.event(origin.x+40,origin.y));
  await g.settle();
  g.label('二步杀 · 第 1 关');
  g.label('7');
  await g.click('全部');
  g.label('全部关卡');
  await g.click('18');
  g.label('全部关卡');
  await g.click('关闭');
  await g.click('一步杀');
  g.label('底线将杀');
});

test('a guest can mute play and hide coordinates from the home gear, even after restarting', async () => {
  const storage = new Map();
  const g = start(390,844,storage);
  await g.tap(354,80);
  g.label('游戏设置');
  await g.click('棋盘音效');
  await g.click('棋盘坐标');
  await g.click('完成');
  const returned=start(390,844,storage);
  await returned.click('对弈');
  await returned.click('同屏双人');
  assert.equal(returned.texts.some(x=>x.label==='A'),false);
  await returned.cell(52);
  await returned.cell(36);
  returned.label('黑方走棋');
  assert.deepEqual(returned.sounds,[]);
});
