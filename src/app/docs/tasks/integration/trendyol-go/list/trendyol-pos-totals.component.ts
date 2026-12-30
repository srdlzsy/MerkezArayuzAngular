import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { EntegrasyonIslemleriService, type TrendyolPosDailyTotal } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';

function turkeyDate(daysAgo = 0): string {
  return new Date(Date.now() + 3 * 3600000 - daysAgo * 86400000).toISOString().slice(0, 10);
}

@Component({
  selector: 'app-trendyol-pos-totals',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './trendyol-pos-totals.component.html',
  styleUrl: './trendyol-pos-totals.component.scss'
})
export class TrendyolPosTotalsComponent implements OnInit {
  private readonly api = inject(EntegrasyonIslemleriService);
  private active?: Subscription;
  protected readonly day = signal(turkeyDate());
  protected readonly dateOf = turkeyDate;
  protected readonly rows = signal<TrendyolPosDailyTotal[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly expanded = signal(true);
  protected readonly number = new Intl.NumberFormat('tr-TR');
  protected readonly visible = computed(() => {
    const text = this.search().trim().toLocaleLowerCase('tr-TR');
    return this.rows().filter(row => (row.warehouseNo + ' ' + row.storeName).toLocaleLowerCase('tr-TR').includes(text));
  });
  protected readonly totals = computed(() => {
    const rows = this.visible();
    return {
      tasks: rows.reduce((n, r) => n + r.taskCount, 0),
      items: rows.reduce((n, r) => n + r.itemCount, 0),
      blocked: rows.reduce((n, r) => n + r.blockedItemCount, 0),
      unmeasured: rows.reduce((n, r) => n + r.unmeasuredTaskCount, 0),
      written: rows.some(r => r.writtenItemCount == null) ? null :
        rows.reduce((n, r) => n + (r.writtenItemCount ?? 0), 0)
    };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.active?.unsubscribe());
  }

  ngOnInit(): void { this.load(); }

  protected load(day = this.day()): void {
    this.active?.unsubscribe();
    this.day.set(day);
    this.rows.set([]);
    this.loading.set(false);
    this.error.set('');
    if (!day || day > turkeyDate()) {
      this.error.set('Bugünü ya da geçmiş bir gün seçin.');
      return;
    }
    this.loading.set(true);
    this.active = this.api.getTrendyolPosDailyTotals(day).subscribe({
      next: (rows: TrendyolPosDailyTotal[]) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Şube toplamları alınamadı. Tekrar deneyin.');
        this.loading.set(false);
      }
    });
  }
}
