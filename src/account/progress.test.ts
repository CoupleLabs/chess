import { expect, it, vi } from 'vitest';
import { ProgressStore } from './progress';
import { RequestError, type Write } from './contracts';

function journal() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, v: string) => {
      values.set(key, v);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}
it('retries a lost response with the original operation and sequences writes to the same module', async () => {
  const local = journal(),
    offline = vi.fn().mockRejectedValue(new Error('offline'));
  const first = new ProgressStore({}, 'A/L', offline, local);
  first.setItem('lesson', 'first');
  await vi.waitFor(() => expect(first.status).toBe('offline'));
  first.setItem('lesson', 'second');
  await vi.waitFor(() => expect(first.status).toBe('offline'));
  first.stop();
  const send = vi.fn(async (w: Write) => ({ version: w.version + 1 }));
  const next = new ProgressStore({}, 'A/L', send, local);
  expect(next.getItem('lesson')).toBe('second');
  await next.flush();
  expect(send.mock.calls.map(([w]) => w.version)).toEqual([0, 1]);
  expect(send.mock.calls[0][0].op).toBe(offline.mock.calls[0][0].op);
  expect(local.getItem('A/L')).toBeNull();
});
it('preserves a conflicting draft across reloads without leaking it to another learner', async () => {
  const local = journal(),
    reject = vi.fn().mockRejectedValue(new RequestError(409, 'conflict'));
  const store = new ProgressStore({ exam: { version: 2, value: 'old' } }, 'A/L', reject, local);
  store.setItem('exam', 'draft');
  await vi.waitFor(() => expect(store.conflict).toBe(true));
  expect(new ProgressStore({}, 'B/L', reject, local).getItem('exam')).toBeNull();
  expect(new ProgressStore({}, 'A/L', reject, local).getItem('exam')).toBe('draft');
});
