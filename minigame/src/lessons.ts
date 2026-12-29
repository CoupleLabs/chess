import {modal} from './platform';
import {
  campCourses, drillCleared, enterCampLevel, readCamp, recordDrill,
  type CampLevel,
} from '../../src/learning/rankedCamp';
import {
  beginnerEventKey, beginnerGuides, beginnerUnits, beginnerWorldTrail,
  findBeginnerStation, pieceLabel, promotionNames, readBeginnerProgress, recordBeginnerAnswer,
  saveBeginnerProgress, totalBeginnerStations, type BeginnerProgress,
} from '../../src/learning/beginnerCourse';
import { ChessEngine } from '../../src/engine';
import { playChessSound } from './sound';
import { campReply } from '../../src/learning/campDrills';
import { academyKey } from '../../src/learning/dailyTasks';
import type { PracticeJournal } from '../../src/learning/practiceJournal';
import { PracticeGuide } from './practiceGuide';
import { advanceMate, matePosition } from '../../src/learning/catalog/mateCatalog';
import {
  readBook,
  saveBook,
  recordExamAnswer,
  startExam,
  accessibleStage,
  passed,
  retryTask,
  score,
  recordPractice,
  type Answer,
} from '../../src/learning/assessment';
import { stages, worldTrail, coordinates, type MoveTask, type Task } from '../../src/learning/curriculum';
import {
  readActiveOpening,
  openingIds,
  openings,
  readProgress,
  saveProgress,
  saveActiveOpening,
  positionAfter,
  square,
  type Opening,
} from '../../src/learning/openings';
import {
  readMateProgress,
  saveMateProgress,
  puzzles,
  tryMove,
  missedMate,
  type Attempt,
} from '../../src/learning/matePuzzles';
import {
  readTwoMoveProgress,
  saveTwoMoveProgress,
  twoMovePuzzles,
  analyzeFirst,
  afterReply,
} from '../../src/learning/twoMovePuzzles';
import { openingStories } from '../../src/learning/openingStories';
import { positionsEqual, type MoveResult, type Position } from '../../src/types';
import type { CanvasUI, Pin } from './canvas';
import type { SaveStorage } from '../../src/account/contracts';

export function chapterArt(terrain: string) {
  const scenery: Record<string, string> = { pawn: 'map', knight: 'forest', bishop: 'bridge', rook: 'valley', king: 'castle' };
  return 'quest-' + (scenery[terrain] ?? terrain) + '.jpg';
}

