import { readMateProgress, puzzles } from '../../src/learning/matePuzzles';
import { readTwoMoveProgress, twoMovePuzzles } from '../../src/learning/twoMovePuzzles';
import { openingIds, readProgress } from '../../src/learning/openings';
import { RequestError, type Account, type Finish, type Learner, type Snapshot, type SaveStorage } from '../../src/account/contracts';
import { readBook } from '../../src/learning/assessment';
import { stages } from '../../src/learning/curriculum';
import { ProgressStore } from '../../src/account/progress';
import { api, disk, guest, login, modal } from './platform';
import type { CanvasUI } from './canvas';

import { PracticeJournal, type DailyReport } from '../../src/learning/practiceJournal';
import { dailyRequest } from '../../src/learning/dailyTasks';

const defaultName = '微信棋手';

async function withLoading<T>(title: string, action: () => Promise<T>) {
  wx.showLoading?.({ title, mask: true });
  try {
    return await action();
  } finally {
    wx.hideLoading?.();
  }
}

export class Player {
  journal?: PracticeJournal;
  async dailyReport() {
    const { learner, journal, storage } = this;
    if (!learner || !journal) throw new Error('请先选择学员。');
    await journal.flush();
    if (journal !== this.journal) return;
    const report = await api.request<DailyReport>('/me/learners/' + learner.id + '/daily-plan',
      dailyRequest(readBook('default', storage)));
    if (journal === this.journal) return report;
  }
  account: Account | null = null;
  learner: Learner | null = null;
  cloud: ProgressStore | null = null;
  private unsubscribe?: () => void;
  private settings = false;
  private confirmingLogout = false;
  private skipNickname = false;
  private merging?: { proofs: string[]; result: Finish; nickname?: string };
  private emailChallenge?: string;

