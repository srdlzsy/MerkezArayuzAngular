import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import type { ProductLookupItemDto, WarehouseLookupItemDto } from '@interfaces';

import { AramaService } from '../../../../core/api/module-services/arama.service';
import { StokIslemleriService } from '../../../../core/api/module-services/stok-islemleri.service';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { generateClientRequestId } from '../../../../core/api/furpa-merkez-api.utils';
import {
  currentUserCanUseAllWarehouses,
  currentUserHasPermission,
  formatCurrentWarehouseLabel,
} from '../../core/admin-warehouse.helpers';
import { getErrorMessage } from '../../settings/settings-task.helpers';
import type {
  MeatBreakdownDocumentDetailDto,
  MeatBreakdownLineCategory,
  MeatBreakdownListItemDto,
  MeatBreakdownPreviewDto,
  MeatBreakdownReportDto,
  MeatBreakdownSourceSummaryDto,
  MeatBreakdownTemplateDto,
} from './et-parcalama.models';

type EtParcalamaTab = 'entry' | 'report' | 'templates';

interface EntryOutputRow {
  outputStockCode: string;
  outputStockName: string;
  lineCategory: MeatBreakdownLineCategory;
  expectedRatioPercent: number | null;
  currentSalesPrice: number;
  quantityKg: number | null;
}

interface TemplateDraftLine {
  outputStockCode: string;
  outputStockName: string;
  lineCategory: MeatBreakdownLineCategory;
  expectedRatioPercent: number | null;
  sortOrder: number;
  isActive: boolean;
}

const PERMISSION_PREFIX = 'stok-islemleri.et-parcalama';

function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

