import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import type { ITrendyolGoBranchConnectionResult as Branch } from '@interfaces';
import { EntegrasyonIslemleriService } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';

type Scope = 'trendyol' | 'all';

@Component({
  selector: 'app-trendyol-go-branch-connections',
  standalone: true,
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './trendyol-go-branch-connections.component.html',
  styleUrl: './trendyol-go-branch-connections.component.scss'
})
export class TrendyolGoBranchConnectionsComponent {
  private readonly service = inject(EntegrasyonIslemleriService);
  private readonly destroy = inject(DestroyRef);
  readonly closed = output<void>();
  readonly scope = signal<Scope>('trendyol');
  readonly rows = signal<Branch[]>([]);
  readonly loading = signal(false);
  readonly checked = signal(false);
  readonly error = signal('');
  readonly onlyIssues = signal(false);
  readonly issues = computed(() => this.rows().filter(row => row.pingStatus !== 'Ok' || row.tcpStatus !== 'Ok'));
  readonly visible = computed(() => this.onlyIssues() ? this.issues() : this.rows());
  readonly pingCount = computed(() => this.rows().filter(row => row.pingStatus === 'Ok').length);
  readonly tcpCount = computed(() => this.rows().filter(row => row.tcpStatus === 'Ok').length);
  readonly sources = { Branch: 'Şube kaydı', Warehouse: 'Depoya özel', Shared: 'Ortak sunucu' };
  private readonly labels: Record<string, string> = {
    Missing: 'Adres tanımsız', Invalid: 'Adres uygun değil', Timeout: 'Zaman aşımı',
    Refused: 'Bağlantı reddedildi', Unreachable: 'Ulaşılamadı', Unavailable: 'Test yapılamadı',
    DnsError: 'Adres çözülemedi'
  };

  select(scope: Scope): void {
    if (this.loading() || this.scope() === scope) return;
    this.scope.set(scope);
    this.rows.set([]);
    this.checked.set(false);
    this.error.set('');
    this.onlyIssues.set(false);
  }

  status(value: string, ms?: number | null): string {
    return value === 'Ok' ? `Erişildi · ${ms ?? 0} ms` : this.labels[value] ?? 'Bilinmiyor';
  }

  check(retry = false): void {
    if (this.loading()) return;
    const ids = retry ? this.issues().map(row => row.warehouseNo) : undefined;
    if (ids && !ids.length) return;
    this.loading.set(true);
    this.error.set('');
    this.service.checkTrendyolGoBranchConnections(this.scope(), ids)
      .pipe(takeUntilDestroyed(this.destroy), finalize(() => this.loading.set(false)))
      .subscribe({
        next: (results: Branch[]) => {
          const merged = new Map((retry ? this.rows() : []).map(row => [row.warehouseNo, row]));
          for (const result of results) merged.set(result.warehouseNo, result);
          this.rows.set([...merged.values()].sort((a, b) => a.warehouseNo - b.warehouseNo));
          this.checked.set(true);
          if (!this.issues().length) this.onlyIssues.set(false);
        },
        error: (err: HttpErrorResponse) => {
          const message = err?.status === 403 ? 'Bu kontrol için yetkiniz yok.'
            : err?.error?.detail || 'Bağlantı kontrolü tamamlanamadı. Tekrar deneyin.';
          this.error.set(message + (this.rows().length ? ' Önceki sonuçlar gösteriliyor.' : ''));
        }
      });
  }
}
