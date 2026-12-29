import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import App from '../App';
import { ChessEngine } from '../engine';
import { accessibleStage, bestScore, mastery, saveBook, levelReached, passed, readBook, score, startExam, type Result } from './assessment';
import { stages, type MoveTask } from './curriculum';
import { readProgress } from './openings';

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  const map = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => map.set(k, v),
  });
});
afterEach(() => vi.unstubAllGlobals());

function solution(task: MoveTask) {
  for (const from of ChessEngine.getAllPiecesPositions(task.board, task.side)) {
    for (const to of ChessEngine.getValidMoves(task.board, from)) {
      if (task.accepts({ from, to }, ChessEngine.makeMove(task.board, from, to))) return { from, to };
    }
  }
}

describe('成长路线', () => {
  it.each(stages)('$name has a varied question pool and solvable board tasks', stage => {
    expect(stage.practice.length).toBeGreaterThanOrEqual(5);
    expect(new Set(stage.chapters.map(c => c.id)).size).toBe(stage.chapters.length);
    expect(stage.chapters.flatMap(c => c.stations).sort((a,b) => a-b)).toEqual(stage.practice.map((_,i) => i));
    for (const c of stage.chapters) expect(c.trail).toHaveLength(c.stations.length+1);
    expect(Object.values(stage.exam).length).toBeGreaterThanOrEqual(8);
    expect(Object.values(stage.exam).some(t => t.kind === 'board')).toBe(true);
    for (const task of [...stage.practice, ...Object.values(stage.exam)]) {
      if (task.kind === 'choice') {
        expect(task.options[task.answer]).toBeTruthy();
        continue;
      }
      const other = task.side === 'white' ? 'black' : 'white';
      expect(ChessEngine.isInCheck(task.board, other), task.topic).toBe(false);
      expect(solution(task), task.topic).toBeDefined();
    }
  });

  it.each(stages.map((_, i) => i))('draws the entire bank across balanced papers for stage %i', stage => {
    const results: Result[] = [];
    const count = Object.keys(stages[stage].exam).length;
    for (let i = 0; i < count / 4; i++) {
      const exam = startExam(stage, results);
      expect(exam.questions).toHaveLength(4);
      expect(exam.questions.filter(id => stages[stage].exam[id].kind === 'board')).toHaveLength(1);
      results.push({ ...exam, date: String(i) });
    }
    expect(new Set(results.flatMap(r => r.questions)).size).toBe(count);
  });

  it('restores the original fixed paper, deduplicates mistakes, and preserves grades after retry', async () => {
    const user = userEvent.setup();
    const key = 'chess.academy.v1';
    const old = { stage: 0, date: '2026-11-01', answers: [true, false, true, true].map(correct => ({ text: '旧答案', correct })) };
    localStorage.setItem(key, JSON.stringify({ stage: 0, learned: [], results: [old, old], draft: { stage: 0, answers: old.answers.slice(0, 2) } }));
    expect(readBook('default').draft?.questions[2]).toBe('stalemate');
    localStorage.setItem(key, JSON.stringify({ stage: 0, learned: [], results: [old, old], draft: null }));
    const visit = render(<App />);
    const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));
    await click(/学习模式/);
    await click('冒险背包');
    await click(/错题本/);
    await click('依次重练');
    await click('移王');
    expect(readBook('default').mistakes).toHaveLength(1);
    await click('在马和王之间垫子');
    await click('完成练习 →');
    expect(readBook('default').mistakes).toEqual([]);
    expect(readBook('default').results.map(score)).toEqual([75, 75]);
    visit.unmount();
    window.history.replaceState(null, '', '/');
    render(<App />);
    await click(/学习模式/);
    await click('冒险背包');
    expect(screen.getByText('错题本（0）')).toBeDefined();
  });

  it('retries the actual failed board from its report and keeps the original 75-point failure', async () => {
    const user = userEvent.setup();
    const answers = Array.from({ length: 3 }, () => ({ text: '已提交', correct: true }));
    const questions = ['pawn-attack', 'king-capture', 'double-check', 'block-check'];
    localStorage.setItem('chess.academy.v1', JSON.stringify({ stage: 0, learned: [], results: [], draft: { stage: 0, questions, answers } }));
    render(<App />);
    const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));
    const cell = (sq: string) => user.click(screen.getByRole('gridcell', { name: new RegExp('^' + sq + ',') }));
    await click(/继续阶段验收/);
    await cell('e1'); await cell('f1');
    expect(screen.getByRole('heading', { name: '十级验收 · 75 分' })).toBeDefined();
    expect(readBook('default').mistakes).toEqual(['0/exam/block-check']);
    await click('重练此题');
    await cell('c1'); await cell('e3');
    await click('完成练习 →');
    expect(screen.getByText(/本次未通过/)).toBeDefined();
    expect(readBook('default').mistakes).toEqual([]);
    expect(levelReached(readBook('default'))).toBe(0);
    expect(readBook('default').results[0].questions).toEqual(questions);
  });

  it('collects repeated practice errors once per learner', async () => {
    const user = userEvent.setup();
    render(<App />);
    const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));
    await click(/学习模式/);
    await click('进入新芽草原 →');
    await click(/将死与逼和 · 局面判断/);
    await click('必须由后走出最后一步');
    await click('对方必须少一辆车');
    expect(readBook('default').mistakes).toEqual(['0/practice/1']);
    expect(readBook('another-learner').mistakes).toEqual([]);
  });

  it('navigates the world and lesson maps, lights a completed station and recommends the next', async () => {
    const user = userEvent.setup();
    render(<App />);
    const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));
    await click(/学习模式/);
    expect(screen.getByRole('navigation', { name: '课程阶段' })).toBeDefined();
    expect(screen.getByRole('button', { name: /大师级.*未解锁/ }).hasAttribute('disabled')).toBe(true);
    await click(/十级 · 新芽草原/);
    expect(screen.getByRole('navigation', { name: '十级练习地图' })).toBeDefined();
    await click('挑战：安全吃子 →');
    for (const name of ['c4', 'f7']) await user.click(screen.getByRole('gridcell', { name: new RegExp('^' + name + ',') }));
    await click('完成练习 →');
    expect(screen.getByText('已完成 1 / 5 个练习')).toBeDefined();
    expect(screen.getByRole('button', { name: /安全吃子 · 棋盘练习/ }).title).toBe('已完成');
    expect(screen.getByRole('button', { name: '挑战：将死与逼和 →' })).toBeDefined();
    await click('← 世界地图');
    expect(screen.getByRole('heading', { name: '棋境冒险地图' })).toBeDefined();
    expect(readBook('default').learned).toContain('0-0');
  });

  it('keeps the map free of records and opens the illustrated pockets as separate pages', async () => {
    const user = userEvent.setup();
    render(<App />);
    const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));
    await click(/学习模式/);
    expect(screen.queryByText('错题本（0）')).toBeNull();
    await click('冒险背包');
    expect(screen.queryByRole('region', { name: '闯关地图' })).toBeNull();
    await click(/验收记录/);
    expect(screen.getByText('奖章册等你来点亮')).toBeDefined();
    await click('冒险指南');
    await click(/下一页/);
    expect(screen.getByRole('heading', { name: '怎样点亮城堡？' })).toBeDefined();
    await click('← 返回地图');
    expect(screen.getByRole('region', { name: '闯关地图' })).toBeDefined();
  });

  it('awards up to two mastery stars per distinct exam question and distinguishes coverage from score', () => {
    const base = readBook('default');
    const questions = ['knight-capture', 'knight-check', 'stalemate', 'recapture'];
    const exam = (marks: boolean[]): Result => ({ stage: 0, date: '2026-12-01', questions,
      answers: marks.map(correct => ({ correct, text: '' })) });
    const win = exam([true,true,true,true]);
    const book = { ...base, results: [win,win,win,exam([false,true,true,true])], learned: ['0-5'], mistakes: [] };
    expect(mastery(book, 0)).toEqual({ stars: 6, possible: 24, seen: 4, count: 12 });
    expect(bestScore(book, 0)).toBe(100);
    expect(mastery(base, 0).stars).toBe(0);
  });

  it('plays a distinct application map, resumes its chapter and records its unique solved station', async () => {
    const user = userEvent.setup();
    const first = render(<App />);
    const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));
    await click(/学习模式/);
    await click('进入新芽草原 →');
    await click(/风车哨站/);
    expect(screen.getByText('已完成 0 / 3 个练习')).toBeDefined();
    await click(/辨认安全吃子 · 棋盘练习/);
    for (const sq of ['e6','b3']) await user.click(screen.getByRole('gridcell', { name: new RegExp('^' + sq + ',') }));
    await click('完成练习 →');
    expect(screen.getByText('已完成 1 / 3 个练习')).toBeDefined();
    expect(readBook('default').learned).toEqual(['0-6']);
    first.unmount();
    render(<App />);
    await click('进入新芽草原 →');
    expect(screen.getByRole('heading', { name: '风车哨站' })).toBeDefined();
    await click(/新芽草原/);
    expect(screen.getByText('已完成 0 / 5 个练习')).toBeDefined();
    await click(/棋室训练分/);
    expect(screen.getByRole('heading', { name: '掌握星 0 / 24' })).toBeDefined();
  });

  it('requires the practical task and gives no extra credit for retaking a passed stage', () => {
    const results = [false, true, true].map(correct => ({
      stage: 0, questions: ['knight-capture', 'knight-check', 'stalemate', 'recapture'], date: '2026-01-01', answers: [correct, true, true, true].map(ok => ({ correct: ok, text: '' })),
    }));
    const book = { ...readBook('default'), results };
    expect(score(results[0])).toBe(75);
    expect(passed(results[0])).toBe(false);
    expect(levelReached(book)).toBe(1);
    expect(bestScore(book, 0)).toBe(100);
  });

  it('resumes the exam after a reload, grades once, unlocks the next stage and isolates learner records', async () => {
    const user = userEvent.setup();
    const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));
    const move = async (from: string, to: string) => {
      for (const sq of [from, to]) await user.click(screen.getByRole('gridcell', { name: new RegExp('^' + sq + ',') }));
    };
    const visit = render(<App />);
    await click(/学习模式/);
    await click('进入新芽草原 →');
    await click(/安全吃子 · 棋盘练习/);
    await move('c4','f7');
    expect(screen.getByText('答对了。')).toBeDefined();
    await click('← 新芽草原');
    await click('开始十级验收');
    await click('开始验收');
    const paper = readBook('default').draft!.questions;
    for (const [i, id] of paper.entries()) {
      const task = stages[0].exam[id];
      expect(screen.getByRole('heading', { name: task.prompt })).toBeDefined();
      if (task.kind === 'choice') await click(task.options[task.answer]);
      else {
        const win = solution(task)!;
        const cell = (p: typeof win.from) => String.fromCharCode(97 + p.col) + (8 - p.row);
        await move(cell(win.from), cell(win.to));
      }
      if (i === 0) {
        expect(screen.queryByText('答对了。')).toBeNull();
        visit.unmount();
    window.history.replaceState(null, '', '/');
        render(<App />);
        await click(/继续阶段验收/);
        expect(readBook('default').draft!.questions).toEqual(paper);
      }
    }
    expect(screen.getByRole('heading', { name: '十级验收 · 100 分' })).toBeDefined();
    await click('返回成长路线');
    expect(screen.getByRole('heading', { name: '占住中心，让轻子加入战斗' })).toBeDefined();
    expect(readBook('default').results.length).toBe(1);

    localStorage.setItem('chess.italian.v1', JSON.stringify({ phase: 'challenge', step: 2, mastered: false }));
    await click(/返回首页/);
    await click(/棋境冒险 · 我的/);
    await user.click(screen.getByText('学员 · 默认学员'));
    await user.type(screen.getByLabelText('新学员昵称'), '小林');
    await click('创建学员');
    await click(/棋境冒险 · 我的/);
    expect(screen.getByText('学员 · 小林')).toBeDefined();
    const id = localStorage.getItem('chess.current-learner')!;
    expect(readBook(id).results.length).toBe(0);
    expect(readProgress('italian', id).step).toBe(0);
    expect(readProgress('italian', 'default').step).toBe(2);
    await click('关闭');
    await click(/学习模式/);
    expect(screen.getByRole('button', { name: /九级 ·/ }).hasAttribute('disabled')).toBe(true);
    await click(/返回首页/);
    await click(/棋境冒险 · 我的/);
    await user.click(screen.getByText('学员 · 小林'));
    await user.selectOptions(screen.getByLabelText('本机学员'), 'default');
    await click(/学习模式/);
    // A legacy save can resume its opening. The grade remains in the same learner's academy.
    await click('成长路线');
    expect(screen.getByText('100 / 1100')).toBeDefined();
    await click('冒险背包');
    expect(screen.getByText(/验收记录（1）/)).toBeDefined();
  });
});