  get title() {
    return this.merging ? '合并确认' : this.settings ? '设置' : '我的';
  }
  get needsLogin() {
    return !this.account && !this.merging;
  }
  back() {
    this.skipNickname = false;
    if (this.confirmingLogout) this.confirmingLogout = false;
    else if (this.merging) this.merging = undefined;
    else if (this.settings) {
      this.settings = false;
      this.emailChallenge = undefined;
    } else return false;
    return true;
  }
  get storage(): SaveStorage {
    return this.cloud ?? guest;
  }
  private readonly ui: CanvasUI;
  private readonly enter: (page: 'home' | 'account') => void;
  constructor(ui: CanvasUI, enter: (page: 'home' | 'account') => void) {
    this.ui = ui;
    this.enter = enter;
  }
  async openMine() {
    if (this.account && !api.credentials()) this.clearAccount();
    if (!this.account && api.credentials()) {
      try {
        await this.restore();
      } catch {
        if (api.credentials() && !this.account) {
          this.ui.feedback('无法连接服务器，请检查网络后重试');
          return;
        }
      }
    }
    this.enter('account');
  }
  async restore() {
    if (!api.credentials()) return;
    await withLoading('正在载入棋手证…', async () => {
      const r = await api.request<{ account: Account | null }>('/me');
      this.account = r.account;
      if (this.account) await this.openProfile(this.account);
      else api.saveSession();
    });
  }
  private async openProfile(account: Account, nickname?: string) {
    let profile = account.learners.find(l => l.id === disk.getItem('game.last.' + account.id)) ?? account.learners[0];
    if (!profile) {
      const name = nickname ?? defaultName;
      profile = await api.request<Learner>('/me/learners/default', { name });
      account.learners = [profile];
    }
    await this.choose(profile);
    // Only the explicit nickname login can upgrade an unambiguous default.
    if (nickname && nickname !== defaultName && profile.name === defaultName && account.learners.length === 1) {
      await this.rename(nickname, false);
    }
  }
  private async rename(name: string, notify = true) {
    const profile = this.learner, account = this.account;
    if (!profile || !account) return;
    const updated = await api.request<Learner>('/me/learners/' + profile.id + '/name', { name });
    account.learners = account.learners.map(l => l.id === updated.id ? updated : l);
    this.learner = updated;
    this.ui.notice = '';
    if (notify) this.ui.feedback('昵称已更新');
  }
  private detach() {
    this.unsubscribe?.();
    this.cloud?.stop();
    this.journal = undefined;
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
    this.journal = new PracticeJournal('game.events.' + l.id + '.', {
      ...disk, keys: () => wx.getStorageInfoSync?.().keys ?? [],
    }, event => api.request('/me/learners/' + l.id + '/practice-events', event));
    void this.journal.flush().catch(() => {});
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
  private clearAccount() {
    this.detach();
    this.account = null;
    this.settings = false;
    this.confirmingLogout = false;
    this.skipNickname = false;
    this.merging = undefined;
    this.emailChallenge = undefined;
  }

  private async logout() {
    let offline = false;
    // Keep unsent changes scoped to their learner for the next sign-in.
    this.clearAccount();
    this.enter('home');
    try {
      await withLoading('正在退出…', api.logout);
    } catch {
      offline = true;
    }
    this.ui.feedback(offline ? '已退出本机，未能通知服务器' : '已退出登录');
  }

  private async finish(proofs: string[], nickname?: string, merge?: string) {
    const binding = !!this.account;
    const result = await api.request<Finish>('/auth/finish', {
      proofs, ...(merge ? { merge } : {}), create: !binding,
    });
    if (result.next === 'relogin') {
      api.saveSession();
      this.clearAccount();
      this.enter('home');
      return '请重新登录';
    }
    if (result.next === 'merge' && result.mergeToken) {
      this.merging = { proofs, result, nickname };
      this.ui.reset();
      return;
    }
    if (result.next !== 'done' || !result.account) throw new Error('操作未完成，请重试。');
    if (result.credentials) api.saveSession(result.credentials);
    this.merging = undefined;
    this.skipNickname = false;
    this.account = result.account;
    if (binding && this.learner && result.account.learners.some(l => l.id === this.learner?.id)) {
      this.ui.reset();
      return '邮箱已绑定';
    }
    await this.openProfile(result.account, nickname);
    this.enter('account');
    return '登录成功 · ' + this.learner?.name;
  }

  private async wechatProof() {
    const { proof } = await api.request<{ proof: string }>('/auth/wechat/mini', {
      code: await login(),
      ...(this.account ? { intent: 'link', account: this.account.id } : { intent: 'login' }),
    });
    return proof;
  }

  private async wechat(nickname?: string) {
    const message = await withLoading('微信登录中…', async () => {
      const proof = await this.wechatProof();
      return this.finish([proof], nickname);
    });
    if (message) this.ui.feedback(message);
  }

  private async email() {
    if (!this.account) return;
    if (!this.emailChallenge) {
      const email = await modal('绑定邮箱', '输入邮箱地址', true);
      if (!email) return;
      this.emailChallenge = (await api.request<{ challenge: string }>('/auth/email/challenges', {
        email, intent: 'link', account: this.account.id,
      })).challenge;
    }
    const code = await modal('输入验证码', '邮件中的六位数字', true);
    if (!code) return;
    const message = await withLoading('正在绑定…', async () => {
      const { proof } = await api.request<{ proof: string }>('/auth/email/verify', {
        challenge: this.emailChallenge, code,
      });
      this.emailChallenge = undefined;
      try {
        return await this.finish([proof]);
      } catch (error) {
        // Older sessions need a fresh proof of the current identity to link an email.
        if (!(error instanceof RequestError) || error.status !== 403) throw error;
        return this.finish([proof, await this.wechatProof()]);
      }
    });
    if (message) this.ui.feedback(message);
  }
  sync() {
    if (this.confirmingLogout || this.merging) return;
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
              this.enter('home');
            }
          },
        ],
      ]);
  }
  loginPrompt() {
    const u = this.ui;
    u.accountDialog({
      title: '登录棋境冒险',
      detail: this.skipNickname
        ? '未获得微信昵称，可用默认昵称登录。\n登录后可在「我的」里修改。'
        : '登录后同步进度，查看今日练习。\n授权的微信昵称将用于棋手证。',
      primary: this.skipNickname ? '继续登录' : '微信登录',
      confirm: name => this.wechat(name),
      onDenied: this.skipNickname ? undefined : () => { this.skipNickname = true; },
      cancel: '暂不登录',
    });
  }

  screen(openDaily: () => void) {
    const u = this.ui, a = this.account, merge = this.merging;
    if (merge) {
      u.text('两个账号都已有档案，合并后将保留全部学习记录。');
      merge.result.accounts?.forEach(owner =>
        u.text(owner.learners.map(l => l.name).join('、') || '暂无档案'));
      u.row([['取消', u.back], ['确认合并', async () => {
        const message = await this.finish(merge.proofs, merge.nickname, merge.result.mergeToken);
        if (message) u.feedback(message);
      }]]);
      return;
    }
    if (!a) return;
    if (this.settings) {
      if (a.emails?.length) u.setting('已绑定邮箱', a.emails.join('、'));
      else if (this.emailChallenge) {
        u.setting('填写验证码', '请输入邮件中的六位数字', () => this.email());
        u.row([['重新填写邮箱', () => { this.emailChallenge = undefined; }]]);
      } else u.setting('绑定邮箱', '用邮箱登录网页版，同步学习进度', () => this.email());
      u.setting('退出登录', '', () => { this.confirmingLogout = true; u.reset(); });
      if (this.confirmingLogout) u.accountDialog({
        title: '退出登录？',
        detail: '退出后仍可在本机练习。\n用同一微信登录可恢复学习记录。',
        primary: '确认退出',
        destructive: true,
        confirm: () => this.logout(),
        cancel: '取消',
      });
      return;
    }
    const learner = this.learner;
    if (!learner) {
      u.text('棋手证暂未载入，请检查网络后重试。');
      u.row([['重新载入', () => this.openProfile(a)], ['设置', () => { this.settings = true; }]]);
      return;
    }
    const book = readBook('default', this.storage);
    u.passport(learner.name, '我的档案', stages[book.stage].region, book.learned.length, book.results.length);
    u.row([['今日练习', openDaily]], true);
    u.row([
      ['修改昵称', async () => {
        const name = await modal('修改昵称', '输入 1 至 24 个字符', true);
        if (name && name !== learner.name) await this.rename(name);
      }],
      ['设置', () => { this.settings = true; u.reset(); }],
    ]);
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
    if (a.learners.length > 1) {
      u.text('切换档案', 17);
      for (const l of a.learners) {
        if (l.id !== learner.id) u.row([[l.name, async () => {
          await this.choose(l);
          this.enter('home');
        }]]);
      }
    }
  }
}
