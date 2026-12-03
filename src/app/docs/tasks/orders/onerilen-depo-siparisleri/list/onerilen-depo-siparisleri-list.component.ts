import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import type {
  ConvertSuggestedWarehouseOrderHttpRequest,
  CreateIssuedWarehouseOrderResponse,
  IFurpaSourceWarehouseSearchItemApiDto,
  SuggestedWarehouseOrderListItemDto,
  SuggestedWarehouseOrderAnalysisDto,
} from '@interfaces';

import { formatDateOnly } from '../../../../../core/api/furpa-merkez-api.utils';
import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { SiparisIslemleriService } from '../../../../../core/api/module-services/siparis-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import {
  formatCurrentWarehouseLabel,
  getCurrentWarehouseNo,
} from '../../../core/admin-warehouse.helpers';
import {
  DocumentPrintColumn,
  DocumentPrintService,
} from '../../../core/document-print/document-print.service';
import {
  SafeCreateFailure,
  SafeCreateRetryDraft,
  classifySafeCreateFailure,
} from '../../../core/safe-create-retry.helpers';
import {
  SafeCreatePendingStore,
  buildSafeCreatePendingScope,
} from '../../../core/safe-create-pending.store';
import {
  CENTRAL_WAREHOUSE_NO,
  buildPackageQuantityMessage,
  getPackageQuantityViolation,
} from '../../warehouse-order-package.rules';

interface SuggestedWarehouseLineState {
  item: SuggestedWarehouseOrderListItemDto;
  selected: boolean;
  quantity: number;
  convertedOrderLabel?: string;
}

interface PageFeedback {
  tone: 'error' | 'info' | 'success';
  title: string;
  message: string;
}

@Component({
  selector: 'app-onerilen-depo-siparisleri-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './onerilen-depo-siparisleri-list.component.html',
  styleUrl: '../../_suggested-orders-page.scss',
})
export class OnerilenDepoSiparisleriListComponent {
  protected readonly page: DocsContentPage = DOCS_PAGES['onerilen-depo-siparisleri'];
  private readonly destroyRef = inject(DestroyRef);
  private readonly aramaService = inject(AramaService);
  private readonly siparisIslemleriService = inject(SiparisIslemleriService);
  private readonly authService = inject(AuthService);
  private readonly documentPrintService = inject(DocumentPrintService);
  private readonly pendingStore = inject(SafeCreatePendingStore);
  private readonly today = formatDateOnly(new Date());
  private readonly safeCreateRetry =
    new SafeCreateRetryDraft<ConvertSuggestedWarehouseOrderHttpRequest>({
      store: this.pendingStore,
      resolveScope: (request) =>
        buildSafeCreatePendingScope(
          this.authService.currentUser(),
          'siparis-islemleri.onerilen-depo-siparisleri.create',
          request,
        ),
    });
  private requestId = 0;
  private readonly convertedOrderLabels = new Map<string, string>();

