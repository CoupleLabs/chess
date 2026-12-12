import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { stages } from './curriculum';
import { dailyTask } from './dailyTasks';
import { puzzles, tryMove } from './matePuzzles';
import { practiceGuidance, practiceHints } from './practiceHints';
import { Question } from './Question';
import { MateInOne } from './MateInOne';
import CatalogMate from './catalog/CatalogMate';
import { mateCatalog } from './catalog/mateCatalog';

const cell = (sq: string) => document.querySelector<HTMLButtonElement>(`[role="gridcell"][aria-label^="${sq},"]`)!;
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
function play(from: string, to: string) {
  fireEvent.click(cell(from));
  fireEvent.click(cell(to));
}

describe('practice hints', () => {
  it('keeps destinations out of earlier clues and demonstrates an accepted move', () => {
    const tasks = [...stages.flatMap(s => s.practice), ...puzzles.map(p => dailyTask('mate/' + p.id)!)];
    for (const task of tasks) {
      const hints = practiceHints(task);
      if (task.kind === 'choice') {
        expect(hints).toEqual([]);
        continue;
      }
      expect(hints, task.topic).toHaveLength(3);
      const guide = practiceGuidance(task)!;
      expect(guide.hints).toEqual(hints);
      const result = tryMove(task, guide, task.lastMove)!;
      expect(task.accepts(guide, result), task.topic).toBe(true);
      expect(hints[0]).not.toMatch(/[a-h][1-8]/i);
      expect(hints[1].match(/[a-h][1-8]/gi)).toHaveLength(1);
      expect(hints[2].match(/[a-h][1-8]/gi)).toHaveLength(2);
    }
  });

  it('records a legal miss before giving a clue, then marks only the source until the demonstration', () => {
    const task = dailyTask('mate/back-rank')!;
    const answer = vi.fn();
    render(<Question task={task} exam={false} onAnswer={answer} onNext={vi.fn()} />);
    play('e1', 'd2');
    expect(screen.getByRole('status').textContent).toContain('不合法');
    expect(answer).not.toHaveBeenCalled();
    fireEvent.click(cell('e7'));
    const status = screen.getByRole('status');
    expect(status.textContent).toContain('三个兵');
    expect(status.textContent).not.toMatch(/白车|e1|e8/);
    expect(screen.queryByText(task.why)).toBeNull();
    click('提示棋子');
    expect(cell('e1').getAttribute('aria-label')).toContain('试试我');
    expect(status.textContent).toContain('白车');
    expect(status.textContent).not.toContain('e8');
    play('e1', 'e6');
    click('看示范');
    expect(status.textContent).toMatch(/e1.*e8/);
    expect(cell('e1').hasAttribute('data-animating')).toBe(true);
    expect(answer).toHaveBeenCalledTimes(2);
    play('e1', 'e8');
    expect(answer.mock.calls).toEqual([
      [{ text: 'e1–e7', correct: false, assistance: 'none' }],
      [{ text: 'e1–e6', correct: false, assistance: 'hint' }],
      [{ text: 'e1–e8', correct: true, assistance: 'demo' }],
    ]);
    expect(screen.getByRole('status').textContent).toContain(task.why);
  });

  it('counts a self-correction without requested help separately from the first wrong move', () => {
    const answer = vi.fn();
    render(<Question task={stages[0].practice[0]} exam={false} onAnswer={answer} onNext={vi.fn()} />);
    play('c4', 'd5');
    play('c4', 'f7');
    expect(answer.mock.calls).toEqual([
      [{ text: 'c4–d5', correct: false, assistance: 'none' }],
      [{ text: 'c4–f7', correct: true, assistance: 'none' }],
    ]);
  });

  it('keeps assessments free of help, explanations and assistance fields', () => {
    const task = stages[0].practice[0];
    const answer = vi.fn();
    render(<Question task={task} exam onAnswer={answer} onNext={vi.fn()} />);
    play('c4', 'd5');
    expect(answer.mock.calls).toEqual([[{ text: 'c4–d5', correct: false }]]);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(task.why)).toBeNull();
  });

  it('accepts an alternative featured mate after a hint and ignores illegal targets', () => {
    const record = vi.fn(), onProgress = vi.fn();
    render(<MateInOne progress={{ level: 1, wins: [] }} onProgress={onProgress} record={record} />);
    click('看提示');
    play('e4', 'd6');
    fireEvent.click(cell('h1'));
    expect(record.mock.calls).toEqual([['mate/queen-and-king', true, 'hint']]);
    expect(onProgress).toHaveBeenCalledTimes(1);
  });

  it('keeps catalog keys distinct and resets the hint level for a fresh attempt', () => {
    const record = vi.fn();
    const ids = mateCatalog.filter(p => p.depth === 1).map(p => p.id);
    expect(ids.every(id => /^[a-zA-Z0-9_-]+$/.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    const storage = { getItem: () => null, setItem: vi.fn() };
    render(<CatalogMate learner="hints" depth={1} piece="b" record={record} storage={storage} />);
    fireEvent.change(screen.getByLabelText('选题'), { target: { value: '03PJo' } });
    play('c4', 'd5');
    click('提示棋子');
    click('看示范');
    play('c4', 'e6');
    click('重练本题');
    play('c4', 'e6');
    expect(record.mock.calls).toEqual([
      ['mate/catalog-03PJo', false, 'none'],
      ['mate/catalog-03PJo', true, 'demo'],
      ['mate/catalog-03PJo', true, 'none'],
    ]);
  });
});