export class Lessons {
  region = false;
  private openingView: 'board' | 'books' | 'story' = 'board';
  private observedLevel: number | null = null;
  private hint = false;
  private guide = new PracticeGuide();
  private examPaused = false;
  private rank: number | null = null;
  private drill = '';
  private campLevel: CampLevel | null = null;
  private campGuide: number | null = null;
  private campSummary = false;
  private campResponse: MoveResult | null = null;
  private campMateMoves: string[] = [];
  private beginnerUnitId: string | null = null;
  private beginnerStation = '';
  private beginnerBag: 'guide' | 'mistakes' | null = null;
  private beginnerPage = 0;
  private beginnerRetry = false;
  private beginnerPromotion: Attempt | null = null;
  private beginnerSpotSelected: Position | null = null;
  get hasCampBoard() {
    const campBoard =
      this.campLevel?.stations.some(([id, task]) => id === this.drill && task.kind !== 'choice') ?? false;
    const beginnerBoard =
      !!this.beginnerStation && findBeginnerStation(this.beginnerStation)?.station.kind !== 'choice';
    return campBoard || beginnerBoard;
  }
  scene(page: string) {
    if (page === 'beginner')
      return ['beginner', this.beginnerUnitId, this.beginnerStation, this.beginnerBag].join(':');
    if (page === 'camp')
      return ['camp', this.rank, this.campLevel?.grade, this.drill, this.campGuide, this.campSummary].join(':');
    if (page === 'openings')
      return page + ':' + this.openingView + ':' + readActiveOpening('default', this.storage());
    if (page === 'academy') {
      const book = readBook('default', this.storage());
      return [
        page,
        this.region,
        book.stage,
        book.chapter,
        this.task,
        this.bag,
        this.drill,
        !!book.draft && !this.examPaused,
      ].join(':');
    }
    return page;
  }
  private startDrill(id: string) {
    this.drill = id;
    this.guide.reset();
    this.correct = false;
    this.solvedPosition = null;
    this.campResponse = null;
    this.campMateMoves = [];
    this.ui.reset();
  }
  private openCampLevel(rank: number, level: CampLevel, resume = false) {
    this.rank = rank;
    this.campLevel = level;
    this.campSummary = false;
    const storage = this.storage();
    enterCampLevel(storage, level.grade);
    const book = readCamp(storage);
    const next = resume && level.stations.find(([id]) => !drillCleared(book, campCourses[rank].id, id));
    this.startDrill(next ? next[0] : '');
    this.campSummary = resume && !next;
  }
  resumeCamp() {
    const { current } = readCamp(this.storage());
    if (!current) return;
    const rank = campCourses.findIndex((c) => c.levels.some((level) => level.grade === current));
    const level = campCourses[rank]?.levels.find((level) => level.grade === current);
    if (level) this.openCampLevel(rank, level, true);
  }
  camp() {
    const u = this.ui,
      s = this.storage(),
      book = readCamp(s);
    const total = (levels: CampLevel[]) => levels.reduce((n, level) => n + level.stations.length, 0);
    const count = (course: (typeof campCourses)[number], levels = course.levels) =>
      levels.reduce((n, level) => n + level.stations.filter(([id]) => drillCleared(book, course.id, id)).length, 0);
    if (this.campGuide !== null) {
      const index = this.campGuide, course = campCourses[index];
      u.chapter(course.art, '分级指南', course.rank + ' · ' + (index + 1) + ' / ' + campCourses.length);
      u.text('课程借鉴棋士逐级晋升的方式，通关记录用于游戏内学习。', 15);
      for (const level of course.levels) u.coach(level.grade + ' · ' + level.title, level.goal);
      const pages: [string, () => void][] = [];
      if (index > 0) pages.push(['上一页', () => this.turnCampGuide(index - 1)]);
      pages.push(['合上指南', () => this.turnCampGuide(null)]);
      if (index + 1 < campCourses.length) pages.push(['下一页', () => this.turnCampGuide(index + 1)]);
      u.row(pages);
      return;
    }
    if (this.rank === null) {
      const levels = campCourses.flatMap((c) => c.levels);
      u.chapter('quest-observatory.jpg', '棋士训练营', levels.length + ' 级 · ' + total(levels) + ' 关',
        ['📖 分级指南', () => this.turnCampGuide(0)]);
      u.trail(levels.map(l=>l.grade),Math.max(0,levels.findIndex(l=>l.grade===book.current)),0,i=>{
        const next=levels[i];
        this.openCampLevel(campCourses.findIndex(c=>c.levels.includes(next)),next);
      },true);
      campCourses.forEach((c, i) =>
        u.courseCard(c.art, c.rank, c.skill, count(c) + ' / ' + total(c.levels), () => {
          this.rank = i;
          u.reset();
        }),
      );
      return;
    }
    const rank = this.rank, course = campCourses[rank], level = this.campLevel;
    if (!level) {
      u.chapter(course.art, course.rank, course.skill);
      for (const chapter of course.levels) {
        const size = total([chapter]), progress = count(course, [chapter]);
        u.courseCard(course.art, chapter.grade, chapter.title, progress === size ? '已通关' : progress + ' / ' + size,
          () => this.openCampLevel(rank, chapter));
      }
      return;
    }
    const stations = level.stations;
    const index = stations.findIndex(([id]) => id === this.drill);
    const task = stations[index]?.[1];
    const finished = (id: string) => drillCleared(book, course.id, id);
    const done = count(course, [level]);
    const practiceDone = stations.slice(0, level.practiceCount).filter(([id]) => finished(id)).length;
    const unfinishedIndex = stations.findIndex(([id]) => !finished(id));
    const unfinished = stations[unfinishedIndex];
    if (this.campSummary) {
      const next = course.levels[course.levels.indexOf(level) + 1] ?? campCourses[rank + 1]?.levels[0];
      const nextRank = next && !course.levels.includes(next) ? rank + 1 : rank;
      u.chapter(course.art, level.grade + '通关', course.rank + ' · ' + level.title);
      u.coach('通过验收 · ' + done + ' / ' + stations.length, level.goal, true);
      if (next) u.row([['挑战' + next.grade, () => this.openCampLevel(nextRank, next)]], true);
      u.row([['回到关卡', () => {
        this.campSummary = false;
        this.startDrill('');
      }]]);
      return;
    }
    if (!task) {
      u.chapter(course.art, level.title, level.grade + ' · 练习 ' + practiceDone + '/' + level.practiceCount
        + ' · 验收 ' + (done - practiceDone) + '/' + (stations.length - level.practiceCount));
      u.coach('本级目标', level.goal);
      u.row([[
        unfinished ? (done ? '继续闯关' : '开始闯关') : '查看通关结果',
        () => {
          this.startDrill(unfinished?.[0] ?? '');
          this.campSummary = !unfinished;
        },
      ]], true);
      stations.forEach(([id, drill], i) => {
        const checkpoint = i >= level.practiceCount;
        const locked = checkpoint && !finished(id) && i > unfinishedIndex;
        const status = finished(id) ? '已完成' : locked ? '待解锁' : '可挑战';
        u.courseCard(course.art, drill.topic,
          checkpoint ? '验收 · 第 ' + (i - level.practiceCount + 1) + ' 题' :
            drill.kind === 'mate' ? '走完强制将杀' : drill.kind === 'line' ? '走完整段变化' :
              drill.kind === 'board' ? '在棋盘上走子' : '选出你的判断',
          status, locked ? undefined : () => this.startDrill(id));
      });
      return;
    }
    const checkpoint = index >= level.practiceCount;
    const key = 'camp/' + course.id + '/' + this.drill;
    const heading = () => u.chapter(course.art, task.topic,
      this.bag ? '错题重练' : level.grade + ' · ' + (checkpoint ? '验收 · 第 ' + (index - level.practiceCount + 1) + ' 题' : '第 ' + (index + 1) + ' 关'));
    const answer = (correct: boolean) => {
      this.record('academy/camp-' + course.id + '/' + this.drill, correct, this.guide.assistance);
      recordDrill(s, course.id + '/' + this.drill, correct);
      this.correct = correct;
      u.notice = correct ? task.why : checkpoint ? '再检查局面，试试另一种走法或判断。' : '这一步还没完成目标，再试一次。';
    };
    const next = () => {
      if (!this.correct) return;
      if (this.bag) {
        u.row([['收好错题', () => {
          this.rank = null;
          this.campLevel = null;
          this.startDrill('');
        }]], true);
      } else {
        const label = !unfinished ? '查看通关结果' : unfinishedIndex < level.practiceCount ? '下一关' :
          checkpoint ? '下一题验收' : '开始验收';
        u.row([[label, () => {
          this.startDrill(unfinished?.[0] ?? '');
          this.campSummary = !unfinished;
        }]], true);
      }
    };
    if (task.kind === 'mate') {
      const history = this.campMateMoves;
      const { board, result } = matePosition(task.puzzle, history);
      const remaining = task.puzzle.depth - Math.floor(history.length / 2);
      u.playArea(
        () => u.board(key + ':' + history.length, board, task.puzzle.side, result?.move ?? null, this.correct, (move) => {
          const continuation = advanceMate(task.puzzle, history, coordinates(move).replace('–', ''));
          if (!continuation) {
            answer(false);
            u.notice = '这步无法保证在 ' + remaining + ' 步内将死。';
            return 'invalid';
          }
          this.campMateMoves = continuation;
          if (continuation.length === 2 * task.puzzle.depth - 1) {
            answer(true);
            return 'finish';
          }
        }),
        () => {
          u.coach(this.correct ? '将死，本题通过' : '还需 ' + remaining + ' 步',
            history.length ? '对手已应手，继续走出强制变化。' : task.prompt, this.correct, true);
          next();
        },
        heading,
      );
      return;
    }
    if (task.kind !== 'line') {
      this.question(key, task, (a) => answer(a.correct), next, heading, !checkpoint);
      return;
    }
    const reply = this.campResponse, position = this.solvedPosition ?? reply;
    u.playArea(
      () => u.board(
        key + (reply ? '/reply' : ''), position?.newBoard ?? task.board, task.side,
        position?.move ?? null, this.correct,
        (move, result) => {
          if (reply) {
            const correct = task.finishes(move, result);
            this.solvedPosition = correct ? result : null;
            answer(correct);
            return correct ? 'finish' : 'invalid';
          } else {
            const response = task.accepts(move, result) ? campReply(task, result) : null;
            if (response) this.campResponse = response;
            else {
              answer(false);
              return 'invalid';
            }
          }
        },
      ),
      () => {
        u.coach(this.correct ? '通过本关' : reply ? '对手已应手 · 第 2 手' : '轮到你 · 第 1 手',
          reply ? task.followUp : task.prompt, this.correct, true);
        next();
      },
      heading,
    );
  }
  private turnCampGuide(page: number | null) {
    this.campGuide = page;
    this.ui.reset();
  }
  leaveCourse() {
    this.guide.reset();
    this.rank = null;
    this.campLevel = null;
    this.campGuide = null;
    this.campSummary = false;
    this.campResponse = null;
    this.campMateMoves = [];
    this.drill = '';
    this.correct = false;
    this.solvedPosition = null;
    this.observedLevel = null;
    this.openingView = 'board';
    this.hint = false;
    this.beginnerUnitId = null;
    this.beginnerStation = '';
    this.beginnerBag = null;
    this.beginnerPage = 0;
    this.beginnerRetry = false;
    this.beginnerPromotion = null;
    this.beginnerSpotSelected = null;
  }
  back(page: string) {
    if (page === 'beginner') {
      if (this.beginnerStation) {
        this.beginnerStation = '';
        this.beginnerRetry = false;
        this.beginnerPromotion = null;
        this.beginnerSpotSelected = null;
        this.correct = false;
        this.solvedPosition = null;
        this.hint = false;
        return true;
      }
      if (this.beginnerBag) {
        this.beginnerBag = null;
        return true;
      }
      if (this.beginnerUnitId) {
        this.beginnerUnitId = null;
        return true;
      }
    }
    if (page === 'camp' || (page === 'academy' && this.bag && this.drill)) {
      if (this.campGuide !== null) {
        this.campGuide = null;
        return true;
      }
      if (this.drill || this.campSummary) {
        this.campSummary = false;
        this.startDrill('');
        if (this.bag) {
          this.rank = null;
          this.campLevel = null;
        }
        return true;
      }
      if (this.campLevel) {
        this.campLevel = null;
        return true;
      }
      if (this.rank !== null) {
        this.rank = null;
        return true;
      }
    }
    if (page === 'openings' && this.openingView !== 'board') {
      this.openingView = 'board';
      return true;
    }
    if (page === 'academy') {
      if (!this.examPaused && readBook('default', this.storage()).draft) {
        this.examPaused = true;
        this.region = true;
        return true;
      }
      if (this.task) {
        this.task = '';
        this.guide.reset();
        this.correct = false;
        this.solvedPosition = null;
        return true;
      }
      if (this.bag) {
        this.bag = null;
        return true;
      }
      if (this.region) {
        this.region = false;
        return true;
      }
    }
    return false;
  }
  task = '';
  correct = false;
  private solvedPosition: MoveResult | null = null;
  bag: 'scores' | 'mistakes' | null = null;
  page = 0;
  private readonly ui: CanvasUI;
  private readonly storage: () => SaveStorage;
  private record: PracticeJournal['record'];
  constructor(ui: CanvasUI, storage: () => SaveStorage, record: PracticeJournal['record']) {
    this.record = record;
    this.ui = ui;
    this.storage = storage;
  }
  reset() {
    this.guide.reset();
    this.examPaused = false;
    this.region = false;
    this.task = '';
    this.correct = false;
    this.bag = null;
    this.page = 0;
  }
  resumeRegion() {
    this.reset();
    this.region = true;
    this.examPaused = true;
  }
  tactics(two: boolean, chooseGroup: () => void) {
    const u = this.ui,
      s = this.storage(),
      one = readMateProgress('default', s),
      pair = two ? readTwoMoveProgress('default', s) : null;
    const frontier = pair?.level ?? one.level,
      level = this.observedLevel ?? frontier,
      bank = two ? twoMovePuzzles : puzzles,
      puzzle = bank[level],
      line = pair?.lines[level];
    const defense = line ? afterReply(puzzle, line) : null,
      win = two ? line?.finish : one.wins[level];
    const start = { board: defense?.newBoard ?? puzzle.board, side: puzzle.side };
    const boardKey = puzzle.id + ':' + !!line;
    const mate: MoveTask = {
      ...puzzle, kind: 'board', topic: puzzle.title, prompt: '一步将死对手。', why: puzzle.explanation,
      accepts: (_, result) => result.isCheckmate,
    };
    const won = win && tryMove(start, win, defense?.move);
    const solved = pair ? pair.lines.filter((l) => l.finish).length : one.wins.length;
    u.chapter(
      two ? 'quest-canyon.jpg' : 'quest-windmill.jpg',
      puzzle.title,
      (two ? '二步杀' : '一步杀') + ' · 第 ' + (level + 1) + ' 关',
      ['分类题库', chooseGroup],
    );
    u.trail(
      bank.map((item) => item.title),
      level,
      solved,
      (i) => {
        if (level !== i) this.guide.reset();
        this.observedLevel = i === frontier ? null : i;
        this.hint = false;
        u.notice = '';
      },
    );
    u.playArea(
      () =>
        u.board(
          boardKey,
          won?.newBoard ?? start.board,
          puzzle.side,
          defense?.move ?? null,
          !!won,
          (move, result) => {
            if (pair && !line) {
              const analysis = analyzeFirst(result);
              if (!analysis.forced) {
                u.notice = '对手仍有解法，请再试一步。';
                return 'invalid';
              }
              saveTwoMoveProgress(
                { level, lines: [...pair.lines, { first: move, reply: analysis.replies[0] }] },
                'default',
                s,
              );
              return;
            }
            if (!two) this.record('mate/' + puzzle.id, result.isCheckmate, this.guide.assistance);
            if (!result.isCheckmate) {
              if (two) u.notice = missedMate(result);
              else this.guide.missed(mate);
              return 'invalid';
            }
            if (pair && line)
              saveTwoMoveProgress(
                { level, lines: [...pair.lines.slice(0, level), { ...line, finish: move }] },
                'default',
                s,
              );
            else saveMateProgress({ level, wins: [...one.wins, move] }, 'default', s);
          },
          puzzle.side,
          !two && !won ? this.guide.highlight : undefined,
        ),
      () => {
        const color = puzzle.side === 'white' ? '白' : '黑';
        const goal = two
          ? line
            ? '对手已经应了一步。现在轮到你将死它！'
            : '你走' + color + '棋。先将军或封住逃路，再找下一步将杀。'
          : '你走' + color + '棋。只走一步，让对方的王无处可逃。';
        const clue = two ? this.hint && puzzle.hint : this.guide.text;
        u.coach(
          won ? '点亮了一颗星！' : clue ? '小马的锦囊' : '小马向导',
          won ? puzzle.explanation : clue || goal,
          !!won,
        );
        if (won) {
          const last = level + 1 === bank.length;
          u.row(
            [
              [
                last ? '重新闯关' : '下一关',
                async () => {
                  if(last && !(await modal('重新闯关？','将清空这组精选关卡的进度，从第一关重新开始。')))return;
                  u.notice = '';
                  this.hint = false;
                  this.guide.reset();
                  if (level < frontier) {
                    this.observedLevel = level + 1 === frontier ? null : level + 1;
                    return;
                  }
                  this.observedLevel = null;
                  if (pair)
                    saveTwoMoveProgress(
                      { level: last ? 0 : level + 1, lines: last ? [] : pair.lines },
                      'default',
                      s,
                    );
                  else
                    saveMateProgress(
                      { level: last ? 0 : level + 1, wins: last ? [] : one.wins },
                      'default',
                      s,
                    );
                },
              ],
            ],
            true,
          );
        } else if (!two) u.row([this.guide.button(u, boardKey, mate)],true);
        else
          u.row([
            ['重试',()=>{
              if(pair&&line&&level===frontier)saveTwoMoveProgress({level,lines:pair.lines.slice(0,level)},'default',s)
              this.hint=false
              u.reset()
            }],
            [
              this.hint ? '收起锦囊' : '查看提示',
              () => {
                this.hint = !this.hint;
                u.notice = '';
              },
            ],
          ]);
      },
    );
  }
  openings(openCatalog: () => void) {
    const u = this.ui,
      s = this.storage(),
      id = readActiveOpening('default', s),
      course: Opening = openings[id],
      p = readProgress(id, 'default', s),
      step = course.steps[p.step];
    const story = id === 'italian' || id === 'spanish' ? openingStories[id] : null;
    const openingArt: Record<string, string> = {
      italian: 'quest-observatory.jpg',
      spanish: 'quest-bridge.jpg',
      queensGambit: 'quest-castle.jpg',
      sicilian: 'quest-harbor.jpg',
    };
    const art = openingArt[id] ?? 'quest-observatory.jpg';
    if (this.openingView === 'books') {
      u.chapter('quest-observatory.jpg', '开局故事书', '选择一本继续冒险', ['完整开局目录', openCatalog]);
      for (const k of openingIds) {
        const status = readProgress(k, 'default', s);
        u.row([
          [
            openings[k].title +
              ' · ' +
              (status.mastered ? '已掌握' : status.step + '/' + openings[k].steps.length + ' 步'),
            () => {
              saveActiveOpening(k, 'default', s);
              this.openingView = 'board';
              u.reset();
            },
          ],
        ]);
      }
      return;
    }
    if (this.openingView === 'story' && story) {
      u.chapter(art, story.story.heading, course.title);
      u.coach('故事里的任务', step ? story.story.text : story.story.ending);
      if (step && p.phase === 'guided') u.text(story.steps[p.step].line);
      u.row(
        [
          [
            '回到棋盘',
            () => {
              this.openingView = 'board';
              u.reset();
            },
          ],
        ],
        true,
      );
      return;
    }
    u.chapter(
      art,
      story?.story.heading ?? course.title,
      course.title + ' · ' + (p.phase === 'guided' ? '跟着小马走' : '独立挑战'),
      ['完整开局目录', openCatalog],
    );
    u.trail(
      course.steps.map((t, i) => story?.steps[i].title ?? t.title),
      p.step,
      p.step,
    );
    const pos = positionAfter(course, p.step),
      guided = p.phase === 'guided',
      side = course.initialWhiteMove ? 'black' : 'white';
    u.playArea(
      () =>
        u.board(
          id + ':' + p.step + ':' + p.phase,
          pos.board,
          side,
          pos.lastMove,
          !step,
          (a) => {
            if (!positionsEqual(a.from, square(step.from)) || !positionsEqual(a.to, square(step.to))) {
              u.notice =
                step.alternative &&
                positionsEqual(a.from, square(step.from)) &&
                positionsEqual(a.to, square(step.alternative.to))
                  ? step.alternative.feedback
                  : '这条路也能走。这一关试试故事里的走法。';
              return 'invalid';
            }
            const next = p.step + 1;
            saveProgress(
              id,
              { ...p, step: next, mastered: p.mastered || (!guided && next === course.steps.length) },
              'default',
              s,
            );
            if (next === course.steps.length) return 'finish';
          },
          side,
          step && guided ? { from: square(step.from), to: square(step.to) } : undefined,
        ),
      () => {
        const action = step && story?.steps[p.step].action;
        u.coach(
          !step ? '这一章完成啦！' : guided ? action || step.title : '轮到你带路',
          !step
            ? course.summary
            : guided
              ? '先点 ' +
                step.from.toUpperCase() +
                '，再点 ' +
                step.to.toUpperCase() +
                '。' +
                (story?.steps[p.step].line ?? step.guide ?? '')
              : '试着记起第 ' + (p.step + 1) + ' 步，走出' + course.title + '。',
          !step,
        );
        if (!step)
          u.row(
            [
              [
                guided ? '独立挑战' : '重新跟练',
                () => {
                  u.notice = '';
                  saveProgress(id, { ...p, phase: guided ? 'challenge' : 'guided', step: 0 }, 'default', s);
                },
              ],
            ],
            true,
          );
        const actions: [string, () => void][] = [
          [
            '换一本开局',
            () => {
              this.openingView = 'books';
              u.reset();
            },
          ],
        ];
        if (step && guided)
          u.row(
            [
              [
                '看小马示范',
                () => {
                  const via = story?.steps[p.step].demo.via;
                  u.demonstrate(
                    id + ':' + p.step + ':' + p.phase,
                    { from: square(step.from), to: square(step.to) },
                    via ? square(via) : undefined,
                  );
                },
              ],
            ],
            true,
          );
        if (story)
          actions.unshift([
            '读故事',
            () => {
              this.openingView = 'story';
              u.reset();
            },
          ]);
        u.row(actions);
      },
    );
  }
  practice(key: string, task: Task, answer: (a: Answer) => void, controls: () => void) {
    this.question(key, task, a => {
      answer({ ...a, assistance: this.guide.assistance });
      this.correct = a.correct;
      this.ui.notice = a.correct ? '答对了。' + task.why : '再想想，试试别的答案。';
    }, controls, undefined, true);
  }
  private question(key: string, t: Task, answer: (a: Answer) => void, controls?: () => void, heading?: () => void, guided = false) {
    const u = this.ui;
    if (t.kind === 'choice') {
      heading?.();
      u.coach(controls && this.correct ? '通过本关' : '选一选', t.prompt, !!controls && this.correct, !!controls);
      if (controls && this.correct) {
        controls();
        return;
      }
      t.options.forEach((text, i) =>
        u.row([
          [
            text,
            () => {
              if (!this.correct) {
                const correct = i === t.answer;
                answer({ text, correct });
                playChessSound(correct ? 'finish' : 'invalid');
              }
            },
          ],
        ]),
      );
    } else {
      const position = this.correct ? this.solvedPosition : null;
      u.playArea(
        () =>
          u.board(
            key,
            position?.newBoard ?? t.board,
            t.side,
            position?.move ?? t.lastMove ?? null,
            this.correct,
            (a, r) => {
              const correct = t.accepts(a, r);
              this.solvedPosition = correct ? r : null;
              answer({ text: coordinates(a), correct });
              if (guided && !correct) {
                this.guide.missed(t);
                if (this.guide.text) u.notice = '';
              }
              return correct ? 'finish' : 'invalid';
            },
            t.side,
            guided && !this.correct ? this.guide.highlight : undefined,
          ),
        () => {
          const clue = guided && !this.correct && this.guide.text;
          if (guided && !this.correct) u.row([this.guide.button(u, key, t)]);
          u.coach(this.correct ? '这一站完成啦！' : clue ? '小马的锦囊' : '小马的任务',
            clue ? t.prompt + '\n' + clue : t.prompt, this.correct, !!controls);
          controls?.();
        },
        heading,
      );
    }
  }
  academy() {
    const u = this.ui,
      s = this.storage(),
      book = readBook('default', s),
      stage = stages[book.stage],
      save = (b: typeof book) => saveBook('default', b, s);
    if (book.draft && !this.examPaused) {
      const d = book.draft,
        i = d.answers.length;
      u.chapter('quest-castle.jpg', '城堡验收', '第 ' + (i + 1) + ' / ' + d.questions.length + ' 题');
      this.question('exam' + d.attemptId + i, stages[d.stage].exam[d.questions[i]], (a) => {
        const next = recordExamAnswer(book, a);
        save(next);
        if (!next.draft) {
          this.bag = 'scores';
          this.page = next.results.length - 1;
        }
      });
      return;
    }
    if (this.task) {
      const key = this.task,
        t = retryTask(key);
      if (!t) {
        this.task = '';
        u.invalidate();
        return;
      }
      u.chapter('quest-windmill.jpg', t.topic, this.bag ? '错题重练' : stage.region + ' · 练习');
      this.practice(key, t, (a) => {
        const [region, kind, index] = key.split('/');
        if (kind === 'practice') {
          const level = Number(region), station = Number(index);
          save(recordPractice(book, level, station, a, this.bag === 'mistakes'));
          this.record(academyKey(level, station), a.correct, a.assistance);
        } else if (a.correct) save({ ...book, mistakes: book.mistakes.filter(m => m !== key) });
      }, () => {
        if (!this.correct) return;
        const chapter = stage.chapters.find((c) => c.id === book.chapter) ?? stage.chapters[0];
        const station = Number(key.split('/')[2]),
          next = chapter.stations[chapter.stations.indexOf(station) + 1];
        const leave = () => {
          this.task = '';
          this.guide.reset();
          this.correct = false;
          this.solvedPosition = null;
          u.reset();
        };
        if (this.bag) u.row([['收好错题', leave]], true);
        else
          u.row(
            [
              ['回到地图', leave],
              [
                next !== undefined ? '下一站' : '前往城堡验收',
                () => {
                  leave();
                  if (next !== undefined) this.task = book.stage + '/practice/' + next;
                  else {
                    this.examPaused = false;
                    if (!book.draft) save({ ...book, draft: startExam(book.stage, book.results) });
                  }
                },
              ],
            ],
            true,
          );
      });
      return;
    }
    if (this.bag) {
      if (this.drill) {
        this.camp();
        return;
      }
      const camp = readCamp(s),
        allMistakes = [...book.mistakes, ...camp.mistakes.map((id) => 'camp/' + id)];
      u.chapter(
        this.bag === 'scores' ? 'quest-castle.jpg' : 'quest-orchard.jpg',
        this.bag === 'scores' ? '星章收藏册' : '错题修理铺',
        '冒险背包',
      );
      u.row([
        [
          '错题',
          () => {
            this.bag = 'mistakes';
            this.page = 0;
          },
        ],
        [
          '成绩',
          () => {
            this.bag = 'scores';
            this.page = 0;
          },
        ],
      ]);
      const mistakes = this.bag === 'mistakes',
        count = mistakes ? allMistakes.length : book.results.length;
      this.page = clampPage(this.page, count);
      if (!count) {
        u.collectionCard(
          mistakes ? '错题袋是空的' : '第一枚星章等着你',
          mistakes
            ? '走错的题会收进宝箱，重练成功就能把它取出来。'
            : '完成一次四题验收，就能翻看自己的城堡成绩单。',
          mistakes ? 'island-chest.png' : 'island-castle.png',
        );
        u.trainingRecord([
          {
            name: '地图练习',
            piece: 'white-pawn',
            count: book.learned.length,
            total: stages.reduce((n, s) => n + s.practice.length, 0),
          },
          {
            name: '分级训练',
            piece: 'white-knight',
            count: camp.cleared.length,
            total: campCourses.flatMap((c) => c.levels).reduce((n, level) => n + level.stations.length, 0),
          },
          { name: '地区通关', piece: 'white-king', count: new Set(book.results.filter(passed).map(result => result.stage)).size, total: stages.length },
        ]);
        u.row(
          [
            [
              mistakes ? '试一道练习' : book.draft ? '继续验收' : '挑战城堡',
              () => {
                this.bag = null;
                this.correct = false;
                this.region = true;
                if (mistakes)
                  this.task =
                    book.stage +
                    '/practice/' +
                    Math.max(
                      0,
                      stage.practice.findIndex((_, i) => !book.learned.includes(book.stage + '-' + i)),
                    );
                else {
                  this.examPaused = false;
                  if (!book.draft) save({ ...book, draft: startExam(book.stage, book.results) });
                }
                u.reset();
              },
            ],
          ],
          true,
        );
        return;
      }
      if (mistakes) {
        const key = allMistakes[this.page],
          [, rankId, drillId] = key.split('/');
        const rank = key.startsWith('camp/') ? campCourses.findIndex((c) => c.id === rankId) : -1;
        const level = campCourses[rank]?.levels.find((level) => level.stations.some(([id]) => id === drillId));
        const t = level ? level.stations.find(([id]) => id === drillId)?.[1] : retryTask(key);
        u.coach(t?.topic ?? '重练', t?.prompt ?? '');
        u.row([
          [
            '重练此题',
            () => {
              if (level) {
                this.rank = rank;
                this.campLevel = level;
                this.startDrill(drillId);
                return;
              }
              this.task = key;
              this.correct = false;
            },
          ],
        ]);
      } else {
        const r = book.results[this.page];
        u.collectionCard(
          stages[r.stage].name + ' · ' + score(r) + ' 分',
          '本次答对 ' +
            r.answers.filter((a) => a.correct).length +
            ' / ' +
            r.questions.length +
            ' 题。翻看每一道题的答法。',
          'island-castle.png',
        );
        r.questions.forEach((id, i) => {
          const task = stages[r.stage].exam[id];
          u.text((r.answers[i].correct ? '✓ ' : '× ') + task.topic + '　' + r.answers[i].text);
          u.text(task.why, 14);
        });
      }
      u.text(this.page + 1 + ' / ' + count, 14);
      u.row([
        [
          '上一页',
          () => {
            this.page = clampPage(this.page - 1, count);
          },
        ],
        [
          '下一页',
          () => {
            this.page = clampPage(this.page + 1, count);
          },
        ],
      ]);
      return;
    }
    const chapter = stage.chapters.find((c) => c.id === book.chapter) ?? stage.chapters[0];
    const art = chapterArt(chapter.terrain);
    u.chapter(
      this.region ? art : 'quest-map.jpg',
      this.region ? chapter.title : '成长地图',
      this.region
        ? stage.name +
            ' · ' +
            stage.practice[chapter.stations[0]].topic +
            ' · ' +
            chapter.stations.filter((i) => book.learned.includes(book.stage + '-' + i)).length +
            ' / ' +
            chapter.stations.length +
            ' 站'
        : '选择一处地标',
      [
        '🎒 冒险背包',
        () => {
          this.bag = 'mistakes';
          this.page = 0;
        },
      ],
    );
    if (this.region) u.row(stage.chapters.map((c) => [c.title, () => save({ ...book, chapter: c.id })]));
    const pins: Pin[] = this.region
      ? [
          ...chapter.stations.map((id, i) => ({
            name: stage.practice[id].topic,
            done: book.learned.includes(book.stage + '-' + id),
            at: chapter.trail[i],
            open: () => {
              this.correct = false;
              this.task = book.stage + '/practice/' + id;
            },
          })),
          {
            castle: true,
            name: book.draft ? '继续验收' : '城堡验收',
            at: chapter.trail[chapter.stations.length],
            open: () => {
              this.correct = false;
              this.examPaused = false;
              if (!book.draft) save({ ...book, draft: startExam(book.stage, book.results) });
            },
          },
        ]
      : stages.map((r, i) => ({
          name: r.region,
          skill: r.name + ' · ' + r.practice[0].topic,
          at: worldTrail[i],
          locked: i > accessibleStage(book),
          done: book.results.some(result => result.stage === i && passed(result)),
          open: () => {
            this.region = true;
            save({ ...book, stage: i, chapter: i === book.stage ? chapter.id : r.chapters[0].id });
          },
        }));
    u.map(this.region ? stage.id + chapter.id : 'world', pins, this.region ? art : 'quest-map.jpg');
  }

