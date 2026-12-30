import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { EntegrasyonIslemleriService, type TrendyolPosDailyTotal } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import { TrendyolPosTotalsComponent } from './trendyol-pos-totals.component';

describe('Trendyol günlük şube toplamları', () => {
  const row: TrendyolPosDailyTotal = {
    warehouseNo: 118, storeName: 'Emek 1', taskCount: 105, itemCount: 2000, writtenItemCount: 0,
    unmeasuredTaskCount: 0, blockedItemCount: 4, lastCompletedAtUtc: '2026-12-29T21:01:02Z'
  };

  function setup() {
    const calls: Subject<TrendyolPosDailyTotal[]>[] = [];
    TestBed.configureTestingModule({
      imports: [TrendyolPosTotalsComponent],
      providers: [{ provide: EntegrasyonIslemleriService, useValue: {
        getTrendyolPosDailyTotals: () => {
          const stream = new Subject<TrendyolPosDailyTotal[]>();
          calls.push(stream);
          return stream;
        }
      }}]
    });
    const fixture = TestBed.createComponent(TrendyolPosTotalsComponent);
    const root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    return { calls, fixture, root };
  }

  it('distinguishes skipped writes from missing measurements and totals filtered branches', () => {
    const { calls, fixture, root } = setup();
    calls[0].next([row, { ...row, warehouseNo: 101, storeName: 'Kaplıkaya', writtenItemCount: null, unmeasuredTaskCount: 1 }]);
    fixture.detectChanges();
    expect(root.querySelector('tfoot')?.textContent).toContain('Ölçülmedi');
    expect(root.textContent).toContain('00:01:02');
    const search = root.querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = '118';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelectorAll('tbody tr').length).toBe(1);
    expect(root.textContent).toContain('2.000 işlenen');
    expect(root.textContent).toContain('0 kasaya yazılan');
    expect(root.textContent).not.toContain('Ölçülmedi');
  });

  it('cancels a stale day and shows an error instead of zero', () => {
    const { calls, fixture, root } = setup();
    const date = root.querySelector<HTMLInputElement>('input[type=date]')!;
    date.value = '2025-01-01';
    date.dispatchEvent(new Event('change'));
    expect(calls[0].observed).toBeFalse();
    calls[1].error(new Error());
    fixture.detectChanges();
    expect(root.textContent).toContain('alınamadı');
    expect(root.querySelector('table')).toBeNull();
  });
});
