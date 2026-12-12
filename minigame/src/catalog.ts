import type { SaveStorage } from '../../src/account/contracts';
import { positionsEqual, type PieceColor } from '../../src/types';
import { positionAfter, square, type Opening, type Progress } from '../../src/learning/openings';
import {
  openingCatalog, openingFamilies, filterOpenings, makeOpening, validProgress,
  currentKey, courseKey, type OpeningSelection,
} from '../../src/learning/catalog/openingCatalog';
import {
  mateCatalog, savedHistory, advanceMate, matePosition, continuations, explainMate, type MateEntry,
} from '../../src/learning/catalog/mateCatalog';
import {
  depthLabels, motifs, pieceLabels, selectedGroup, mateGroupKey, mateBankKey, type MateDepth, type Finisher,
} from '../../src/learning/catalog/mateGroups';
import { readSetting, writeSetting } from '../../src/learning/catalog/storage';
import { coordinates, type MoveTask } from '../../src/learning/curriculum';
import type { Attempt } from '../../src/learning/matePuzzles';
import type { PracticeJournal } from '../../src/learning/practiceJournal';
import { PracticeGuide } from './practiceGuide';
import type { Action, CanvasUI } from './canvas';
import { modal } from './platform';

const pageSize = 8;
const colorName = (side: PieceColor) => side === 'white' ? '白' : '黑';

export class GameCatalog {
  private picker: 'families' | 'groups' | 'puzzles' | null = null;
  private page = 0;
  private familyPage = 0;
  private puzzlePage = 0;
  private query = '';
  private family = '';
  private hint = false;
  private guide = new PracticeGuide();
  private cachedCourse?: { key: string; course: Opening };

  private readonly ui: CanvasUI;
  private readonly storage: () => SaveStorage;
  private readonly record: PracticeJournal['record'];
  constructor(ui: CanvasUI, storage: () => SaveStorage, record: PracticeJournal['record']) {
    this.ui = ui;
    this.storage = storage;
    this.record = record;
  }

  private read<T>(key: string, fallback: T) { return readSetting('default', key, fallback, this.storage()); }
  private save(key: string, value: unknown) { writeSetting('default', key, value, this.storage()); }

  leave() {
    this.guide.reset();
    this.picker = null;
    this.page = this.familyPage = this.puzzlePage = 0;
    this.query = this.family = '';
    this.hint = false;
  }
  back(route: string) {
    if (this.picker) { this.picker = null; return true; }
    if (route === 'openingBook' && this.read<OpeningSelection | null>(currentKey, null)) {
      this.save(currentKey, null);
      this.hint = false;
      return true;
    }
    return false;
  }
  private paginate(total: number, page: number, change: (page: number) => void) {
    const pages = Math.ceil(total / pageSize);
    if (pages < 2) return;
    const turn = (next: number) => { change(next); this.ui.reset(); };
    const actions: [string, Action][] = [];
    if (page > 0) actions.push(['上一页', () => turn(page - 1)]);
    actions.push([ (page + 1) + ' / ' + pages + ' 页', async () => {
      const input = await modal('跳到第几页？', '输入 1 到 ' + pages, true);
      if (input === null) return;
      const target = Number(input);
      if (Number.isInteger(target) && target >= 1 && target <= pages) turn(target - 1);
      else this.ui.notice = '请输入 1 到 ' + pages + ' 之间的页码。';
    }]);
    if (page + 1 < pages) actions.push(['下一页', () => turn(page + 1)]);
    this.ui.row(actions);
  }

