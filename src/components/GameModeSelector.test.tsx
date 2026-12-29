import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { GameModeSelector } from './GameModeSelector';

describe('AI match setup', () => {
  it.each([['执白先走','white'],['执黑后走','black']])('starts directly with %s', async (label, color) => {
    const start = vi.fn();
    render(<GameModeSelector onSelect={start} onCancel={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: '你想执哪一方？' });
    expect(dialog.hasAttribute('open')).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: new RegExp(label) }));
    expect(start).toHaveBeenCalledWith(color, 2);
  });
  it('supports both the close button and native Escape cancellation', async () => {
    const cancel = vi.fn(), start = vi.fn();
    render(<GameModeSelector onSelect={start} onCancel={cancel} />);
    fireEvent(screen.getByRole('dialog'), new Event('cancel'));
    await userEvent.click(screen.getByRole('button', {name:'关闭对战设置'}));
    expect(start).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledTimes(2);
  });
});
