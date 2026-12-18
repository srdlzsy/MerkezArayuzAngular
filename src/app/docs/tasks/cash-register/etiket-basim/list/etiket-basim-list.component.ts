import { CommonModule } from '@angular/common';
import { formatDateOnly } from '../../../../../core/api/furpa-merkez-api.utils';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  OnInit,
  QueryList,
  ViewChild,
  ViewChildren,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import {
  EtiketBasimAcceptanceRecordDto,
  EtiketBasimCalculationDto,
  EtiketBasimDepotStockReportDto,
  EtiketBasimLabelDto,
  EtiketBasimReceivedProductReportDto,
  EtiketBasimStockDto,
  EtiketBasimSupplierDto,
  ManavMalKabulVeEtiketGoodsReceiptComparisonItemDto,
  ManavMalKabulVeEtiketIncomingInvoiceDto,
  ManavMalKabulVeEtiketCreateMicroGoodsReceiptHttpRequest,
  ManavMalKabulVeEtiketCreateMicroGoodsReceiptResultDto,
  ManavMalKabulVeEtiketInvoiceDetailDto,
  ManavMalKabulVeEtiketInvoiceLineDto,
  SaveEtiketBasimAcceptanceRecordHttpRequest
} from '@interfaces';
import { finalize } from 'rxjs';

import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import {
  currentUserCanUseAllWarehouses,
  currentUserHasPermission,
  formatCurrentWarehouseLabel,
  getCurrentWarehouseNo,
  normalizePermissionCode
} from '../../../core/admin-warehouse.helpers';
import { InPlacePrintService } from '../../../core/document-print/in-place-print.service';
import { getErrorMessage } from '../../../settings/settings-task.helpers';
import { renderBarcodeSvg } from '../../etiket-belgeleri/etiket-barcode.util';
import {
  EtiketBasimPrintMode,
  buildEtiketBasimPrintStyles,
  readEtiketBasimPrintMode,
  saveEtiketBasimPrintMode
} from './etiket-basim-print.styles';
import {
  DraftNumberKey,
  EtiketBasimDraft,
  EtiketBasimReportTab,
  EtiketBasimTab,
  FeedbackState,
  PermissionAction,
  RecordSortKey,
  SortColumn,
  SortDirection,
  createEmptyDraft
} from './etiket-basim-list.models';

const TASK_ID = 'manav-mal-kabul-etiket';
const PERMISSION_PREFIX = 'kasa-islemleri.manav-mal-kabul-etiket';
const ALL_WAREHOUSES_PERMISSION = `${PERMISSION_PREFIX}.all-warehouses`;
const DEFAULT_STOCK_PREFIX = 'MNV';