it('keeps legacy access, submitted papers, chapter, mistakes and pending exam across migration', () => {
  const oldResult = (stage: number) => ({ stage, date: '2026-11-02', answers: Array(4).fill({ correct: true, text: '旧答案' }) });
  localStorage.setItem('chess.academy.v1', JSON.stringify({
    stage: 2, chapter: 'harbor', learned: ['1-6', '2-7'], mistakes: ['2/practice/7', '1/exam/knight-fork'],
    results: [oldResult(0), oldResult(1)], draft: { stage: 2, answers: [{ correct: true, text: '旧答案' }] },
  }));
  const book = readBook('default');
  expect(book).toMatchObject({ stage: 4, chapter: 'harbor', learned: ['2-6', '4-7'],
    mistakes: ['4/practice/7', '2/exam/knight-fork'], draft: { stage: 4, questions: ['bishop-skewer', 'absolute-pin', 'discovery', 'open-file'] } });
  expect(book.results.map(r => r.stage)).toEqual([0, 2]);
  expect(accessibleStage(book)).toBe(4);
  expect(levelReached(book)).toBe(1);
  saveBook('default', book);
  expect(readBook('default')).toEqual(book);
});

it('offers endgames directly and records answers against their graded station', async () => {
  const user = userEvent.setup();
  const visit = render(<App />);
  await user.click(screen.getByRole('button', { name: /学习模式/ }));
  await user.click(screen.getByRole('button', { name: '中残局' }));
  await user.selectOptions(screen.getByLabelText('训练专题'), '残局');
  await user.selectOptions(screen.getByLabelText('选择专题练习'), '7-1');
  await user.click(screen.getByRole('button', { name: 'd5' }));
  await user.click(screen.getByRole('button', { name: 'c6' }));
  const book = readBook('default');
  expect(book.learned).toContain('7-1');
  expect(book.mistakes).toContain('7/practice/1');
  expect(levelReached(book)).toBe(0);
  visit.unmount();
  render(<App />);
  expect((screen.getByLabelText('训练专题') as HTMLSelectElement).value).toBe('残局');
  expect((screen.getByLabelText('选择专题练习') as HTMLSelectElement).value).toBe('7-1');
});
