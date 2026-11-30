export interface HistoryOptions<T> {
  /** Deep copy; snapshots must not share objects with the live document. */
  clone: (value: T) => T;
  /** Oldest steps are dropped beyond this. */
  limit?: number;
  /** Edits with the same key within this window become one undo step (typing, dragging a slider). */
  coalesceMs?: number;
  now?: () => number;
}

interface Entry<T> {
  snapshot: T;
  key?: string;
  at: number;
}

/** Snapshot-based undo/redo. Call `record(before)` right before every change. */
export class History<T> {
  private past: Entry<T>[] = [];
  private future: T[] = [];
  private readonly limit: number;
  private readonly coalesceMs: number;
  private readonly now: () => number;

  constructor(private readonly options: HistoryOptions<T>) {
    this.limit = options.limit ?? 100;
    this.coalesceMs = options.coalesceMs ?? 600;
    this.now = options.now ?? Date.now;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  /** Remember `before` as the state to return to. A new change clears the redo stack. */
  record(before: T, key?: string): void {
    const now = this.now();
    const last = this.past.at(-1);
    this.future = [];
    if (key !== undefined && last?.key === key && now - last.at <= this.coalesceMs) {
      last.at = now;
      return;
    }
    this.past.push({ snapshot: this.options.clone(before), key, at: now });
    if (this.past.length > this.limit) {
      this.past.shift();
    }
  }

  /** The previous state, or undefined. `current` becomes redoable. */
  undo(current: T): T | undefined {
    const entry = this.past.pop();
    if (!entry) return undefined;
    this.future.push(this.options.clone(current));
    return entry.snapshot;
  }

  redo(current: T): T | undefined {
    const next = this.future.pop();
    if (next === undefined) return undefined;
    this.past.push({ snapshot: this.options.clone(current), at: 0 });
    return next;
  }

  clear(): void {
    this.past = [];
    this.future = [];
  }
}