  openings() {
    const u = this.ui;
    const select = (value: OpeningSelection | null) => {
      this.save(currentKey, value);
      this.hint = false;
      u.reset();
    };
    const selected = this.read<OpeningSelection | null>(currentKey, null);
    const row = openingCatalog.find(item => item.id === selected?.id);
    const records = this.read<Record<string, Progress>>(courseKey, {});
    if (!row) {
      if (this.picker === 'families') {
        u.chapter('quest-observatory.jpg', '开局家族', '按家族浏览');
        const choose = (family: string) => {
          this.family = family;
          this.page = 0;
          this.picker = null;
          u.reset();
        };
        u.row([['全部家族', () => choose('')]]);
        this.paginate(openingFamilies.length, this.familyPage, p => this.familyPage = p);
        for (const [family, name] of openingFamilies.slice(this.familyPage * pageSize, (this.familyPage + 1) * pageSize))
          u.row([[name + ' · ' + family, () => choose(family)]]);
        return;
      }
      const matches = filterOpenings(this.query, this.family);
      u.chapter('quest-observatory.jpg', '完整开局目录', 'ECO A00–E99 · ' + openingCatalog.length + ' 条路线');
      u.row([['搜索开局', async () => {
        const query = await modal('搜索开局', '中文家族、英文名称、ECO 或棋谱', true);
        if (query !== null) { this.query = query; this.page = 0; u.reset(); }
      }], ['选择家族', () => { this.picker = 'families'; u.reset(); }]]);
      if (this.family || this.query) {
        u.text([this.family, this.query, matches.length + ' 条结果'].filter(Boolean).join(' · '), 15);
        u.row([['清除筛选', () => { this.family = this.query = ''; this.page = 0; u.reset(); }]]);
      }
      this.paginate(matches.length, this.page, p => this.page = p);
      for (const item of matches.slice(this.page * pageSize, (this.page + 1) * pageSize)) {
        const mastered = records[item.id + '/white']?.mastered || records[item.id + '/black']?.mastered;
        u.row([[item.eco + ' · ' + item.label + (mastered ? ' ✓' : '') + ' · ' + item.name, () =>
          select({ id: item.id, side: item.notation.length % 2 ? 'white' : 'black' })]]);
      }
      return;
    }
    const side = selected?.side === 'black' && row.notation.length > 1 ? 'black' : 'white';
    const key = row.id + '/' + side;
    if (this.cachedCourse?.key !== key) this.cachedCourse = { key, course: makeOpening(row, side) };
    const course = this.cachedCourse.course;
    const progress = validProgress(records[key], course.steps.length);
    const step = course.steps[progress.step];
    const guided = progress.phase === 'guided';
    const position = positionAfter(course, progress.step);
    const store = (value: Progress) => {
      this.save(courseKey, { ...this.read<Record<string, Progress>>(courseKey, {}), [key]: value });
      u.notice = '';
    };
    u.chapter('quest-observatory.jpg', row.label, row.eco + ' · 执' + colorName(side), ['开局目录', () => select(null)]);
    u.playArea(() => u.board(
      key + ':' + progress.phase + ':' + progress.step, position.board, side, position.lastMove, !step,
      move => {
        if (!positionsEqual(move.from, square(step.from)) || !positionsEqual(move.to, square(step.to))) {
          u.notice = '这是合法走法，但偏离了本条开局路线，请再试一次。';
          return 'invalid';
        }
        const count = progress.step + 1;
        store({ ...progress, step: count, mastered: progress.mastered || (!guided && count === course.steps.length) });
        if (count === course.steps.length) return 'finish';
      }, side, step && guided ? { from: square(step.from), to: square(step.to) } : undefined,
    ), () => {
      u.coach(!step ? (guided ? '跟练完成' : '开局成功') : guided ? step.title : '独立挑战',
        !step ? course.summary : guided ? step.guide! : '请走出这条变化的第 ' + (progress.step + 1) + ' 手。', !step);
      u.text(row.name + ' · ' + progress.step + ' / ' + course.steps.length + ' 手', 14);
      if (position.turns.length) u.text(position.turns.map((turn, i) => (i + 1) + '. ' + turn).join(' '), 14);
      if (!step || !guided) u.row([[guided ? '独立挑战' : '重新跟练', () => {
        store({ ...progress, phase: guided ? 'challenge' : 'guided', step: 0 });
        u.reset();
      }]], true);
      if (row.notation.length > 1) u.row([[side === 'white' ? '切换执黑' : '切换执白', () =>
        select({ id: row.id, side: side === 'white' ? 'black' : 'white' })]]);
    });
  }

  chooseGroup() { this.picker = 'groups'; this.hint = false; this.ui.reset(); }

