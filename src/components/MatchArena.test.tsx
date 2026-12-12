import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GameContext } from '../context/GameContextValue';
import { createMatchDeck, practiceDay, type MatchDeck } from '../match/practice';
import { MatchPocket } from '../match/MatchPocket';
import { advance, replayGame } from '../match/replay';
import type { GameState, Move, PieceColor } from '../types';
import { MatchArena } from './MatchArena';

function match(playerColor?: PieceColor, sequence = 'f2f3 e7e5 g2g4 d8h4', deck?: MatchDeck) {
  let frame = replayGame([])[0];
  const moveHistory: Move[] = [];
  const square = (s: string) => ({ row: 8 - Number(s[1]), col: s.charCodeAt(0) - 97 });
  for (const step of sequence.split(' ')) {
    frame = advance(frame, { from: square(step), to: square(step.slice(2)) });
    moveHistory.push(frame.lastMove!);
  }
  const state: GameState = {
    ...frame, gameMode: playerColor ? 'ai' : 'pvp', playerColor, moveHistory,
    selectedSquare: null, validMoves: [],
  };
  const dispatch = vi.fn();
  const snapshot = structuredClone(state);
  const { unmount } = render(<GameContext.Provider value={{ state, dispatch }}><MatchArena deck={deck} /></GameContext.Provider>);
  const cell = (name: string) => screen.getByLabelText(new RegExp('^' + name + ','), { selector: '[role=gridcell]' });
  const click = (name: string | RegExp) => fireEvent.click(typeof name === 'string'
    ? screen.getByText(name, { selector: 'button' })
    : screen.getByLabelText(name, { selector: 'button' }));
  const play = (step: string) => {
    fireEvent.click(cell(step.slice(0, 2)));
    fireEvent.click(cell(step.slice(2)));
  };
  const unchanged = () => {
    expect(dispatch).not.toHaveBeenCalled();
    expect(state).toEqual(snapshot);
  };
  return { click, play, cell, unchanged, unmount };
}

describe('post-game review', () => {
  it('hides the solution, checks different defences and shows the original mating reply on demand', async () => {
    const { click, play, cell, unchanged } = match('white');
    fireEvent.click(await screen.findByText('重走关键一步'));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByText(/原着|反击|→/)).toBeNull();
    expect(cell('g2').getAttribute('aria-label')).toContain('white pawn');
    play('g2g5');
    expect(dialog.getByText(/不能走到这里/)).toBeDefined();
    expect(dialog.queryByText('原着')).toBeNull();
    click('提示棋子');
    click('看走法');
    expect(dialog.getByText(/可以试试/)).toBeDefined();
    click('隐藏提示');
    fireEvent.click(cell('g4'));
    expect(dialog.getByText(/仍能一步将死/)).toBeDefined();
    click(/原着反击/);
    expect(cell('h4').getAttribute('aria-label')).toContain('black queen');
    for (const defence of ['e2e4', 'g2g3']) {
      click('回到落子前再试');
      play(defence);
      expect(dialog.getByText(/走对了/)).toBeDefined();
    }
    click('返回原局');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell('h4').getAttribute('aria-label')).toContain('black queen');
    unchanged();
  });

  it('restores a missed mate for Black with the board flipped', async () => {
    const { play, cell, unchanged } = match('black', 'f2f3 e7e5 g2g4 a7a6 b2b4 d8h4');
    fireEvent.click(await screen.findByText('重走关键一步'));
    expect(cell('h1').getAttribute('aria-colindex')).toBe('1');
    expect(screen.getByText('怎样一步将死对手？')).toBeDefined();
    play('d8h4');
    expect(screen.getByText(/走对了/)).toBeDefined();
    unchanged();
  });

  it('jumps to a key move and switches between original and trial without changing the game', async () => {
    const { click, play, cell, unchanged } = match();
    click('整盘回放');
    click('下一手');
    expect(cell('f3').getAttribute('aria-label')).toContain('white pawn');
    click('上一手');
    expect(cell('f3').getAttribute('aria-label')).toContain('empty');
    const keyMove = await screen.findByText(/对手可将死/, { selector: 'option' });
    fireEvent.change(screen.getByLabelText('跳到关键手'), { target: { value: keyMove.getAttribute('value') } });
    play('e2e4');
    click(/原着 兵/);
    expect(cell('g4').getAttribute('aria-label')).toContain('white pawn');
    click(/试走 兵/);
    expect(cell('e4').getAttribute('aria-label')).toContain('white pawn');
    click('终局');
    expect(screen.getByText('终局 · 将死')).toBeDefined();
    click('返回原局');
    expect(screen.queryByText('重走关键一步')).toBeNull();
    unchanged();
  });

  it('offers no challenge for the winning player with no missed mate', async () => {
    const { unchanged } = match('black');
    await screen.findAllByText('对手可将死');
    expect(screen.queryByText('重走关键一步')).toBeNull();
    unchanged();
  });

  it('saves just the verified mistake, restores it and counts a hidden hint once', async () => {
    let raw = '';
    const deck = createMatchDeck('default', {
      getItem: () => raw || null,
      setItem: (_, value) => { raw = value; },
    });
    const { click, play, unchanged, unmount } = match('white', undefined, deck);
    fireEvent.click(await screen.findByText('重走关键一步'));
    click('收进背包');
    expect(deck.list()).toMatchObject([{ line: 'f2f3 e7e5 g2g4', due: practiceDay() + 1 }]);
    unchanged();
    unmount();
    raw = JSON.stringify([{ ...deck.list()[0], due: practiceDay(), streak: 1 }]);
    render(<MatchPocket deck={deck} />);
    click('开始复习');
    expect(screen.queryByText(/原着|反击|→/)).toBeNull();
    play('g2g5');
    expect(deck.list()[0].due).toBe(practiceDay());
    click('提示棋子');
    click('隐藏提示');
    play('e2e4');
    expect(screen.getByText(/走对了/)).toBeDefined();
    expect(deck.list()[0]).toMatchObject({ due: practiceDay() + 1, streak: 0 });
    click('返回背包');
    click('移除');
    click('取消');
    expect(deck.list()).toHaveLength(1);
    click('移除');
    click('确认移除');
    expect(deck.list()).toHaveLength(0);
  });

  it('keeps review closed while play continues', () => {
    match('white', 'f2f3 e7e5 g2g4');
    expect(screen.queryByText('整盘回放')).toBeNull();
    expect(screen.queryByText('重走关键一步')).toBeNull();
  });
});