@Component({
  selector: 'app-et-parcalama',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './et-parcalama.component.html',
  styleUrl: './et-parcalama.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtParcalamaComponent implements OnInit {
  private readonly service = inject(StokIslemleriService);
  private readonly arama = inject(AramaService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly activeTab = signal<EtParcalamaTab>('report');
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly previewLoading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);

  // Warehouses & Templates
  protected readonly warehouses = signal<WarehouseLookupItemDto[]>([]);
  protected readonly templates = signal<MeatBreakdownTemplateDto[]>([]);
  protected readonly selectedWarehouseNo = signal<number>(53);

  // Entry tab state
  protected readonly selectedTemplateId = signal<string>('');
  protected readonly sourceStockCode = signal<string>('');
  protected readonly sourceSummary = signal<MeatBreakdownSourceSummaryDto | null>(null);
  protected readonly sourceQuantityKg = signal<number | null>(null);
  protected readonly sourceUnitCostOverride = signal<number | null>(null);
  protected readonly movementDate = signal<string>(formatIsoDate(new Date()));
  protected readonly documentNo = signal<string>('ET-PARCALAMA');
  protected readonly description = signal<string>('');
  protected readonly entryRows = signal<EntryOutputRow[]>([]);
  protected readonly preview = signal<MeatBreakdownPreviewDto | null>(null);
  protected readonly lastCreated = signal<MeatBreakdownDocumentDetailDto | null>(null);
  protected readonly showAdvancedOptions = signal(false);
  protected readonly showExtraSearch = signal(false);

  // Extra product search in entry tab
  protected readonly extraProductSearch = signal<string>('');
  protected readonly extraProductResults = signal<ProductLookupItemDto[]>([]);
  protected readonly extraProductSearching = signal(false);

  // Report tab state
  protected readonly reportLoading = signal(false);
  protected readonly reportWarehouseNo = signal<number | null>(null);
  protected readonly reportStartDate = signal<string>(
    formatIsoDate(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)),
  );
  protected readonly reportEndDate = signal<string>(formatIsoDate(new Date()));
  protected readonly reportSourceCode = signal<string>('');
  protected readonly report = signal<MeatBreakdownReportDto | null>(null);
  protected readonly detailLoading = signal(false);
  protected readonly detailModal = signal<MeatBreakdownDocumentDetailDto | null>(null);

  // Template editor state
  protected readonly templateSaving = signal(false);
  protected readonly editingTemplateId = signal<string | null>(null);
  protected readonly templateName = signal<string>('');
  protected readonly templateSourceCode = signal<string>('');
  protected readonly templateSourceName = signal<string>('');
  protected readonly templateMinYield = signal<number>(88);
  protected readonly templateMaxYield = signal<number>(100);
  protected readonly templateIsActive = signal<boolean>(true);
  protected readonly templateNotes = signal<string>('');
  protected readonly templateLines = signal<TemplateDraftLine[]>([]);
  protected readonly tplSourceSearch = signal<string>('');
  protected readonly tplSourceResults = signal<ProductLookupItemDto[]>([]);
  protected readonly tplSourceSearching = signal(false);
  protected readonly tplOutputSearch = signal<string>('');
  protected readonly tplOutputResults = signal<ProductLookupItemDto[]>([]);
  protected readonly tplOutputSearching = signal(false);
  protected readonly activeReportPreset = signal<'today' | 'week' | 'month' | 'thisMonth' | null>('month');

  protected readonly canCreate = computed(() =>
    this.hasPermission(`${PERMISSION_PREFIX}.create`),
  );
  protected readonly canList = computed(() =>
    this.hasPermission(`${PERMISSION_PREFIX}.list`),
  );
  protected readonly canDetail = computed(() =>
    this.hasPermission(`${PERMISSION_PREFIX}.detail`),
  );
  protected readonly canUpdateTemplates = computed(() =>
    this.hasPermission(`${PERMISSION_PREFIX}.update`),
  );
  protected readonly canUseAllWarehouses = computed(() =>
    currentUserCanUseAllWarehouses(this.auth.currentUser(), `${PERMISSION_PREFIX}.all-warehouses`),
  );
  protected readonly hasAnyTabAccess = computed(
    () => this.canCreate() || this.canList() || this.canUpdateTemplates(),
  );
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.auth.currentUser()),
  );
  protected readonly warehouseOptions = computed<readonly { warehouseNo: number; warehouseName: string }[]>(() => {
    const list = this.warehouses().map((w) => ({
      warehouseNo: Number(w.warehouseNo),
      warehouseName: w.warehouseName,
    }));
    const selected = this.selectedWarehouseNo();
    if (selected > 0 && !list.some((w) => w.warehouseNo === selected)) {
      const user = this.auth.currentUser();
      const fallbackName =
        user && Number(user.depoNo) === selected && user.depoIsmi?.trim()
          ? user.depoIsmi.trim()
          : `Depo ${selected}`;
      return [{ warehouseNo: selected, warehouseName: fallbackName }, ...list];
    }
    return list;
  });
  protected readonly activeTemplates = computed(() =>
    this.templates().filter((t) => t.isActive),
  );

  protected readonly activeTemplate = computed(
    () =>
      this.templates().find((t) => t.templateId === this.selectedTemplateId()) ?? null,
  );

  protected readonly entryStats = computed(() => {
    const sourceKg = Number(this.sourceQuantityKg() ?? 0);
    const rows = this.entryRows();
    let mainMeatKg = 0;
    let byProductKg = 0;
    let filledCount = 0;

    for (const row of rows) {
      const qty = Number(row.quantityKg ?? 0);
      if (qty > 0) {
        filledCount++;
        if (row.lineCategory === 'ByProduct') {
          byProductKg += qty;
        } else {
          mainMeatKg += qty;
        }
      }
    }

    const totalOutputKg = round3(mainMeatKg + byProductKg);
    const cuttingLossKg = sourceKg > 0 ? round3(Math.max(0, sourceKg - totalOutputKg)) : 0;
    const isOverWeight = sourceKg > 0 && totalOutputKg > sourceKg + 0.001;
    const yieldPercent = sourceKg > 0 ? round2((totalOutputKg / sourceKg) * 100) : 0;
    const mainMeatPercent = sourceKg > 0 ? round2((mainMeatKg / sourceKg) * 100) : 0;
    const cuttingLossPercent = sourceKg > 0 ? round2((cuttingLossKg / sourceKg) * 100) : 0;
    const minYield = this.activeTemplate()?.minExpectedYieldPercent ?? 88;
    const isLowYield = sourceKg > 0 && totalOutputKg > 0 && yieldPercent < minYield;

    return {
      sourceKg,
      totalOutputKg,
      mainMeatKg: round3(mainMeatKg),
      byProductKg: round3(byProductKg),
      cuttingLossKg,
      yieldPercent,
      mainMeatPercent,
      cuttingLossPercent,
      filledCount,
      minYield,
      isOverWeight,
      isLowYield,
    };
  });

  protected readonly barSegments = computed(() => {
    const stats = this.entryStats();
    if (stats.sourceKg <= 0) {
      return { mainPct: 0, byPct: 0, lossPct: 0 };
    }
    if (stats.isOverWeight) {
      return { mainPct: 100, byPct: 0, lossPct: 0 };
    }
    const mainPct = Math.min(100, Math.max(0, (stats.mainMeatKg / stats.sourceKg) * 100));
    const byPct = Math.min(100 - mainPct, Math.max(0, (stats.byProductKg / stats.sourceKg) * 100));
    const lossPct = Math.max(0, 100 - mainPct - byPct);
    return {
      mainPct: round2(mainPct),
      byPct: round2(byPct),
      lossPct: round2(lossPct),
    };
  });

  protected readonly templateTotalRatioPercent = computed(() =>
    round2(
      this.templateLines().reduce((sum, line) => sum + Number(line.expectedRatioPercent ?? 0), 0),
    ),
  );

  private createClientRequestId = generateClientRequestId();

  @HostListener('document:keydown.escape')
  protected onEscapePressed(): void {
    if (this.detailModal()) {
      this.closeDetail();
    } else if (this.preview()) {
      this.preview.set(null);
    }
  }

  ngOnInit(): void {
    const userWh = Number(this.auth.currentUser()?.depoNo ?? 0);
    if (userWh > 0) {
      this.selectedWarehouseNo.set(userWh);
      if (!this.canUseAllWarehouses()) {
        this.reportWarehouseNo.set(userWh);
      }
    }

    if (this.canList()) {
      this.activeTab.set('report');
    } else if (this.canCreate()) {
      this.activeTab.set('entry');
    } else if (this.canUpdateTemplates()) {
      this.activeTab.set('templates');
    }

    this.loadWarehouses();
    if (this.canCreate() || this.canUpdateTemplates()) {
      this.loadTemplates(this.activeTab() === 'templates');
    }
    if (this.canList()) {
      this.loadReport();
    }
  }

  protected switchTab(tab: EtParcalamaTab): void {
    this.activeTab.set(tab);
    this.error.set(null);
    if (tab === 'report' && this.canList()) {
      this.loadReport();
    } else if (tab === 'templates') {
      this.loadTemplates(true);
    } else if (tab === 'entry' && this.templates().length === 0 && !this.loading()) {
      this.loadTemplates(false);
    }
  }

  protected loadWarehouses(): void {
    this.arama
      .listAllWarehouses(200)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list: WarehouseLookupItemDto[]) => {
          const sorted = list
            .map((w) => ({ ...w, warehouseNo: Number(w.warehouseNo) }))
            .sort((a, b) => a.warehouseNo - b.warehouseNo);
          this.warehouses.set(sorted);
        },
        error: () => {
          // Non-blocking: user warehouse fallback still works.
        },
      });
  }

  protected loadTemplates(includeInactive = false): void {
    this.loading.set(true);
    this.service
      .getMeatBreakdownTemplates({
        warehouseNo: this.selectedWarehouseNo(),
        includeInactive,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (list: MeatBreakdownTemplateDto[]) => {
          this.templates.set(list);
          if (!this.selectedTemplateId() && list.length > 0) {
            const firstActive = list.find((t: MeatBreakdownTemplateDto) => t.isActive) ?? list[0];
            this.selectTemplate(firstActive);
          } else if (this.selectedTemplateId()) {
            const refreshed = list.find(
              (t: MeatBreakdownTemplateDto) => t.templateId === this.selectedTemplateId(),
            );
            if (refreshed) {
              this.syncTemplatePrices(refreshed);
            }
          }
        },
        error: (err: unknown) => this.error.set(getErrorMessage(err, 'Şablonlar yüklenemedi.')),
      });
  }

  protected onWarehouseChanged(whNo: number): void {
    const parsed = Number(whNo);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }
    this.selectedWarehouseNo.set(parsed);
    this.preview.set(null);
    this.loadTemplates(this.activeTab() === 'templates');
    if (this.sourceStockCode()) {
      this.refreshSourceSummary(this.sourceStockCode());
    }
  }

  protected selectTemplate(template: MeatBreakdownTemplateDto): void {
    this.selectedTemplateId.set(template.templateId);
    this.sourceStockCode.set(template.sourceStockCode);
    this.preview.set(null);
    this.lastCreated.set(null);
    this.error.set(null);
    this.info.set(null);
    this.sourceUnitCostOverride.set(null);
    this.createClientRequestId = generateClientRequestId();

    const rows: EntryOutputRow[] = template.lines
      .filter((l) => l.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((l) => ({
        outputStockCode: l.outputStockCode,
        outputStockName: l.outputStockName,
        lineCategory: l.lineCategory === 'ByProduct' ? 'ByProduct' : 'MainMeat',
        expectedRatioPercent: l.expectedRatioPercent,
        currentSalesPrice: l.currentSalesPrice,
        quantityKg: null,
      }));
    this.entryRows.set(rows);
    this.refreshSourceSummary(template.sourceStockCode);
  }

  protected refreshSourceSummary(stockCode: string): void {
    if (!this.canCreate() || !stockCode.trim()) {
      return;
    }
    this.service
      .getMeatBreakdownSourceSummary({
        sourceStockCode: stockCode,
        warehouseNo: this.selectedWarehouseNo(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (summary: MeatBreakdownSourceSummaryDto) => this.sourceSummary.set(summary),
        error: () => this.sourceSummary.set(null),
      });
  }

  protected onSourceQuantityChanged(value: number | string | null | undefined): void {
    const parsed = parseOptionalNonNegativeNumber(value);
    this.sourceQuantityKg.set(parsed);
    this.preview.set(null);
  }

  protected onSourceUnitCostOverrideChanged(value: number | string | null | undefined): void {
    const parsed = parseOptionalNonNegativeNumber(value);
    this.sourceUnitCostOverride.set(parsed);
    this.preview.set(null);
  }

  protected onEntryQuantityChanged(index: number, value: number | string | null): void {
    const parsed = parseOptionalNonNegativeNumber(value);
    const next = this.entryRows().map((row, i) =>
      i === index
        ? { ...row, quantityKg: parsed }
        : row,
    );
    this.entryRows.set(next);
    this.preview.set(null);
  }

  protected removeEntryRow(index: number): void {
    this.entryRows.set(this.entryRows().filter((_, i) => i !== index));
    this.preview.set(null);
  }

  protected clearEntryQuantities(): void {
    this.entryRows.set(this.entryRows().map((row) => ({ ...row, quantityKg: null })));
    this.preview.set(null);
    this.error.set(null);
  }

  protected focusNextQtyInput(currentIndex: number): void {
    const nextInput = document.getElementById(`ep-qty-${currentIndex + 1}`) as HTMLInputElement | null;
    if (nextInput) {
      nextInput.focus();
      nextInput.select();
    }
  }

  protected expectedKgForRow(expectedRatioPercent: number | null): number | null {
    const sourceKg = this.entryStats().sourceKg;
    if (sourceKg <= 0 || expectedRatioPercent === null || expectedRatioPercent <= 0) {
      return null;
    }
    return round2((sourceKg * expectedRatioPercent) / 100);
  }

  protected openLastCreatedDetail(): void {
    const created = this.lastCreated();
    if (created) {
      this.detailModal.set(created);
    }
  }

  protected allocationMethodLabel(method: string): string {
    if (!method) {
      return 'Satış değerine göre';
    }
    const normalized = method.toUpperCase();
    if (normalized.includes('NRV') || normalized.includes('SALES')) {
      return 'Satış değerine göre (NRV)';
    }
    return method;
  }

  protected searchExtraProduct(): void {
    const q = this.extraProductSearch().trim();
    if (q.length < 2) {
      this.extraProductResults.set([]);
      return;
    }
    this.extraProductSearching.set(true);
    this.arama
      .searchStock(q, 20, false, undefined, this.selectedWarehouseNo())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.extraProductSearching.set(false)),
      )
      .subscribe({
        next: (items: ProductLookupItemDto[]) => this.extraProductResults.set(items),
        error: () => this.extraProductResults.set([]),
      });
  }

  protected addExtraProductToEntry(product: ProductLookupItemDto): void {
    const code = product.stockCode.trim().toUpperCase();
    if (code === this.sourceStockCode().trim().toUpperCase()) {
      this.error.set('Kaynak karkas stoğu çıktı olarak eklenemez.');
      return;
    }
    if (this.entryRows().some((r) => r.outputStockCode.toUpperCase() === code)) {
      this.error.set(`${code} zaten listede.`);
      return;
    }
    const isByProduct = /kemik|ya[gğ]/i.test(product.stockName);
    this.entryRows.set([
      ...this.entryRows(),
      {
        outputStockCode: code,
        outputStockName: product.stockName,
        lineCategory: isByProduct ? 'ByProduct' : 'MainMeat',
        expectedRatioPercent: null,
        currentSalesPrice: product.price ?? 0,
        quantityKg: null,
      },
    ]);
    this.extraProductSearch.set('');
    this.extraProductResults.set([]);
    this.showExtraSearch.set(false);
    this.error.set(null);
  }

  protected runPreview(): void {
    const req = this.buildPreviewPayload();
    if (!req) {
      return;
    }

    this.previewLoading.set(true);
    this.error.set(null);
    this.service
      .previewMeatBreakdown(req)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.previewLoading.set(false)),
      )
      .subscribe({
        next: (res: MeatBreakdownPreviewDto) => this.preview.set(res),
        error: (err: unknown) => this.error.set(getErrorMessage(err, 'Maliyet önizlemesi hesaplanamadı.')),
      });
  }

  protected submitBreakdown(): void {
    const previewReq = this.buildPreviewPayload();
    if (!previewReq) {
      return;
    }

    const stats = this.entryStats();
    if (stats.isLowYield && !this.description().trim()) {
      this.error.set(
        `Randıman (%${stats.yieldPercent}) beklenen alt sınırın (%${stats.minYield}) altında. Kaydetmek için açıklama girin.`,
      );
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    this.info.set(null);

    this.service
      .createMeatBreakdown({
        warehouseNo: previewReq.warehouseNo,
        movementDate: this.movementDate(),
        documentDate: this.movementDate(),
        documentNo: this.documentNo().trim() || 'ET-PARCALAMA',
        description: this.description().trim() || null,
        sourceStockCode: previewReq.sourceStockCode,
        sourceQuantityKg: previewReq.sourceQuantityKg,
        sourceUnitCostOverride: previewReq.sourceUnitCostOverride,
        outputLines: previewReq.outputLines,
        clientRequestId: this.createClientRequestId,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (created: MeatBreakdownDocumentDetailDto) => {
          this.lastCreated.set(created);
          this.preview.set(null);
          this.sourceQuantityKg.set(null);
          this.description.set('');
          this.entryRows.set(this.entryRows().map((r) => ({ ...r, quantityKg: null })));
          this.createClientRequestId = generateClientRequestId();
          this.info.set(
            `Et parçalama virman fişi kaydedildi: ${created.documentSerie} / ${created.documentOrderNo} (${created.sourceQuantityKg} kg → ${created.totalOutputKg} kg, %${created.yieldPercent} randıman).`,
          );
          this.refreshSourceSummary(created.sourceStockCode);
          if (this.canList()) {
            this.loadReport();
          }
        },
        error: (err: unknown) => this.error.set(getErrorMessage(err, 'Et parçalama fişi kaydedilemedi.')),
      });
  }

  protected applyReportDatePreset(preset: 'today' | 'week' | 'month' | 'thisMonth'): void {
    const today = new Date();
    const end = formatIsoDate(today);
    let start = end;

    if (preset === 'week') {
      start = formatIsoDate(new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000));
    } else if (preset === 'month') {
      start = formatIsoDate(new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000));
    } else if (preset === 'thisMonth') {
      start = formatIsoDate(new Date(today.getFullYear(), today.getMonth(), 1));
    }

    this.activeReportPreset.set(preset);
    this.reportStartDate.set(start);
    this.reportEndDate.set(end);
    this.loadReport();
  }

  protected loadReport(): void {
    this.reportLoading.set(true);
    this.error.set(null);
    this.service
      .getMeatBreakdownReport({
        warehouseNo: this.reportWarehouseNo(),
        startDate: this.reportStartDate(),
        endDate: this.reportEndDate(),
        sourceStockCode: this.reportSourceCode().trim() || null,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.reportLoading.set(false)),
      )
      .subscribe({
        next: (res: MeatBreakdownReportDto) => this.report.set(res),
        error: (err: unknown) => this.error.set(getErrorMessage(err, 'Randıman raporu yüklenemedi.')),
      });
  }

  protected filterReportByWarehouse(warehouseNo: number | null): void {
    if (!this.canUseAllWarehouses()) {
      return;
    }
    this.reportWarehouseNo.set(warehouseNo);
    this.loadReport();
  }

  protected openDetail(item: MeatBreakdownListItemDto): void {
    if (!this.canDetail()) {
      return;
    }
    this.detailLoading.set(true);
    this.error.set(null);
    this.service
      .getMeatBreakdownDetail(item.documentSerie, item.documentOrderNo, item.warehouseNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.detailLoading.set(false)),
      )
      .subscribe({
        next: (detail: MeatBreakdownDocumentDetailDto) => this.detailModal.set(detail),
        error: (err: unknown) => this.error.set(getErrorMessage(err, 'Fiş detayı alınamadı.')),
      });
  }

  protected closeDetail(): void {
    this.detailModal.set(null);
  }

  // Template management
  protected startNewTemplate(): void {
    this.editingTemplateId.set(null);
    this.templateName.set('');
    this.templateSourceCode.set('');
    this.templateSourceName.set('');
    this.templateMinYield.set(88);
    this.templateMaxYield.set(100);
    this.templateIsActive.set(true);
    this.templateNotes.set('');
    this.templateLines.set([]);
    this.tplSourceResults.set([]);
    this.tplOutputResults.set([]);
    this.error.set(null);
  }

  protected editTemplate(template: MeatBreakdownTemplateDto): void {
    this.editingTemplateId.set(template.templateId);
    this.templateName.set(template.name);
    this.templateSourceCode.set(template.sourceStockCode);
    this.templateSourceName.set(template.sourceStockName);
    this.templateMinYield.set(template.minExpectedYieldPercent);
    this.templateMaxYield.set(template.maxExpectedYieldPercent);
    this.templateIsActive.set(template.isActive);
    this.templateNotes.set(template.notes ?? '');
    this.templateLines.set(
      template.lines.map((l) => ({
        outputStockCode: l.outputStockCode,
        outputStockName: l.outputStockName,
        lineCategory: l.lineCategory === 'ByProduct' ? 'ByProduct' : 'MainMeat',
        expectedRatioPercent: l.expectedRatioPercent,
        sortOrder: l.sortOrder,
        isActive: l.isActive,
      })),
    );
    this.error.set(null);
  }

  protected searchTemplateSource(): void {
    const q = this.tplSourceSearch().trim();
    if (q.length < 2) {
      this.tplSourceResults.set([]);
      return;
    }
    this.tplSourceSearching.set(true);
    this.arama
      .searchStock(q, 15, false)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.tplSourceSearching.set(false)),
      )
      .subscribe({
        next: (items: ProductLookupItemDto[]) => this.tplSourceResults.set(items),
        error: () => this.tplSourceResults.set([]),
      });
  }

  protected pickTemplateSource(product: ProductLookupItemDto): void {
    this.templateSourceCode.set(product.stockCode.trim().toUpperCase());
    this.templateSourceName.set(product.stockName);
    if (!this.templateName().trim()) {
      this.templateName.set(`${product.stockName} Parçalama`);
    }
    this.tplSourceSearch.set('');
    this.tplSourceResults.set([]);
  }

  protected searchTemplateOutput(): void {
    const q = this.tplOutputSearch().trim();
    if (q.length < 2) {
      this.tplOutputResults.set([]);
      return;
    }
    this.tplOutputSearching.set(true);
    this.arama
      .searchStock(q, 15, false)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.tplOutputSearching.set(false)),
      )
      .subscribe({
        next: (items: ProductLookupItemDto[]) => this.tplOutputResults.set(items),
        error: () => this.tplOutputResults.set([]),
      });
  }

  protected onTemplateMinYieldChanged(value: number | string | null | undefined): void {
    const parsed = parseOptionalNonNegativeNumber(value);
    this.templateMinYield.set(parsed !== null ? Math.min(100, parsed) : 0);
  }

  protected addTemplateOutput(product: ProductLookupItemDto): void {
    const code = product.stockCode.trim().toUpperCase();
    if (code === this.templateSourceCode().trim().toUpperCase()) {
      this.error.set('Kaynak karkas stoğu çıktı listesine eklenemez.');
      return;
    }
    if (this.templateLines().some((l) => l.outputStockCode.toUpperCase() === code)) {
      return;
    }
    const isByProduct = /kemik|ya[gğ]/i.test(product.stockName);
    const nextOrder = (this.templateLines().length + 1) * 10;
    this.templateLines.set([
      ...this.templateLines(),
      {
        outputStockCode: code,
        outputStockName: product.stockName,
        lineCategory: isByProduct ? 'ByProduct' : 'MainMeat',
        expectedRatioPercent: null,
        sortOrder: nextOrder,
        isActive: true,
      },
    ]);
    this.tplOutputSearch.set('');
    this.tplOutputResults.set([]);
  }

  protected removeTemplateLine(index: number): void {
    this.templateLines.set(this.templateLines().filter((_, i) => i !== index));
  }

  protected updateTemplateLineCategory(index: number, category: string): void {
    const normalized: MeatBreakdownLineCategory =
      category === 'ByProduct' ? 'ByProduct' : 'MainMeat';
    this.templateLines.set(
      this.templateLines().map((l, i) => (i === index ? { ...l, lineCategory: normalized } : l)),
    );
  }

  protected updateTemplateLineRatio(index: number, value: number | string | null): void {
    const parsed = value === '' || value === null ? null : Number(value);
    this.templateLines.set(
      this.templateLines().map((l, i) =>
        i === index
          ? {
              ...l,
              expectedRatioPercent:
                parsed !== null && Number.isFinite(parsed) ? parsed : null,
            }
          : l,
      ),
    );
  }

  protected saveTemplate(): void {
    if (!this.templateName().trim() || !this.templateSourceCode().trim()) {
      this.error.set('Şablon adı ve kaynak karkas stoğu zorunludur.');
      return;
    }
    if (this.templateLines().length === 0) {
      this.error.set('En az bir çıktı ürün satırı ekleyin.');
      return;
    }

    this.templateSaving.set(true);
    this.error.set(null);
    this.info.set(null);

    this.service
      .saveMeatBreakdownTemplate({
        templateId: this.editingTemplateId(),
        name: this.templateName().trim(),
        sourceStockCode: this.templateSourceCode().trim().toUpperCase(),
        minExpectedYieldPercent: Number(this.templateMinYield()),
        maxExpectedYieldPercent: Number(this.templateMaxYield()),
        isActive: this.templateIsActive(),
        notes: this.templateNotes().trim() || null,
        lines: this.templateLines().map((l, idx) => ({
          outputStockCode: l.outputStockCode,
          lineCategory: l.lineCategory,
          expectedRatioPercent: l.expectedRatioPercent,
          sortOrder: (idx + 1) * 10,
          isActive: l.isActive,
        })),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.templateSaving.set(false)),
      )
      .subscribe({
        next: (saved: MeatBreakdownTemplateDto) => {
          this.info.set(`Şablon kaydedildi: ${saved.name} (${saved.sourceStockCode})`);
          this.editingTemplateId.set(saved.templateId);
          this.loadTemplates(true);
        },
        error: (err: unknown) => this.error.set(getErrorMessage(err, 'Şablon kaydedilemedi.')),
      });
  }

  private hasPermission(code: string): boolean {
    return currentUserHasPermission(this.auth.currentUser(), code);
  }

  protected categoryLabel(category: string): string {
    return category === 'ByProduct' ? 'Yan Ürün (Kemik/Yağ)' : 'Ana Et';
  }

  protected costSourceLabel(costSource: string): string {
    switch (costSource) {
      case 'LastPurchase':
        return 'Son Alış Maliyeti';
      case 'ManualOverride':
        return 'Manuel Maliyet';
      default:
        return 'Maliyet Bulunamadı (0 TL)';
    }
  }

  protected formatNum(value: number | null | undefined, digits = 2): string {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '-';
    }
    return value.toLocaleString('tr-TR', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }

  protected formatTry(value: number | null | undefined): string {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '-';
    }
    return `${value.toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ₺`;
  }

  private buildPreviewPayload() {
    const sourceCode = this.sourceStockCode().trim().toUpperCase();
    const sourceQty = Number(this.sourceQuantityKg() ?? 0);
    if (!sourceCode) {
      this.error.set('Önce bir karkas şablonu seçin.');
      return null;
    }
    if (!Number.isFinite(sourceQty) || sourceQty <= 0) {
      this.error.set('Parçalanan karkas miktarını (kg) girin.');
      return null;
    }

    const filledLines = this.entryRows()
      .filter((r) => Number(r.quantityKg ?? 0) > 0)
      .map((r) => ({
        outputStockCode: r.outputStockCode,
        quantityKg: Number(r.quantityKg),
        lineCategory: r.lineCategory,
      }));

    if (filledLines.length === 0) {
      this.error.set('En az bir çıktı ürün için miktar (kg) girin.');
      return null;
    }

    if (this.entryStats().isOverWeight) {
      this.error.set('Toplam çıktı miktarı, parçalanan karkas miktarını aşamaz.');
      return null;
    }

    const overrideCost = this.sourceUnitCostOverride();
    return {
      warehouseNo: this.selectedWarehouseNo(),
      sourceStockCode: sourceCode,
      sourceQuantityKg: sourceQty,
      sourceUnitCostOverride:
        overrideCost !== null && Number.isFinite(overrideCost) && overrideCost >= 0
          ? overrideCost
          : null,
      outputLines: filledLines,
    };
  }

  private syncTemplatePrices(template: MeatBreakdownTemplateDto): void {
    const priceByCode = new Map(
      template.lines.map((l) => [l.outputStockCode.toUpperCase(), l.currentSalesPrice]),
    );
    this.entryRows.set(
      this.entryRows().map((row) => ({
        ...row,
        currentSalesPrice:
          priceByCode.get(row.outputStockCode.toUpperCase()) ?? row.currentSalesPrice,
      })),
    );
  }
}

function parseOptionalNonNegativeNumber(value: number | string | null | undefined): number | null {
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
