import { finalize, type Observable, type Subscription } from 'rxjs';

export class TrendyolGoReadRequest {
  private sequence = 0;
  private subscription?: Subscription;
  private finish?: () => void;

  cancel(): void {
    this.sequence += 1;
    const finish = this.finish;
    this.finish = undefined;
    this.subscription?.unsubscribe();
    this.subscription = undefined;
    finish?.();
  }

  run<T>(source: Observable<T>, loading: { set(value: boolean): void }, observer: {
    next(value: T): void;
    error(error: unknown): void;
  }): void {
    this.cancel();
    const sequence = this.sequence;
    this.finish = () => loading.set(false);
    loading.set(true);
    this.subscription = source.pipe(finalize(() => {
      if (sequence === this.sequence) {
        this.finish = undefined;
        loading.set(false);
      }
    })).subscribe({
      next: (value: T) => { if (sequence === this.sequence) observer.next(value); },
      error: (error: unknown) => { if (sequence === this.sequence) observer.error(error); }
    });
  }
}
