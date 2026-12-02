import { readMateProgress, puzzles } from '../../src/learning/matePuzzles';
import { readTwoMoveProgress, twoMovePuzzles } from '../../src/learning/twoMovePuzzles';
import { openingIds, readProgress } from '../../src/learning/openings';
import type { Account, Finish, Learner, Snapshot, SaveStorage } from '../../src/account/contracts';
import { readBook } from '../../src/learning/assessment';
import { stages } from '../../src/learning/curriculum';
import { ProgressStore } from '../../src/account/progress';
import { api, disk, guest, login, modal } from './platform';
import type { CanvasUI } from './canvas';

export class Player {
  account: Account | null = null;
  learner: Learner | null = null;
  cloud: ProgressStore | null = null;
  private unsubscribe?: () => void;
  private proofs: string[] = [];
  private settings = false;
  scene() {
    return (
      'account:' +
      (this.merging
        ? 'merge'
        : this.pairing
          ? 'pair'
          : this.proofs.length
            ? 'proofs'
            : this.settings
              ? 'settings'
              : this.account
                ? 'profile'
                : 'guest')
    );
  }
  async back() {
    if (this.proofs.length || this.merging) {
      if (this.pairing) await api.request('/auth/pair/cancel', { request: this.pairing.request });
      this.reset();
      return true;
    }
    if (this.settings) {
      this.settings = false;
      return true;
    }
    return false;
  }
  private merging?: Finish;
  private pairing?: { request: string; code: string };
  get storage(): SaveStorage {
    return this.cloud ?? guest;
  }
  private readonly ui: CanvasUI;
  private readonly enter: () => void;
  constructor(ui: CanvasUI, enter: () => void) {
    this.ui = ui;
    this.enter = enter;
  }
  async restore() {
    if (!api.credentials()) return;
    const r = await api.request<{ account: Account | null }>('/me');
    this.account = r.account;
    const list = this.account?.learners ?? [];
    const active = list.find((l) => l.id === disk.getItem('game.last.' + this.account?.id)) ?? list[0];
    if (active) await this.choose(active);
  }
  private detach() {
    this.unsubscribe?.();
    this.cloud?.stop();
    this.cloud = null;
    this.learner = null;
  }
  async choose(l: Learner) {
    const a = this.account;
    if (!a) return;
    const path = '/me/learners/' + l.id + '/progress',
      snapshot = await api.request<Snapshot>(path);
    this.detach();
    this.learner = l;
    disk.setItem('game.last.' + a.id, l.id);
    this.cloud = new ProgressStore(
      snapshot,
      'game.pending.' + a.id + '.' + l.id,
      (w) => api.request(path, w),
      disk,
      () => 'game-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    );
    this.unsubscribe = this.cloud.subscribe(this.ui.invalidate);
    this.cloud.start();
  }
  private async finish(list: string[], extra: object = {}) {
    const result = await api.request<Finish>('/auth/finish', { proofs: list, ...extra });
    if (result.next === 'relogin') {
      this.detach();
      api.saveSession();
      this.account = null;
      this.reset();
      this.ui.notice = '请重新微信登录。';
      return;
    }
    if (result.next !== 'done' || !result.account) {
      this.proofs = list;
      this.merging = result.next === 'merge' ? result : undefined;
      return;
    }
    if (result.credentials) api.saveSession(result.credentials);
    this.reset();
    if (this.account?.id !== result.account.id) this.detach();
    this.account = result.account;
    if (result.account.learners.length === 1) {
      await this.choose(result.account.learners[0]);
      this.enter();
    }
  }
  private reset() {
    this.settings = false;
    this.proofs = [];
    this.merging = undefined;
    this.pairing = undefined;
  }
  private intent() {
    return { intent: this.account ? 'link' : 'login', account: this.account?.id };
  }
  private async wechat() {
    const status = await api.request<{ methods: { mini: boolean } }>('/me');
    if (!status.methods?.mini) throw new Error('微信登录尚未启用，可返回首页先体验本机练习。');
    const r = await api.request<{ proof: string }>('/auth/wechat/mini', {
      code: await login(),
      ...this.intent(),
    });
    await this.finish([...this.proofs, r.proof]);
  }
  private async email() {
    const email = await modal('绑定或验证邮箱', '输入邮箱地址', true);
    if (!email) return;
    const r = await api.request<{ challenge: string }>('/auth/email/challenges', { email, ...this.intent() });
    const code = await modal('验证邮箱', '输入邮件里的六位验证码', true);
    if (!code) return;
    const checked = await api.request<{ proof: string }>('/auth/email/verify', {
      challenge: r.challenge,
      code,
    });
    await this.finish([...this.proofs, checked.proof]);
  }
  private async approve() {
    const code = await modal('确认网页请求', '输入网页上的八位配对码', true);
    if (!code) return;
    const r = await api.request<{ website: string; device: string; link: boolean }>('/auth/pair/inspect', {
      code,
    });
    if (await modal(r.link ? '绑定网页登录方式？' : '允许网页登录？', r.website + '\n' + r.device)) {
      await api.request('/auth/pair/approve', { code });
      this.ui.notice = '已确认，请返回网页。';
    }
  }
  sync() {
    const cloud = this.cloud,
      l = this.learner;
    if (!cloud?.status || !l) return;
    this.ui.text(cloud.status, 14);
    if (cloud.status === '正在保存…') return;
    this.ui.row([['重试同步', () => cloud.flush()]]);
    if (cloud.conflict)
      this.ui.row([
        [
          '另存学员副本',
          () => cloud.recover((body) => api.request('/me/learners/' + l.id + '/recover', body)),
        ],
        [
          '载入云端',
          async () => {
            if (await modal('载入云端', '放弃本端未同步的修改？')) {
              cloud.discard();
              await this.choose(l);
              this.enter();
            }
          },
        ],
      ]);
  }
  screen() {
    const u = this.ui,
      a = this.account;
    if (this.merging) {
      u.text('合并我的账户', 24);
      this.merging.accounts?.forEach((owner, i) =>
        u.text('账户 ' + (i + 1) + ' · ' + (owner.learners.map((l) => l.name).join('、') || '暂无学员')),
      );
      u.row([
        ['确认合并', () => this.finish(this.proofs, { merge: this.merging?.mergeToken })],
        ['取消', () => this.reset()],
      ]);
      return;
    }
    if (this.proofs.length) {
      u.text('选择账户', 24);
      u.row([
        ['关联已有邮箱', () => this.email()],
        ['创建新账户', () => this.finish(this.proofs, { create: true })],
      ]);
      if (this.pairing) {
        u.text('在已登录网页的「管理登录方式」输入 ' + this.pairing.code);
        u.row([
          [
            '已确认，继续',
            async () => {
              const r = await api.request<Finish>('/auth/pair/poll', { request: this.pairing!.request });
              if (!r.account || !r.credentials) {
                u.notice = '等待网页确认。';
                return;
              }
              api.saveSession(r.credentials);
              this.account = r.account;
              this.reset();
              if (r.account.learners.length === 1) {
                await this.choose(r.account.learners[0]);
                this.enter();
              }
            },
          ],
        ]);
      } else
        u.row([
          [
            '关联已登录网页',
            async () => {
              this.pairing = await api.request('/auth/pair/start', { proof: this.proofs[0] });
            },
          ],
        ]);
      u.row([
        [
          '取消',
          async () => {
            if (this.pairing) await api.request('/auth/pair/cancel', { request: this.pairing.request });
            this.reset();
          },
        ],
      ]);
      return;
    }
    if (!this.settings) {
      const book = readBook('default', this.storage);
      u.passport(
        this.learner?.name ?? (a ? '选择你的学员' : '见习小棋手'),
        a ? '微信账户' : '本机档案',
        a && !this.learner ? '领取学员卡后开始记录' : stages[book.stage].region,
        a && !this.learner ? 0 : book.learned.length,
        a && !this.learner ? 0 : book.results.length,
      );
      if (!a || this.learner) {
        const s = this.storage;
        u.trainingRecord([
          {
            name: '一步杀',
            piece: 'white-rook',
            count: readMateProgress('default', s).wins.length,
            total: puzzles.length,
          },
          {
            name: '二步杀',
            piece: 'white-knight',
            count: readTwoMoveProgress('default', s).lines.filter((l) => l.finish).length,
            total: twoMovePuzzles.length,
          },
          {
            name: '掌握开局',
            piece: 'white-bishop',
            count: openingIds.filter((id) => readProgress(id, 'default', s).mastered).length,
            total: openingIds.length,
          },
        ]);
      }
    }
    if (!a) {
      u.text('想换台设备继续学？登录后，选择自己的学员档案。', 15);
      u.row([['微信登录', () => this.wechat()]], true);
      return;
    }
    if (!this.settings) {
      u.text('我的学员', 24);
      for (const l of a.learners)
        u.row([
          [
            l.name + (this.learner?.id === l.id ? ' · 当前' : ''),
            async () => {
              await this.choose(l);
              this.enter();
            },
          ],
        ]);
      u.row([
        [
          '创建学员',
          async () => {
            const name = await modal('新学员', '学员昵称', true);
            if (!name) return;
            const l = await api.request<Learner>('/me/learners', { name });
            a.learners.push(l);
            await this.choose(l);
            this.enter();
          },
        ],
      ]);
      u.row([
        [
          '管理登录方式',
          () => {
            this.settings = true;
            u.reset();
          },
        ],
      ]);
      return;
    }
    u.text('登录方式', 21);
    u.text((a.wechat ? '微信已绑定' : '微信未绑定') + ' · ' + (a.emails.join('、') || '邮箱未绑定'));
    u.row([
      ['验证微信', () => this.wechat()],
      ['验证或绑定邮箱', () => this.email()],
    ]);
    u.row([['确认网页登录', () => this.approve()]]);
    u.row([
      [
        '退出账户',
        async () => {
          if (!(await modal('退出账户', '退出后清除此账户在本机的待同步修改。'))) return;
          await api.request('/auth/logout', { refresh: api.credentials()?.refresh });
          this.detach();
          api.saveSession();
          for (const k of wx.getStorageInfoSync().keys)
            if (k.startsWith('game.pending.' + a.id + '.') || k === 'game.last.' + a.id) disk.removeItem(k);
          this.reset();
          this.account = null;
          this.enter();
        },
      ],
    ]);
  }
}