@Component({
  selector: 'app-etiket-basim-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './etiket-basim-list.component.html',
  styleUrl: './etiket-basim-list.component.scss'
})
export class EtiketBasimListComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('previewBarcode')
  private readonly previewBarcode?: ElementRef<SVGSVGElement>;

  @ViewChild('printRoot')
  private readonly printRoot?: ElementRef<HTMLElement>;

  @ViewChild('operationSection')
  private readonly operationSection?: ElementRef<HTMLElement>;

  @ViewChild('recordsSection')
  private readonly recordsSection?: ElementRef<HTMLElement>;

  @ViewChildren('printBarcode')
  private readonly printBarcodeElements!: QueryList<ElementRef<SVGSVGElement>>;

  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);
  private readonly confirmDialog = inject(AppConfirmDialogService);
  private readonly inPlacePrintService = inject(InPlacePrintService);
  private calculationTimer: number | undefined;
  private calculationRequestId = 0;
  private recordsRequestId = 0;
  private incomingInvoicesRequestId = 0;
  private invoiceDetailRequestId = 0;
  private reportRequestId = 0;
  private labelRenderTimer: number | undefined;
  private printAfterLabelPreview = false;

  protected readonly page: DocsContentPage = DOCS_PAGES[TASK_ID];
  protected readonly maxDate = this.getToday();
  protected readonly sortColumns: readonly SortColumn[] = [
    { key: 'createdAt', label: 'Tarih' },
    { key: 'supplierName', label: 'Cari' },
    { key: 'seriesAndNumber', label: 'Evrak' },
    { key: 'stockName', label: 'Stok' },
    { key: 'grossWeight', label: 'Brut' },
    { key: 'netReceivedWeight', label: 'Net' },
    { key: 'caseCount', label: 'Kasa' },
    { key: 'averageCaseWeight', label: 'Ort.' },
    { key: 'status', label: 'Durum' }
  ];

  protected readonly caseTarePresets: readonly number[] = [0, 1, 1.5, 2, 2.5];
  private lastReceivedBy = '';
  protected draft: EtiketBasimDraft = createEmptyDraft();
  protected supplierQuery = '';
  protected stockQuery = '';
  protected invoiceSearchText = '';
  protected invoiceEttn = '';
  protected invoiceStartDate = this.getDateOffset(-6);
  protected invoiceEndDate = this.getToday();
  protected includeArchivedInvoices = false;
  protected stockPrefix = DEFAULT_STOCK_PREFIX;
  protected reportWarehouseNo: number | null = null;
  protected labelCopyCount = 1;
  protected labelPrintMode: EtiketBasimPrintMode = readEtiketBasimPrintMode();

  protected readonly selectedDate = signal(this.getToday());
  protected readonly activeTab = signal<EtiketBasimTab>('records');
  protected readonly activeReportTab = signal<EtiketBasimReportTab>('received');
  protected readonly records = signal<EtiketBasimAcceptanceRecordDto[]>([]);
  protected readonly selectedRecord = signal<EtiketBasimAcceptanceRecordDto | null>(null);
  protected readonly supplierResults = signal<EtiketBasimSupplierDto[]>([]);
  protected readonly stockResults = signal<EtiketBasimStockDto[]>([]);
  protected readonly calculation = signal<EtiketBasimCalculationDto | null>(null);
  protected readonly labelPreview = signal<EtiketBasimLabelDto | null>(null);
  protected readonly incomingInvoices = signal<ManavMalKabulVeEtiketIncomingInvoiceDto[]>([]);
  protected readonly selectedIncomingInvoice = signal<ManavMalKabulVeEtiketIncomingInvoiceDto | null>(null);
  protected readonly selectedInvoiceDetail = signal<ManavMalKabulVeEtiketInvoiceDetailDto | null>(null);
  protected readonly selectedInvoiceLine = signal<ManavMalKabulVeEtiketInvoiceLineDto | null>(null);
  protected readonly showIncomingInvoiceList = signal(true);
  protected readonly draftVersion = signal(0);
  protected readonly receivedReportRows = signal<EtiketBasimReceivedProductReportDto[]>([]);
  protected readonly comparisonReportRows = signal<ManavMalKabulVeEtiketGoodsReceiptComparisonItemDto[]>([]);
  protected readonly depotReportRows = signal<EtiketBasimDepotStockReportDto[]>([]);
  protected readonly feedback = signal<FeedbackState | null>(null);
  protected readonly supplierSearchMessage = signal<string | null>(null);
  protected readonly stockSearchMessage = signal<string | null>(null);
  protected readonly recordSearch = signal('');
  protected readonly recordStatusFilter = signal<'all' | 'waiting' | 'transferred'>('all');
  protected readonly sortKey = signal<RecordSortKey>('createdAt');
  protected readonly sortDirection = signal<SortDirection>('desc');
  protected readonly isLoading = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly isDeleting = signal(false);
  protected readonly isTransferring = signal(false);
  protected readonly isSupplierSearching = signal(false);
  protected readonly isStockSearching = signal(false);
  protected readonly isIncomingInvoiceLoading = signal(false);
  protected readonly isInvoiceDetailLoading = signal(false);
  protected readonly isCalculating = signal(false);
  protected readonly isLabelLoading = signal(false);
  protected readonly isPrinting = signal(false);
  protected readonly isReportLoading = signal(false);

  protected readonly canList = computed(
    () => this.authService.hasTaskAccess(TASK_ID) || this.hasPermission('list')
  );
  protected readonly canDetail = computed(() => this.canList() || this.hasPermission('detail'));
  protected readonly canCreate = computed(() => this.hasPermission('create'));
  protected readonly canUpdate = computed(() => this.hasPermission('update'));
  protected readonly canDelete = computed(() => this.hasPermission('delete'));
  protected readonly canTransfer = computed(() => this.hasPermission('transfer'));
  protected readonly canUseWarehouseScope = computed(() =>
    currentUserCanUseAllWarehouses(this.authService.currentUser(), ALL_WAREHOUSES_PERMISSION)
  );
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser())
  );
  protected readonly listSummary = computed(() => {
    const records = this.records();

    return {
      total: records.length,
      waiting: records.filter((record) => !record.microTransferred).length,
      transferred: records.filter((record) => record.microTransferred).length,
      netWeight: records.reduce(
        (total, record) => total + this.toSafeNumber(record.netReceivedWeight),
        0
      )
    };
  });
  protected readonly incomingInvoiceSummary = computed(() => {
    const invoices = this.incomingInvoices();

    return {
      total: invoices.length,
      ready: invoices.filter((invoice) => this.canStartInvoiceAcceptance(invoice)).length,
      processed: invoices.filter((invoice) => !!invoice.isProcessed).length,
      blocked: invoices.filter((invoice) => !this.canStartInvoiceAcceptance(invoice)).length
    };
  });
  protected readonly invoiceLineSummary = computed(() => {
    this.draftVersion();
    const lines = this.selectedInvoiceDetail()?.lines ?? [];

    return {
      total: lines.length,
      matched: lines.filter((line) => this.isInvoiceLineReady(line)).length,
      waiting: lines.filter((line) => !this.isInvoiceLineReady(line)).length
    };
  });
  protected readonly draftModeLabel = computed(() =>
    this.selectedRecord() ? 'Kayıt Güncelle' : 'Yeni Kabul'
  );
  protected readonly selectedRecordLabel = computed(() => {
    const record = this.selectedRecord();

    if (!record) {
      return 'Yeni kayıt';
    }

    return record.seriesAndNumber || `${record.documentSeries}${record.documentNo}` || `#${record.id}`;
  });
  protected readonly canSaveDraft = computed(() => {
    this.draftVersion();

    if (this.isSaving()) {
      return false;
    }

    const record = this.selectedRecord();

    if (record?.microTransferred) {
      return false;
    }

    return record ? this.canUpdate() && this.isDraftValid() : this.canCreate() && this.isDraftValid();
  });
  protected readonly canTransferCurrentRecord = computed(() => {
    this.draftVersion();
    return !this.microTransferBlockReason();
  });
  protected readonly liveMetrics = computed(() => {
    this.draftVersion();
    const calc = this.calculation();
    if (calc) {
      return {
        caseTotalTare: this.toSafeNumber(calc.caseTotalTare),
        netReceivedWeight: this.toSafeNumber(calc.netReceivedWeight),
        averageCaseWeight: this.toSafeNumber(calc.averageCaseWeight),
        isEstimated: false
      };
    }

    const gross = this.toSafeNumber(this.draft.grossWeight);
    const caseCount = Math.max(1, Math.trunc(this.toSafeNumber(this.draft.caseCount) || 1));
    const caseTare = Math.max(0, this.toSafeNumber(this.draft.caseTare));
    const palletTare = Math.max(0, this.toSafeNumber(this.draft.palletTare));
    const caseTotalTare = this.roundNumber(caseTare * caseCount, 2);
    const netReceivedWeight = gross > 0 ? this.roundNumber(gross - caseTotalTare - palletTare, 2) : 0;
    const averageCaseWeight = netReceivedWeight > 0 ? this.roundNumber(netReceivedWeight / caseCount, 2) : 0;
    return { caseTotalTare, netReceivedWeight, averageCaseWeight, isEstimated: gross > 0 };
  });

  protected draftMissingFields(): string[] {
    const missing: string[] = [];
    if (!this.draft.supplierCode.trim()) missing.push('Cari kodu');
    if (!this.draft.supplierName.trim()) missing.push('Tedarikçi firma');
    if (!this.draft.stockCode.trim()) missing.push('Stok kodu');
    if (!this.draft.stockName.trim()) missing.push('Stok adı');
    if (!this.draft.stockBarcode.trim()) missing.push('Barkod');
    if (!this.draft.receivedBy.trim()) missing.push('Teslim alan');
    if (this.draft.grossWeight === null || this.draft.grossWeight <= 0) missing.push('Toplam kilo');
    if (this.draft.caseTare === null || this.draft.caseTare < 0) missing.push('Kasa darası');
    return missing;
  }

  protected saveBlockReason(): string {
    const selected = this.selectedRecord();
    if (this.isSaving()) return 'Kayıt işlemi devam ediyor.';
    if (selected?.microTransferred) return 'Mikro\'ya aktarılmış kayıt güncellenemez.';
    if (selected ? !this.canUpdate() : !this.canCreate()) return 'Kaydetme yetkiniz bulunmuyor.';
    const missing = this.draftMissingFields();
    return missing.length ? `Eksik: ${missing.join(', ')}` : '';
  }

  protected microTransferBlockReason(): string {
    const record = this.selectedRecord();
    const line = this.selectedInvoiceLine();
    const detail = this.selectedInvoiceDetail();
    if (this.isTransferring()) return 'Mikro aktarım devam ediyor.';
    if (!this.canTransfer()) return 'Mikro aktarım yetkiniz bulunmuyor.';
    if (!record) return 'Önce kaydı kaydedip listeden seçin.';
    if (record.microTransferred) return 'Bu kayıt daha önce Mikro\'ya aktarılmış.';
    if (!detail) return 'Mikro aktarımı için fatura detayı seçin.';
    if (detail.alreadyInMicro || detail.canTransferToMicro === false) {
      return detail.microTransferMessage?.trim() || 'Bu fatura Mikro\'da zaten kayıtlı.';
    }
    if (!line) return 'Mikro aktarımı için fatura kalemi seçin.';
    if (!this.draft.stockCode.trim()) return 'Fatura kalemi için MNV stok eşleştirin.';
    if (this.resolveTransferQuantity(record) <= 0) return 'Net kilo/miktar sıfırdan büyük olmalı.';
    if (this.toSafeNumber(line.unitPrice) <= 0) return 'Fatura kaleminde birim fiyat yok.';
    if (line.taxPointer == null && line.taxRatePercent == null) return 'Fatura kaleminde KDV bilgisi yok.';
    if (!this.draft.supplierCode.trim()) return 'Tedarikçi cari kodu seçili olmalı.';
    const transferLines = this.buildMicroTransferLines(detail, record, line);
    if (!transferLines.length) return 'Bu faturaya ait aktarılabilir kabul kaydı bulunamadı.';

    const acceptedStockCodes = new Set(
      transferLines.map((item) => item.stockCode.trim().toUpperCase()).filter(Boolean)
    );
    const missingInvoiceLine = (detail.lines ?? []).find((invoiceLine) => {
      const stockCode = this.getInvoiceLineMicroStockCode(invoiceLine).trim().toUpperCase();
      return invoiceLine.canCreateAcceptance !== false && stockCode && !acceptedStockCodes.has(stockCode);
    });
    if (missingInvoiceLine) {
      return `${missingInvoiceLine.stockName || missingInvoiceLine.stockCode || 'Fatura kalemi'} için kabul kaydı tamamlanmalı.`;
    }
    return '';
  }

  constructor() {
    this.reportWarehouseNo = getCurrentWarehouseNo(this.authService.currentUser());
    this.draft.receivedBy = this.resolveDefaultReceivedBy();
  }

  ngOnInit(): void {
    if (this.canList()) {
      this.loadDailyWorkspace();
    }
  }

  ngAfterViewInit(): void {
    this.printBarcodeElements.changes
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.renderAllBarcodes());
    this.scheduleBarcodeRender();
  }

  ngOnDestroy(): void {
    this.clearCalculationTimer();
    this.clearLabelRenderTimer();
  }

  protected setActiveTab(tab: EtiketBasimTab): void {
    this.activeTab.set(tab);
  }

  protected openReportsTab(tab: EtiketBasimReportTab = this.activeReportTab()): void {
    this.activeTab.set('reports');
    this.loadReport(tab);
  }

  protected dismissFeedback(): void {
    this.feedback.set(null);
  }

  protected clearSupplierSearch(): void {
    this.supplierResults.set([]);
    this.supplierSearchMessage.set(null);
  }

  protected clearStockSearch(): void {
    this.stockResults.set([]);
    this.stockSearchMessage.set(null);
  }

  protected clearSelectedInvoice(): void {
    this.invoiceDetailRequestId += 1;
    this.isInvoiceDetailLoading.set(false);
    this.selectedIncomingInvoice.set(null);
    this.selectedInvoiceDetail.set(null);
    this.selectedInvoiceLine.set(null);
    this.showIncomingInvoiceList.set(true);
  }

  protected setSelectedDate(value: string): void {
    this.selectedDate.set(value);
  }

  protected setInvoiceStartDate(value: string): void {
    this.invoiceStartDate = value;
  }

  protected setInvoiceEndDate(value: string): void {
    this.invoiceEndDate = value;
  }

  protected scrollToOperation(): void {
    this.scrollToSection(this.operationSection);
  }

  protected scrollToRecords(): void {
    this.scrollToSection(this.recordsSection);
  }

  protected loadDailyWorkspace(): void {
    this.loadRecords();
    this.loadIncomingInvoices();
  }

  protected loadRecords(): void {
    const date = this.selectedDate().trim();

    if (!date) {
      this.setFeedback('error', 'Tarih gerekli', 'Kabul kayıtlarını getirmek için tarih seçin.');
      return;
    }

    if (!this.canList()) {
      this.setFeedback('error', 'Yetki yok', 'Bu listeyi görmek için listeleme yetkisi gerekli.');
      return;
    }

    this.feedback.set(null);
    const requestId = ++this.recordsRequestId;
    this.isLoading.set(true);

    this.kasaIslemleriService
      .getEtiketBasimAcceptanceRecords(date)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.recordsRequestId) this.isLoading.set(false);
        })
      )
      .subscribe({
        next: (records: EtiketBasimAcceptanceRecordDto[]) => {
          if (requestId !== this.recordsRequestId) return;
          this.records.set(records ?? []);

          if (!records?.length) {
            this.setFeedback('info', 'Kayıt yok', 'Seçilen gün için kabul etiketi kaydı bulunamadı.');
          }
        },
        error: (error: unknown) => {
          if (requestId !== this.recordsRequestId) return;
          this.records.set([]);
          this.setFeedback(
            'error',
            'Liste alınamadı',
            getErrorMessage(error, 'Kabul kayıtları yüklenirken hata oluştu.')
          );
        }
      });
  }

  protected loadIncomingInvoices(): void {
    const startDate = this.invoiceStartDate.trim();
    const endDate = this.invoiceEndDate.trim();

    if (!startDate || !endDate || !this.canList()) {
      return;
    }

    if (startDate > endDate) {
      this.setFeedback('error', 'Tarih aralığı hatalı', 'Başlangıç tarihi bitiş tarihinden büyük olamaz.');
      return;
    }

    const requestId = ++this.incomingInvoicesRequestId;
    this.isIncomingInvoiceLoading.set(true);

    this.kasaIslemleriService
      .getManavMalKabulVeEtiketIncomingInvoices({
        startDate,
        endDate,
        supplierCode: this.draft.supplierCode || null,
        searchText: this.invoiceSearchText,
        includeArchived: this.includeArchivedInvoices,
        take: 100
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.incomingInvoicesRequestId) this.isIncomingInvoiceLoading.set(false);
        })
      )
      .subscribe({
        next: (invoices: ManavMalKabulVeEtiketIncomingInvoiceDto[]) => {
          if (requestId !== this.incomingInvoicesRequestId) return;
          this.incomingInvoices.set(invoices ?? []);
          this.showIncomingInvoiceList.set(true);

          const selectedId = this.getIncomingInvoiceKey(this.selectedIncomingInvoice());
          if (selectedId) {
            this.selectedIncomingInvoice.set(
              invoices?.find((invoice) => this.getIncomingInvoiceKey(invoice) === selectedId) ?? null
            );
          }
        },
        error: (error: unknown) => {
          if (requestId !== this.incomingInvoicesRequestId) return;
          this.incomingInvoices.set([]);
          this.setFeedback(
            'error',
            'Fatura listesi alınamadı',
            getErrorMessage(error, 'Gelen faturalar yüklenemedi.')
          );
        }
      });
  }

  protected selectIncomingInvoice(invoice: ManavMalKabulVeEtiketIncomingInvoiceDto): void {
    this.selectedIncomingInvoice.set(invoice);
    this.selectedRecord.set(null);
    this.draft = createEmptyDraft();
    this.draft.receivedBy = this.resolveDefaultReceivedBy();
    this.calculation.set(null);
    this.labelPreview.set(null);
    this.selectedInvoiceDetail.set(null);
    this.selectedInvoiceLine.set(null);
    this.labelCopyCount = 1;
    this.applyInvoiceToDraft(invoice);
    this.touchDraft();

    const invoiceDate = this.getIncomingInvoiceDate(invoice)?.slice(0, 10);
    if (invoiceDate && invoiceDate !== this.selectedDate()) {
      this.selectedDate.set(invoiceDate);
      this.loadRecords();
    }

    if (!this.canStartInvoiceAcceptance(invoice)) {
      this.setFeedback(
        'error',
        'Fatura kontrolü gerekli',
        invoice.message?.trim() || invoice.status?.trim() || 'Bu fatura için kabul başlatılamaz.'
      );
      return;
    }

    this.feedback.set(null);
    this.activeTab.set('form');
    this.loadSelectedInvoiceDetail(invoice);
    this.showIncomingInvoiceList.set(false);
  }

  protected toggleIncomingInvoiceList(): void {
    this.showIncomingInvoiceList.update((value) => !value);
  }

  protected loadSelectedInvoiceDetail(
    invoice: ManavMalKabulVeEtiketIncomingInvoiceDto = this.selectedIncomingInvoice() as ManavMalKabulVeEtiketIncomingInvoiceDto
  ): void {
    if (!invoice || !this.canDetail()) {
      return;
    }

    const lookupId = this.getIncomingInvoiceLookupId(invoice);

    if (!lookupId) {
      this.setFeedback('error', 'Fatura detayı yok', 'Fatura kalemlerini almak için belge anahtarı okunamadı.');
      return;
    }

    const requestId = ++this.invoiceDetailRequestId;
    this.isInvoiceDetailLoading.set(true);

    this.kasaIslemleriService
      .getManavMalKabulVeEtiketIncomingInvoiceDetail(lookupId, this.draft.supplierCode || null)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.invoiceDetailRequestId) this.isInvoiceDetailLoading.set(false);
        })
      )
      .subscribe({
        next: (detail: ManavMalKabulVeEtiketInvoiceDetailDto) => {
          if (requestId !== this.invoiceDetailRequestId) return;
          this.applyInvoiceDetail(detail);
        },
        error: (error: unknown) => {
          if (requestId !== this.invoiceDetailRequestId) return;
          this.selectedInvoiceDetail.set(null);
          this.selectedInvoiceLine.set(null);
          this.setFeedback(
            'error',
            'Fatura detayı alınamadı',
            getErrorMessage(error, 'Fatura kalemleri yüklenemedi.')
          );
        }
      });
  }

  protected loadInvoiceDetailByEttn(): void {
    const ettn = this.invoiceEttn.trim();

    if (!ettn) {
      this.setFeedback('error', 'ETTN gerekli', 'Fatura detayı için ETTN girin.');
      return;
    }

    const requestId = ++this.invoiceDetailRequestId;
    this.isInvoiceDetailLoading.set(true);

    this.kasaIslemleriService
      .getManavMalKabulVeEtiketIncomingInvoiceDetailByEttn(ettn, this.draft.supplierCode || null)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.invoiceDetailRequestId) this.isInvoiceDetailLoading.set(false);
        })
      )
      .subscribe({
        next: (detail: ManavMalKabulVeEtiketInvoiceDetailDto) => {
          if (requestId !== this.invoiceDetailRequestId) return;
          this.selectedIncomingInvoice.set(null);
          this.applyInvoiceDetail(detail);
          this.activeTab.set('form');
        },
        error: (error: unknown) => {
          if (requestId !== this.invoiceDetailRequestId) return;
          this.selectedInvoiceDetail.set(null);
          this.selectedInvoiceLine.set(null);
          this.setFeedback(
            'error',
            'ETTN detayı alınamadı',
            getErrorMessage(error, 'Fatura ETTN ile yüklenemedi.')
          );
        }
      });
  }

  protected selectInvoiceLine(line: ManavMalKabulVeEtiketInvoiceLineDto): void {
    this.selectedInvoiceLine.set(line);
    this.selectedRecord.set(null);
    this.labelPreview.set(null);
    if (!this.draft.receivedBy.trim()) {
      this.draft.receivedBy = this.resolveDefaultReceivedBy();
    }
    this.applyInvoiceLineWeightToDraft(line);

    if (!this.isInvoiceLineMatched(line)) {
      const stockName = line.stockName?.trim() || '';
      const stockCode = line.stockCode?.trim() || '';
      this.draft.stockCode = '';
      this.draft.stockBarcode = '';
      if (stockName) this.draft.stockName = stockName;
      this.stockQuery = this.joinLabel(stockCode, stockName);
      this.calculation.set(null);
      this.touchDraft();
      this.scheduleBarcodeRender();
      this.setFeedback(
        'info',
        'Stok eşleştirme gerekli',
        line.warnings?.[0] || 'Bu fatura kalemi için MNV stok seçin.'
      );
      this.activeTab.set('form');
      return;
    }

    const stockCode = line.matchedStockCode?.trim() || '';
    const stockName = line.matchedStockName?.trim() || line.stockName?.trim() || '';
    const stockBarcode = line.matchedBarcode?.trim() || '';
    if (stockCode) this.draft.stockCode = stockCode;
    if (stockName) this.draft.stockName = stockName;
    if (stockBarcode) this.draft.stockBarcode = stockBarcode;

    this.stockQuery = this.joinLabel(stockCode, stockName);
    this.labelCopyCount = Math.max(1, Math.trunc(this.toSafeNumber(this.draft.caseCount) || 1));
    this.touchDraft();
    this.scheduleBarcodeRender();
    this.scheduleCalculation();
    this.activeTab.set('form');
  }

  protected startNewRecord(): void {
    this.selectedRecord.set(null);
    this.draft = createEmptyDraft();
    this.draft.receivedBy = this.resolveDefaultReceivedBy();
    this.touchDraft();
    this.supplierQuery = '';
    this.stockQuery = '';
    this.supplierResults.set([]);
    this.stockResults.set([]);
    this.calculation.set(null);
    this.labelPreview.set(null);
    this.labelCopyCount = 1;
    const invoice = this.selectedIncomingInvoice();
    if (invoice) {
      this.applyInvoiceToDraft(invoice);
    }
    this.feedback.set(null);
    this.activeTab.set('form');
    this.scheduleBarcodeRender();
  }

  protected startManualRecord(): void {
    this.selectedIncomingInvoice.set(null);
    this.selectedInvoiceDetail.set(null);
    this.selectedInvoiceLine.set(null);
    this.startNewRecord();
    this.setFeedback(
      'info',
      'Manuel kabul',
      'Fatura bulunamadığı durumlarda manuel kabul taslağı açıldı.'
    );
  }

  protected selectRecord(record: EtiketBasimAcceptanceRecordDto): void {
    this.selectedRecord.set(record);
    this.fillDraftFromRecord(record);
    this.calculation.set({
      caseTotalTare: record.caseTotalTare,
      netReceivedWeight: record.netReceivedWeight,
      averageCaseWeight: record.averageCaseWeight,
      labelBarcodeRaw: record.labelBarcodeRaw,
      labelBarcode: record.labelBarcode,
      barcodeSymbology: record.barcodeSymbology
    });
    this.labelPreview.set(null);
    this.labelCopyCount = Math.max(1, Math.trunc(this.toSafeNumber(record.caseCount) || 1));
    this.activeTab.set('form');
    this.scheduleBarcodeRender();
  }

  protected searchSuppliers(): void {
    const query = this.supplierQuery.trim();

    if (query.length < 2) {
      this.supplierResults.set([]);
      this.supplierSearchMessage.set('En az 2 karakter girin.');
      return;
    }

    this.isSupplierSearching.set(true);
    this.supplierSearchMessage.set(null);

    this.kasaIslemleriService
      .searchEtiketBasimSuppliers({ query, take: 20 })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSupplierSearching.set(false))
      )
      .subscribe({
        next: (items: EtiketBasimSupplierDto[]) => {
          this.supplierResults.set(items ?? []);
          this.supplierSearchMessage.set(items?.length ? null : 'Tedarikçi bulunamadı.');
        },
        error: (error: unknown) => {
          this.supplierResults.set([]);
          this.supplierSearchMessage.set(
            getErrorMessage(error, 'Tedarikçi araması yapılamadı.')
          );
        }
      });
  }

  protected selectSupplier(supplier: EtiketBasimSupplierDto): void {
    const supplierCode = this.getSupplierCode(supplier);
    const supplierName = this.getSupplierName(supplier);

    this.draft.supplierCode = supplierCode;
    this.draft.supplierName = supplierName;
    this.supplierQuery = this.joinLabel(supplierCode, supplierName);
    this.supplierResults.set([]);
    this.supplierSearchMessage.set(null);
    this.touchDraft();
    this.loadIncomingInvoices();
  }

  protected searchStocks(): void {
    const query = this.stockQuery.trim();

    if (query.length < 2) {
      this.stockResults.set([]);
      this.stockSearchMessage.set('En az 2 karakter girin.');
      return;
    }

    this.isStockSearching.set(true);
    this.stockSearchMessage.set(null);

    this.kasaIslemleriService
      .searchEtiketBasimStocks({
        query,
        prefix: this.stockPrefix.trim() || DEFAULT_STOCK_PREFIX,
        take: 20
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isStockSearching.set(false))
      )
      .subscribe({
        next: (items: EtiketBasimStockDto[]) => {
          this.stockResults.set(items ?? []);
          this.stockSearchMessage.set(items?.length ? null : 'Stok bulunamadı.');
        },
        error: (error: unknown) => {
          this.stockResults.set([]);
          this.stockSearchMessage.set(getErrorMessage(error, 'Stok araması yapılamadı.'));
        }
      });
  }

  protected selectStock(stock: EtiketBasimStockDto): void {
    const stockCode = this.getStockCode(stock);
    const stockName = this.getStockName(stock);
    const stockBarcode = this.getStockBarcode(stock);

    this.draft.stockCode = stockCode;
    this.draft.stockName = stockName;
    this.draft.stockBarcode = stockBarcode;
    this.stockQuery = this.joinLabel(stockCode, stockName);
    this.stockResults.set([]);
    this.stockSearchMessage.set(null);
    this.touchDraft();
    this.scheduleBarcodeRender();
    this.scheduleCalculation();
  }

  protected applyCaseTarePreset(tare: number): void {
    this.onDraftNumberChange('caseTare', tare);
  }

  protected syncCopyCountFromCases(): void {
    this.setLabelCopyCount(this.draft.caseCount || 1);
  }

  protected onDraftNumberChange(key: DraftNumberKey, value: string | number | null): void {
    this.draft[key] = this.toNullableNumber(value);
    this.calculation.set(null);
    this.labelPreview.set(null);
    this.touchDraft();
    this.scheduleBarcodeRender();
    this.scheduleCalculation();
  }

  protected onDraftTextChange(): void {
    if (this.draft.receivedBy.trim()) {
      this.lastReceivedBy = this.draft.receivedBy.trim();
    }
    this.labelPreview.set(null);
    this.touchDraft();
    this.scheduleBarcodeRender();
  }

  protected calculateDraft(silent = false): void {
    this.clearCalculationTimer();

    const request = this.buildCalculationRequest();

    if (!request) {
      this.calculation.set(null);

      if (!silent) {
        this.setFeedback('error', 'Eksik bilgi', 'Brüt kilo ve kasa darası girilmeden hesaplama yapılamaz.');
      }

      return;
    }

    const requestId = ++this.calculationRequestId;
    this.isCalculating.set(true);

    this.kasaIslemleriService
      .calculateEtiketBasimAcceptanceRecord(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.calculationRequestId) {
            this.isCalculating.set(false);
          }
        })
      )
      .subscribe({
        next: (calculation: EtiketBasimCalculationDto) => {
          if (requestId !== this.calculationRequestId) {
            return;
          }

          this.calculation.set(calculation);
          this.scheduleBarcodeRender();
        },
        error: (error: unknown) => {
          if (requestId !== this.calculationRequestId) {
            return;
          }

          this.calculation.set(null);

          if (!silent) {
            this.setFeedback(
              'error',
              'Hesaplama başarısız',
              getErrorMessage(error, 'Kilo hesaplaması yapılamadı.')
            );
          }
        }
      });
  }

  protected saveDraft(printAfterSave = false): void {
    const request = this.buildSaveRequest();

    if (!request) {
      this.setFeedback(
        'error',
        'Eksik bilgi',
        this.saveBlockReason() || 'Kaydetmek için zorunlu alanları doldurun.'
      );
      return;
    }

    const selected = this.selectedRecord();

    if (selected?.microTransferred) {
      this.setFeedback('error', 'Aktarılmış kayıt', 'Mikro\'ya aktarılmış kayıt güncellenemez.');
      return;
    }

    if (selected ? !this.canUpdate() : !this.canCreate()) {
      this.setFeedback('error', 'Yetki yok', 'Bu işlem için yetkiniz bulunmuyor.');
      return;
    }

    this.lastReceivedBy = request.receivedBy;
    this.isSaving.set(true);

    const request$ = selected
      ? this.kasaIslemleriService.updateEtiketBasimAcceptanceRecord(selected.id, request)
      : this.kasaIslemleriService.createEtiketBasimAcceptanceRecord(request);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSaving.set(false))
      )
      .subscribe({
        next: (record: EtiketBasimAcceptanceRecordDto) => {
          this.upsertRecord(record);
          this.selectedRecord.set(record);
          this.fillDraftFromRecord(record);
          this.calculation.set({
            caseTotalTare: record.caseTotalTare,
            netReceivedWeight: record.netReceivedWeight,
            averageCaseWeight: record.averageCaseWeight,
            labelBarcodeRaw: record.labelBarcodeRaw,
            labelBarcode: record.labelBarcode,
            barcodeSymbology: record.barcodeSymbology
          });
          this.labelPreview.set(null);
          this.labelCopyCount = Math.max(1, Math.trunc(this.toSafeNumber(record.caseCount) || 1));
          this.scheduleBarcodeRender();
          this.setFeedback(
            'success',
            selected ? 'Kayıt güncellendi' : 'Kayıt oluşturuldu',
            `${record.seriesAndNumber || record.id} hazır.`
          );
          if (printAfterSave) {
            this.printRecordLabel(record);
          }
        },
        error: (error: unknown) => {
          this.setFeedback(
            'error',
            'Kayıt başarısız',
            getErrorMessage(error, 'Kabul etiketi kaydedilemedi.')
          );
        }
      });
  }

  protected async transferCurrentRecordToMicro(): Promise<void> {
    const blockReason = this.microTransferBlockReason();

    if (blockReason) {
      this.setFeedback('error', 'Mikro aktarımı hazır değil', blockReason);
      return;
    }

    const request = this.buildMicroTransferRequest();
    const record = this.selectedRecord();

    if (!request || !record) {
      this.setFeedback('error', 'Mikro aktarımı hazır değil', 'Aktarım isteği hazırlanamadı.');
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Mikro alış faturası oluşturulsun mu?',
      message: `${request.invoiceDocumentId || record.seriesAndNumber || record.id} faturası ${request.lines.length} kabul satırıyla tek Mikro evrakına aktarılacak. Bu işlem stok ve cari hareketi birlikte oluşturur.`,
      confirmText: 'Aktar',
      tone: 'warning'
    });

    if (!confirmed) {
      return;
    }

    this.isTransferring.set(true);

    this.kasaIslemleriService
      .createManavMalKabulVeEtiketMicroGoodsReceipt(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isTransferring.set(false))
      )
      .subscribe({
        next: (result: ManavMalKabulVeEtiketCreateMicroGoodsReceiptResultDto) => {
          this.setFeedback(
            'success',
            'Mikro aktarim tamamlandi',
            `${result.documentSeries || request.documentSeries || ''}${result.documentOrderNo || ''} evrağı oluşturuldu.`
          );
          this.loadRecords();
          this.loadReport('comparison');
        },
        error: (error: unknown) => {
          this.setFeedback(
            'error',
            'Mikro aktarımı başarısız',
            getErrorMessage(error, 'Mikro mal kabul evrağı oluşturulamadı.')
          );
          this.loadReport('comparison');
        }
      });
  }

  protected async deleteRecord(record?: EtiketBasimAcceptanceRecordDto | null): Promise<void> {
    const targetRecord = record ?? this.selectedRecord();

    if (!targetRecord) {
      return;
    }

    if (targetRecord.microTransferred) {
      this.setFeedback('error', 'Aktarılmış kayıt', 'Mikro\'ya aktarılmış kayıt silinemez.');
      return;
    }

    if (!this.canDelete()) {
      this.setFeedback('error', 'Yetki yok', 'Silme yetkiniz bulunmuyor.');
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Etiket kaydi silinsin mi?',
      message: `${targetRecord.seriesAndNumber || targetRecord.id} kaydi silinecek.`,
      confirmText: 'Sil',
      tone: 'danger'
    });

    if (!confirmed) {
      return;
    }

    this.isDeleting.set(true);

    this.kasaIslemleriService
      .deleteEtiketBasimAcceptanceRecord(targetRecord.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isDeleting.set(false))
      )
      .subscribe({
        next: () => {
          this.records.set(this.records().filter((item) => item.id !== targetRecord.id));

          if (this.selectedRecord()?.id === targetRecord.id) {
            this.startNewRecord();
          }

          this.setFeedback(
            'success',
            'Kayıt silindi',
            `${targetRecord.seriesAndNumber || targetRecord.id} kaldirildi.`
          );
        },
        error: (error: unknown) => {
          this.setFeedback(
            'error',
            'Silme başarısız',
            getErrorMessage(error, 'Kabul etiketi silinemedi.')
          );
        }
      });
  }

  protected previewDraftLabel(): void {
    const selected = this.selectedRecord();

    if (selected && this.canDetail()) {
      this.loadLabelForRecord(selected);
      return;
    }

    const request = this.buildSaveRequest();

    if (!request) {
      this.setFeedback('error', 'Eksik bilgi', 'Etiket önizlemesi için zorunlu alanları doldurun.');
      return;
    }

    this.isLabelLoading.set(true);

    this.kasaIslemleriService
      .previewEtiketBasimLabel(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLabelLoading.set(false))
      )
      .subscribe({
        next: (label: EtiketBasimLabelDto) => this.applyLabelPreview(label),
        error: (error: unknown) => {
          this.printAfterLabelPreview = false;
          this.setFeedback(
            'error',
            'Önizleme alınamadı',
            getErrorMessage(error, 'Etiket verisi hazırlanamadı.')
          );
        }
      });
  }

  protected printCurrentLabel(): void {
    this.printAfterLabelPreview = true;
    this.previewDraftLabel();
  }

  protected printRecordLabel(record: EtiketBasimAcceptanceRecordDto): void {
    this.printAfterLabelPreview = true;
    this.loadLabelForRecord(record);
  }

  protected loadLabelForRecord(record: EtiketBasimAcceptanceRecordDto): void {
    if (!this.canDetail()) {
      this.setFeedback('error', 'Yetki yok', 'Etiket verisini görmek için detay yetkisi gerekli.');
      return;
    }

    this.selectedRecord.set(record);
    this.isLabelLoading.set(true);

    this.kasaIslemleriService
      .getEtiketBasimLabel(record.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLabelLoading.set(false))
      )
      .subscribe({
        next: (label: EtiketBasimLabelDto) => this.applyLabelPreview(label),
        error: (error: unknown) => {
          this.printAfterLabelPreview = false;
          this.setFeedback(
            'error',
            'Etiket alınamadı',
            getErrorMessage(error, 'Kayıtlı etiket verisine ulaşılamadı.')
          );
        }
      });
  }

  protected setLabelPrintMode(mode: EtiketBasimPrintMode): void {
    this.labelPrintMode = mode;
    saveEtiketBasimPrintMode(mode);
  }

  protected async printLabel(): Promise<void> {
    const label = this.labelPreview();

    if (!label || this.isPrinting()) {
      return;
    }

    this.isPrinting.set(true);
    this.scheduleBarcodeRender();

    const previousTitle = document.title;
    const printRootEl = this.printRoot?.nativeElement;
    const started = await this.inPlacePrintService.print({
      styleId: 'etiket-basim-print-shell',
      styles: buildEtiketBasimPrintStyles(this.labelPrintMode),
      ...(printRootEl
        ? { mount: { element: printRootEl, documentClassName: 'etiket-basim-printing' } }
        : {}),
      beforePrint: () => {
        document.title = '';
        this.renderAllBarcodes();
      },
      afterPrint: () => {
        document.title = previousTitle;
        this.isPrinting.set(false);
      }
    });

    if (!started) {
      document.title = previousTitle;
      this.isPrinting.set(false);
      this.setFeedback(
        'error',
        'Etiket yazdırılamadı',
        'Baskı penceresi açılamadı. Yazıcı ve tarayıcı yazdırma ayarlarını kontrol edip tekrar deneyin.'
      );
    }
  }

  protected loadReport(tab: EtiketBasimReportTab = this.activeReportTab()): void {
    const date = this.selectedDate().trim();

    if (!date) {
      this.setFeedback('error', 'Tarih gerekli', 'Rapor için tarih seçin.');
      return;
    }

    this.activeReportTab.set(tab);
    const requestId = ++this.reportRequestId;
    this.isReportLoading.set(true);

    if (tab === 'received') {
      this.kasaIslemleriService
        .getEtiketBasimReceivedProductsReport(date)
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          finalize(() => {
            if (requestId === this.reportRequestId) this.isReportLoading.set(false);
          })
        )
        .subscribe({
          next: (rows: EtiketBasimReceivedProductReportDto[]) => {
            if (requestId !== this.reportRequestId) return;
            this.receivedReportRows.set(rows ?? []);

            if (!rows?.length) {
              this.setFeedback('info', 'Rapor boş', 'Seçilen gün için gelen ürün raporu bulunamadı.');
            }
          },
          error: (error: unknown) => {
            if (requestId !== this.reportRequestId) return;
            this.receivedReportRows.set([]);
            this.setFeedback(
              'error',
              'Rapor alınamadı',
              getErrorMessage(error, 'Gelen ürün raporu yüklenemedi.')
            );
          }
      });
      return;
    }

    if (tab === 'comparison') {
      this.kasaIslemleriService
        .getManavMalKabulVeEtiketGoodsReceiptComparison({ date })
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          finalize(() => {
            if (requestId === this.reportRequestId) this.isReportLoading.set(false);
          })
        )
        .subscribe({
          next: (rows: ManavMalKabulVeEtiketGoodsReceiptComparisonItemDto[]) => {
            if (requestId !== this.reportRequestId) return;
            this.comparisonReportRows.set(rows ?? []);

            if (!rows?.length) {
              this.setFeedback('info', 'Rapor boş', 'Seçilen gün için Mikro karşılaştırma kaydı bulunamadı.');
            }
          },
          error: (error: unknown) => {
            if (requestId !== this.reportRequestId) return;
            this.comparisonReportRows.set([]);
            this.setFeedback(
              'error',
              'Rapor alınamadı',
              getErrorMessage(error, 'Mikro karşılaştırma raporu yüklenemedi.')
            );
          }
        });
      return;
    }

    const warehouseNo = this.resolveReportWarehouseNo();

    if (!warehouseNo) {
      this.isReportLoading.set(false);
      this.setFeedback('error', 'Depo gerekli', 'Depo stok raporu için depo no gerekli.');
      return;
    }

    this.kasaIslemleriService
      .getEtiketBasimDepotStockReport({ date, warehouseNo })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.reportRequestId) this.isReportLoading.set(false);
        })
      )
      .subscribe({
        next: (rows: EtiketBasimDepotStockReportDto[]) => {
          if (requestId !== this.reportRequestId) return;
          this.depotReportRows.set(rows ?? []);

          if (!rows?.length) {
            this.setFeedback('info', 'Rapor boş', 'Seçilen depo ve gün için stok raporu bulunamadı.');
          }
        },
        error: (error: unknown) => {
          if (requestId !== this.reportRequestId) return;
          this.depotReportRows.set([]);
          this.setFeedback(
            'error',
            'Rapor alınamadı',
            getErrorMessage(error, 'Depo stok raporu yüklenemedi.')
          );
        }
      });
  }

  protected setSort(key: RecordSortKey): void {
    if (this.sortKey() === key) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
      return;
    }

    this.sortKey.set(key);
    this.sortDirection.set('asc');
  }

  protected visibleRecords(): EtiketBasimAcceptanceRecordDto[] {
    const term = this.normalizeSearch(this.recordSearch());
    const statusFilter = this.recordStatusFilter();
    const statusFiltered =
      statusFilter === 'waiting'
        ? this.records().filter((record) => !record.microTransferred)
        : statusFilter === 'transferred'
          ? this.records().filter((record) => !!record.microTransferred)
          : this.records();
    const rows = term
      ? statusFiltered.filter((record) =>
          [
            record.supplierCode,
            record.supplierName,
            record.seriesAndNumber,
            record.stockCode,
            record.stockName,
            record.stockBarcode,
            record.status,
            record.caseType
          ]
            .map((value) => this.normalizeSearch(value))
            .some((value) => value.includes(term))
        )
      : statusFiltered;

    return [...rows].sort((left, right) => this.compareRecords(left, right));
  }

  protected printCopies(): EtiketBasimLabelDto[] {
    const label = this.labelPreview();

    if (!label) {
      return [];
    }

    const copyCount = Math.min(200, Math.max(1, Math.trunc(Number(this.labelCopyCount) || 1)));
    return Array.from({ length: copyCount }, () => label);
  }

  protected setLabelCopyCount(value: string | number | null): void {
    const count = this.toNullableNumber(value);
    this.labelCopyCount = Math.min(200, Math.max(1, Math.trunc(count ?? 1)));
    this.scheduleBarcodeRender();
  }

  protected updateReportWarehouseNo(value: string | number | null): void {
    if (!this.canUseWarehouseScope()) {
      this.reportWarehouseNo = getCurrentWarehouseNo(this.authService.currentUser());
      return;
    }

    this.reportWarehouseNo = this.toNullableNumber(value);
  }

  protected isSelectedRecord(record: EtiketBasimAcceptanceRecordDto): boolean {
    return this.selectedRecord()?.id === record.id;
  }

  protected isSortActive(key: RecordSortKey): boolean {
    return this.sortKey() === key;
  }

  protected sortIcon(key: RecordSortKey): string {
    if (!this.isSortActive(key)) {
      return '';
    }

    return this.sortDirection() === 'asc' ? '^' : 'v';
  }

  protected getStatusClass(record: EtiketBasimAcceptanceRecordDto): string {
    return record.microTransferred ? 'status-transferred' : 'status-waiting';
  }

  protected getComparisonStatusLabel(status: string | null | undefined): string {
    switch ((status ?? '').trim().toLocaleUpperCase('tr-TR')) {
      case 'ESLESTI': return 'Eşleşti';
      case 'YAKIN': return 'Yakın';
      case 'FARKLI': return 'Farklı';
      case 'SADECE_ETIKET': return 'Sadece Etiket';
      case 'SADECE_MIKRO': return 'Sadece Mikro';
      default: return status?.trim() || '-';
    }
  }

  protected getComparisonStatusClass(status: string | null | undefined): string {
    switch ((status ?? '').trim().toLocaleUpperCase('tr-TR')) {
      case 'ESLESTI': return 'status-transferred';
      case 'YAKIN': return 'status-waiting';
      default: return 'status-blocked';
    }
  }

  protected getIncomingInvoiceStatusLabel(
    invoice: ManavMalKabulVeEtiketIncomingInvoiceDto
  ): string {
    if (invoice.isProcessed) return 'İşlendi';
    if (this.canStartInvoiceAcceptance(invoice)) return 'Hazır';
    return invoice.status?.trim() || invoice.message?.trim() || 'Kontrol';
  }

  protected getIncomingInvoiceStatusClass(
    invoice: ManavMalKabulVeEtiketIncomingInvoiceDto
  ): string {
    if (invoice.isProcessed) {
      return 'status-transferred';
    }

    return this.canStartInvoiceAcceptance(invoice) ? 'status-waiting' : 'status-blocked';
  }

  protected canStartInvoiceAcceptance(
    invoice: ManavMalKabulVeEtiketIncomingInvoiceDto | null | undefined
  ): boolean {
    return !!invoice && invoice.canStartAcceptance !== false && !invoice.isArchived;
  }

  protected isSelectedIncomingInvoice(invoice: ManavMalKabulVeEtiketIncomingInvoiceDto): boolean {
    return this.getIncomingInvoiceKey(invoice) === this.getIncomingInvoiceKey(this.selectedIncomingInvoice());
  }

  protected getIncomingInvoiceTitle(invoice: ManavMalKabulVeEtiketIncomingInvoiceDto): string {
    return invoice.supplierTitle?.trim() || invoice.matchedSupplierName?.trim() || '-';
  }

  protected getIncomingInvoiceDocument(invoice: ManavMalKabulVeEtiketIncomingInvoiceDto): string {
    return (
      invoice.invoiceId?.trim() ||
      invoice.documentId?.trim() ||
      invoice.despatchId?.trim() ||
      '-'
    );
  }

  protected getIncomingInvoiceDate(invoice: ManavMalKabulVeEtiketIncomingInvoiceDto): string | null {
    return invoice.invoiceDate || invoice.createDate || null;
  }

  protected getSelectedInvoiceSubtitle(invoice: ManavMalKabulVeEtiketIncomingInvoiceDto): string {
    const parts = [
      this.getIncomingInvoiceDocument(invoice),
      invoice.supplierTaxNo?.trim(),
      invoice.invoiceType?.trim(),
      invoice.status?.trim()
    ].filter((value): value is string => !!value);

    return parts.join(' / ') || 'Fatura bilgisi';
  }

  protected getInvoiceDetailTitle(detail: ManavMalKabulVeEtiketInvoiceDetailDto): string {
    return detail.supplierTitle?.trim() || detail.matchedSupplierName?.trim() || '-';
  }

  protected getInvoiceDetailDocument(detail: ManavMalKabulVeEtiketInvoiceDetailDto): string {
    return detail.documentId?.trim() || detail.invoiceId?.trim() || detail.invoiceLookupId?.trim() || '-';
  }

  protected getInvoiceDetailWeightSummary(detail: ManavMalKabulVeEtiketInvoiceDetailDto): string {
    const parts = [
      this.formatCountPart(detail.totalCaseCount, 'kap'),
      this.formatWeightPart(detail.totalGrossWithTareQuantity, 'kg darali'),
      this.formatWeightPart(detail.totalTareQuantity, 'kg dara'),
      this.formatWeightPart(detail.totalNetQuantity, 'kg net')
    ].filter((value): value is string => !!value);

    return parts.join(' / ');
  }

  protected getInvoiceLineWeightSummary(line: ManavMalKabulVeEtiketInvoiceLineDto): string {
    const parts = [
      this.formatCountPart(line.caseCount, 'kap'),
      this.formatWeightPart(line.grossWithTareQuantity, 'kg darali'),
      this.formatWeightPart(line.tareQuantity, 'kg dara'),
      this.formatWeightPart(line.netQuantity, 'kg net')
    ].filter((value): value is string => !!value);

    if (parts.length) {
      return parts.join(' / ');
    }

    return line.note?.trim() || '';
  }

  protected isInvoiceLineMatched(line: ManavMalKabulVeEtiketInvoiceLineDto): boolean {
    return !!line.matchedStockCode?.trim() && line.canCreateAcceptance !== false;
  }

  protected isInvoiceLineReady(line: ManavMalKabulVeEtiketInvoiceLineDto): boolean {
    if (this.isInvoiceLineMatched(line)) {
      return true;
    }

    return this.isSelectedInvoiceLine(line) && !!this.draft.stockCode.trim();
  }

  protected getInvoiceLineRecordState(
    line: ManavMalKabulVeEtiketInvoiceLineDto
  ): 'transferred' | 'accepted' | null {
    const stockCode = this.getInvoiceLineMicroStockCode(line).trim();
    const detail = this.selectedInvoiceDetail();
    const docNo = detail ? this.getInvoiceDetailDocument(detail) : this.draft.documentNo.trim();
    if (!stockCode || !docNo || docNo === '-') return null;
    const matched = this.records().filter(
      (r) =>
        r.stockCode?.trim() === stockCode &&
        (r.documentNo?.trim() === docNo || r.seriesAndNumber?.includes(docNo))
    );
    if (!matched.length) return null;
    return matched.some((r) => r.microTransferred) ? 'transferred' : 'accepted';
  }

  protected getInvoiceLineStatusLabel(line: ManavMalKabulVeEtiketInvoiceLineDto): string {
    const state = this.getInvoiceLineRecordState(line);
    if (state === 'transferred') return 'Mikro\'da';
    if (state === 'accepted') return 'Kabul edildi';
    if (this.isInvoiceLineMatched(line)) return 'Hazır';
    if (this.isInvoiceLineReady(line)) return 'Stok seçildi';
    return line.warnings?.[0] || 'Stok eşleştir';
  }

  protected getInvoiceLineMicroStockName(line: ManavMalKabulVeEtiketInvoiceLineDto): string {
    if (line.matchedStockName?.trim()) {
      return line.matchedStockName.trim();
    }

    return this.isSelectedInvoiceLine(line) ? this.draft.stockName.trim() : '';
  }

  protected getInvoiceLineMicroStockCode(line: ManavMalKabulVeEtiketInvoiceLineDto): string {
    if (line.matchedStockCode?.trim()) {
      return line.matchedStockCode.trim();
    }

    return this.isSelectedInvoiceLine(line) ? this.draft.stockCode.trim() : '';
  }

  protected getInvoiceLineMicroBarcode(line: ManavMalKabulVeEtiketInvoiceLineDto): string {
    if (line.matchedBarcode?.trim()) {
      return line.matchedBarcode.trim();
    }

    return this.isSelectedInvoiceLine(line) ? this.draft.stockBarcode.trim() : '';
  }

  protected isSelectedInvoiceLine(line: ManavMalKabulVeEtiketInvoiceLineDto): boolean {
    const selected = this.selectedInvoiceLine();
    return !!selected && selected.lineNo === line.lineNo && selected.lineId === line.lineId;
  }

  protected trackByRecord = (_index: number, record: EtiketBasimAcceptanceRecordDto): number =>
    record.id;

  protected trackBySupplier = (index: number, supplier: EtiketBasimSupplierDto): string =>
    this.getSupplierCode(supplier) || `${index}`;

  protected trackByStock = (index: number, stock: EtiketBasimStockDto): string =>
    this.getStockCode(stock) || `${index}`;

  protected trackByIncomingInvoice = (
    index: number,
    invoice: ManavMalKabulVeEtiketIncomingInvoiceDto
  ): string => this.getIncomingInvoiceKey(invoice) || `${index}`;

  protected trackByInvoiceLine = (
    index: number,
    line: ManavMalKabulVeEtiketInvoiceLineDto
  ): string => `${line.lineNo || index}-${line.lineId || line.stockCode || line.stockName || index}`;

  protected trackByPrintCopy = (index: number): number => index;

  private buildCalculationRequest() {
    const grossWeight = this.draft.grossWeight;
    const caseTare = this.draft.caseTare;

    if (grossWeight === null || grossWeight <= 0 || caseTare === null || caseTare < 0) {
      return null;
    }

    return {
      grossWeight,
      caseTare,
      caseCount: this.draft.caseCount && this.draft.caseCount > 0 ? this.draft.caseCount : null,
      palletTare:
        this.draft.palletTare !== null && this.draft.palletTare >= 0
          ? this.draft.palletTare
          : null,
      stockBarcode: this.draft.stockBarcode.trim() || null
    };
  }

  private buildSaveRequest(): SaveEtiketBasimAcceptanceRecordHttpRequest | null {
    const supplierCode = this.draft.supplierCode.trim();
    const supplierName = this.draft.supplierName.trim();
    const documentNo = this.draft.documentNo.trim();
    const stockCode = this.draft.stockCode.trim();
    const stockName = this.draft.stockName.trim();
    const stockBarcode = this.draft.stockBarcode.trim();
    const receivedBy = this.draft.receivedBy.trim();
    const caseType = this.draft.caseType;
    const grossWeight = this.draft.grossWeight;
    const caseTare = this.draft.caseTare;

    if (
      !supplierCode ||
      !supplierName ||
      !stockCode ||
      !stockName ||
      !stockBarcode ||
      !receivedBy ||
      !caseType
    ) {
      return null;
    }

    if (grossWeight === null || grossWeight <= 0 || caseTare === null || caseTare < 0) {
      return null;
    }

    return {
      supplierCode,
      supplierName,
      documentSeries: this.draft.documentSeries.trim() || null,
      documentNo: documentNo || null,
      stockCode,
      stockName,
      stockBarcode,
      grossWeight,
      caseTare,
      caseCount:
        this.draft.caseCount !== null && this.draft.caseCount > 0
          ? Math.trunc(this.draft.caseCount)
          : null,
      palletTare:
        this.draft.palletTare !== null && this.draft.palletTare >= 0
          ? this.draft.palletTare
          : null,
      receivedBy,
      caseType
    };
  }

  private buildMicroTransferRequest(): ManavMalKabulVeEtiketCreateMicroGoodsReceiptHttpRequest | null {
    const record = this.selectedRecord();
    const line = this.selectedInvoiceLine();
    const detail = this.selectedInvoiceDetail();
    const supplierCode = (detail?.matchedSupplierCode || this.draft.supplierCode).trim();
    if (!record || !line || !detail || !supplierCode) {
      return null;
    }

    const lines = this.buildMicroTransferLines(detail, record, line);
    if (!lines.length) {
      return null;
    }

    const issueDate = detail?.issueDate?.slice(0, 10);
    const date = issueDate || this.selectedDate().trim() || this.getToday();
    const documentNo = this.getInvoiceDetailDocument(detail);

    return {
      date,
      supplierCode,
      documentSeries: detail.suggestedDocumentSeries?.trim() || null,
      documentOrderNo: detail.suggestedDocumentOrderNo ?? null,
      documentNo: documentNo === '-' ? this.draft.documentNo.trim() || null : documentNo,
      invoiceUuid: detail.invoiceId?.trim() || null,
      invoiceDocumentId: detail.documentId?.trim() || null,
      mikroUserNo: null,
      description: `Manav mal kabul ${detail.documentId || record.seriesAndNumber || record.id}`,
      markAcceptanceRecordsTransferred: true,
      lines
    };
  }

  private buildMicroTransferLines(
    detail: ManavMalKabulVeEtiketInvoiceDetailDto,
    selectedRecord: EtiketBasimAcceptanceRecordDto,
    selectedLine: ManavMalKabulVeEtiketInvoiceLineDto
  ): ManavMalKabulVeEtiketCreateMicroGoodsReceiptHttpRequest['lines'] {
    const documentNo = this.getInvoiceDetailDocument(detail).trim();
    const supplierCode = (detail.matchedSupplierCode || this.draft.supplierCode).trim();
    const normalizedDocumentNo = documentNo.toUpperCase();
    const normalizedSupplierCode = supplierCode.toUpperCase();
    const invoiceLines = detail.lines ?? [];
    const records = this.records().filter((record) =>
      !record.microTransferred &&
      record.supplierCode?.trim().toUpperCase() === normalizedSupplierCode &&
      record.documentNo?.trim().toUpperCase() === normalizedDocumentNo
    );

    if (!records.some((record) => record.id === selectedRecord.id)) {
      records.push(selectedRecord);
    }

    return records.flatMap((record) => {
      const recordStockCode = record.stockCode?.trim() || '';
      const matchingLine = record.id === selectedRecord.id
        ? selectedLine
        : invoiceLines.find(
            (invoiceLine) => this.getInvoiceLineMicroStockCode(invoiceLine).trim() === recordStockCode
          );
      const stockCode = (matchingLine?.matchedStockCode || recordStockCode).trim();
      const quantity = this.resolveTransferQuantity(record);
      const unitPrice = this.toSafeNumber(matchingLine?.unitPrice);
      const taxPointer = matchingLine?.taxPointer ?? null;
      const taxRatePercent = matchingLine?.taxRatePercent ?? null;

      if (!matchingLine || !stockCode || quantity <= 0 || unitPrice <= 0 ||
          (taxPointer === null && taxRatePercent === null)) {
        return [];
      }

      return [{
        acceptanceRecordId: record.id,
        stockCode,
        quantity,
        unitPrice,
        unitPointer: 1,
        taxPointer,
        taxRatePercent,
        taxAmount: null,
        description: matchingLine.stockName?.trim() || record.stockName?.trim() || null
      }];
    });
  }

  private isDraftValid(): boolean {
    return !!this.buildSaveRequest();
  }

  private resolveTransferQuantity(record: EtiketBasimAcceptanceRecordDto): number {
    return this.toSafeNumber(record.netReceivedWeight) || this.toSafeNumber(this.calculation()?.netReceivedWeight);
  }

  private applyInvoiceLineWeightToDraft(line: ManavMalKabulVeEtiketInvoiceLineDto): void {
    const caseCount = this.toSafeNumber(line.caseCount);
    const grossWithTare = this.toSafeNumber(line.grossWithTareQuantity);
    const totalTare = this.toSafeNumber(line.tareQuantity);

    if (caseCount > 0) {
      this.draft.caseCount = Math.trunc(caseCount);
    }

    if (grossWithTare > 0) {
      this.draft.grossWeight = grossWithTare;
    }

    if (caseCount > 0 && totalTare >= 0) {
      this.draft.caseTare = this.roundNumber(totalTare / caseCount, 3);
      this.draft.palletTare = 0;
    }
  }

  private fillDraftFromRecord(record: EtiketBasimAcceptanceRecordDto): void {
    this.draft = {
      supplierCode: record.supplierCode || '',
      supplierName: record.supplierName || '',
      documentSeries: record.documentSeries || '',
      documentNo: record.documentNo || '',
      stockCode: record.stockCode || '',
      stockName: record.stockName || '',
      stockBarcode: record.stockBarcode || '',
      grossWeight: this.toNullableNumber(record.grossWeight),
      caseTare: this.toNullableNumber(record.caseTare),
      caseCount: this.toNullableNumber(record.caseCount),
      palletTare: this.toNullableNumber(record.palletTare),
      receivedBy: record.receivedBy || '',
      caseType: this.normalizeCaseType(record.caseType)
    };
    this.supplierQuery = this.joinLabel(record.supplierCode, record.supplierName);
    this.stockQuery = this.joinLabel(record.stockCode, record.stockName);
    this.touchDraft();
  }

  private applyInvoiceToDraft(invoice: ManavMalKabulVeEtiketIncomingInvoiceDto): void {
    const supplierCode = invoice.matchedSupplierCode?.trim() || '';
    const supplierName = invoice.matchedSupplierName?.trim() || invoice.supplierTitle?.trim() || '';
    const documentNo = this.getIncomingInvoiceDocument(invoice);

    this.draft.supplierCode = supplierCode;
    this.draft.supplierName = supplierName;
    this.draft.documentNo = documentNo === '-' ? '' : documentNo;
    this.supplierQuery = this.joinLabel(supplierCode, supplierName);
    this.touchDraft();
  }

  private applyInvoiceDetail(detail: ManavMalKabulVeEtiketInvoiceDetailDto): void {
    this.selectedInvoiceDetail.set(detail);
    this.applyInvoiceDetailToDraft(detail);

    const firstReadyLine = (detail.lines ?? []).find((line) => this.isInvoiceLineMatched(line));
    if (firstReadyLine) {
      this.selectInvoiceLine(firstReadyLine);
    }

    if (detail.warnings?.length) {
      this.setFeedback('info', 'Fatura detayı yüklendi', detail.warnings.join(' '));
      return;
    }

    this.feedback.set(null);
  }

  private applyInvoiceDetailToDraft(detail: ManavMalKabulVeEtiketInvoiceDetailDto): void {
    const supplierCode = detail.matchedSupplierCode?.trim() || this.draft.supplierCode.trim();
    const supplierName = detail.matchedSupplierName?.trim() || detail.supplierTitle?.trim() || this.draft.supplierName.trim();
    const documentNo = this.getInvoiceDetailDocument(detail);
    const issueDate = detail.issueDate?.slice(0, 10);

    this.draft.supplierCode = supplierCode;
    this.draft.supplierName = supplierName;
    this.draft.documentNo = documentNo === '-' ? this.draft.documentNo : documentNo;
    this.supplierQuery = this.joinLabel(supplierCode, supplierName);

    if (issueDate) {
      this.selectedDate.set(issueDate);
    }

    this.touchDraft();
  }

  private touchDraft(): void {
    this.draftVersion.update((version) => version + 1);
  }

  private upsertRecord(record: EtiketBasimAcceptanceRecordDto): void {
    const existing = this.records();
    const index = existing.findIndex((item) => item.id === record.id);

    if (index < 0) {
      this.records.set([record, ...existing]);
      return;
    }

    const next = [...existing];
    next[index] = record;
    this.records.set(next);
  }

  private applyLabelPreview(label: EtiketBasimLabelDto): void {
    this.labelPreview.set(label);
    this.labelCopyCount = Math.max(1, Math.trunc(this.toSafeNumber(label.labelCount) || 1));
    this.activeTab.set('form');
    this.scheduleBarcodeRender();

    if (this.printAfterLabelPreview) {
      this.printAfterLabelPreview = false;
      window.setTimeout(() => void this.printLabel(), 120);
    }
  }

  protected scheduleCalculation(): void {
    this.clearCalculationTimer();

    if (!this.buildCalculationRequest()) {
      return;
    }

    this.calculationTimer = window.setTimeout(() => this.calculateDraft(true), 450);
  }

  private clearCalculationTimer(): void {
    if (this.calculationTimer !== undefined) {
      window.clearTimeout(this.calculationTimer);
      this.calculationTimer = undefined;
    }
  }

  private scheduleBarcodeRender(): void {
    this.clearLabelRenderTimer();
    this.labelRenderTimer = window.setTimeout(() => this.renderAllBarcodes(), 0);
  }

  private clearLabelRenderTimer(): void {
    if (this.labelRenderTimer !== undefined) {
      window.clearTimeout(this.labelRenderTimer);
      this.labelRenderTimer = undefined;
    }
  }

  protected formatLabelCaseType(value: string | null | undefined): string {
    return this.normalizeCaseType(value) === 'REHINSIZ' ? 'REHİNSİZ KASA' : 'REHİNLİ KASA';
  }

  protected formatLabelWeight(value: number | null | undefined): string {
    return this.toSafeNumber(value).toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  protected formatLabelDate(value: string | null | undefined): string {
    const raw = (value ?? '').trim();
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? `${match[3]}-${match[2]}-${match[1]}` : raw || '-';
  }

  private renderAllBarcodes(): void {
    const label = this.labelPreview();
    const previewCode =
      label?.labelBarcode ||
      label?.labelBarcodeRaw ||
      this.calculation()?.labelBarcode ||
      this.calculation()?.labelBarcodeRaw ||
      label?.stockBarcode ||
      this.draft.stockBarcode ||
      '';
    const printCode = label?.labelBarcode || label?.labelBarcodeRaw || label?.stockBarcode || '';

    renderBarcodeSvg(this.previewBarcode?.nativeElement ?? null, previewCode, {
      barWidth: 1.4,
      barHeight: 36,
      fontSize: 12,
      marginX: 2,
      marginTop: 1,
      textMargin: 1
    });

    const elements = this.printBarcodeElements?.toArray() ?? [];
    elements.forEach((element) =>
      renderBarcodeSvg(element.nativeElement, printCode, {
        barWidth: 1.55,
        barHeight: 42,
        fontSize: 13,
        marginX: 2,
        marginTop: 1,
        textMargin: 1
      })
    );
  }

  private compareRecords(
    left: EtiketBasimAcceptanceRecordDto,
    right: EtiketBasimAcceptanceRecordDto
  ): number {
    const direction = this.sortDirection() === 'asc' ? 1 : -1;
    const key = this.sortKey();
    let result = 0;

    switch (key) {
      case 'grossWeight':
      case 'netReceivedWeight':
      case 'caseCount':
      case 'averageCaseWeight':
        result = this.toSafeNumber(left[key]) - this.toSafeNumber(right[key]);
        break;
      case 'createdAt':
        result = this.toTimestamp(left.createdAt) - this.toTimestamp(right.createdAt);
        break;
      case 'supplierName':
      case 'seriesAndNumber':
      case 'stockName':
      case 'status':
        result = this.normalizeSearch(left[key]).localeCompare(
          this.normalizeSearch(right[key]),
          'tr-TR'
        );
        break;
      default:
        result = 0;
        break;
    }

    return result * direction;
  }

  private resolveReportWarehouseNo(): number | null {
    return this.canUseWarehouseScope()
      ? this.reportWarehouseNo
      : getCurrentWarehouseNo(this.authService.currentUser());
  }

  private hasPermission(action: PermissionAction): boolean {
    const user = this.authService.currentUser();
    if (!user) return false;
    const permissionCode = `${PERMISSION_PREFIX}.${action}`;
    const permissionKeys = [
      ...this.authService.getTaskPermissionCodes(TASK_ID),
      ...this.authService.getTaskPermissionKeys(TASK_ID)
    ].map((permission) => normalizePermissionCode(permission));
    return (
      currentUserHasPermission(user, permissionCode) ||
      permissionKeys.includes(normalizePermissionCode(permissionCode)) ||
      permissionKeys.includes(normalizePermissionCode(action))
    );
  }

  protected getSupplierCode(s: EtiketBasimSupplierDto): string { return (s.supplierCode ?? s.code ?? '').trim(); }
  protected getSupplierName(s: EtiketBasimSupplierDto): string { return (s.supplierName ?? s.supplierTitle2 ?? s.name ?? s.displayName ?? '').trim(); }
  protected getStockCode(s: EtiketBasimStockDto): string { return (s.stockCode ?? s.code ?? '').trim(); }
  protected getStockName(s: EtiketBasimStockDto): string { return (s.stockName ?? s.name ?? s.displayName ?? '').trim(); }
  protected getStockBarcode(s: EtiketBasimStockDto): string { return (s.stockBarcode ?? s.barcode ?? '').trim(); }

  private getIncomingInvoiceKey(inv: ManavMalKabulVeEtiketIncomingInvoiceDto | null | undefined): string {
    return inv?.documentId?.trim() || inv?.invoiceId?.trim() || inv?.despatchId?.trim() || inv?.orderDocumentId?.trim() || '';
  }

  private getIncomingInvoiceLookupId(inv: ManavMalKabulVeEtiketIncomingInvoiceDto): string {
    return inv.invoiceId?.trim() || inv.documentId?.trim() || inv.despatchId?.trim() || inv.orderDocumentId?.trim() || '';
  }

  private normalizeCaseType(value: string | null | undefined): 'REHINLI' | 'REHINSIZ' {
    const normalized = value?.trim().toLocaleUpperCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/İ/g, 'I').replace(/[^A-Z]/g, '');
    return normalized === 'REHINSIZ' ? 'REHINSIZ' : 'REHINLI';
  }

  private joinLabel(code: string | null | undefined, name: string | null | undefined): string {
    return [code, name].map((value) => value?.trim()).filter(Boolean).join(' - ');
  }

  private toNullableNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  private toSafeNumber(value: unknown): number {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  private roundNumber(value: number, fractionDigits = 2): number {
    const factor = 10 ** fractionDigits;
    return Math.round(value * factor) / factor;
  }

  private formatCountPart(value: unknown, suffix: string): string | null {
    const n = this.toSafeNumber(value);
    return n > 0 ? `${this.formatLocalNumber(n, 0)} ${suffix}` : null;
  }

  private formatWeightPart(value: unknown, suffix: string): string | null {
    const n = this.toSafeNumber(value);
    return n > 0 ? `${this.formatLocalNumber(n, 2)} ${suffix}` : null;
  }

  private formatLocalNumber(value: number, maximumFractionDigits: number): string {
    return value.toLocaleString('tr-TR', { maximumFractionDigits, minimumFractionDigits: 0 });
  }

  private toTimestamp(value: string | null | undefined): number {
    const ts = Date.parse(value ?? '');
    return Number.isFinite(ts) ? ts : 0;
  }

  private normalizeSearch(value: unknown): string { return String(value ?? '').toLocaleLowerCase('tr-TR').trim(); }
  private setFeedback(tone: FeedbackState['tone'], title: string, message: string): void { this.feedback.set({ tone, title, message }); }

  private scrollToSection(section: ElementRef<HTMLElement> | undefined): void {
    section?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private resolveDefaultReceivedBy(): string {
    const user = this.authService.currentUser();
    return this.lastReceivedBy || user?.displayName?.trim() || [user?.ad, user?.soyad].filter(Boolean).join(' ').trim() || user?.username?.trim() || '';
  }

  private getToday(): string { return formatDateOnly(new Date()); }
  private getDateOffset(dayOffset: number): string {
    const date = new Date();
    date.setDate(date.getDate() + dayOffset);
    return formatDateOnly(date);
  }
}
