import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import type {
  DonemAnaliziDto,
  DonemIsiHaritasiCellDto,
  DonemIsiHaritasiRowDto,
  DonemKapanisKontrolItemDto,
  EBelgeButunlukDto,
  EBelgeGelenFaturaItemDto,
  KdvMatrahMutabakatDto,
  MalKabulIadeEtkiRowDto,
  MuhasebeGunlukKokpitDto,
  MuhasebeGunlukKokpitRowDto,
  NakitKasaHavuzRowDto,
  PosMikroMutabakatDto,
  PosMikroMutabakatItemDto,
  StokLojistikEtkisiDto,
  TahsilatBankaMutabakatDto,
  WarehouseLookupItemDto,
  YevmiyeFisAnomaliRowDto,
  YevmiyeFisDetayDto,
  YevmiyeSaglikDto,
  YoldakiSevkRowDto,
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
import {
  exportCollectionBankExcel,
  exportEDocumentExcel,
  exportInventoryImpactExcel,
  exportJournalDetailExcel,
  exportJournalHealthExcel,
  exportOverviewExcel,
  exportPavoExcel,
  exportPeriodAnalysisExcel,
  exportVatExcel,
  exportZReportExcel
} from './muhasebe-izleme-excel.helper';

export type MonitoringTab =
  | 'overview'
  | 'period'
  | 'pavo'
  | 'zreport'
  | 'collections'
  | 'vat'
  | 'edocument'
  | 'journalhealth'
  | 'inventory';

type WarehouseScope = 'single' | 'all';
type OverviewStatusFilter = '' | 'Completed' | 'Waiting' | 'Warning' | 'Critical';
type CollectionSubTab = 'bankpos' | 'cash' | 'mealmarket';
type EDocSubTab = 'inbox' | 'outgoing' | 'edespatch';
type InboxMatchFilter = '' | 'Matched' | 'Unprocessed' | 'AmountMismatch' | 'ProcessedMissingInMikro';
type InventorySubTab = 'transit' | 'receiving' | 'axata';
type RangePreset = 'last7' | 'last14' | 'thisMonth' | 'lastMonth';

const MAX_RANGE_DAYS = 31;

const ALL_WAREHOUSES_PERMISSION =
  'muhasebe-islemleri.muhasebe-izleme-merkezi.all-warehouses';

const RANGE_TABS: ReadonlySet<MonitoringTab> = new Set([
  'period',
  'collections',
  'vat',
  'edocument',
  'journalhealth',
  'inventory'
]);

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
  protected readonly startDate = signal(relativeDateText(-7));
  protected readonly endDate = signal(relativeDateText(-1));
  protected readonly maxSelectableDate = relativeDateText(0);
  protected readonly warehouseScope = signal<WarehouseScope>('single');
  protected readonly warehouseNo = signal<number | null>(null);
  protected readonly warehouseSearch = signal('');
  protected readonly warehouses = signal<readonly WarehouseLookupItemDto[]>([]);
  protected readonly loadingWarehouses = signal(false);

  // Sub-tab & local filters
  protected readonly overviewStatusFilter = signal<OverviewStatusFilter>('');
  protected readonly overviewSearch = signal('');
  protected readonly pavoStatus = signal('');
  protected readonly pavoSearch = signal('');
  protected readonly zReportStatusFilter = signal<OverviewStatusFilter>('');
  protected readonly zReportSearch = signal('');
  protected readonly periodSearch = signal('');
  protected readonly collectionSubTab = signal<CollectionSubTab>('bankpos');
  protected readonly cashSearch = signal('');
  protected readonly eDocSubTab = signal<EDocSubTab>('inbox');
  protected readonly inboxFilter = signal<InboxMatchFilter>('');
  protected readonly inboxSearch = signal('');
  protected readonly inventorySubTab = signal<InventorySubTab>('transit');
  protected readonly inventorySearch = signal('');
  protected readonly onlyDelayedTransit = signal(false);
  protected readonly journalAnomalyFilter = signal('');

  // Loaded reports
  protected readonly overview = signal<MuhasebeGunlukKokpitDto | null>(null);
  protected readonly periodReport = signal<DonemAnaliziDto | null>(null);
  protected readonly pavoReport = signal<PosMikroMutabakatDto | null>(null);
  protected readonly zReport = signal<ZRaporYevmiyeMutabakatDto | null>(null);
  protected readonly collectionsReport = signal<TahsilatBankaMutabakatDto | null>(null);
  protected readonly vatReport = signal<KdvMatrahMutabakatDto | null>(null);
  protected readonly eDocReport = signal<EBelgeButunlukDto | null>(null);
  protected readonly journalHealthReport = signal<YevmiyeSaglikDto | null>(null);
  protected readonly inventoryReport = signal<StokLojistikEtkisiDto | null>(null);

  // Journal detail slide-out drawer
  protected readonly drawerOpen = signal(false);
  protected readonly drawerLoading = signal(false);
  protected readonly drawerError = signal('');
  protected readonly drawerTitle = signal('');
  protected readonly drawerDetail = signal<YevmiyeFisDetayDto | null>(null);

  protected readonly loading = signal(false);
  protected readonly exporting = signal(false);
  protected readonly errorMessage = signal('');
  private readonly lastQueriedByTab = signal<Partial<Record<MonitoringTab, string>>>({});
  protected readonly activeLastQueriedLabel = computed(
    () => this.lastQueriedByTab()[this.activeTab()] ?? ''
  );

  private readonly api = inject(MuhasebeIslemleriService);
  private readonly aramaService = inject(AramaService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private activeSubscription: { unsubscribe(): void } | null = null;
  private drawerSubscription: { unsubscribe(): void } | null = null;

  protected readonly isRangeTab = computed(() => RANGE_TABS.has(this.activeTab()));
  protected readonly activeReportIncomplete = computed(() => {
    switch (this.activeTab()) {
      case 'period': return this.periodReport()?.isComplete === false;
      case 'collections': return this.collectionsReport()?.isComplete === false;
      case 'vat': return this.vatReport()?.isComplete === false;
      case 'edocument': return this.eDocReport()?.isComplete === false;
      case 'journalhealth': return this.journalHealthReport()?.isComplete === false;
      case 'inventory': return this.inventoryReport()?.isComplete === false;
      default: return false;
    }
  });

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

  protected readonly activeDateLabel = computed(() =>
    this.isRangeTab()
      ? `${this.formatDate(this.startDate())} – ${this.formatDate(this.endDate())}`
      : this.formatDate(this.selectedDate())
  );

  protected readonly selectedRangeDays = computed(() => {
    const start = parseIsoDate(this.startDate());
    const end = parseIsoDate(this.endDate());
    if (!start || !end) return 0;
    return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
  });

  protected readonly rangeValidationError = computed(() => {
    if (!this.isRangeTab()) {
      const d = this.selectedDate();
      if (!d) return 'Tarih seçimi zorunludur.';
      if (d > relativeDateText(0)) return 'Gelecek tarih için muhasebe sorgusu yapılamaz.';
      return '';
    }
    const start = this.startDate();
    const end = this.endDate();
    if (!start || !end) return 'Başlangıç ve bitiş tarihleri zorunludur.';
    if (end < start) return 'Bitiş tarihi başlangıç tarihinden küçük olamaz.';
    if (end > relativeDateText(0)) return 'Gelecek tarih için muhasebe analizi yapılamaz.';
    const days = this.selectedRangeDays();
    if (days > MAX_RANGE_DAYS) {
      return `Seçilen aralık ${days} gün — tek sorguda en fazla ${MAX_RANGE_DAYS} günlük tarih aralığı incelenebilir.`;
    }
    return '';
  });

  protected readonly canQuery = computed(() => {
    if (this.rangeValidationError()) {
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

  protected readonly filteredHeatmapRows = computed<readonly DonemIsiHaritasiRowDto[]>(() => {
    const rows = this.periodReport()?.heatmap ?? [];
    const query = normalizeTurkish(this.periodSearch().trim());
    if (!query) {
      return rows;
    }
    return rows.filter((row) =>
      normalizeTurkish(`${row.warehouseNo} ${row.warehouseName}`).includes(query)
    );
  });

  protected readonly maxTrendValue = computed(() => {
    const items = this.periodReport()?.dailyTrend ?? [];
    const max = items.reduce(
      (acc, item) => Math.max(acc, item.salesAmount, item.zReportAmount, item.journalDebitAmount),
      0
    );
    return max > 0 ? max : 1;
  });

  protected readonly filteredJournalAnomalies = computed<readonly YevmiyeFisAnomaliRowDto[]>(() => {
    const rows = this.journalHealthReport()?.slipAnomalies ?? [];
    const typeFilter = this.journalAnomalyFilter();
    if (!typeFilter) {
      return rows;
    }
    return rows.filter((row) => row.anomalyType === typeFilter);
  });

  protected readonly filteredInboxItems = computed<readonly EBelgeGelenFaturaItemDto[]>(() => {
    const items = this.eDocReport()?.inboxItems ?? [];
    const category = this.inboxFilter();
    const query = normalizeTurkish(this.inboxSearch().trim());

    return items.filter((item) => {
      if (category && item.matchCategory !== category) {
        return false;
      }
      if (!query) {
        return true;
      }
      const haystack = normalizeTurkish(
        `${item.invoiceId} ${item.customerTitle} ${item.customerVkn} ${item.uuid} ${item.mikroDocumentNo} ${item.issue}`
      );
      return haystack.includes(query);
    });
  });

  protected readonly inboxCategoryCounts = computed(() => {
    const items = this.eDocReport()?.inboxItems ?? [];
    return {
      all: items.length,
      matched: items.filter((i) => i.matchCategory === 'Matched').length,
      unprocessed: items.filter((i) => i.matchCategory === 'Unprocessed').length,
      mismatch: items.filter((i) => i.matchCategory === 'AmountMismatch').length,
      processedMissing: items.filter((i) => i.matchCategory === 'ProcessedMissingInMikro').length
    };
  });

  protected readonly filteredCashRows = computed<readonly NakitKasaHavuzRowDto[]>(() => {
    const rows = this.collectionsReport()?.cashRows ?? [];
    const query = normalizeTurkish(this.cashSearch().trim());
    if (!query) return rows;
    return rows.filter((row) =>
      normalizeTurkish(`${row.warehouseNo} ${row.warehouseName} ${row.issue}`).includes(query)
    );
  });

  protected readonly filteredTransitItems = computed<readonly YoldakiSevkRowDto[]>(() => {
    const rows = this.inventoryReport()?.inTransitItems ?? [];
    const delayedOnly = this.onlyDelayedTransit();
    const query = normalizeTurkish(this.inventorySearch().trim());
    return rows.filter((row) => {
      if (delayedOnly && row.daysInTransit < 3) return false;
      if (!query) return true;
      return normalizeTurkish(
        `${row.documentSerie}/${row.documentOrderNo} ${row.sourceWarehouseNo} ${row.sourceWarehouseName} ${row.issue}`
      ).includes(query);
    });
  });

  protected readonly filteredReceivingItems = computed<readonly MalKabulIadeEtkiRowDto[]>(() => {
    const rows = this.inventoryReport()?.receivingAndReturnItems ?? [];
    const query = normalizeTurkish(this.inventorySearch().trim());
    if (!query) return rows;
    return rows.filter((row) =>
      normalizeTurkish(
        `${row.documentSerie}/${row.documentOrderNo} ${row.warehouseNo} ${row.warehouseName} ${row.customerCode} ${row.issue}`
      ).includes(query)
    );
  });

  protected readonly hasCurrentTabData = computed(() => {
    switch (this.activeTab()) {
      case 'overview': return this.overview() !== null;
      case 'period': return this.periodReport() !== null;
      case 'pavo': return this.pavoReport() !== null;
      case 'zreport': return this.zReport() !== null;
      case 'collections': return this.collectionsReport() !== null;
      case 'vat': return this.vatReport() !== null;
      case 'edocument': return this.eDocReport() !== null;
      case 'journalhealth': return this.journalHealthReport() !== null;
      case 'inventory': return this.inventoryReport() !== null;
    }
  });

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      this.cancelActiveRequest();
      this.closeDrawer();
    });

    const userWarehouseNo = getCurrentWarehouseNo(this.authService.currentUser());
    if (this.canUseAllWarehouses()) {
      this.warehouseScope.set(userWarehouseNo ? 'single' : 'all');
      this.warehouseNo.set(userWarehouseNo);
      this.loadWarehouses(userWarehouseNo);
    } else {
      this.warehouseScope.set('single');
      this.warehouseNo.set(userWarehouseNo);
    }
  }

  protected selectTab(tab: MonitoringTab): void {
    this.invalidateActiveRequest();
    this.activeTab.set(tab);
    this.errorMessage.set('');
  }

  protected setDatePreset(dayOffset: number): void {
    this.onDateChanged(relativeDateText(dayOffset));
  }

  protected isDatePresetActive(dayOffset: number): boolean {
    return this.selectedDate() === relativeDateText(dayOffset);
  }

  protected setRangePreset(preset: RangePreset): void {
    const { start, end } = resolveRangePreset(preset);
    this.startDate.set(start);
    this.endDate.set(end);
    this.clearRangeReports();
  }

  protected isRangePresetActive(preset: RangePreset): boolean {
    const { start, end } = resolveRangePreset(preset);
    return this.startDate() === start && this.endDate() === end;
  }

  @HostListener('document:keydown.escape')
  protected onEscapeKey(): void {
    if (this.drawerOpen()) {
      this.closeDrawer();
    }
  }

  protected onDateChanged(value: string): void {
    this.invalidateActiveRequest();
    this.selectedDate.set(value);
    this.overview.set(null);
    this.pavoReport.set(null);
    this.zReport.set(null);
    this.errorMessage.set('');
  }

  protected onRangeChanged(kind: 'start' | 'end', value: string): void {
    if (kind === 'start') {
      this.startDate.set(value);
    } else {
      this.endDate.set(value);
    }
    this.clearRangeReports();
  }

  protected selectScope(scope: WarehouseScope): void {
    if (!this.canUseAllWarehouses() && scope === 'all') {
      return;
    }

    this.warehouseScope.set(scope);
    if (scope === 'single' && !this.warehouseNo()) {
      const fallback = getCurrentWarehouseNo(this.authService.currentUser()) ?? this.warehouses()[0]?.warehouseNo ?? null;
      this.warehouseNo.set(fallback);
    }
    this.clearAllReports();
  }

  protected onWarehouseSearchChanged(value: string): void {
    this.warehouseSearch.set(value);
    const trimmed = value.trim();
    if (/^\d+$/.test(trimmed)) {
      const exactNo = Number(trimmed);
      if (this.warehouses().some((item) => item.warehouseNo === exactNo) && this.warehouseNo() !== exactNo) {
        this.warehouseNo.set(exactNo);
        this.clearAllReports();
      }
    }
  }

  protected inspectDateInOverview(date: string): void {
    if (!date) return;
    this.onDateChanged(date.slice(0, 10));
    this.activeTab.set('overview');
    this.queryActiveTab();
  }

  protected onWarehouseSelected(value: number | string | null): void {
    const parsed = value === null || value === '' ? null : Number(value);
    this.warehouseNo.set(parsed !== null && Number.isFinite(parsed) && parsed > 0 ? parsed : null);
    this.clearAllReports();
  }

  protected inspectWarehouseInTab(warehouseNo: number, tab: MonitoringTab, dateOverride?: string): void {
    this.clearAllReports();
    if (this.canUseAllWarehouses()) {
      this.warehouseScope.set('single');
    }
    this.warehouseNo.set(warehouseNo);
    if (dateOverride) {
      this.selectedDate.set(dateOverride.slice(0, 10));
    }
    this.activeTab.set(tab);
    this.queryActiveTab();
  }

  protected jumpFromChecklist(item: DonemKapanisKontrolItemDto): void {
    this.invalidateActiveRequest();
    const validTabs: readonly MonitoringTab[] = [
      'overview', 'period', 'pavo', 'zreport', 'collections', 'vat', 'edocument', 'journalhealth', 'inventory'
    ];
    const target = validTabs.includes(item.targetTab as MonitoringTab)
      ? (item.targetTab as MonitoringTab)
      : 'overview';
    this.activeTab.set(target);
    if (target === 'zreport' && this.endDate()) {
      this.onDateChanged(this.endDate());
    }
    this.queryActiveTab();
  }

  protected queryActiveTab(): void {
    if (!this.canQuery()) {
      this.errorMessage.set(
        this.rangeValidationError() || 'Lütfen geçerli bir depo seçin.'
      );
      return;
    }

    switch (this.activeTab()) {
      case 'overview': this.loadOverview(); break;
      case 'period': this.loadPeriodAnalysis(); break;
      case 'pavo': this.loadPavo(); break;
      case 'zreport': this.loadZReport(); break;
      case 'collections': this.loadCollections(); break;
      case 'vat': this.loadVat(); break;
      case 'edocument': this.loadEDocument(); break;
      case 'journalhealth': this.loadJournalHealth(); break;
      case 'inventory': this.loadInventoryImpact(); break;
    }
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
    if (!this.startLoading()) return;
    this.activeSubscription = this.api
      .getGunlukOzet(this.singleDayRequest())
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.finishLoading()))
      .subscribe({
        next: (response: MuhasebeGunlukKokpitDto) => {
          this.overview.set(response);
          this.overviewStatusFilter.set('');
          this.markQueried();
        },
        error: (err: unknown) => this.errorMessage.set(getErrorMessage(err, 'Günlük kokpit okunamadı.'))
      });
  }

  protected loadPeriodAnalysis(): void {
    if (!this.startLoading()) return;
    this.activeSubscription = this.api
      .getDonemAnalizi(this.rangeRequest())
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.finishLoading()))
      .subscribe({
        next: (response: DonemAnaliziDto) => {
          this.periodReport.set(response);
          this.markQueried();
        },
        error: (err: unknown) => this.errorMessage.set(getErrorMessage(err, 'Dönem analizi okunamadı.'))
      });
  }

  protected loadPavo(): void {
    if (!this.startLoading()) return;
    this.activeSubscription = this.api
      .getPosMikroMutabakat({
        ...this.singleDayRequest(),
        status: this.pavoStatus() || null,
        search: this.pavoSearch().trim() || null,
        take: 0
      })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.finishLoading()))
      .subscribe({
        next: (response: PosMikroMutabakatDto) => {
          this.pavoReport.set(response);
          this.markQueried();
        },
        error: (err: unknown) => this.errorMessage.set(getErrorMessage(err, 'Pavo mutabakatı okunamadı.'))
      });
  }

  protected loadZReport(): void {
    if (!this.startLoading()) return;
    this.activeSubscription = this.api
      .getZRaporYevmiyeMutabakat(this.singleDayRequest())
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.finishLoading()))
      .subscribe({
        next: (response: ZRaporYevmiyeMutabakatDto) => {
          this.zReport.set(response);
          this.zReportStatusFilter.set('');
          this.markQueried();
        },
        error: (err: unknown) => this.errorMessage.set(getErrorMessage(err, 'Z raporu mutabakatı okunamadı.'))
      });
  }

  protected loadCollections(): void {
    if (!this.startLoading()) return;
    this.activeSubscription = this.api
      .getTahsilatBankaMutabakat(this.rangeRequest())
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.finishLoading()))
      .subscribe({
        next: (response: TahsilatBankaMutabakatDto) => {
          this.collectionsReport.set(response);
          this.markQueried();
        },
        error: (err: unknown) => this.errorMessage.set(getErrorMessage(err, 'Tahsilat ve banka mutabakatı okunamadı.'))
      });
  }

  protected loadVat(): void {
    if (!this.startLoading()) return;
    this.activeSubscription = this.api
      .getKdvMatrahMutabakat(this.rangeRequest())
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.finishLoading()))
      .subscribe({
        next: (response: KdvMatrahMutabakatDto) => {
          this.vatReport.set(response);
          this.markQueried();
        },
        error: (err: unknown) => this.errorMessage.set(getErrorMessage(err, 'KDV ve matrah çaprazı okunamadı.'))
      });
  }

  protected loadEDocument(): void {
    if (!this.startLoading()) return;
    this.activeSubscription = this.api
      .getEBelgeButunluk(this.rangeRequest())
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.finishLoading()))
      .subscribe({
        next: (response: EBelgeButunlukDto) => {
          this.eDocReport.set(response);
          this.markQueried();
        },
        error: (err: unknown) => this.errorMessage.set(getErrorMessage(err, 'E-Belge bütünlüğü okunamadı.'))
      });
  }

  protected loadJournalHealth(): void {
    if (!this.startLoading()) return;
    this.activeSubscription = this.api
      .getYevmiyeSaglik(this.rangeRequest())
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.finishLoading()))
      .subscribe({
        next: (response: YevmiyeSaglikDto) => {
          this.journalHealthReport.set(response);
          this.journalAnomalyFilter.set('');
          this.markQueried();
        },
        error: (err: unknown) => this.errorMessage.set(getErrorMessage(err, 'Yevmiye sağlık kontrolü okunamadı.'))
      });
  }

  protected loadInventoryImpact(): void {
    if (!this.startLoading()) return;
    this.activeSubscription = this.api
      .getStokLojistikEtkisi(this.rangeRequest())
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.finishLoading()))
      .subscribe({
        next: (response: StokLojistikEtkisiDto) => {
          this.inventoryReport.set(response);
          this.markQueried();
        },
        error: (err: unknown) => this.errorMessage.set(getErrorMessage(err, 'Stok ve lojistik etkisi okunamadı.'))
      });
  }

  protected openJournalDrawerForZReport(row: ZRaporYevmiyeMutabakatItemDto): void {
    const date = row.businessDate.slice(0, 10);
    this.openJournalDrawer(
      `Yevmiye Fişi · Şube ${row.warehouseNo} · Z#${row.zNo} (${this.formatDate(date)})`,
      { date, slipNo: null, warehouseNo: row.warehouseNo, zNo: row.zNo }
    );
  }

  protected openJournalDrawerForSlip(row: YevmiyeFisAnomaliRowDto): void {
    const date = row.slipDate.slice(0, 10);
    this.openJournalDrawer(
      `Yevmiye Fişi #${row.slipNo} (${this.formatDate(date)})`,
      { date, slipNo: row.slipNo, warehouseNo: row.warehouseNo, zNo: null }
    );
  }

  protected closeDrawer(): void {
    if (this.drawerSubscription) {
      this.drawerSubscription.unsubscribe();
      this.drawerSubscription = null;
    }
    this.drawerOpen.set(false);
    this.drawerLoading.set(false);
  }

  protected async exportActiveTab(): Promise<void> {
    if (this.activeReportIncomplete()) return;
    if (this.exporting() || !this.hasCurrentTabData()) {
      return;
    }
    this.exporting.set(true);
    try {
      switch (this.activeTab()) {
        case 'overview':
          await exportOverviewExcel(this.selectedDate(), this.filteredOverviewRows());
          break;
        case 'period':
          if (this.periodReport()) await exportPeriodAnalysisExcel(this.periodReport()!);
          break;
        case 'pavo':
          await exportPavoExcel(this.selectedDate(), this.pavoReport()?.items ?? []);
          break;
        case 'zreport':
          await exportZReportExcel(this.selectedDate(), this.filteredZReportItems());
          break;
        case 'collections':
          if (this.collectionsReport()) await exportCollectionBankExcel(this.collectionsReport()!);
          break;
        case 'vat':
          if (this.vatReport()) await exportVatExcel(this.vatReport()!);
          break;
        case 'edocument':
          if (this.eDocReport()) await exportEDocumentExcel(this.eDocReport()!);
          break;
        case 'journalhealth':
          if (this.journalHealthReport()) await exportJournalHealthExcel(this.journalHealthReport()!);
          break;
        case 'inventory':
          if (this.inventoryReport()) await exportInventoryImpactExcel(this.inventoryReport()!);
          break;
      }
    } catch (err) {
      this.errorMessage.set(getErrorMessage(err, 'Excel dışa aktarımı başarısız oldu.'));
    } finally {
      this.exporting.set(false);
    }
  }

  protected async exportDrawerDetail(): Promise<void> {
    const detail = this.drawerDetail();
    if (!detail) return;
    try {
      await exportJournalDetailExcel(detail);
    } catch (err) {
      this.drawerError.set(getErrorMessage(err, 'Yevmiye satırları Excel\'e aktarılamadı.'));
    }
  }

  protected toggleOverviewStatusFilter(status: OverviewStatusFilter): void {
    this.overviewStatusFilter.update((current) => (current === status ? '' : status));
  }

  protected toggleZReportStatusFilter(status: OverviewStatusFilter): void {
    this.zReportStatusFilter.update((current) => (current === status ? '' : status));
  }

  protected barHeightPercent(value: number): number {
    return Math.min(100, Math.max(4, Math.round((value / this.maxTrendValue()) * 100)));
  }

  protected statusLabel(status: string | null | undefined): string {
    switch (status) {
      case 'Completed': return 'Tamam';
      case 'Waiting': return 'Bekleniyor';
      case 'Warning': return 'Uyarı';
      case 'Critical': return 'Kritik';
      case 'SourceUnavailable': return 'Kontrol Edilemedi';
      case 'NotApplicable': return 'Kayıt Yok';
      default: return status || '-';
    }
  }

  protected anomalyTypeLabel(type: string): string {
    switch (type) {
      case 'Unbalanced': return 'Borç ≠ Alacak';
      case 'DuplicateRef': return 'Mükerrer Referans';
      case 'ZeroAmount': return 'Sıfır Tutarlı';
      case 'LateModified': return 'Geç Güncelleme';
      default: return type;
    }
  }

  protected inboxCategoryLabel(category: string): string {
    switch (category) {
      case 'Matched': return 'İşlendi & Eşleşti';
      case 'Unprocessed': return 'Mikro\'da Eksik';
      case 'AmountMismatch': return 'Tutar Farklı';
      case 'ProcessedMissingInMikro': return 'İşlendi / Mikro Yok';
      case 'SourceUnavailable': return 'Kontrol Edilemedi';
      default: return category;
    }
  }

  protected toggleInboxFilter(filter: InboxMatchFilter): void {
    this.eDocSubTab.set('inbox');
    this.inboxFilter.update((current) => (current === filter ? '' : filter));
  }

  protected statusClass(status: string | null | undefined): string {
    return `status-${(status || 'neutral').toLocaleLowerCase('en-US')}`;
  }

  protected healthScoreClass(score: number): string {
    if (score >= 85) return 'score-good';
    if (score >= 60) return 'score-warn';
    return 'score-bad';
  }

  protected formatMoney(value: number | null | undefined): string {
    return `${moneyFormatter.format(value ?? 0)} TL`;
  }

  protected formatCompactMoney(value: number | null | undefined): string {
    const num = value ?? 0;
    if (Math.abs(num) >= 1_000_000) {
      return `${compactFormatter.format(num / 1_000_000)}M TL`;
    }
    if (Math.abs(num) >= 1_000) {
      return `${compactFormatter.format(num / 1_000)}K TL`;
    }
    return `${moneyFormatter.format(num)} TL`;
  }

  protected formatShortDate(value: string | null | undefined): string {
    if (!value) return '-';
    const parts = value.slice(0, 10).split('-');
    return parts.length === 3 ? `${parts[2]}.${parts[1]}` : value;
  }

  protected formatDate(value: string | null | undefined): string {
    if (!value) return '-';
    const parts = value.slice(0, 10).split('-');
    return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : value;
  }

  protected formatDateTime(value: string | null | undefined): string {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : dateTimeFormatter.format(date);
  }

  protected issuesText(issues: readonly string[] | null | undefined): string {
    return issues?.length ? issues.join(' · ') : '-';
  }

  protected heatmapCellTitle(row: DonemIsiHaritasiRowDto, cell: DonemIsiHaritasiCellDto): string {
    const dateText = this.formatDate(cell.date);
    const base = `${row.warehouseNo} ${row.warehouseName} · ${dateText} · ${this.statusLabel(cell.status)} · Z:${cell.zReportCount} / Yev:${cell.journalCount} (${this.formatMoney(cell.zReportAmount)})`;
    return cell.issueSummary ? `${base} — ${cell.issueSummary}` : base;
  }

  protected trackWarehouse(_: number, item: WarehouseLookupItemDto): number { return item.warehouseNo; }
  protected trackOverview(_: number, row: MuhasebeGunlukKokpitRowDto): number { return row.warehouseNo; }
  protected trackPavo(_: number, row: PosMikroMutabakatItemDto): string { return row.sourceKey; }

  protected pavoSourceKindLabel(kind: PosMikroMutabakatItemDto['sourceKind']): string {
    switch (kind) {
      case 'OpenAccount': return 'Açık Hesap';
      case 'Refund': return 'İade';
      default: return 'Satış';
    }
  }

  protected pavoMatchLabel(method: PosMikroMutabakatItemDto['matchMethod']): string {
    switch (method) {
      case 'Uuid': return 'UUID kesin';
      case 'InvoiceCandidate': return 'Belge no adayı';
      default: return 'Eşleşme yok';
    }
  }
  protected trackZReport(_: number, row: ZRaporYevmiyeMutabakatItemDto): number { return row.totalId; }
  protected trackHeatmapRow(_: number, row: DonemIsiHaritasiRowDto): number { return row.warehouseNo; }
  protected trackByIndex(index: number): number { return index; }

  private openJournalDrawer(
    title: string,
    request: { date: string; slipNo: number | null; warehouseNo: number | null; zNo: number | null }
  ): void {
    if (this.drawerSubscription) {
      this.drawerSubscription.unsubscribe();
      this.drawerSubscription = null;
    }
    this.drawerTitle.set(title);
    this.drawerError.set('');
    this.drawerDetail.set(null);
    this.drawerOpen.set(true);
    this.drawerLoading.set(true);

    this.drawerSubscription = this.api
      .getYevmiyeDetay(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.drawerLoading.set(false);
          this.drawerSubscription = null;
        })
      )
      .subscribe({
        next: (detail: YevmiyeFisDetayDto) => this.drawerDetail.set(detail),
        error: (err: unknown) => this.drawerError.set(getErrorMessage(err, 'Yevmiye fişi satırları okunamadı.'))
      });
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
          // Warehouse list lookup is optional helper.
        }
      });
  }

  private clearRangeReports(): void {
    this.invalidateActiveRequest();
    this.periodReport.set(null);
    this.collectionsReport.set(null);
    this.vatReport.set(null);
    this.eDocReport.set(null);
    this.journalHealthReport.set(null);
    this.inventoryReport.set(null);
    this.errorMessage.set('');
  }

  private clearAllReports(): void {
    this.overview.set(null);
    this.pavoReport.set(null);
    this.zReport.set(null);
    this.clearRangeReports();
  }

  private resolvedWarehouseNo(): number | null {
    return this.canUseAllWarehouses() && this.warehouseScope() === 'all'
      ? null
      : this.warehouseNo();
  }

  private singleDayRequest(): { date: string; warehouseNo: number | null } {
    return {
      date: this.selectedDate(),
      warehouseNo: this.resolvedWarehouseNo()
    };
  }

  private rangeRequest(): { startDate: string; endDate: string; warehouseNo: number | null } {
    return {
      startDate: this.startDate(),
      endDate: this.endDate(),
      warehouseNo: this.resolvedWarehouseNo()
    };
  }

  private invalidateActiveRequest(): void {
    this.activeSubscription?.unsubscribe();
    this.activeSubscription = null;
    this.loading.set(false);
    this.closeDrawer();
  }

  private startLoading(): boolean {
    if (!this.canQuery()) {
      this.errorMessage.set(this.rangeValidationError() || 'Lütfen geçerli bir depo seçin.');
      return false;
    }
    if (this.activeSubscription) {
      this.activeSubscription.unsubscribe();
      this.activeSubscription = null;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    return true;
  }

  private finishLoading(): void {
    this.loading.set(false);
    this.activeSubscription = null;
  }

  private markQueried(): void {
    const tab = this.activeTab();
    const label = `${this.activeDateLabel()} · ${this.selectedWarehouseLabel()}`;
    this.lastQueriedByTab.update((current) => ({ ...current, [tab]: label }));
  }
}

const moneyFormatter = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const compactFormatter = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
});

const dateTimeFormatter = new Intl.DateTimeFormat('tr-TR', {
  dateStyle: 'short',
  timeStyle: 'short'
});

function resolveRangePreset(preset: RangePreset): { start: string; end: string } {
  const today = new Date();
  if (preset === 'last7') {
    return { start: relativeDateText(-7), end: relativeDateText(-1) };
  }
  if (preset === 'last14') {
    return { start: relativeDateText(-14), end: relativeDateText(-1) };
  }
  if (preset === 'thisMonth') {
    return {
      start: formatDateIso(new Date(today.getFullYear(), today.getMonth(), 1)),
      end: relativeDateText(0)
    };
  }
  return {
    start: formatDateIso(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
    end: formatDateIso(new Date(today.getFullYear(), today.getMonth(), 0))
  };
}

function formatDateIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function relativeDateText(dayOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  return formatDateIso(date);
}

function parseIsoDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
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