  protected readonly filterForm = new FormGroup({
    sourceWarehouseNo: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(1)],
    }),
    lookbackDays: new FormControl<number>(43, {
      nonNullable: true,
      validators: [Validators.min(1), Validators.max(365)],
    }),
    fallbackRecommendedDay: new FormControl<number>(7, {
      nonNullable: true,
      validators: [Validators.min(1), Validators.max(60)],
    }),
    orderDate: new FormControl<string>(this.today, {
      nonNullable: true,
      validators: [Validators.required],
    }),
    deliveryDate: new FormControl<string>(this.today, {
      nonNullable: true,
      validators: [Validators.required],
    }),
    description: new FormControl<string>('Onerilen siparisten olustu', {
      nonNullable: true,
      validators: [Validators.maxLength(250)],
    }),
  });

  protected readonly lines = signal<SuggestedWarehouseLineState[]>([]);
  protected readonly searchTerm = signal('');
  protected readonly lineFilter = signal<'all' | 'selected' | 'warning'>('all');
  protected readonly analysis = signal<SuggestedWarehouseOrderAnalysisDto | null>(null);
  protected readonly feedback = signal<PageFeedback | null>(null);
  protected readonly convertFeedback = signal<PageFeedback | null>(null);
  protected readonly safeCreateFailure = signal<SafeCreateFailure | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly sourceWarehouses = signal<IFurpaSourceWarehouseSearchItemApiDto[]>([]);
  protected readonly sourceWarehousesLoading = signal(false);
  protected readonly sourceWarehousesError = signal('');
  protected readonly isConverting = signal(false);
  protected readonly isConvertDialogOpen = signal(false);
  protected readonly lastResponse = signal<CreateIssuedWarehouseOrderResponse | null>(null);

  protected readonly targetWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser()),
  );
  protected readonly selectedLines = computed(() => this.lines().filter((line) => line.selected));
  protected readonly selectedCount = computed(() => this.selectedLines().length);
  protected readonly warningCount = computed(
    () => this.lines().filter((line) => !!this.getPackageQuantityWarning(line)).length,
  );
  protected readonly visibleLines = computed(() => {
    const term = this.searchTerm().trim().toLocaleLowerCase('tr-TR');
    const filter = this.lineFilter();
    return this.lines().filter((line) => {
      if (filter === 'selected' && !line.selected) {
        return false;
      }
      if (filter === 'warning' && !this.getPackageQuantityWarning(line)) {
        return false;
      }
      if (!term) {
        return true;
      }
      const haystack = `${line.item.stockCode ?? ''} ${line.item.stockName ?? ''} ${line.item.barcode ?? ''} ${line.item.modelCode ?? ''}`
        .toLocaleLowerCase('tr-TR');
      return haystack.includes(term);
    });
  });
  protected readonly allVisibleSelected = computed(() => {
    const visible = this.visibleLines();
    return visible.length > 0 && visible.every((line) => line.selected);
  });
  protected readonly totalSuggested = computed(() =>
    this.lines().reduce(
      (total, line) => total + this.safeNumber(line.item.suggestedOrderQuantity),
      0,
    ),
  );
  protected readonly totalNeed = computed(() =>
    this.lines().reduce((total, line) => total + this.safeNumber(line.item.needQuantity), 0),
  );
  protected readonly selectedQuantity = computed(() =>
    this.selectedLines().reduce((total, line) => total + this.safeNumber(line.quantity), 0),
  );
  protected readonly requestPath = computed(() => {
    const formValue = this.filterForm.getRawValue();
    const sourceWarehouseNo = formValue.sourceWarehouseNo ?? '...';
    const params = [`SourceWarehouseNo=${sourceWarehouseNo}`];

    params.push(`LookbackDays=${formValue.lookbackDays}`);
    params.push(`FallbackRecommendedDay=${formValue.fallbackRecommendedDay}`);

    return `/api/siparis-islemleri/onerilen-depo-siparisleri?${params.join('&')}`;
  });

  constructor() {
    this.loadSourceWarehouses();
  }

  protected loadSourceWarehouses(): void {
    this.sourceWarehousesLoading.set(true);
    this.sourceWarehousesError.set('');

    this.aramaService
      .searchSourceWarehouses(undefined, 100)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.sourceWarehousesLoading.set(false)),
      )
      .subscribe({
        next: (warehouses: IFurpaSourceWarehouseSearchItemApiDto[]) => {
          const normalizedWarehouses = this.normalizeSourceWarehouses(warehouses ?? []);
          this.sourceWarehouses.set(normalizedWarehouses);

          if (!normalizedWarehouses.length) {
            this.lines.set([]);
            this.feedback.set({
              tone: 'info',
              title: 'Kaynak depo yok',
              message: 'Siparis verilebilir kaynak depo bulunamadi.',
            });
            return;
          }

          const currentWarehouseNo = this.filterForm.controls.sourceWarehouseNo.value;
          const selectedWarehouse =
            normalizedWarehouses.find(
              (warehouse) => warehouse.sourceWarehouseNo === currentWarehouseNo,
            ) ?? normalizedWarehouses[0];

          this.filterForm.controls.sourceWarehouseNo.setValue(selectedWarehouse.sourceWarehouseNo);
          this.loadSuggestions();
        },
        error: (error: unknown) => {
          this.sourceWarehouses.set([]);
          this.sourceWarehousesError.set(
            this.resolveErrorMessage(error, 'Kaynak depo listesi alinamadi.'),
          );
        },
      });
  }

  protected loadSuggestions(preserveFeedback = false): void {
    this.lastResponse.set(null);
    this.convertFeedback.set(null);

    if (!preserveFeedback) {
      this.convertedOrderLabels.clear();
    }

    if (this.filterForm.controls.sourceWarehouseNo.invalid) {
      this.filterForm.controls.sourceWarehouseNo.markAsTouched();
      this.lines.set([]);
      this.analysis.set(null);
      this.feedback.set({
        tone: 'info',
        title: 'Kaynak depo gerekli',
        message: 'Oneri listesi icin kaynak depo no girilmelidir.',
      });
      return;
    }

    if (this.filterForm.invalid) {
      this.filterForm.markAllAsTouched();
      this.feedback.set({
        tone: 'error',
        title: 'Filtre hatali',
        message: 'Gun ve depo alanlarini kontrol edin.',
      });
      return;
    }

    const requestId = ++this.requestId;
    const formValue = this.filterForm.getRawValue();

    this.isLoading.set(true);
    if (!preserveFeedback) {
      this.feedback.set(null);
    }

    this.siparisIslemleriService
      .analyzeSuggestedWarehouseOrders({
        sourceWarehouseNo: Number(formValue.sourceWarehouseNo),
        lookbackDays: formValue.lookbackDays,
        fallbackRecommendedDay: formValue.fallbackRecommendedDay,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.requestId) {
            this.isLoading.set(false);
          }
        }),
      )
      .subscribe({
        next: (analysis: SuggestedWarehouseOrderAnalysisDto) => {
          if (requestId !== this.requestId) {
            return;
          }

          const items = analysis.items ?? [];
          this.analysis.set(analysis);
          this.lines.set(
            (items ?? []).map((item) => {
              const convertedOrderLabel = this.convertedOrderLabels.get(item.stockCode);
              return {
                item,
                selected: convertedOrderLabel ? false : this.safeNumber(item.suggestedOrderQuantity) > 0,
                quantity: this.safeNumber(item.suggestedOrderQuantity),
                convertedOrderLabel,
              };
            }),
          );

          if (!items?.length && !preserveFeedback) {
            this.feedback.set({
              tone: 'info',
              title: 'Oneri bulunamadi',
              message: 'Secilen kaynak depo icin siparise cevrilecek satir donmedi.',
            });
          }
        },
        error: (error: unknown) => {
          if (requestId !== this.requestId) {
            return;
          }

          this.lines.set([]);
          this.analysis.set(null);
          this.feedback.set({
            tone: 'error',
            title: 'Liste yuklenemedi',
            message: this.resolveErrorMessage(error, 'Onerilen depo siparisleri alinamadi.'),
          });
        },
      });
  }

  protected openConvertDialog(): void {
    this.lastResponse.set(null);
    this.convertFeedback.set(null);

    if (this.filterForm.controls.sourceWarehouseNo.invalid) {
      this.filterForm.controls.sourceWarehouseNo.markAsTouched();
      this.feedback.set({
        tone: 'error',
        title: 'Kaynak depo eksik',
        message: 'Siparise cevirmek icin once kaynak depo no girin.',
      });
      return;
    }

    if (!this.selectedLines().filter((line) => this.safeNumber(line.quantity) > 0).length) {
      this.feedback.set({
        tone: 'error',
        title: 'Satir secilmedi',
        message: 'Siparise cevirmek icin en az bir satir secin.',
      });
      return;
    }

    const packageError = this.getSelectedPackageQuantityError();
    if (packageError) {
      this.feedback.set({
        tone: 'error',
        title: 'Koli miktari hatali',
        message: packageError,
      });
      return;
    }

    this.isConvertDialogOpen.set(true);
  }

  protected closeConvertDialog(): void {
    if (this.isConverting()) {
      return;
    }

    const hadConvertedOrder = !!this.lastResponse();
    this.isConvertDialogOpen.set(false);
    this.convertFeedback.set(null);

    if (hadConvertedOrder) {
      this.loadSuggestions(true);
    }
  }

  protected convertToOrder(): void {
    if (this.isConverting() || this.safeCreateFailure()?.blocksSubmit) {
      return;
    }

    if (this.filterForm.invalid) {
      this.filterForm.markAllAsTouched();
      this.convertFeedback.set({
        tone: 'error',
        title: 'Siparis bilgisi eksik',
        message: 'Kaynak depo, siparis tarihi ve teslim tarihi zorunludur.',
      });
      return;
    }

    const selectedLines = this.selectedLines().filter((line) => this.safeNumber(line.quantity) > 0);

    if (!selectedLines.length) {
      this.convertFeedback.set({
        tone: 'error',
        title: 'Satir secilmedi',
        message: 'Siparise cevirmek icin en az bir satir secin.',
      });
      return;
    }

    const packageError = this.getSelectedPackageQuantityError();
    if (packageError) {
      this.convertFeedback.set({
        tone: 'error',
        title: 'Koli miktari hatali',
        message: packageError,
      });
      return;
    }

    const request = this.buildConvertRequest(selectedLines);

    this.isConverting.set(true);
    this.convertFeedback.set(null);
    this.lastResponse.set(null);

    this.siparisIslemleriService
      .convertSuggestedWarehouseOrder(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isConverting.set(false)),
      )
      .subscribe({
        next: (response: CreateIssuedWarehouseOrderResponse) => {
          const orderLabel = `${response.documentSerie}-${response.documentOrderNo}`;
          const convertedStockCodes = new Set(selectedLines.map((line) => line.item.stockCode));
          for (const stockCode of convertedStockCodes) {
            this.convertedOrderLabels.set(stockCode, orderLabel);
          }

          this.lines.update((lines) =>
            lines.map((line) =>
              convertedStockCodes.has(line.item.stockCode)
                ? { ...line, selected: false, convertedOrderLabel: orderLabel }
                : line,
            ),
          );
          this.safeCreateRetry.reset();
          this.safeCreateFailure.set(null);
          this.lastResponse.set(response);
          this.convertFeedback.set({
            tone: 'success',
            title: 'Siparis olustu',
            message: `${orderLabel} belge no ile ${response.lineCount} satir kaydedildi.`,
          });
          this.feedback.set({
            tone: 'success',
            title: 'Siparis olustu',
            message: `${orderLabel} belge no ile ${response.lineCount} satir kaydedildi.`,
          });
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse) {
            this.applySafeCreateFailure(error, 'Oneriler siparise cevrilirken hata olustu.');
            return;
          }

          this.convertFeedback.set({
            tone: 'error',
            title: 'Siparis olusturulamadi',
            message: this.resolveErrorMessage(error, 'Oneriler siparise cevrilirken hata olustu.'),
          });
        },
      });
  }

  protected startNewCreateAttempt(): void {
    this.safeCreateRetry.startNewAttempt();
    this.safeCreateFailure.set(null);
    this.convertFeedback.set(null);
    this.convertToOrder();
  }

  private applySafeCreateFailure(error: HttpErrorResponse, fallbackMessage: string): void {
    const failure = classifySafeCreateFailure(error, fallbackMessage);
    this.safeCreateRetry.recordFailure(failure, error.status);
    this.safeCreateFailure.set(failure);
    this.convertFeedback.set({
      tone: 'error',
      title: 'Siparis olusturulamadi',
      message: failure.message,
    });
  }

  protected setLineSelected(stockCode: string, selected: boolean): void {
    this.lines.update((lines) =>
      lines.map((line) => (line.item.stockCode === stockCode ? { ...line, selected } : line)),
    );
  }

  protected updateQuantity(stockCode: string, value: string): void {
    const quantity = Math.max(0, Number(value) || 0);
    this.lines.update((lines) =>
      lines.map((line) =>
        line.item.stockCode === stockCode ? { ...line, quantity, selected: quantity > 0 } : line,
      ),
    );
  }

  protected resetQuantityToSuggested(stockCode: string): void {
    this.lines.update((lines) =>
      lines.map((line) => {
        if (line.item.stockCode !== stockCode) {
          return line;
        }
        const suggested = this.safeNumber(line.item.suggestedOrderQuantity);
        return { ...line, quantity: suggested, selected: suggested > 0 };
      }),
    );
  }

  protected toggleSelectAllVisible(checked: boolean): void {
    const visibleCodes = new Set(this.visibleLines().map((line) => line.item.stockCode));
    this.lines.update((lines) =>
      lines.map((line) =>
        visibleCodes.has(line.item.stockCode)
          ? { ...line, selected: checked && this.safeNumber(line.quantity) > 0 }
          : line,
      ),
    );
  }

  protected onSearchInput(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value ?? '');
  }

  protected getPackageCountLabel(line: SuggestedWarehouseLineState): string {
    const multiplier = this.getUnitMultiplier(line.item);
    const quantity = this.safeNumber(line.quantity);
    if (multiplier <= 1 || quantity <= 0) {
      return '';
    }
    return `${this.formatNumber(quantity / multiplier)} koli`;
  }

  protected getSelectedSourceWarehouseDisplay(): string {
    return this.resolveSelectedSourceWarehouseLabel(this.filterForm.controls.sourceWarehouseNo.value);
  }

  protected selectAll(): void {
    this.lines.update((lines) =>
      lines.map((line) => ({
        ...line,
        selected: this.safeNumber(line.quantity) > 0,
      })),
    );
  }

  protected clearSelection(): void {
    this.lines.update((lines) => lines.map((line) => ({ ...line, selected: false })));
  }

  protected printSuggestions(): void {
    const allLines = this.lines();
    if (!allLines.length) {
      return;
    }

    const selectedLines = this.selectedLines();
    const isPartialSelection = selectedLines.length > 0 && selectedLines.length < allLines.length;
    const targetLines = selectedLines.length > 0 ? selectedLines : allLines;
    const formValue = this.filterForm.getRawValue();
    const sourceWarehouseLabel = this.resolveSelectedSourceWarehouseLabel(
      formValue.sourceWarehouseNo,
    );
    const targetWarehouseLabel = formatCurrentWarehouseLabel(this.authService.currentUser());
    const totalNeed = targetLines.reduce(
      (total, line) => total + this.safeNumber(line.item.needQuantity),
      0,
    );
    const totalSuggested = targetLines.reduce(
      (total, line) => total + this.safeNumber(line.item.suggestedOrderQuantity),
      0,
    );
    const totalQuantity = targetLines.reduce(
      (total, line) => total + this.safeNumber(line.quantity),
      0,
    );
    const scopeLabel = isPartialSelection
      ? `Secili ${targetLines.length} / ${allLines.length} satir`
      : `${targetLines.length} satir`;

    const columns: readonly DocumentPrintColumn[] = [
      { label: '#', width: '4%', align: 'center' },
      { label: 'Stok Kodu', width: '10%' },
      { label: 'Stok Ismi', width: '27%' },
      { label: 'Barkod', width: '14%' },
      { label: 'Koli', width: '6%', align: 'right' },
      { label: 'Hedef', width: '7%', align: 'right' },
      { label: 'Kaynak', width: '7%', align: 'right' },
      { label: 'Ihtiyac', width: '8%', align: 'right' },
      { label: 'Oneri', width: '8%', align: 'right' },
      { label: 'Miktar', width: '9%', align: 'right' },
    ];

    const started = this.documentPrintService.print({
      title: 'Onerilen Depo Siparisleri',
      subtitle: `${sourceWarehouseLabel} · ${scopeLabel}`,
      branch: targetWarehouseLabel,
      orientation: 'portrait',
      density: 'dense',
      sections: [
        {
          title: 'Siparis ve Analiz Bilgileri',
          fields: [
            { label: 'Kaynak Depo', value: sourceWarehouseLabel },
            { label: 'Hedef Depo', value: targetWarehouseLabel },
            {
              label: 'Geri / Oneri Gun',
              value: `${formValue.lookbackDays} gun / ${formValue.fallbackRecommendedDay} gun`,
            },
            {
              label: 'Siparis / Teslim Tarihi',
              value: `${formValue.orderDate || '-'} / ${formValue.deliveryDate || '-'}`,
            },
            { label: 'Satir Sayisi', value: scopeLabel },
            { label: 'Toplam Ihtiyac', value: this.formatNumber(totalNeed) },
            { label: 'Toplam Oneri', value: this.formatNumber(totalSuggested) },
            { label: 'Toplam Miktar', value: this.formatNumber(totalQuantity) },
            {
              label: 'Aciklama',
              value: formValue.description.trim(),
              wide: true,
              optional: true,
            },
          ],
        },
      ],
      lineTitle: isPartialSelection
        ? `Secili Oneri Satirlari (${targetLines.length} / ${allLines.length})`
        : `Oneri Satirlari (${targetLines.length})`,
      columns,
      rows: targetLines.map((line, index) => [
        index + 1,
        line.item.stockCode || '-',
        line.convertedOrderLabel
          ? `${line.item.stockName || '-'} [${line.convertedOrderLabel}]`
          : line.item.stockName || '-',
        line.item.barcode || '-',
        this.formatNumber(this.getUnitMultiplier(line.item)),
        this.formatNumber(line.item.targetOnHand),
        this.formatNumber(line.item.sourceOnHand),
        this.formatNumber(line.item.needQuantity),
        this.formatNumber(line.item.suggestedOrderQuantity),
        this.formatNumber(line.quantity),
      ]),
    });

    if (!started) {
      this.feedback.set({
        tone: 'error',
        title: 'Yazdirma baslatilamadi',
        message: 'Tarayicinin acilir pencere iznini kontrol edin.',
      });
    }
  }

  protected formatNumber(value: number | null | undefined): string {
    return new Intl.NumberFormat('tr-TR', {
      maximumFractionDigits: 2,
    }).format(this.safeNumber(value));
  }

  protected formatExclusionShortLabel(code: string, fallback: string): string {
    switch (code) {
      case 'BARCODE_MISSING':
        return 'Barkod eksik';
      case 'OPEN_ORDER_COVERS_NEED':
        return 'Açık sipariş karşılıyor';
      case 'TARGET_STOCK_SUFFICIENT':
        return 'Stok yeterli';
      case 'MAXIMUM_STOCK_REACHED':
        return 'Azami stokta';
      case 'SOURCE_STOCK_UNAVAILABLE':
        return 'Kaynakta yok';
      case 'PACKAGE_OR_LIMIT':
        return 'Koli / sınır';
      default:
        return fallback;
    }
  }

  protected formatExclusionTitle(code: string, fallback: string): string {
    switch (code) {
      case 'BARCODE_MISSING':
        return 'Ana barkod tanımsız';
      case 'OPEN_ORDER_COVERS_NEED':
        return 'Açık depo siparişi ihtiyacı karşılıyor';
      case 'TARGET_STOCK_SUFFICIENT':
        return 'Hedef depo stoğu yeterli';
      case 'MAXIMUM_STOCK_REACHED':
        return 'Azami stok sınırına ulaşılmış';
      case 'SOURCE_STOCK_UNAVAILABLE':
        return 'Kaynak depoda stok yok';
      case 'PACKAGE_OR_LIMIT':
        return 'Koli veya stok sınırı nedeniyle miktar oluşmadı';
      default:
        return fallback;
    }
  }

  protected getUnitMultiplier(item: SuggestedWarehouseOrderListItemDto): number {
    const unitMultiplier = this.safeNumber(item.unitMultiplier);
    return unitMultiplier > 0 ? unitMultiplier : this.safeNumber(item.packageFactor);
  }

  protected getQuantityStep(item: SuggestedWarehouseOrderListItemDto): number {
    const packageFactor = this.getUnitMultiplier(item);
    return this.isCentralWarehouseSelected() && packageFactor > 1 ? packageFactor : 0.01;
  }

  protected getPackageQuantityWarning(line: SuggestedWarehouseLineState): string {
    if (!this.isCentralWarehouseSelected()) {
      return '';
    }

    const violation = getPackageQuantityViolation(
      this.safeNumber(line.quantity),
      this.getUnitMultiplier(line.item),
    );

    return violation ? buildPackageQuantityMessage(violation) : '';
  }

  protected readonly trackByLine = (_index: number, line: SuggestedWarehouseLineState): string =>
    line.item.stockCode || `${_index}`;

  protected readonly trackBySourceWarehouse = (
    _index: number,
    warehouse: IFurpaSourceWarehouseSearchItemApiDto,
  ): string => `${warehouse.sourceWarehouseNo}-${warehouse.displayName?.trim() || _index}`;

  protected getSourceWarehouseLabel(warehouse: IFurpaSourceWarehouseSearchItemApiDto): string {
    return (
      warehouse.displayName?.trim() ||
      `${warehouse.sourceWarehouseNo} - ${warehouse.sourceWarehouseName?.trim() || 'Depo'}`
    );
  }

  private buildConvertRequest(
    selectedLines: SuggestedWarehouseLineState[],
  ): ConvertSuggestedWarehouseOrderHttpRequest {
    const formValue = this.filterForm.getRawValue();

    const targetWarehouseNo = getCurrentWarehouseNo(this.authService.currentUser());

    return this.safeCreateRetry.withClientRequestId({
      ...(targetWarehouseNo ? { targetWarehouseNo } : {}),
      sourceWarehouseNo: Number(formValue.sourceWarehouseNo),
      orderDate: formValue.orderDate,
      deliveryDate: formValue.deliveryDate,
      description: formValue.description.trim(),
      lines: selectedLines.map((line) => ({
        stockCode: line.item.stockCode,
        quantity: this.safeNumber(line.quantity),
        recommendedQuantity: this.safeNumber(line.item.suggestedOrderQuantity),
        unitPrice: 0,
        unitPointer: 1,
        description: '',
        packageCode: '',
        projectCode: '',
        responsibilityCenter: '',
      })),
    });
  }

  private resolveSelectedSourceWarehouseLabel(sourceWarehouseNo: number | null): string {
    if (sourceWarehouseNo === null || sourceWarehouseNo === undefined) {
      return '-';
    }

    const selectedWarehouse = this.sourceWarehouses().find(
      (warehouse) => warehouse.sourceWarehouseNo === sourceWarehouseNo,
    );

    return selectedWarehouse
      ? this.getSourceWarehouseLabel(selectedWarehouse)
      : `Depo ${sourceWarehouseNo}`;
  }

  private safeNumber(value: number | null | undefined): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  }

  private isCentralWarehouseSelected(): boolean {
    return Number(this.filterForm.controls.sourceWarehouseNo.value) === CENTRAL_WAREHOUSE_NO;
  }

  private getSelectedPackageQuantityError(): string | null {
    if (!this.isCentralWarehouseSelected()) {
      return null;
    }

    for (const line of this.selectedLines()) {
      const violation = getPackageQuantityViolation(
        this.safeNumber(line.quantity),
        this.getUnitMultiplier(line.item),
      );

      if (violation) {
        return `${line.item.stockCode}: ${buildPackageQuantityMessage(violation)}`;
      }
    }

    return null;
  }

  private normalizeSourceWarehouses(
    warehouses: IFurpaSourceWarehouseSearchItemApiDto[],
  ): IFurpaSourceWarehouseSearchItemApiDto[] {
    const uniqueWarehouses = new Map<number, IFurpaSourceWarehouseSearchItemApiDto>();

    for (const warehouse of warehouses) {
      if (
        !Number.isFinite(warehouse.sourceWarehouseNo) ||
        uniqueWarehouses.has(warehouse.sourceWarehouseNo)
      ) {
        continue;
      }

      uniqueWarehouses.set(warehouse.sourceWarehouseNo, warehouse);
    }

    return Array.from(uniqueWarehouses.values()).sort(
      (left, right) => left.sourceWarehouseNo - right.sourceWarehouseNo,
    );
  }

  private resolveErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error === 'string' && error.error.trim()) {
        return error.error;
      }

      if (typeof error.error === 'object' && error.error !== null) {
        const body = error.error as Record<string, unknown>;
        const message = body['detail'] ?? body['message'] ?? body['title'];

        if (typeof message === 'string' && message.trim()) {
          return message;
        }
      }
    }

    return fallback;
  }
}
