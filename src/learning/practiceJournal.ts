// Each submission has its own durable entry so tabs cannot overwrite each other's queue.
interface JournalDisk {
  keys(): string[];
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export type Assistance = 'none' | 'hint' | 'demo';
export interface PracticeEvent {
  id: string;
  task: string;
  correct: boolean;
  assistance?: Assistance;
  at: number;
}
export interface DailyReport {
  day: string;
  attempts: number;
  distinct: number;
  firstCorrect: number;
  skills: { module: string; questions: number; level: string }[];
  completed: string[];
  tasks: string[];
  reasons?: Record<string, string>;
  source: 'rules' | 'magpie';
}
export class PracticeJournal {
  private pending: Map<string, PracticeEvent>;
  private sending?: Promise<void>;
  constructor(prefix: string, disk: JournalDisk, send: (event: PracticeEvent) => Promise<unknown>) {
    this.prefix = prefix;
    this.disk = disk;
    this.send = send;
    this.pending = new Map();
    for (const key of this.disk.keys().filter((key) => key.startsWith(this.prefix))) {
      const raw = this.disk.getItem(key);
      if (raw) {
        const event: PracticeEvent = JSON.parse(raw);
        this.pending.set(event.id, event);
      }
    }
  }
  private prefix: string;
  private disk: JournalDisk;
  private send: (event: PracticeEvent) => Promise<unknown>;
  record = (task: string, correct: boolean, assistance?: Assistance) => {
    const at = Date.now();
    const id =
      at.toString(36) +
      '-' +
      Math.random().toString(36).slice(2) +
      '-' +
      Math.random().toString(36).slice(2);
    const event = { id, at, task, correct, assistance };
    try {
      this.disk.setItem(this.prefix + id, JSON.stringify(event));
    } catch {
      // If device storage is full, keep this submission in memory and still send it.
    }
    this.pending.set(id, event);
    void this.flush().catch(() => {
      /* Retained for the next submission or report. */
    });
  };
  flush() {
    this.sending ??= this.drain().finally(() => {
      this.sending = undefined;
    });
    return this.sending;
  }
  private async drain() {
    for (const event of this.pending.values()) {
      await this.send(event);
      this.disk.removeItem(this.prefix + event.id);
      this.pending.delete(event.id);
    }
  }
}
