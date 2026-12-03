import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import type {
  MuhasebeGunlukKokpitDto,
  MuhasebeGunlukKokpitRowDto,
  PosMikroMutabakatDto,
  PosMikroMutabakatItemDto,
  ZRaporYevmiyeMutabakatDto,
  ZRaporYevmiyeMutabakatItemDto
} from '@interfaces';

import { MuhasebeIslemleriService } from '../../../../../core/api/module-services/muhasebe-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import {
  currentUserCanUseAllWarehouses,
  getCurrentWarehouseNo
} from '../../../core/admin-warehouse.helpers';
import { getErrorMessage } from '../../../settings/settings-task.helpers';

type MonitoringTab = 'overview' | 'pavo' | 'zreport';

const ALL_WAREHOUSES_PERMISSION =
  'muhasebe-islemleri.muhasebe-izleme-merkezi.all-warehouses';

@Component({
  selector: 'app-muhasebe-izleme-merkezi-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './muhasebe-izleme-merkezi-list.component.html',
  styleUrl: './muhasebe-izleme-merkezi-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MuhasebeIzlemeMerkeziListComponent implements OnInit {
  protected readonly page = DOCS_PAGES['muhasebe-izleme-merkezi'];
  protected readonly activeTab = signal<MonitoringTab>('overview');
  protected readonly selectedDate = signal(previousDateText());
  protected readonly warehouseNo = signal<number | null>(null);
  protected readonly pavoStatus = signal('');
  protected readonly pavoSearch = signal('');
  protected readonly overview = signal<MuhasebeGunlukKokpitDto | null>(null);
  protected readonly pavoReport = signal<PosMikroMutabakatDto | null>(null);
  protected readonly zReport = signal<ZRaporYevmiyeMutabakatDto | null>(null);
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal('');

  private readonly api = inject(MuhasebeIslemleriService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canUseAllWarehouses = computed(() =>
    currentUserCanUseAllWarehouses(this.authService.currentUser(), ALL_WAREHOUSES_PERMISSION)
  );

  ngOnInit(): void {
    if (!this.canUseAllWarehouses()) {
      this.warehouseNo.set(getCurrentWarehouseNo(this.authService.currentUser()));
    }
    this.loadOverview();
  }

  protected selectTab(tab: MonitoringTab): void {
    this.activeTab.set(tab);
    if (tab === 'pavo' && !this.pavoReport()) {
      this.loadPavo();
    }
    if (tab === 'zreport' && !this.zReport()) {
      this.loadZReport();
    }
  }

  protected refresh(): void {
    if (this.activeTab() === 'pavo') {
      this.loadPavo();
      return;
    }
    if (this.activeTab() === 'zreport') {
      this.loadZReport();
      return;
    }
    this.loadOverview();
  }

  protected applyFilters(): void {
    this.overview.set(null);
    this.pavoReport.set(null);
    this.zReport.set(null);
    this.refresh();
  }

  protected loadOverview(): void {
    this.startLoading();
    this.api
      .getGunlukOzet(this.baseRequest())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (response: MuhasebeGunlukKokpitDto) => this.overview.set(response),
        error: (error: unknown) => this.errorMessage.set(getErrorMessage(error, 'Gunluk kokpit okunamadi.'))
      });
  }

  protected loadPavo(): void {
    this.startLoading();
    this.api
      .getPosMikroMutabakat({
        ...this.baseRequest(),
        status: this.pavoStatus() || null,
        search: this.pavoSearch() || null,
        take: 0
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (response: PosMikroMutabakatDto) => this.pavoReport.set(response),
        error: (error: unknown) => this.errorMessage.set(getErrorMessage(error, 'Pavo mutabakati okunamadi.'))
      });
  }

  protected loadZReport(): void {
    this.startLoading();
    this.api
      .getZRaporYevmiyeMutabakat(this.baseRequest())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (response: ZRaporYevmiyeMutabakatDto) => this.zReport.set(response),
        error: (error: unknown) => this.errorMessage.set(getErrorMessage(error, 'Z raporu mutabakati okunamadi.'))
      });
  }

  protected statusLabel(status: string | null | undefined): string {
    switch (status) {
      case 'Completed': return 'Tamam';
      case 'Waiting': return 'Bekleniyor';
      case 'Warning': return 'Uyari';
      case 'Critical': return 'Kritik';
      case 'SourceUnavailable': return 'Kaynak Yok';
      case 'NotApplicable': return 'Kayit Yok';
      default: return status || '-';
    }
  }

  protected statusClass(status: string | null | undefined): string {
    return `status-${(status || 'neutral').toLocaleLowerCase('en-US')}`;
  }

  protected formatMoney(value: number | null | undefined): string {
    return `${moneyFormatter.format(value ?? 0)} TL`;
  }

  protected formatDateTime(value: string | null | undefined): string {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : dateTimeFormatter.format(date);
  }

  protected issuesText(issues: readonly string[] | null | undefined): string {
    return issues?.length ? issues.join(' / ') : '-';
  }

  protected trackOverview(_: number, row: MuhasebeGunlukKokpitRowDto): number {
    return row.warehouseNo;
  }

  protected trackPavo(_: number, row: PosMikroMutabakatItemDto): number {
    return row.sourceId;
  }

  protected trackZReport(_: number, row: ZRaporYevmiyeMutabakatItemDto): number {
    return row.totalId;
  }

  private baseRequest(): { date: string; warehouseNo: number | null } {
    return { date: this.selectedDate(), warehouseNo: this.warehouseNo() };
  }

  private startLoading(): void {
    this.loading.set(true);
    this.errorMessage.set('');
  }
}

const moneyFormatter = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const dateTimeFormatter = new Intl.DateTimeFormat('tr-TR', {
  dateStyle: 'short',
  timeStyle: 'short'
});

function previousDateText(): string {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
