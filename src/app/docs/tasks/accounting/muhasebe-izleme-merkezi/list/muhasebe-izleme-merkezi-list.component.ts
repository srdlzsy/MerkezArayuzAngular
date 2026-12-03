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
  WarehouseLookupItemDto,
  ZRaporYevmiyeMutabakatDto,
  ZRaporYevmiyeMutabakatItemDto
} from '@interfaces';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { MuhasebeIslemleriService } from '../../../../../core/api/module-services/muhasebe-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import {
  currentUserCanUseAllWarehouses,
  getCurrentWarehouseNo
} from '../../../core/admin-warehouse.helpers';
import { getErrorMessage } from '../../../settings/settings-task.helpers';

type MonitoringTab = 'overview' | 'pavo' | 'zreport';
type WarehouseScope = 'single' | 'all';
type OverviewStatusFilter = '' | 'Completed' | 'Waiting' | 'Warning' | 'Critical';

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
  protected readonly selectedDate = signal(relativeDateText(-1));
  protected readonly warehouseScope = signal<WarehouseScope>('single');
  protected readonly warehouseNo = signal<number | null>(null);
  protected readonly warehouseSearch = signal('');
  protected readonly warehouses = signal<readonly WarehouseLookupItemDto[]>([]);
  protected readonly loadingWarehouses = signal(false);

  protected readonly overviewStatusFilter = signal<OverviewStatusFilter>('');
  protected readonly overviewSearch = signal('');
  protected readonly pavoStatus = signal('');
  protected readonly pavoSearch = signal('');
  protected readonly zReportStatusFilter = signal<OverviewStatusFilter>('');
  protected readonly zReportSearch = signal('');

  protected readonly overview = signal<MuhasebeGunlukKokpitDto | null>(null);
  protected readonly pavoReport = signal<PosMikroMutabakatDto | null>(null);
  protected readonly zReport = signal<ZRaporYevmiyeMutabakatDto | null>(null);
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly lastQueriedLabel = signal('');

  private readonly api = inject(MuhasebeIslemleriService);
  private readonly aramaService = inject(AramaService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private activeSubscription: { unsubscribe(): void } | null = null;

  protected readonly canUseAllWarehouses = computed(() =>
    currentUserCanUseAllWarehouses(this.authService.currentUser(), ALL_WAREHOUSES_PERMISSION)
  );

  protected readonly filteredWarehouses = computed(() => {
    const query = normalizeTurkish(this.warehouseSearch().trim());
    const list = this.warehouses();
    if (!query) {
      return list;
    }

    return list.filter((item) => {
      const haystack = normalizeTurkish(`${item.warehouseNo} ${item.warehouseName}`);
      return haystack.includes(query);
    });
  });

  protected readonly selectedWarehouseLabel = computed(() => {
    if (this.canUseAllWarehouses() && this.warehouseScope() === 'all') {
      return 'Tüm Depolar';
    }

    const no = this.warehouseNo();
    if (!no) {
      return 'Depo seçilmedi';
    }

    const matched = this.warehouses().find((item) => item.warehouseNo === no);
    return matched ? `${matched.warehouseNo} - ${matched.warehouseName}` : `Depo ${no}`;
  });

  protected readonly canQuery = computed(() => {
    if (!this.selectedDate()) {
      return false;
    }
    if (this.canUseAllWarehouses() && this.warehouseScope() === 'all') {
      return true;
    }
    const no = this.warehouseNo();
    return typeof no === 'number' && Number.isInteger(no) && no > 0;
  });

  protected readonly filteredOverviewRows = computed<readonly MuhasebeGunlukKokpitRowDto[]>(() => {
    const rows = this.overview()?.rows ?? [];
    const status = this.overviewStatusFilter();
    const query = normalizeTurkish(this.overviewSearch().trim());

    return rows.filter((row) => {
      if (status && row.overallStatus !== status) {
        return false;
      }
      if (!query) {
        return true;
      }
      const haystack = normalizeTurkish(
        `${row.warehouseNo} ${row.warehouseName} ${this.statusLabel(row.overallStatus)} ${(row.issues ?? []).join(' ')}`
      );
      return haystack.includes(query);
    });
  });

  protected readonly filteredZReportItems = computed<readonly ZRaporYevmiyeMutabakatItemDto[]>(() => {
    const items = this.zReport()?.items ?? [];
    const status = this.zReportStatusFilter();
    const query = normalizeTurkish(this.zReportSearch().trim());

    return items.filter((item) => {
      if (status && item.status !== status) {
        return false;
      }
      if (!query) {
        return true;
      }
      const haystack = normalizeTurkish(
        `${item.warehouseNo} ${item.warehouseName} ${item.cashRegisterNo} ${item.zNo} ${item.billNo} ${(item.issues ?? []).join(' ')}`
      );
      return haystack.includes(query);
    });
  });

  protected readonly hasCurrentTabData = computed(() => {
    const tab = this.activeTab();
    if (tab === 'overview') return this.overview() !== null;
    if (tab === 'pavo') return this.pavoReport() !== null;
    return this.zReport() !== null;
  });

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.cancelActiveRequest());

    const currentNo = getCurrentWarehouseNo(this.authService.currentUser());
    if (currentNo) {
      this.warehouseNo.set(currentNo);
    }

    if (!this.canUseAllWarehouses()) {
      this.warehouseScope.set('single');
    }

    // Only load lightweight warehouse lookup list — NEVER fire heavy live accounting queries automatically!
    this.loadWarehouses(currentNo);
  }

  protected selectScope(scope: WarehouseScope): void {
    if (!this.canUseAllWarehouses() && scope === 'all') {
      return;
    }
    if (this.warehouseScope() === scope) {
      return;
    }
    this.warehouseScope.set(scope);
    if (scope === 'single' && !this.warehouseNo()) {
      const fallback = getCurrentWarehouseNo(this.authService.currentUser()) ?? this.warehouses()[0]?.warehouseNo ?? null;
      this.warehouseNo.set(fallback);
    }
    this.clearLoadedReports();
  }

  protected onWarehouseSelected(value: number | string | null): void {
    const parsed = value === null || value === '' ? null : Number(value);
    const nextNo = parsed !== null && Number.isInteger(parsed) && parsed > 0 ? parsed : null;
    this.warehouseNo.set(nextNo);
    this.clearLoadedReports();
  }

  protected onWarehouseSearchChanged(value: string): void {
    this.warehouseSearch.set(value);
    const matches = this.filteredWarehouses();
    if (value.trim() && matches.length > 0 && !matches.some((w) => w.warehouseNo === this.warehouseNo())) {
      this.warehouseNo.set(matches[0].warehouseNo);
      this.clearLoadedReports();
    }
  }

  protected onDateChanged(value: string): void {
    this.selectedDate.set(value);
    this.clearLoadedReports();
  }

  protected setDatePreset(dayOffset: number): void {
    this.selectedDate.set(relativeDateText(dayOffset));
    this.clearLoadedReports();
  }

  protected isDatePresetActive(dayOffset: number): boolean {
    return this.selectedDate() === relativeDateText(dayOffset);
  }

  protected selectTab(tab: MonitoringTab): void {
    this.activeTab.set(tab);
    this.errorMessage.set('');
  }

  protected inspectWarehouseInTab(warehouseNo: number, tab: 'pavo' | 'zreport'): void {
    this.warehouseScope.set('single');
    this.warehouseNo.set(warehouseNo);
    this.pavoReport.set(null);
    this.zReport.set(null);
    this.activeTab.set(tab);
    this.queryActiveTab();
  }

  protected queryActiveTab(): void {
    if (!this.canQuery()) {
      this.errorMessage.set('Lütfen geçerli bir tarih ve depo seçin.');
      return;
    }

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

  protected cancelActiveRequest(): void {
    const wasLoading = this.loading();
    if (this.activeSubscription) {
      this.activeSubscription.unsubscribe();
      this.activeSubscription = null;
    }
    if (wasLoading) {
      this.loading.set(false);
      this.errorMessage.set('Sorgulama kullanıcı tarafından iptal edildi.');
    }
  }

  protected loadOverview(): void {
    this.startLoading();
    this.activeSubscription = this.api
      .getGunlukOzet(this.baseRequest())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading.set(false);
          this.activeSubscription = null;
        })
      )
      .subscribe({
        next: (response: MuhasebeGunlukKokpitDto) => {
          this.overview.set(response);
          this.overviewStatusFilter.set('');
          this.lastQueriedLabel.set(`${this.selectedDate()} · ${this.selectedWarehouseLabel()}`);
        },
        error: (error: unknown) => this.errorMessage.set(getErrorMessage(error, 'Günlük kokpit okunamadı.'))
      });
  }

  protected loadPavo(): void {
    this.startLoading();
    this.activeSubscription = this.api
      .getPosMikroMutabakat({
        ...this.baseRequest(),
        status: this.pavoStatus() || null,
        search: this.pavoSearch().trim() || null,
        take: 0
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading.set(false);
          this.activeSubscription = null;
        })
      )
      .subscribe({
        next: (response: PosMikroMutabakatDto) => {
          this.pavoReport.set(response);
          this.lastQueriedLabel.set(`${this.selectedDate()} · ${this.selectedWarehouseLabel()}`);
        },
        error: (error: unknown) => this.errorMessage.set(getErrorMessage(error, 'Pavo mutabakatı okunamadı.'))
      });
  }

  protected loadZReport(): void {
    this.startLoading();
    this.activeSubscription = this.api
      .getZRaporYevmiyeMutabakat(this.baseRequest())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading.set(false);
          this.activeSubscription = null;
        })
      )
      .subscribe({
        next: (response: ZRaporYevmiyeMutabakatDto) => {
          this.zReport.set(response);
          this.zReportStatusFilter.set('');
          this.lastQueriedLabel.set(`${this.selectedDate()} · ${this.selectedWarehouseLabel()}`);
        },
        error: (error: unknown) => this.errorMessage.set(getErrorMessage(error, 'Z raporu mutabakatı okunamadı.'))
      });
  }

  protected toggleOverviewStatusFilter(status: OverviewStatusFilter): void {
    this.overviewStatusFilter.update((current) => (current === status ? '' : status));
  }

  protected toggleZReportStatusFilter(status: OverviewStatusFilter): void {
    this.zReportStatusFilter.update((current) => (current === status ? '' : status));
  }

  protected statusLabel(status: string | null | undefined): string {
    switch (status) {
      case 'Completed': return 'Tamam';
      case 'Waiting': return 'Bekleniyor';
      case 'Warning': return 'Uyarı';
      case 'Critical': return 'Kritik';
      case 'SourceUnavailable': return 'Kaynak Yok';
      case 'NotApplicable': return 'Kayıt Yok';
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
    return issues?.length ? issues.join(' · ') : '-';
  }

  protected trackWarehouse(_: number, item: WarehouseLookupItemDto): number {
    return item.warehouseNo;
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

  private loadWarehouses(preferredWarehouseNo: number | null): void {
    this.loadingWarehouses.set(true);
    this.aramaService
      .listAllWarehouses(100)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingWarehouses.set(false))
      )
      .subscribe({
        next: (items: WarehouseLookupItemDto[]) => {
          const sorted = [...(items ?? [])].sort((a, b) => a.warehouseNo - b.warehouseNo);
          this.warehouses.set(sorted);

          if (this.warehouseScope() === 'single' && !this.warehouseNo()) {
            const matched = preferredWarehouseNo && sorted.some((w) => w.warehouseNo === preferredWarehouseNo)
              ? preferredWarehouseNo
              : sorted[0]?.warehouseNo ?? null;
            this.warehouseNo.set(matched);
          }
        },
        error: () => {
          // Warehouse list lookup is optional helper; manual warehouseNo still works if lookup fails.
        }
      });
  }

  private clearLoadedReports(): void {
    this.overview.set(null);
    this.pavoReport.set(null);
    this.zReport.set(null);
    this.errorMessage.set('');
  }

  private baseRequest(): { date: string; warehouseNo: number | null } {
    const resolvedWarehouseNo =
      this.canUseAllWarehouses() && this.warehouseScope() === 'all'
        ? null
        : this.warehouseNo();

    return {
      date: this.selectedDate(),
      warehouseNo: resolvedWarehouseNo
    };
  }

  private startLoading(): void {
    if (this.activeSubscription) {
      this.activeSubscription.unsubscribe();
      this.activeSubscription = null;
    }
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

function relativeDateText(dayOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeTurkish(value: string): string {
  return value
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/İ/gi, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}
