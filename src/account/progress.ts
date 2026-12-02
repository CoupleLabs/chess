import { RequestError, type SaveStorage, type Snapshot, type Write } from './contracts';

// Each writer keeps its own ordered outbox. Retrying a write retains its original ID and base version.
export class ProgressStore implements SaveStorage {
  private readonly values = new Map<string, string>();
  private readonly versions = new Map<string, number>();
  private pending: Write[];
  private busy = false;
  private active = true;
  private listeners = new Set<() => void>();
  status = '';
  conflict = false;
  private journal: string;
  private storage: SaveStorage & { removeItem(key: string): void };
  private makeId: () => string;
  private revision = 0;
  currentRevision = () => this.revision;
  private send: (w: Write) => Promise<{ version: number }>;
  constructor(
    snapshot: Snapshot,
    journal: string,
    send: (w: Write) => Promise<{ version: number }>,
    storage: SaveStorage & { removeItem(key: string): void } = sessionStorage,
    makeId = () => crypto.randomUUID() as string,
  ) {
    this.storage = storage;
    this.makeId = makeId;
    this.journal = journal;
    this.send = send;
    for (const [slot, row] of Object.entries(snapshot)) {
      this.values.set(slot, row.value);
      this.versions.set(slot, row.version);
    }
    this.pending = JSON.parse(storage.getItem(journal) ?? '[]');
    for (const write of this.pending) this.values.set(write.slot, write.value);
  }
  getItem = (slot: string) => this.values.get(slot) ?? null;
  setItem = (slot: string, value: string) => {
    if (this.values.get(slot) === value) return;
    const writes = this.pending.filter((w) => w.slot === slot);
    const tail = writes[writes.length - 1];
    const version = tail ? tail.version + 1 : (this.versions.get(slot) ?? 0);
    this.pending.push({ slot, value, version, op: this.makeId() });
    this.values.set(slot, value);
    this.notify(this.status);
    this.persist();
    if (!this.conflict) void this.flush();
  };
  private persist() {
    try {
      if (this.pending.length) this.storage.setItem(this.journal, JSON.stringify(this.pending));
      else this.storage.removeItem(this.journal);
    } catch {
      this.notify('本机无法暂存修改，请保持页面打开并完成同步。');
    }
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  snapshot = () => this.status;
  private notify(s: string) {
    this.revision++;
    this.status = s;
    this.listeners.forEach((fn) => fn());
  }
  stop() {
    this.active = false;
  }
  start() {
    this.active = true;
    void this.flush();
  }
  async recover(
    send: (body: { op: string; edits: { slot: string; value: string }[] }) => Promise<{ name: string }>,
  ) {
    const last = this.pending[this.pending.length - 1];
    if (!last || this.busy) return;
    this.busy = true;
    try {
      const latest = new Map(this.pending.map((w) => [w.slot, w.value]));
      const learner = await send({
        op: last.op,
        edits: Array.from(latest, ([slot, value]) => ({ slot, value })),
      });
      this.notify('已另存为「' + learner.name + '」。可从账户的学员列表打开。');
    } catch (e) {
      this.notify(e instanceof Error ? e.message : '暂时无法保存副本，请重试。');
    } finally {
      this.busy = false;
    }
  }
  discard() {
    this.storage.removeItem(this.journal);
  }
  async flush() {
    if (this.busy || !this.active || !this.pending.length) return;
    this.busy = true;
    this.notify('正在保存…');
    try {
      while (this.active && this.pending.length) {
        const write = this.pending[0];
        const result = await this.send(write);
        if (!this.active) return;
        this.versions.set(write.slot, result.version);
        this.pending.shift();
        this.persist();
      }
      this.notify('');
    } catch (e) {
      this.conflict = e instanceof RequestError && e.status === 409;
      this.notify(e instanceof Error ? e.message : '进度尚未同步。');
    } finally {
      this.busy = false;
    }
  }
}
