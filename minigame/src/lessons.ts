import { campCourses, readCamp, recordDrill } from '../../src/learning/rankedCamp';
import {
  readBook,
  saveBook,
  recordExamAnswer,
  startExam,
  accessibleStage,
  passed,
  retryTask,
  score,
  addMistakes,
  type Answer,
} from '../../src/learning/assessment';
import { stages, worldTrail, coordinates, type Task } from '../../src/learning/curriculum';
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
} from '../../src/learning/matePuzzles';
import {
  readTwoMoveProgress,
  saveTwoMoveProgress,
  twoMovePuzzles,
  analyzeFirst,
  afterReply,
} from '../../src/learning/twoMovePuzzles';
import { openingStories } from '../../src/learning/openingStories';
import { positionsEqual, type MoveResult } from '../../src/types';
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
  private examPaused = false;
  private rank: number | null = null;
  private drill = '';
  scene(page: string) {
    if (page === 'camp') return 'camp:' + this.rank + ':' + this.drill;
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
  private startDrill(rank: number, id: string) {
    this.rank = rank;
    this.drill = id;
    this.correct = false;
    this.solvedPosition = null;
    this.ui.reset();
  }
  camp() {
    const u = this.ui,
      s = this.storage(),
      book = readCamp(s);
    if (this.rank === null) {
      u.chapter('quest-observatory.jpg', '棋士训练营', '五级课程 · 每级 4 项练习');
      campCourses.forEach((c, i) =>
        u.courseCard(
          c.art,
          c.rank,
          c.skill,
          book.cleared.filter((id) => id.startsWith(c.id + '/')).length + ' / 4',
          () => {
            this.rank = i;
            u.reset();
          },
        ),
      );
      return;
    }
    const rank = this.rank,
      course = campCourses[rank],
      ids = Object.keys(course.drills),
      task = course.drills[this.drill];
    if (!task) {
      u.chapter(course.art, course.skill, course.rank + '训练');
      ids.forEach((id, i) =>
        u.courseCard(
          course.art,
          course.drills[id].topic,
          course.drills[id].kind === 'board' ? '在棋盘上走一步' : '选出你的判断',
          book.cleared.includes(course.id + '/' + id) ? '★ 已点亮' : '第 ' + (i + 1) + ' 站',
          () => this.startDrill(rank, id),
        ),
      );
      return;
    }
    u.chapter(
      course.art,
      task.topic,
      course.rank + ' · ' + (ids.indexOf(this.drill) + 1) + ' / ' + ids.length,
    );
    this.question('camp/' + course.id + '/' + this.drill, task, (answer) => {
      this.record('academy/camp-' + course.id + '/' + this.drill, answer.correct);
      recordDrill(s, course.id + '/' + this.drill, answer.correct);
      this.correct = answer.correct;
      u.notice = (answer.correct ? '答对了！' : '再试一次。') + task.why;
    });
    if (this.correct) {
      const next = ids[ids.indexOf(this.drill) + 1];
      if (this.bag)
        u.row(
          [
            [
              '收好错题',
              () => {
                this.drill = '';
                this.rank = null;
                this.correct = false;
                u.reset(true);
              },
            ],
          ],
          true,
        );
      else
        u.row(
          [
            [
              next ? '下一项训练' : '回到课程',
              () => (next ? this.startDrill(rank, next) : this.startDrill(rank, '')),
            ],
          ],
          true,
        );
    }
  }
  leaveCourse() {
    this.rank = null;
    this.drill = '';
    this.correct = false;
    this.solvedPosition = null;
    this.observedLevel = null;
    this.openingView = 'board';
    this.hint = false;
  }
  back(page: string) {
    if (page === 'camp' || (page === 'academy' && this.bag && this.drill)) {
      if (this.drill) {
        this.drill = '';
        this.correct = false;
        this.solvedPosition = null;
        if (this.bag) this.rank = null;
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
        this.correct = false;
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
  private record: (key: string, correct: boolean) => void;
  constructor(ui: CanvasUI, storage: () => SaveStorage, record: (key: string, correct: boolean) => void) {
    this.record = record;
    this.ui = ui;
    this.storage = storage;
  }
  reset() {
    this.examPaused = false;
    this.region = false;
    this.task = '';
    this.correct = false;
    this.bag = null;
    this.page = 0;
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
        this.observedLevel = i === frontier ? null : i;
        this.hint = false;
        u.notice = '';
      },
    );
    u.playArea(
      () =>
        u.board(
          puzzle.id + ':' + !!line,
          won?.newBoard ?? start.board,
          puzzle.side,
          defense?.move ?? null,
          !!won,
          (move, result) => {
            if (pair && !line) {
              const analysis = analyzeFirst(result);
              if (!analysis.forced) {
                u.notice = '对手仍有解法，请再试一步。';
                return;
              }
              saveTwoMoveProgress(
                { level, lines: [...pair.lines, { first: move, reply: analysis.replies[0] }] },
                'default',
                s,
              );
              return;
            }
            if (!two) this.record('mate/' + puzzle.id, result.isCheckmate);
            if (!result.isCheckmate) {
              u.notice = missedMate(result);
              return;
            }
            if (pair && line)
              saveTwoMoveProgress(
                { level, lines: [...pair.lines.slice(0, level), { ...line, finish: move }] },
                'default',
                s,
              );
            else saveMateProgress({ level, wins: [...one.wins, move] }, 'default', s);
          },
        ),
      () => {
        const color = puzzle.side === 'white' ? '白' : '黑';
        const goal = two
          ? line
            ? '对手已经应了一步。现在轮到你将死它！'
            : '你走' + color + '棋。先将军或封住逃路，再找下一步将杀。'
          : '你走' + color + '棋。只走一步，让对方的王无处可逃。';
        u.coach(
          won ? '点亮了一颗星！' : this.hint ? '小马的锦囊' : '小马向导',
          won ? puzzle.explanation : this.hint ? puzzle.hint : goal,
          !!won,
        );
        if (won) {
          const last = level + 1 === bank.length;
          u.row(
            [
              [
                last ? '重新闯关' : '下一关',
                () => {
                  u.notice = '';
                  this.hint = false;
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
        } else
          u.row([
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
              return;
            }
            const next = p.step + 1;
            saveProgress(
              id,
              { ...p, step: next, mastered: p.mastered || (!guided && next === course.steps.length) },
              'default',
              s,
            );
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
  question(key: string, t: Task, answer: (a: Answer) => void) {
    const u = this.ui;
    if (t.kind === 'choice') {
      u.coach('选一选', t.prompt);
      t.options.forEach((text, i) =>
        u.row([
          [
            text,
            () => {
              if (!this.correct) answer({ text, correct: i === t.answer });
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
            position?.move ?? null,
            this.correct,
            (a, r) => {
              const correct = t.accepts(a, r);
              this.solvedPosition = correct ? r : null;
              answer({ text: coordinates(a), correct });
            },
          ),
        () => u.coach(this.correct ? '这一站完成啦！' : '小马的任务', t.prompt, this.correct),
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
      this.question(key, t, (a) => {
        const [region,kind,index] = key.split('/');
        if (kind === 'practice') this.record('academy/' + stages[Number(region)].id + '/' +
          stages[Number(region)].practice[Number(index)].id, a.correct);
        this.correct = a.correct;
        u.notice = (a.correct ? '答对了。' : '再试一次。') + t.why;
        if (this.bag) {
          if (a.correct) save({ ...book, mistakes: book.mistakes.filter((m) => m !== key) });
        } else if (a.correct) {
          const [region, , i] = key.split('/');
          save({ ...book, learned: [...new Set([...book.learned, region + '-' + i])] });
        } else save({ ...book, mistakes: addMistakes(book.mistakes, [key]) });
      });
      if (this.correct) {
        const chapter = stage.chapters.find((c) => c.id === book.chapter) ?? stage.chapters[0];
        const station = Number(key.split('/')[2]),
          next = chapter.stations[chapter.stations.indexOf(station) + 1];
        const leave = () => {
          this.task = '';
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
      }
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
            total: campCourses.reduce((n, c) => n + Object.keys(c.drills).length, 0),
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
        const t = rank >= 0 ? campCourses[rank].drills[drillId] : retryTask(key);
        u.coach(t?.topic ?? '重练', t?.prompt ?? '');
        u.row([
          [
            '重练此题',
            () => {
              if (rank >= 0) {
                this.startDrill(rank, drillId);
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
        r.questions.forEach((id, i) =>
          u.text(
            (r.answers[i].correct ? '✓ ' : '× ') + stages[r.stage].exam[id].topic + '　' + r.answers[i].text,
          ),
        );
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
}
function clampPage(page: number, count: number) {
  return Math.min(Math.max(0, count - 1), Math.max(0, page));
}