  beginner(openAcademy: () => void, openStories: () => void) {
    const u = this.ui,
      s = this.storage(),
      progress = readBeginnerProgress('default', s),
      save = (next: BeginnerProgress) => saveBeginnerProgress(next, 'default', s);

    const entry = this.beginnerStation ? findBeginnerStation(this.beginnerStation) : undefined;
    if (this.beginnerStation && entry) {
      const { unit, station, index } = entry;
      const boardKey = 'beginner/' + this.beginnerStation;
      const heading = () =>
        u.chapter(
          chapterArt(unit.terrain),
          station.topic,
          this.beginnerRetry
            ? '待巩固重练'
            : unit.name + ' · ' + unit.region + ' · 第 ' + (index + 1) + ' / ' + unit.stations.length + ' 站',
        );
      const answer = (correct: boolean, customNotice?: string) => {
        this.record(beginnerEventKey(unit.id, station.id), correct);
        save(recordBeginnerAnswer({ ...progress, unit: unit.id }, this.beginnerStation, correct));
        this.correct = correct;
        u.notice = correct ? station.why : (customNotice ?? '再看看提示或看一遍示范，换一种走法试试。');
      };
      const resetStation = (nextKey: string, nextUnitId = this.beginnerUnitId) => {
        this.beginnerStation = nextKey;
        this.beginnerUnitId = nextUnitId;
        this.beginnerRetry = false;
        this.beginnerPromotion = null;
        this.beginnerSpotSelected = null;
        this.correct = false;
        this.solvedPosition = null;
        this.hint = false;
        u.reset();
      };
      const nextStation = unit.stations[index + 1];
      const nextRow = () => {
        if (!this.correct) return;
        const latest = readBeginnerProgress('default', s);
        const allDone = latest.completed.length === totalBeginnerStations;
        if (this.beginnerRetry) {
          u.row([['收好错题', () => resetStation('')]], true);
          return;
        }
        const buttons: [string, () => void][] = [['回到地图', () => resetStation('')]];
        if (nextStation) {
          buttons.push(['下一站', () => resetStation(unit.id + '/' + nextStation.id)]);
        } else if (allDone) {
          buttons.push(['前往成长地图', openAcademy]);
        } else {
          buttons.push(['回新手村', () => resetStation('', null)]);
        }
        u.row(buttons, true);
      };

      if (station.kind === 'spot') {
        const targets = station.targets.map(square);
        const side = station.side ?? 'white';
        u.playArea(
          () =>
            u.board(
              boardKey,
              station.board,
              side,
              null,
              this.correct,
              () => {},
              side,
              undefined,
              {
                targets,
                showTargets: this.hint && !this.correct,
                selected: this.beginnerSpotSelected,
                onTap: (to) => {
                  const sq = String.fromCharCode(97 + to.col) + (8 - to.row);
                  const ok = station.targets.includes(sq);
                  this.beginnerSpotSelected = ok ? to : null;
                  if (ok) {
                    answer(true);
                    return 'finish';
                  }
                  const p = station.board[to.row][to.col];
                  answer(
                    false,
                    station.wrongHints?.[sq] ??
                      '你点的是 ' + sq.toUpperCase() + '（' + (p ? '这里是' + pieceLabel(p) : '这是空格') + '）。再找找目标吧！',
                  );
                  return 'invalid';
                },
              },
            ),
          () => {
            if (!this.correct) {
              u.row([
                ['看小马示范', () => u.demonstrateSpot(boardKey)],
                [
                  this.hint ? '收起提示' : '提示',
                  () => {
                    this.hint = !this.hint;
                    u.notice = '';
                  },
                ],
              ]);
            }
            u.coach(
              this.correct ? '这一站完成啦！' : '棋盘认子',
              this.correct ? station.why : station.prompt,
              this.correct,
              true,
            );
            nextRow();
            if (!this.correct) u.text(station.intro, 14, '#48665a');
          },
          heading,
        );
        return;
      }

      if (station.kind === 'choice') {
        heading();
        u.coach(
          this.correct ? '通过本关' : station.topic,
          this.correct ? station.why : station.intro + '\n' + station.prompt,
          this.correct,
          true,
        );
        if (this.correct) {
          nextRow();
          return;
        }
        station.options.forEach((text, i) =>
          u.row([
            [
              text,
              () => {
                if (!this.correct) {
                  const correct = i === station.answer;
                  answer(correct);
                  playChessSound(correct ? 'finish' : 'invalid');
                }
              },
            ],
          ]),
        );
        return;
      }

      const position = this.correct ? this.solvedPosition : null;
      u.playArea(
        () =>
          u.board(
            boardKey,
            position?.newBoard ?? station.board,
            station.side,
            position?.move ?? station.lastMove ?? null,
            this.correct || !!this.beginnerPromotion,
            (a, r) => {
              const piece = station.board[a.from.row][a.from.col];
              const promotionRow = piece?.color === 'white' ? 0 : 7;
              if (station.promotionChoices?.length && piece?.type === 'pawn' && a.to.row === promotionRow) {
                this.beginnerPromotion = a;
                u.notice = '小兵到达底线！请在面板中选择要升变成为哪个棋子。';
                return 'move';
              }
              const correct = station.accepts(a, r);
              this.solvedPosition = correct ? r : null;
              answer(correct, !correct ? station.feedbackFor?.(a, r) : undefined);
              return correct ? 'finish' : 'invalid';
            },
            station.side,
            this.hint && !this.correct && !this.beginnerPromotion
              ? { from: square(station.demo.from), to: square(station.demo.to) }
              : undefined,
          ),
        () => {
          if (!this.correct && this.beginnerPromotion && station.promotionChoices) {
            const pending = this.beginnerPromotion;
            u.row(
              station.promotionChoices.map((kind) => [
                '变' + promotionNames[kind],
                () => {
                  this.beginnerPromotion = null;
                  const result = ChessEngine.makeMove(
                    station.board,
                    pending.from,
                    pending.to,
                    station.lastMove,
                    kind,
                  );
                  const ok = station.accepts(pending, result);
                  this.solvedPosition = ok ? result : null;
                  answer(ok, !ok ? station.feedbackFor?.(pending, result) : undefined);
                  playChessSound(ok ? 'finish' : 'invalid');
                },
              ]),
              true,
            );
          } else if (!this.correct) {
            u.row([
              [
                '看小马示范',
                () =>
                  u.demonstrate(
                    boardKey,
                    { from: square(station.demo.from), to: square(station.demo.to) },
                    station.demo.via ? square(station.demo.via) : undefined,
                  ),
              ],
              [
                this.hint ? '收起提示' : '提示',
                () => {
                  this.hint = !this.hint;
                  u.notice = '';
                },
              ],
            ]);
          }
          u.coach(
            this.correct ? '这一站完成啦！' : '小马向导',
            this.correct ? station.why : station.prompt,
            this.correct,
            true,
          );
          nextRow();
          if (!this.correct) u.text(station.intro, 14, '#48665a');
        },
        heading,
      );
      return;
    }

    if (this.beginnerBag) {
      const isGuide = this.beginnerBag === 'guide';
      u.chapter('quest-orchard.jpg', isGuide ? '棋规图鉴' : '待巩固练习', '新手入门手册');
      u.row([
        [
          '棋规图鉴',
          () => {
            this.beginnerBag = 'guide';
            this.beginnerPage = 0;
          },
        ],
        [
          '待巩固 (' + progress.mistakes.length + ')',
          () => {
            this.beginnerBag = 'mistakes';
            this.beginnerPage = 0;
          },
        ],
      ]);
      if (isGuide) {
        this.beginnerPage = clampPage(this.beginnerPage, beginnerGuides.length);
        const card = beginnerGuides[this.beginnerPage];
        u.coach(
          card.title + ' · ' + (this.beginnerPage + 1) + '/' + beginnerGuides.length,
          card.summary + '\n' + card.detail,
        );
        u.row(
          [
            [
              '上一页',
              () => {
                this.beginnerPage = clampPage(this.beginnerPage - 1, beginnerGuides.length);
              },
            ],
            [
              '去本课练一练',
              () => {
                this.beginnerBag = null;
                this.beginnerUnitId = card.unitId;
                u.reset();
              },
            ],
            [
              '下一页',
              () => {
                this.beginnerPage = clampPage(this.beginnerPage + 1, beginnerGuides.length);
              },
            ],
          ],
          true,
        );
        return;
      }

      if (!progress.mistakes.length) {
        u.collectionCard(
          '待巩固已清空',
          '启蒙练习中走错的题会收进这里，走对后会自动移除。',
          'island-chest.png',
        );
        u.row(
          [
            ['前往成长地图', openAcademy],
            ['体验开局故事', openStories],
          ],
          true,
        );
        return;
      }
      this.beginnerPage = clampPage(this.beginnerPage, progress.mistakes.length);
      const key = progress.mistakes[this.beginnerPage],
        mistake = findBeginnerStation(key);
      if (mistake) {
        u.coach(mistake.unit.name + ' · ' + mistake.station.topic, mistake.station.prompt);
        u.row(
          [
            [
              '重练此题',
              () => {
                this.beginnerRetry = true;
                this.beginnerStation = key;
                this.beginnerPromotion = null;
                this.beginnerSpotSelected = null;
                this.correct = false;
                this.solvedPosition = null;
                this.hint = false;
                u.reset();
              },
            ],
          ],
          true,
        );
      }
      if (progress.mistakes.length > 1) {
        u.text(this.beginnerPage + 1 + ' / ' + progress.mistakes.length, 14);
        u.row([
          [
            '上一页',
            () => {
              this.beginnerPage = clampPage(this.beginnerPage - 1, progress.mistakes.length);
            },
          ],
          [
            '下一页',
            () => {
              this.beginnerPage = clampPage(this.beginnerPage + 1, progress.mistakes.length);
            },
          ],
        ]);
      }
      return;
    }

    if (this.beginnerUnitId) {
      const unit = beginnerUnits.find((item) => item.id === this.beginnerUnitId) ?? beginnerUnits[0];
      const art = chapterArt(unit.terrain);
      const doneCount = unit.stations.filter((st) => progress.completed.includes(unit.id + '/' + st.id)).length;
      u.chapter(art, unit.region, unit.name + ' · 已学 ' + doneCount + ' / ' + unit.stations.length + ' 站', [
        '📖 入门手册',
        () => {
          this.beginnerBag = 'guide';
          this.beginnerPage = 0;
        },
      ]);
      const pins: Pin[] = unit.stations.map((st, i) => ({
        name: st.topic,
        done: progress.completed.includes(unit.id + '/' + st.id),
        at: unit.trail[i],
        open: () => {
          this.beginnerStation = unit.id + '/' + st.id;
          this.beginnerRetry = false;
          this.beginnerPromotion = null;
          this.beginnerSpotSelected = null;
          this.correct = false;
          this.solvedPosition = null;
          this.hint = false;
        },
      }));
      u.map('beginner-' + unit.id, pins, art);
      return;
    }

    u.chapter(
      'quest-map.jpg',
      '新手村地图',
      '已学 ' + progress.completed.length + ' / ' + totalBeginnerStations + ' 站 · 全部营地开放',
      [
        '📖 入门手册',
        () => {
          this.beginnerBag = 'guide';
          this.beginnerPage = 0;
        },
      ],
    );
    const pins: Pin[] = beginnerUnits.map((unit, i) => {
      const doneCount = unit.stations.filter((st) => progress.completed.includes(unit.id + '/' + st.id)).length;
      return {
        name: unit.region,
        skill: unit.name + ' · ' + doneCount + '/' + unit.stations.length,
        at: beginnerWorldTrail[i],
        locked: false,
        done: doneCount === unit.stations.length,
        open: () => {
          this.beginnerUnitId = unit.id;
          save({ ...progress, unit: unit.id });
        },
      };
    });
    u.map('beginner-world', pins, 'quest-map.jpg');
  }
}
function clampPage(page: number, count: number) {
  return Math.min(Math.max(0, count - 1), Math.max(0, page));
}