  // Return false to use the original sequential challenges and their saves.
  tactics(depth: MateDepth): boolean {
    const u = this.ui;
    const groupKey = mateGroupKey(depth);
    const group = selectedGroup(this.read<string>(groupKey, ''), depth);
    if (this.picker === 'groups') {
      const choose = (piece: Finisher | 'intro') => {
        this.guide.reset();
        this.save(groupKey, piece);
        this.picker = null;
        this.puzzlePage = 0;
        this.hint = false;
        u.reset();
      };
      u.chapter('quest-canyon.jpg', '选择将死棋子', depthLabels[depth] + ' · 每组 100 题');
      for (const piece of Object.keys(pieceLabels) as Finisher[])
        u.row([[pieceLabels[piece] + '将死', () => choose(piece)]]);
      if (depth !== 3) u.row([['精选闯关', () => choose('intro')]]);
      return true;
    }
    if (group === 'intro') return false;
    const key = mateBankKey(depth, group);
    const pool = mateCatalog.filter(puzzle => puzzle.depth === depth && puzzle.piece === group);
    const id = this.read(key + '.current', '');
    const index = Math.max(0, pool.findIndex(puzzle => puzzle.id === id));
    const puzzle = pool[index];
    const entries = this.read<Record<string, MateEntry>>(key, {});
    const count = pool.filter(item => entries[item.id]?.done).length;
    const choose = (id: string) => {
      this.guide.reset();
      this.save(key + '.current', id);
      this.picker = null;
      this.hint = false;
      u.reset();
    };
    if (this.picker === 'puzzles') {
      u.chapter('quest-canyon.jpg', '选择题目', pieceLabels[group] + ' · ' + depthLabels[depth], ['更换题组', () => this.chooseGroup()]);
      this.paginate(pool.length, this.puzzlePage, p => this.puzzlePage = p);
      for (const [i, p] of pool.slice(this.puzzlePage * pageSize, (this.puzzlePage + 1) * pageSize).entries())
        u.row([['第 ' + (1 + this.puzzlePage * pageSize + i) + ' 题 · 执' + colorName(p.side) + ' · ' + p.rating + (entries[p.id]?.done ? ' ✓' : ''), () => choose(p.id)]]);
      return true;
    }
    const history = savedHistory(puzzle, entries[puzzle.id]);
    const { board, result } = matePosition(puzzle, history);
    const solved = !!result?.isCheckmate;
    const remaining = depth - Math.floor(history.length / 2);
    const boardKey = puzzle.id + ':' + history.join(' ');
    const advance = (move: Attempt) =>
      advanceMate(puzzle, history, coordinates(move).replace('–', ''));
    const mate: MoveTask = {
      kind: 'board', board, side: puzzle.side, topic: pieceLabels[group] + '将死',
      prompt: '一步将死对手。', why: motifs[group], accepts: move => !!advance(move),
    };
    const write = (next: string[]) => {
      const latest = this.read<Record<string, MateEntry>>(key, {});
      // Keep Web's first-attempt statistics when replaying a shared puzzle.
      const previous = latest[puzzle.id];
      this.save(key, { ...latest, [puzzle.id]: {
        ...previous, history: next, done: previous?.done || next.length === 2 * depth - 1,
      } });
      this.hint = false;
      this.guide.reset();
      u.notice = '';
    };
    u.chapter('quest-canyon.jpg', pieceLabels[group] + ' · ' + depthLabels[depth],
      '第 ' + (index + 1) + ' 题 · 本组 ' + count + '/' + pool.length, ['更换题组', () => this.chooseGroup()]);
    u.playArea(() => u.board(
      boardKey, board, puzzle.side, result?.move ?? null, solved,
      move => {
        const next = advance(move);
        if (depth === 1) this.record('mate/catalog-' + puzzle.id, !!next, this.guide.assistance);
        if (next) write(next);
        else {
          if (depth === 1) this.guide.missed(mate);
          else u.notice = '这步无法保证在 ' + remaining + ' 手内用' + pieceLabels[group] + '将死。';
          return 'invalid';
        }
      },
      puzzle.side,
      depth === 1 && !solved ? this.guide.highlight : undefined,
    ), () => {
      const hint = continuations(puzzle, history)[0]?.[history.length];
      const clue = depth === 1 ? this.guide.text : this.hint && hint && '试算 ' + hint.slice(0, 2) + ' → ' + hint.slice(2);
      u.coach(solved ? '将死，本题通过' : '执' + colorName(puzzle.side) + ' · 剩余 ' + remaining + ' 手',
        solved ? explainMate(board, puzzle.side) : clue || motifs[group], solved);
      if (solved) u.row([['下一题', () => choose(pool[(index + 1) % pool.length].id)], ['重练本题', () => write([])]], true);
      const actions: [string, Action][] = [['选题', () => {
        this.puzzlePage = Math.floor(index / pageSize);
        this.picker = 'puzzles';
        u.reset();
      }]];
      if (!solved && depth === 1) actions.push(this.guide.button(u, boardKey, mate));
      else if (!solved) actions.push([this.hint ? '收起提示' : '查看提示', () => {
        this.hint = !this.hint;
        u.notice = '';
      }]);
      u.row(actions);
      if (history.length) u.text('实走 ' + history.join('　'), 14);
    });
    return true;
  }
}
