import { finalize, Observable, Subscription } from 'rxjs';

// Only reads are cancelled/replaced. A running document write must keep its own lifecycle.
export class AxataReadRequests {
  private readonly active = new Map<string, { key: string; subscription?: Subscription }>();

  busy(channel: string): boolean { return this.active.has(channel); }

  cancel(channel: string): void {
    this.active.get(channel)?.subscription?.unsubscribe();
    this.active.delete(channel);
  }

  run<T>(
    channel: string, key: string, load: () => Observable<T>,
    receive: (value: T) => void, fail: (error: unknown) => void, changed: () => void
  ): void {
    if (this.active.get(channel)?.key === key) return;
    this.active.get(channel)?.subscription?.unsubscribe();
    const entry: { key: string; subscription?: Subscription } = { key };
    this.active.set(channel, entry);
    changed();
    try {
      entry.subscription = load().pipe(finalize(() => {
        if (this.active.get(channel) === entry) {
          this.active.delete(channel);
          changed();
        }
      })).subscribe({
        next: (value: T) => { if (this.active.get(channel) === entry) receive(value); },
        error: (error: unknown) => { if (this.active.get(channel) === entry) fail(error); }
      });
    } catch (error) {
      this.active.delete(channel);
      changed();
      fail(error);
    }
  }

  clear(): void {
    for (const channel of [...this.active.keys()]) this.cancel(channel);
  }
}
