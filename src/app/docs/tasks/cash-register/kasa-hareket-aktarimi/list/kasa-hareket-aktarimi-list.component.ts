import { CommonModule, DOCUMENT } from '@angular/common';
import { formatDateOnly } from '../../../../../core/api/furpa-merkez-api.utils';
import { Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import type {
  KasaHareketBranchDto,
  KasaHareketCashSummaryComparisonDto,
  KasaHareketCashSummaryComparisonRowDto,
  KasaHareketCashRegisterDto,
  KasaHareketCashSummaryDocumentDto,
  KasaHareketCashSummaryPaymentDto,
  KasaHareketCashierSummaryDto,
  KasaHareketDetailDto,
  KasaHareketImportHttpRequest,
  KasaHareketImportIssueDto,
  KasaHareketImportResultDto,
  KasaHareketMovementPaymentSummaryDto,
  KasaHareketProcedureResultDto,
  KasaHareketReceiptDto,
  KasaHareketReportRowDto,
  KasaHareketReportSummaryDto,
  KasaHareketSalesComparisonDto,
  KasaHareketSalesComparisonRowDto,
  KasaHareketScheduledImportHttpRequest,
  KasaHareketTransferStatusDto,
  KasaHareketVatMismatchReportDto,
  KasaHareketVatMismatchReportHttpRequest,
  KasaHareketDosyaBilgiDto,
  KasaHareketDosyaKopyalaResultDto,
  KasaHareketDosyaIcerikDto,
  KasaHareketKasaZDetayReportDto,
  KasaHareketKasaZDetayRowDto,
  KasaHareketBirlikKartReportDto,
  KasaHareketBirlikKartRowDto,
  KasaHareketFisIptalReportDto,
  KasaHareketFisIptalRowDto,
  KasaHareketFisIptalDetailDto,
  KasaHareketGiderPusulasiReportDto,
  KasaHareketGiderPusulasiRowDto,
  KasaHareketGiderPusulasiDetailDto,
  KasaHareketTrendyolReportDto,
  KasaHareketTrendyolRowDto,
  KasaHareketNakitReportDto,
  KasaHareketNakitRowDto,
  KasaHareketMagazaGiderleriHttpRequest,
  KasaHareketMagazaGiderleriReportDto,
  KasaHareketMagazaGideriRowDto,
  KasaHareketMagazaGideriTypeOptionDto
} from '@interfaces';

import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { ExcelExportButtonComponent } from '../../../core/excel-export/excel-export-button.component';
import { KasaHareketGunlukSatisIadeRaporuComponent } from '../../gunluk-satis-iade-raporu/gunluk-satis-iade-raporu.component';
import {
  ExcelExportColumn,
  ExcelExportSheet,
  exportRowsToExcel
} from '../../../core/excel-export/excel-export.utils';
import { InPlacePrintService } from '../../../core/document-print/in-place-print.service';
import {
  createSalesComparisonExportColumns,
  getSalesComparisonStatus,
  hasSalesComparisonTransferProblem,
  hasSalesComparisonWarning
} from './kasa-hareket-sales-comparison.utils';

type KasaHareketTab =
  | 'import'
  | 'rapor'
  | 'satis'
  | 'gunluk-satis-iade'
  | 'icmal'
  | 'mikro'
  | 'dosya-kopyala'
  | 'ek-raporlar';
type EkRaporSubTab = 'kasa-z-detay' | 'birlik-kart' | 'fis-iptal' | 'gider-pusulasi' | 'trendyol' | 'nakit' | 'kdv-uyumsuzluk' | 'magaza-giderleri';
type MikroTransferFilter = 'all' | 'transferred' | 'pending';
type KasaHareketDetailTab =
  | 'cashiers'
  | 'movement-payments'
  | 'summary-payments'
  | 'documents'
  | 'receipts'
  | 'canceled-receipts'
  | 'missing-receipts';
type KasaHareketImportMode = 'normal' | 'scheduled';
type KasaHareketProcedureAction =
  | 'staging-delete'
  | 'mikro-transfer'
  | 'mikro-delete'
  | 'mikro-range-transfer';

interface ActionFeedback {
  tone: 'error' | 'info' | 'success';
  title: string;
  message: string;
}

interface ImportIssueRow extends KasaHareketImportIssueDto {
  severity: 'Hata' | 'Uyari';
  issueId: string;
  displayMessage: string;
}

interface MissingReceiptRow {
  receiptNo: number;
}

@Component({
  selector: 'app-kasa-hareket-aktarimi-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ExcelExportButtonComponent,
    KasaHareketGunlukSatisIadeRaporuComponent
  ],
  templateUrl: './kasa-hareket-aktarimi-list.component.html',
  styleUrl: './kasa-hareket-aktarimi-list.component.scss'
})
export class KasaHareketAktarimiListComponent {
  protected readonly page: DocsContentPage = DOCS_PAGES['kasa-hareket-aktarimi'];
  protected readonly today = this.getToday();
  protected readonly activeTab = signal<KasaHareketTab>('import');
  protected readonly branches = signal<KasaHareketBranchDto[]>([]);
  protected readonly cashRegisters = signal<KasaHareketCashRegisterDto[]>([]);
  protected readonly branchesLoading = signal(false);
  protected readonly cashRegistersLoading = signal(false);
  protected readonly importLoading = signal(false);
  protected readonly reportLoading = signal(false);
  protected readonly reportCsvExporting = signal(false);
  protected readonly comparisonLoading = signal(false);
  protected readonly comparisonCsvExporting = signal(false);
  protected readonly comparisonDetailLoading = signal(false);
  protected readonly comparisonDetailExporting = signal(false);
  protected readonly procedureLoadingAction = signal<KasaHareketProcedureAction | null>(null);
  protected readonly feedback = signal<ActionFeedback | null>(null);
  protected readonly lastImportResult = signal<KasaHareketImportResultDto | null>(null);
  protected readonly lastProcedureResult = signal<KasaHareketProcedureResultDto | null>(null);
  protected readonly reportRows = signal<KasaHareketReportRowDto[]>([]);
  protected readonly reportSummary = signal<KasaHareketReportSummaryDto | null>(null);
  protected readonly salesComparisonLoading = signal(false);
  protected readonly salesComparison = signal<KasaHareketSalesComparisonDto | null>(null);
  protected readonly salesComparisonExporting = signal(false);
  protected readonly salesComparisonPrinting = signal(false);
  protected readonly showDetailedCategoryComparison = signal(false);
  protected readonly printDate = signal('');
  protected readonly comparisonResult = signal<KasaHareketCashSummaryComparisonDto | null>(null);
  protected readonly selectedComparisonRow = signal<KasaHareketCashSummaryComparisonRowDto | null>(null);
  protected readonly comparisonDetail = signal<KasaHareketDetailDto | null>(null);
  protected readonly comparisonDetailTab = signal<KasaHareketDetailTab>('cashiers');
  protected readonly reportExporting = signal(false);
  protected readonly excelExportErrorMessage = signal<string | null>(null);
  protected readonly selectedCashRegisterNos = signal<number[]>([]);
  protected readonly transferStatus = signal<KasaHareketTransferStatusDto | null>(null);
  protected readonly transferStatusLoading = signal(false);
  protected readonly transferProgressPercent = computed(() => {
    const status = this.transferStatus();
    if (!status?.totalReceiptCount) {
      return 0;
    }
    return Math.min(
      100,
      Math.round((status.transferredReceiptCount / status.totalReceiptCount) * 100)
    );
  });
  protected readonly isAllCashRegistersSelected = computed(() => {
    const list = this.cashRegisters();
    const selected = this.selectedCashRegisterNos();
    return list.length > 0 && selected.length === list.length;
  });
  protected readonly scopeForm = new FormGroup({
    branchNo: new FormControl<number | null>(null),
    cashRegisterNo: new FormControl<number | null>({ value: null, disabled: true })
  });
  protected readonly importForm = new FormGroup({
    importType: new FormControl<KasaHareketImportMode>('normal', {
      nonNullable: true
    }),
    startDate: new FormControl<string>(this.today, { nonNullable: true }),
    endDate: new FormControl<string>(this.today, { nonNullable: true }),
    scheduledDate: new FormControl<string>(this.today, { nonNullable: true }),
    addDay: new FormControl<number | null>(null),
    fileRootPath: new FormControl<string>('', { nonNullable: true }),
    skipExisting: new FormControl<boolean>(false, { nonNullable: true }),
    dryRun: new FormControl<boolean>(false, { nonNullable: true })
  });
  protected readonly reportForm = new FormGroup({
    date: new FormControl<string>(this.today, { nonNullable: true }),
    source: new FormControl<string>('all', { nonNullable: true })
  });
  protected readonly salesComparisonForm = new FormGroup({
    date: new FormControl<string>(this.today, { nonNullable: true })
  });
  // --- Hareket Dosyasi Kopyalama ve Duzeltme ---
  protected readonly dosyaForm = new FormGroup({
    sourceBranchNo: new FormControl<number | null>(null),
    sourceCashRegisterNo: new FormControl<number | null>(null),
    date: new FormControl<string>(this.today, { nonNullable: true }),
    overwrite: new FormControl<boolean>(false, { nonNullable: true })
  });
  protected readonly dosyaBilgi = signal<KasaHareketDosyaBilgiDto | null>(null);
  protected readonly dosyaBilgiLoading = signal<boolean>(false);
  protected readonly dosyaIcerik = signal<KasaHareketDosyaIcerikDto | null>(null);
  protected readonly dosyaIcerikLoading = signal<boolean>(false);
  protected readonly dosyaKopyalaLoading = signal<boolean>(false);
  protected readonly dosyaKopyalaResult = signal<KasaHareketDosyaKopyalaResultDto | null>(null);
  protected readonly sourceCashRegisters = signal<KasaHareketCashRegisterDto[]>([]);

  // --- Ek Raporlar & Kontroller ---
  protected readonly activeEkRaporTab = signal<EkRaporSubTab>('kasa-z-detay');
  protected readonly ekRaporFilterForm = new FormGroup({
    branchNo: new FormControl<number | null>(null),
    date: new FormControl<string>(this.today, { nonNullable: true }),
    startDate: new FormControl<string>(this.today, { nonNullable: true }),
    endDate: new FormControl<string>(this.today, { nonNullable: true }),
    transferredToMikro: new FormControl<MikroTransferFilter>('all', { nonNullable: true }),
    source: new FormControl<string>('all', { nonNullable: true }),
    paymentTypeId: new FormControl<number | null>(null),
    searchText: new FormControl<string>('', { nonNullable: true }),
    minAmount: new FormControl<number | null>(null)
  });
  protected readonly kasaZDetayReport = signal<KasaHareketKasaZDetayReportDto | null>(null);
  protected readonly kasaZDetayLoading = signal<boolean>(false);
  protected readonly birlikKartReport = signal<KasaHareketBirlikKartReportDto | null>(null);
  protected readonly birlikKartLoading = signal<boolean>(false);
  protected readonly fisIptalReport = signal<KasaHareketFisIptalReportDto | null>(null);
  protected readonly fisIptalLoading = signal<boolean>(false);
  protected readonly selectedFisIptalDetay = signal<KasaHareketFisIptalDetailDto | null>(null);
  protected readonly fisIptalDetayLoading = signal<boolean>(false);
  protected readonly giderPusulasiReport = signal<KasaHareketGiderPusulasiReportDto | null>(null);
  protected readonly giderPusulasiLoading = signal<boolean>(false);
  protected readonly selectedGiderPusulasiDetay = signal<KasaHareketGiderPusulasiDetailDto | null>(null);
  protected readonly giderPusulasiDetayLoading = signal<boolean>(false);
  protected readonly trendyolReport = signal<KasaHareketTrendyolReportDto | null>(null);
  protected readonly trendyolLoading = signal<boolean>(false);
  protected readonly nakitReport = signal<KasaHareketNakitReportDto | null>(null);
  protected readonly nakitLoading = signal<boolean>(false);
  protected readonly kdvUyumsuzlukReport = signal<KasaHareketVatMismatchReportDto | null>(null);
  protected readonly kdvUyumsuzlukLoading = signal<boolean>(false);
  protected readonly magazaGiderleriReport = signal<KasaHareketMagazaGiderleriReportDto | null>(null);
  protected readonly magazaGiderleriLoading = signal<boolean>(false);
  protected readonly magazaGideriQuickTypeId = signal<number | null>(null);
  protected readonly magazaGideriQuickBranchNo = signal<number | null>(null);
  protected readonly magazaGideriDefaultTypes: readonly KasaHareketMagazaGideriTypeOptionDto[] = [
    { paymentTypeId: 110, typeName: 'Kasadan Nakit Çıkış' },
    { paymentTypeId: 111, typeName: 'Mağaza İçi Gider' },
    { paymentTypeId: 112, typeName: 'Dışarıdan Alınan' },
    { paymentTypeId: 113, typeName: 'Diğer Giderler' }
  ];
  protected readonly magazaGideriTypeOptions = computed<readonly KasaHareketMagazaGideriTypeOptionDto[]>(() => {
    const types = this.magazaGiderleriReport()?.availableTypes;
    return types && types.length > 0 ? types : this.magazaGideriDefaultTypes;
  });
  protected readonly magazaGideriFilteredRows = computed<KasaHareketMagazaGideriRowDto[]>(() => {
    const rows = this.magazaGiderleriReport()?.rows ?? [];
    const quickType = this.magazaGideriQuickTypeId();
    const quickBranch = this.magazaGideriQuickBranchNo();
    return rows.filter(
      (row) =>
        (quickType === null || row.paymentTypeId === quickType) &&
        (quickBranch === null || row.branchNo === quickBranch)
    );
  });
  protected readonly magazaGideriFilteredTotal = computed(() =>
    this.magazaGideriFilteredRows().reduce((sum, row) => sum + (row.amount ?? 0), 0)
  );
  protected readonly ekRaporExporting = signal<boolean>(false);

  protected readonly comparisonForm = new FormGroup({
    date: new FormControl<string>(this.today, { nonNullable: true }),
    tolerance: new FormControl<number | null>(0.01)
  });
  private readonly destroyRef = inject(DestroyRef);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);
  private readonly confirmDialog = inject(AppConfirmDialogService);
  private readonly inPlacePrintService = inject(InPlacePrintService);
  private readonly document = inject(DOCUMENT);
  private readonly numberFormatter = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  private readonly scopeVersion = signal(0);
  private cashRegisterRequestId = 0;
  private transferStatusRequestId = 0;

  protected readonly selectedBranchLabel = computed(() => {
    this.scopeVersion();

    const branchNo = this.getSelectedBranchNo();

    if (!branchNo) {
      return 'Tum Subeler';
    }

    const branch = this.branches().find((item) => item.branchNo === branchNo);

    if (!branch) {
      return `Sube ${branchNo}`;
    }

    return `${branch.branchName || 'Sube'} (${branch.branchNo})`;
  });
  protected readonly selectedCashRegisterLabel = computed(() => {
    this.scopeVersion();
    const selected = this.selectedCashRegisterNos();
    if (!this.getSelectedBranchNo() || selected.length === this.cashRegisters().length) {
      return 'Tum Kasalar';
    }

    if (!selected.length) {
      return 'Kasa secilmedi';
    }

    return selected.length === 1 ? `Kasa ${selected[0]}` : `${selected.length} kasa`;
  });
  protected readonly scopeSummary = computed(
    () => `${this.selectedBranchLabel()} / ${this.selectedCashRegisterLabel()}`
  );
  protected readonly reportTotalNet = computed(() =>
    this.reportSummary()?.totalNetAmount
    ?? this.reportRows().reduce((total, row) => total + this.toSafeNumber(row.netAmount), 0)
  );
  protected readonly reportTotalExpense = computed(() =>
    this.reportSummary()?.totalExpense
    ?? this.reportRows().reduce((total, row) => total + this.toSafeNumber(row.expense), 0)
  );
  protected readonly reportTotalCheck = computed(() =>
    this.reportSummary()?.totalCheckAmount
    ?? this.reportRows().reduce((total, row) => total + this.toSafeNumber(row.checkAmount), 0)
  );
  protected readonly reportTotalDifference = computed(() =>
    this.reportSummary()?.totalDifference
    ?? this.reportRows().reduce((total, row) => total + this.toSafeNumber(row.difference), 0)
  );
  protected readonly reportTotalTrendyol = computed(() =>
    this.reportSummary()?.totalTrendyolAmount
    ?? this.reportRows().reduce((total, row) => total + this.toSafeNumber(row.trendyolAmount), 0)
  );
  protected readonly importIssueRows = computed<ImportIssueRow[]>(() => {
    const result = this.lastImportResult();

    if (!result) {
      return [];
    }

    return [
      ...(result.errors ?? []).map((issue, index) => this.buildIssueRow(issue, 'Hata', index)),
      ...(result.warnings ?? []).map((issue, index) =>
        this.buildIssueRow(issue, 'Uyari', index)
      )
    ];
  });

  constructor() {
    this.scopeForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.scopeVersion.update((value) => value + 1);
    });

    this.scopeForm.controls.branchNo.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((branchNo: number | null) =>
        this.loadCashRegisters(this.toOptionalNumber(branchNo))
      );

    this.loadBranches();
  }

  protected selectTab(tab: KasaHareketTab): void {
    this.activeTab.set(tab);
  }

  protected selectImportMode(mode: KasaHareketImportMode): void {
    this.importForm.controls.importType.setValue(mode);
  }

  protected loadBranches(): void {
    this.branchesLoading.set(true);
    this.feedback.set(null);

    this.kasaIslemleriService
      .getKasaHareketSubeleri()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.branchesLoading.set(false))
      )
      .subscribe({
        next: (branches: KasaHareketBranchDto[]) => {
          this.branches.set(
            [...(branches ?? [])].sort((left, right) =>
              (left.branchName || '').localeCompare(right.branchName || '', 'tr') ||
              left.branchNo - right.branchNo
            )
          );
        },
        error: (error: unknown) => {
          this.branches.set([]);
          this.feedback.set({
            tone: 'error',
            title: 'Subeler yuklenemedi',
            message: this.getErrorMessage(error, 'Kasa hareket sube listesi alinirken hata olustu.')
          });
        }
      });
  }

  protected runImport(): void {
    const importType = this.importForm.controls.importType.value;

    if (importType === 'scheduled') {
      this.runScheduledImport();
      return;
    }

    const startDate = this.importForm.controls.startDate.value.trim();
    const endDate = this.importForm.controls.endDate.value.trim();

    if (!this.validateDateRange(startDate, endDate, 'Import tarih araligi eksik veya hatali.')) {
      return;
    }

    const request = this.buildImportRequest(startDate, endDate);
    const request$: Observable<KasaHareketImportResultDto> =
      this.kasaIslemleriService.importKasaHareketleri(request);

    this.importLoading.set(true);
    this.feedback.set(null);
    this.lastImportResult.set(null);
    this.refreshTransferStatus(startDate, endDate);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.importLoading.set(false);
          this.refreshTransferStatus(startDate, endDate);
        })
      )
      .subscribe({
        next: (result: KasaHareketImportResultDto) => this.handleImportResult(result),
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Import calismadi',
            message: this.getErrorMessage(error, 'Kasa hareket import istegi basarisiz oldu.')
          });
        }
      });
  }

  protected loadReport(): void {
    const date = this.reportForm.controls.date.value.trim();

    if (!date) {
      this.feedback.set({
        tone: 'error',
        title: 'Rapor tarihi gerekli',
        message: 'Rapor gridini doldurmak icin tarih secin.'
      });
      return;
    }

    this.reportLoading.set(true);
    this.feedback.set(null);
    this.reportSummary.set(null);

    const request = this.buildReportRequest(date);

    this.kasaIslemleriService
      .getKasaHareketRaporu(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.reportLoading.set(false))
      )
      .subscribe({
        next: (rows: KasaHareketReportRowDto[]) => {
          this.reportRows.set(this.sortReportRows(rows ?? []));

          if (!rows?.length) {
            this.feedback.set({
              tone: 'info',
              title: 'Rapor bos',
              message: 'Secilen filtrelerle kasa hareket raporu kaydi donmedi.'
            });
          }
        },
        error: (error: unknown) => {
          this.reportRows.set([]);
          this.reportSummary.set(null);
          this.feedback.set({
            tone: 'error',
            title: 'Rapor yuklenemedi',
            message: this.getErrorMessage(error, 'Kasa hareket raporu alinirken hata olustu.')
          });
        }
      });

    this.kasaIslemleriService
      .getKasaHareketRaporOzeti(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (summary: KasaHareketReportSummaryDto) => this.reportSummary.set(summary ?? null),
        error: () => this.reportSummary.set(null)
      });
  }

  protected loadComparison(): void {
    const date = this.comparisonForm.controls.date.value.trim();

    if (!date) {
      this.feedback.set({
        tone: 'error',
        title: 'Icmal tarihi gerekli',
        message: 'Icmal kontrolu icin tarih secin.'
      });
      return;
    }

    this.comparisonLoading.set(true);
    this.feedback.set(null);
    this.comparisonResult.set(null);
    this.selectedComparisonRow.set(null);
    this.comparisonDetail.set(null);

    this.kasaIslemleriService
      .getKasaHareketIcmalKarsilastirma(this.buildComparisonRequest(date))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.comparisonLoading.set(false))
      )
      .subscribe({
        next: (result: KasaHareketCashSummaryComparisonDto) => {
          this.comparisonResult.set({
            ...result,
            rows: this.sortComparisonRows(result.rows ?? [])
          });

          if (!result.rows?.length) {
            this.feedback.set({
              tone: 'info',
              title: 'Icmal kontrol bos',
              message: 'Secilen filtrelerle karsilastirilacak kasa kaydi donmedi.'
            });
          }
        },
        error: (error: unknown) => {
          this.comparisonResult.set(null);
          this.feedback.set({
            tone: 'error',
            title: 'Icmal kontrol yuklenemedi',
            message: this.getErrorMessage(error, 'Icmal karsilastirma alinirken hata olustu.')
          });
        }
      });
  }

  protected loadSalesComparison(): void {
    const date = this.salesComparisonForm.controls.date.value.trim();
    if (!date) {
      this.feedback.set({
        tone: 'error',
        title: 'Karsilastirma tarihi gerekli',
        message: 'Satis karsilastirmasi icin tarih secin.'
      });
      return;
    }

    this.salesComparisonLoading.set(true);
    this.salesComparison.set(null);
    this.feedback.set(null);

    this.kasaIslemleriService
      .getKasaHareketSatisKarsilastirma({
        date: this.toDateQueryValue(date),
        branchNo: this.getSelectedBranchNo()
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salesComparisonLoading.set(false))
      )
      .subscribe({
        next: (result: KasaHareketSalesComparisonDto) => {
          this.salesComparison.set({
            ...result,
            rows: [...(result.rows ?? [])].sort((left, right) => left.branchNo - right.branchNo)
          });

          if (!result.rows?.length) {
            this.feedback.set({
              tone: 'info',
              title: 'Satis karsilastirmasi bos',
              message: 'Secilen tarih ve sube icin karsilastirilacak hareket bulunamadi.'
            });
          }
        },
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Satis karsilastirmasi yuklenemedi',
            message: this.getErrorMessage(error, 'Satis karsilastirma verileri alinirken hata olustu.')
          });
        }
      });
  }

  protected openComparisonDetail(row: KasaHareketCashSummaryComparisonRowDto): void {
    if (!row.branchNo || !row.cashRegisterNo) {
      this.feedback.set({
        tone: 'error',
        title: 'Detay acilamadi',
        message: 'Detay icin sube ve kasa bilgisi zorunludur.'
      });
      return;
    }

    this.selectedComparisonRow.set(row);
    this.comparisonDetail.set(null);
    this.comparisonDetailTab.set('cashiers');
    this.comparisonDetailLoading.set(true);
    this.feedback.set(null);

    this.kasaIslemleriService
      .getKasaHareketIcmalKarsilastirmaDetay({
        date: this.toDateQueryValue(row.date || this.comparisonForm.controls.date.value),
        branchNo: row.branchNo,
        cashRegisterNo: row.cashRegisterNo,
        receiptTake: 500
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.comparisonDetailLoading.set(false))
      )
      .subscribe({
        next: (detail: KasaHareketDetailDto) =>
          this.comparisonDetail.set(this.normalizeComparisonDetail(detail)),
        error: (error: unknown) => {
          this.comparisonDetail.set(null);
          this.feedback.set({
            tone: 'error',
            title: 'Icmal detayi yuklenemedi',
            message: this.getErrorMessage(error, 'Kasa hareket icmal detayi alinirken hata olustu.')
          });
        }
      });
  }

  protected closeComparisonDetail(): void {
    this.selectedComparisonRow.set(null);
    this.comparisonDetail.set(null);
  }

  protected selectComparisonDetailTab(tab: KasaHareketDetailTab): void {
    this.comparisonDetailTab.set(tab);
  }

  @HostListener('document:keydown.escape')
  protected closeComparisonDetailWithEscape(): void {
    if (this.selectedComparisonRow()) {
      this.closeComparisonDetail();
    }
  }

  protected async runProcedure(action: KasaHareketProcedureAction): Promise<void> {
    if (this.procedureLoadingAction()) {
      return;
    }

    const request$ = this.buildProcedureRequest(action);

    if (!request$) {
      return;
    }

    this.procedureLoadingAction.set(action);
    this.feedback.set(null);
    this.lastProcedureResult.set(null);
    const [statusStartDate, statusEndDate] = this.getProcedureDateRange(action);
    this.refreshTransferStatus(statusStartDate, statusEndDate);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.procedureLoadingAction.set(null);
          this.refreshTransferStatus(statusStartDate, statusEndDate);
        })
      )
      .subscribe({
        next: (result: KasaHareketProcedureResultDto) => {
          this.lastProcedureResult.set(result);
          this.feedback.set({
            tone: 'success',
            title: `${this.getProcedureLabel(action)} tamamlandi`,
            message: result.message || `${result.procedure || 'Procedure'} calisti.`
          });
        },
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: `${this.getProcedureLabel(action)} calismadi`,
            message: this.getErrorMessage(error, 'Procedure istegi basarisiz oldu.')
          });
        }
      });
  }

  protected isProcedureLoading(action: KasaHareketProcedureAction): boolean {
    return this.procedureLoadingAction() === action;
  }

  protected getImportRequestPreview(): string {
    if (this.importForm.controls.importType.value === 'scheduled') {
      return this.formatJson(this.buildScheduledImportRequest());
    }

    return this.formatJson(
      this.buildImportRequest(
        this.importForm.controls.startDate.value.trim(),
        this.importForm.controls.endDate.value.trim()
      )
    );
  }

  protected getReportRequestPreview(): string {
    return this.formatJson(this.buildReportRequest(this.reportForm.controls.date.value.trim()));
  }

  protected getComparisonRequestPreview(): string {
    return this.formatJson(this.buildComparisonRequest(this.comparisonForm.controls.date.value.trim()));
  }

  protected getMikroRequestPreview(): string {
    return this.formatJson({
      date: this.importForm.controls.startDate.value.trim(),
      branchNo: this.getSelectedBranchNo()
    });
  }

  protected getMikroRangeRequestPreview(): string {
    return this.formatJson({
      startDate: this.importForm.controls.startDate.value.trim(),
      endDate: this.importForm.controls.endDate.value.trim()
    });
  }

  protected getBranchLabel(branch: KasaHareketBranchDto): string {
    const region = branch.region?.trim();
    const name = branch.branchName?.trim() || 'Sube';

    return region ? `${name} (${branch.branchNo}) - ${region}` : `${name} (${branch.branchNo})`;
  }

  protected getCashRegisterLabel(cashRegister: KasaHareketCashRegisterDto): string {
    const typeName =
      cashRegister.cashRegisterTypeName?.trim() || `Tip ${cashRegister.cashRegisterType}`;

    return `Kasa ${cashRegister.cashRegisterNo} - ${typeName}`;
  }

  protected getImportModeLabel(mode: KasaHareketImportMode): string {
    switch (mode) {
      case 'scheduled':
        return 'Zamanli';
      case 'normal':
      default:
        return 'HR + IP Hareket';
    }
  }

  protected getProcedureLabel(action: KasaHareketProcedureAction): string {
    switch (action) {
      case 'staging-delete':
        return 'Staging sil';
      case 'mikro-delete':
        return 'Mikrodan sil';
      case 'mikro-range-transfer':
        return 'Aralik aktar';
      case 'mikro-transfer':
      default:
        return 'Mikroya aktar';
    }
  }

  protected formatCurrency(value: number | null | undefined): string {
    return `${this.numberFormatter.format(this.toSafeNumber(value))} TL`;
  }

  protected formatNumber(value: number | null | undefined): string {
    return this.numberFormatter.format(this.toSafeNumber(value));
  }

  protected formatDate(value: string | null | undefined): string {
    const textValue = value?.trim() ?? '';

    if (!textValue) {
      return '-';
    }

    const date = new Date(textValue);

    if (Number.isNaN(date.getTime())) {
      return textValue;
    }

    return new Intl.DateTimeFormat('tr-TR', {
      dateStyle: 'short'
    }).format(date);
  }

  protected async exportReportRows(): Promise<void> {
    const rows = this.reportRows();

    if (!rows.length || this.reportExporting()) {
      return;
    }

    this.reportExporting.set(true);
    this.excelExportErrorMessage.set(null);

    try {
      await exportRowsToExcel({
        fileName: `Kasa Hareket Raporu ${this.reportForm.controls.date.value} ${this.scopeSummary()}`,
        sheetName: 'Kasa Hareket Raporu',
        rows,
        columns: this.getReportExportColumns()
      });
    } catch {
      this.excelExportErrorMessage.set('Excel dosyasi olusturulamadi.');
    } finally {
      this.reportExporting.set(false);
    }
  }

  protected exportReportCsv(): void {
    const date = this.reportForm.controls.date.value.trim();

    if (!date || this.reportCsvExporting()) {
      return;
    }

    this.reportCsvExporting.set(true);
    this.excelExportErrorMessage.set(null);

    this.kasaIslemleriService
      .exportKasaHareketRaporu(this.buildReportRequest(date))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.reportCsvExporting.set(false))
      )
      .subscribe({
        next: (blob: Blob) => this.downloadBlob(blob, `kasa-hareket-rapor-${this.toCompactDate(date)}.csv`),
        error: (error: unknown) => {
          this.excelExportErrorMessage.set(
            this.getErrorMessage(error, 'Kasa hareket raporu CSV dosyasi indirilemedi.')
          );
        }
      });
  }

  protected exportComparisonCsv(): void {
    const date = this.comparisonForm.controls.date.value.trim();

    if (!date || this.comparisonCsvExporting()) {
      return;
    }

    this.comparisonCsvExporting.set(true);
    this.excelExportErrorMessage.set(null);

    this.kasaIslemleriService
      .exportKasaHareketIcmalKarsilastirma(this.buildComparisonRequest(date))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.comparisonCsvExporting.set(false))
      )
      .subscribe({
        next: (blob: Blob) =>
          this.downloadBlob(blob, `kasa-hareket-icmal-karsilastirma-${this.toCompactDate(date)}.csv`),
        error: (error: unknown) => {
          this.excelExportErrorMessage.set(
            this.getErrorMessage(error, 'Icmal karsilastirma CSV dosyasi indirilemedi.')
          );
        }
      });
  }

  protected async exportComparisonDetailExcel(): Promise<void> {
    const detail = this.comparisonDetail();

    if (!detail || this.comparisonDetailExporting()) {
      return;
    }

    this.comparisonDetailExporting.set(true);
    this.excelExportErrorMessage.set(null);

    try {
      await exportRowsToExcel({
        fileName: `Kasa Hareket Icmal Detay ${this.toDateQueryValue(detail.date)} ${detail.branchNo} Kasa ${detail.cashRegisterNo}`,
        sheets: this.getComparisonDetailExportSheets(detail).filter((sheet) => sheet.rows.length > 0)
      });
    } catch {
      this.excelExportErrorMessage.set('Icmal detay Excel dosyasi olusturulamadi.');
    } finally {
      this.comparisonDetailExporting.set(false);
    }
  }

  protected async exportSalesComparisonExcel(): Promise<void> {
    const comparison = this.salesComparison();
    const rows = comparison?.rows ?? [];

    if (!rows.length || this.salesComparisonExporting()) {
      return;
    }

    this.salesComparisonExporting.set(true);
    this.excelExportErrorMessage.set(null);

    try {
      await exportRowsToExcel({
        fileName: `Satis Karsilastirma ${this.salesComparisonForm.controls.date.value} ${this.selectedBranchLabel()}`,
        sheetName: 'Satis Karsilastirma',
        rows,
        columns: createSalesComparisonExportColumns((value) => this.formatDate(value))
      });
    } catch {
      this.excelExportErrorMessage.set('Satis karsilastirma Excel dosyasi olusturulamadi.');
    } finally {
      this.salesComparisonExporting.set(false);
    }
  }

  protected toggleDetailedCategoryComparison(): void {
    this.showDetailedCategoryComparison.update((v) => !v);
  }

  protected readonly getSalesComparisonStatus = getSalesComparisonStatus;
  protected readonly hasSalesComparisonTransferProblem = hasSalesComparisonTransferProblem;
  protected readonly hasSalesComparisonWarning = hasSalesComparisonWarning;

  protected async printSalesComparison(): Promise<void> {
    const comparison = this.salesComparison();
    if (!comparison || !comparison.rows.length || this.salesComparisonPrinting()) {
      return;
    }

    const printSection = this.document.getElementById('sales-comparison-print-section');
    if (!printSection) {
      return;
    }

    this.printDate.set(
      new Intl.DateTimeFormat('tr-TR', {
        dateStyle: 'short',
        timeStyle: 'medium'
      }).format(new Date())
    );
    this.salesComparisonPrinting.set(true);

    const started = await this.inPlacePrintService.print({
      styleId: 'sales-comparison-print-style',
      mount: {
        element: printSection,
        documentClassName: 'is-printing-sales-comparison'
      },
      styles: `
        @page {
          size: A4 portrait;
          margin: 3mm 2mm;
        }

        @media print {
          html, body {
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
            overflow: visible !important;
            font-size: 6.5pt !important;
            color: #000 !important;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          body.is-printing-sales-comparison > *:not(#sales-comparison-print-section) {
            display: none !important;
          }

          body.is-printing-sales-comparison {
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
            color: #000 !important;
          }

          #sales-comparison-print-section {
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-sizing: border-box !important;
            page-break-after: avoid !important;
            break-after: avoid !important;
          }

          .only-print {
            display: block !important;
          }

          .no-print,
          .sales-comparison-summary,
          .category-comparison-summary,
          .report-toolbar {
            display: none !important;
          }

          .print-header {
            margin-bottom: 1mm !important;
            padding-bottom: 0.6mm !important;
            border-bottom: 1.5px solid #0f172a !important;
          }

          .print-header-top {
            display: flex !important;
            justify-content: space-between !important;
            align-items: center !important;
            margin-bottom: 0.4mm !important;
          }

          .print-brand {
            font-size: 9pt !important;
            font-weight: 900 !important;
            letter-spacing: 0.04em !important;
            color: #0f766e !important;
          }

          .print-title {
            margin: 0 !important;
            font-size: 9.5pt !important;
            font-weight: 800 !important;
            color: #0f172a !important;
            text-transform: uppercase !important;
            letter-spacing: -0.2px !important;
          }

          .print-date {
            font-size: 7pt !important;
            color: #334155 !important;
          }

          .print-meta-line {
            display: flex !important;
            justify-content: space-between !important;
            align-items: center !important;
            font-size: 6.2pt !important;
            color: #1e293b !important;
            background: #f1f5f9 !important;
            padding: 0.4mm 1.2mm !important;
            border-radius: 2px !important;
            border: 1px solid #cbd5e1 !important;
          }

          .print-meta-line strong {
            color: #000 !important;
          }

          .print-meta-line strong.color-danger {
            color: #dc2626 !important;
          }

          .report-subsection-head {
            margin-top: 1mm !important;
            margin-bottom: 0.6mm !important;
            display: flex !important;
            justify-content: space-between !important;
            align-items: baseline !important;
            border-bottom: 1px solid #94a3b8 !important;
            padding-bottom: 0.4mm !important;
          }

          .report-subsection-head h3 {
            font-size: 7.5pt !important;
            font-weight: 700 !important;
            color: #0f172a !important;
            margin: 0 !important;
          }

          .report-subsection-head span {
            font-size: 6.2pt !important;
            color: #64748b !important;
          }

          .sales-audit-table-wrap,
          .sales-comparison-table-wrap {
            max-height: none !important;
            overflow: visible !important;
            border: 1px solid #94a3b8 !important;
            border-radius: 2px !important;
            margin-bottom: 0 !important;
            page-break-after: avoid !important;
            break-after: avoid !important;
          }

          table.sales-audit-table,
          table.sales-comparison-table {
            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;
            border-collapse: collapse !important;
            font-size: 5.1pt !important;
            table-layout: fixed !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          table.sales-audit-table thead,
          table.sales-comparison-table thead {
            display: table-header-group !important;
          }

          table.sales-audit-table tfoot,
          table.sales-comparison-table tfoot {
            display: table-footer-group !important;
          }

          table.sales-audit-table tbody tr,
          table.sales-comparison-table tbody tr {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          table.sales-audit-table th,
          table.sales-audit-table td,
          table.sales-comparison-table th,
          table.sales-comparison-table td {
            min-width: 0 !important;
            max-width: none !important;
            padding: 0.35mm 0.25mm !important;
            border: 0.5px solid #cbd5e1 !important;
            line-height: 1.05 !important;
            box-sizing: border-box !important;
          }

          table.sales-audit-table th,
          table.sales-comparison-table th {
            background: #e2e8f0 !important;
            color: #0f172a !important;
            font-weight: 800 !important;
            font-size: 4.9pt !important;
            text-transform: uppercase !important;
            border: 0.8px solid #94a3b8 !important;
            vertical-align: middle !important;
            line-height: 1.02 !important;
            padding: 0.45mm 0.25mm !important;
          }

          /* Dikey A4'te 13 kolonun toplam genisligi tam olarak yuzde 100'dur. */
          table.sales-audit-table .col-date {
            width: 6% !important;
            text-align: center !important;
            white-space: nowrap !important;
            font-size: 5pt !important;
          }

          table.sales-audit-table .col-branch {
            width: 14% !important;
            text-align: left !important;
            white-space: normal !important;
            word-break: break-word !important;
            font-size: 5pt !important;
          }

          table.sales-audit-table .col-status {
            width: 12% !important;
            text-align: center !important;
            white-space: normal !important;
            word-break: break-word !important;
            font-size: 4.7pt !important;
          }

          table.sales-audit-table td.align-right,
          table.sales-audit-table th.align-right,
          table.sales-comparison-table td.align-right,
          table.sales-comparison-table th.align-right {
            width: 6.8% !important;
            text-align: right !important;
            font-variant-numeric: tabular-nums !important;
            white-space: nowrap !important;
            font-size: 4.4pt !important;
          }

          table.sales-audit-table th.align-right {
            white-space: normal !important;
            word-break: normal !important;
          }

          table.sales-audit-table td.cell-strong,
          table.sales-comparison-table td.cell-strong {
            font-weight: 700 !important;
          }

          table.sales-audit-table td.amount-negative,
          table.sales-comparison-table tr.comparison-row-difference td.cell-strong {
            color: #b91c1c !important;
            background: #fef2f2 !important;
          }

          table.sales-audit-table td.amount-warning,
          table.sales-audit-table tr.comparison-row-warning td.cell-strong {
            color: #a16207 !important;
            background: #fffbeb !important;
          }

          table.sales-audit-table tfoot td,
          table.sales-comparison-table tfoot td {
            background: #f1f5f9 !important;
            font-weight: 800 !important;
            border-top: 1.2px solid #475569 !important;
            border-bottom: 1.2px solid #475569 !important;
            font-size: 5.2pt !important;
            padding: 0.45mm 0.25mm !important;
          }

          .font-mono {
            font-family: inherit !important;
          }

          .status-pill {
            padding: 0.5px 1.5px !important;
            font-size: 6pt !important;
            font-weight: 800 !important;
            border-radius: 2px !important;
            white-space: normal !important;
            display: inline-block !important;
            border: 1px solid #94a3b8 !important;
          }

          .status-pill.status-difference {
            background: #fee2e2 !important;
            color: #991b1b !important;
            border-color: #f87171 !important;
          }

          .status-pill.status-balanced {
            background: #dcfce7 !important;
            color: #166534 !important;
            border-color: #86efac !important;
          }

          .status-pill.status-warning {
            background: #fef3c7 !important;
            color: #92400e !important;
            border-color: #fbbf24 !important;
          }
        }
      `,
      cleanupTimeoutMs: 30_000,
      afterPrint: () => this.salesComparisonPrinting.set(false)
    });

    if (!started) {
      this.salesComparisonPrinting.set(false);
    }
  }

  protected readonly trackByBranch = (_index: number, branch: KasaHareketBranchDto): number =>
    branch.branchNo;

  protected readonly trackByCashRegister = (
    _index: number,
    cashRegister: KasaHareketCashRegisterDto
  ): string => `${cashRegister.branchNo}-${cashRegister.cashRegisterNo}`;

  protected readonly trackByReportRow = (_index: number, row: KasaHareketReportRowDto): string =>
    `${row.date}-${row.branchNo}-${row.cashRegisterNo}`;

  protected readonly trackBySalesComparisonRow = (
    _index: number,
    row: KasaHareketSalesComparisonRowDto
  ): number => row.branchNo;

  protected readonly trackByComparisonRow = (
    _index: number,
    row: KasaHareketCashSummaryComparisonRowDto
  ): string => `${row.date}-${row.branchNo}-${row.cashRegisterNo}-${row.status}`;

  protected readonly trackByIssue = (_index: number, row: ImportIssueRow): string => row.issueId;

  protected readonly trackByCashierSummary = (
    _index: number,
    row: KasaHareketCashierSummaryDto
  ): string => row.cashierCode || row.cashierName;

  protected readonly trackByMovementPaymentSummary = (
    _index: number,
    row: KasaHareketMovementPaymentSummaryDto
  ): string => `${row.paymentType}-${row.paymentTypeName}`;

  protected readonly trackByCashSummaryPayment = (
    _index: number,
    row: KasaHareketCashSummaryPaymentDto
  ): string => `${row.paymentTypeId}-${row.accountCode}`;

  protected readonly trackByCashSummaryDocument = (
    _index: number,
    row: KasaHareketCashSummaryDocumentDto
  ): string => row.documentNo || `${row.documentSerie}-${row.documentOrderNo}`;

  protected readonly trackByReceipt = (_index: number, row: KasaHareketReceiptDto): string =>
    row.invoiceGuid || `${row.branchNo}-${row.cashRegisterNo}-${row.receiptNo}`;

  protected readonly trackByMissingReceipt = (_index: number, row: number): number => row;

  protected isSelectedComparisonRow(row: KasaHareketCashSummaryComparisonRowDto): boolean {
    const selected = this.selectedComparisonRow();

    return !!selected
      && selected.date === row.date
      && selected.branchNo === row.branchNo
      && selected.cashRegisterNo === row.cashRegisterNo
      && selected.status === row.status;
  }

  private runScheduledImport(): void {
    const request = this.buildScheduledImportRequest();
    const statusDate = request.date || this.today;

    this.importLoading.set(true);
    this.feedback.set(null);
    this.lastImportResult.set(null);
    this.refreshTransferStatus(statusDate, statusDate);

    this.kasaIslemleriService
      .runKasaHareketZamanliAktarim(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.importLoading.set(false);
          this.refreshTransferStatus(statusDate, statusDate);
        })
      )
      .subscribe({
        next: (result: KasaHareketImportResultDto) => this.handleImportResult(result),
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Zamanli import calismadi',
            message: this.getErrorMessage(error, 'Zamanli kasa hareket import istegi basarisiz oldu.')
          });
        }
      });
  }

  private handleImportResult(result: KasaHareketImportResultDto): void {
    this.lastImportResult.set(result);
    this.feedback.set({
      tone: result.errors?.length ? 'error' : 'success',
      title: result.errors?.length ? 'Import hata ile tamamlandi' : 'Import tamamlandi',
      message: `${result.processedFiles ?? 0} dosya, ${result.processedInvoices ?? 0} fis islendi.`
    });
  }

  private loadCashRegisters(branchNo: number | null): void {
    const requestId = ++this.cashRegisterRequestId;

    this.cashRegisters.set([]);
    this.selectedCashRegisterNos.set([]);
    this.scopeForm.controls.cashRegisterNo.reset(null, { emitEvent: false });
    this.scopeForm.controls.cashRegisterNo.disable({ emitEvent: false });
    this.scopeVersion.update((value) => value + 1);

    if (!branchNo) {
      this.cashRegistersLoading.set(false);
      return;
    }

    this.cashRegistersLoading.set(true);

    this.kasaIslemleriService
      .getKasaHareketKasalar(branchNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.cashRegisterRequestId) {
            this.cashRegistersLoading.set(false);
          }
        })
      )
      .subscribe({
        next: (cashRegisters: KasaHareketCashRegisterDto[]) => {
          if (requestId !== this.cashRegisterRequestId) {
            return;
          }

          const sorted = [...(cashRegisters ?? [])].sort(
            (left, right) => left.cashRegisterNo - right.cashRegisterNo
          );
          this.cashRegisters.set(sorted);
          this.selectedCashRegisterNos.set(sorted.map((item) => item.cashRegisterNo));
          this.scopeForm.controls.cashRegisterNo.enable({ emitEvent: false });
          this.scopeVersion.update((value) => value + 1);
        },
        error: (error: unknown) => {
          if (requestId !== this.cashRegisterRequestId) {
            return;
          }

          this.cashRegisters.set([]);
          this.feedback.set({
            tone: 'error',
            title: 'Kasalar yuklenemedi',
            message: this.getErrorMessage(error, 'Secilen subenin kasa listesi alinamadi.')
          });
        }
      });
  }

  protected toggleCashRegister(cashRegisterNo: number): void {
    const current = this.selectedCashRegisterNos();
    if (current.includes(cashRegisterNo)) {
      this.selectedCashRegisterNos.set(current.filter((no) => no !== cashRegisterNo));
    } else {
      this.selectedCashRegisterNos.set([...current, cashRegisterNo].sort((a, b) => a - b));
    }
  }

  protected isCashRegisterSelected(cashRegisterNo: number): boolean {
    return this.selectedCashRegisterNos().includes(cashRegisterNo);
  }

  protected selectAllCashRegisters(): void {
    this.selectedCashRegisterNos.set(this.cashRegisters().map((item) => item.cashRegisterNo));
  }

  protected clearCashRegisters(): void {
    this.selectedCashRegisterNos.set([]);
  }

  protected async actionHareketAktar(): Promise<void> {
    const dryRun = this.importForm.controls.dryRun.value;
    const confirmed = await this.confirmDialog.confirm({
      title: dryRun ? 'Hareketleri Kontrol Et' : 'Hareketleri Aktar',
      message: dryRun
        ? 'Hareket ve iptal dosyalari okunacak ancak veritabanina kayit yazilmayacak.'
        : 'Secilen tarih, sube ve kasalardaki hareketler ile iptal belgeleri ara tabloya aktarilacak.',
      confirmText: dryRun ? 'Kontrol Et' : 'Aktar',
      tone: 'info'
    });
    if (!confirmed) {
      return;
    }
    this.importForm.controls.importType.setValue('normal');
    this.runImport();
  }

  protected async actionHareketSil(): Promise<void> {
    const date = this.importForm.controls.startDate.value.trim();
    const branchNo = this.getSelectedBranchNo();
    const confirmed = await this.confirmDialog.confirm({
      title: 'Hareketleri Sil',
      message: `${date || 'Secili tarih'} / ${branchNo ? `Sube ${branchNo}` : 'tum subeler'} ara tablo hareketleri silinecek.`,
      confirmText: 'Evet, Sil',
      tone: 'danger'
    });
    if (!confirmed) {
      return;
    }
    this.runProcedure('staging-delete');
  }

  protected async actionMikroAktar(): Promise<void> {
    const date = this.importForm.controls.startDate.value.trim();
    const branchNo = this.getSelectedBranchNo();
    const confirmed = await this.confirmDialog.confirm({
      title: 'Mikroya Aktar',
      message: `${date || 'Secili gun'} / ${branchNo ? `Sube ${branchNo}` : 'tum subeler'} bekleyen hareketleri Mikroya aktarilacak.`,
      confirmText: 'Evet, Aktar',
      tone: 'info'
    });
    if (!confirmed) {
      return;
    }
    this.runProcedure('mikro-transfer');
  }

  protected async actionMikroAktar2(): Promise<void> {
    const startDate = this.importForm.controls.startDate.value.trim();
    const endDate = this.importForm.controls.endDate.value.trim();
    const confirmed = await this.confirmDialog.confirm({
      title: 'Toplu Mikro Aktarimi',
      message: `${startDate || 'Baslangic'} - ${endDate || 'Bitis'} araligindaki tum subelerin bekleyen hareketleri Mikroya aktarilacak.`,
      confirmText: 'Evet, Aktar',
      tone: 'info'
    });
    if (!confirmed) {
      return;
    }
    this.runProcedure('mikro-range-transfer');
  }

  protected async actionMikroSil(): Promise<void> {
    const branchNo = this.getSelectedBranchNo();
    if (!branchNo) {
      this.feedback.set({
        tone: 'error',
        title: 'Sube secin',
        message: 'Mikrodan silme islemi tum subelere uygulanamaz. Once tek bir sube secin.'
      });
      return;
    }

    const startDate = this.importForm.controls.startDate.value.trim();
    const endDate = this.importForm.controls.endDate.value.trim() || startDate;
    if (!this.validateDateRange(startDate, endDate, 'Mikro silme tarihleri eksik veya hatali.')) {
      return;
    }

    const dateLabel = startDate === endDate ? startDate : `${startDate} - ${endDate}`;
    const confirmed = await this.confirmDialog.confirm({
      title: 'Mikrodan Sil',
      message: `${dateLabel || 'Secili tarih'} / Sube ${branchNo} POS evraklari Mikrodan silinecek. Baska bir tarih silinmeyecek.`,
      confirmText: 'Evet, Sil',
      tone: 'danger'
    });
    if (!confirmed) {
      return;
    }
    this.runProcedure('mikro-delete');
  }

  protected actionReport(): void {
    const start = this.importForm.controls.startDate.value;
    if (start) {
      this.reportForm.controls.date.setValue(start);
    }
    this.activeTab.set('rapor');
    this.loadReport();
  }

  protected actionOpenLog(): void {
    const el = document.getElementById('log-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  private buildImportRequest(startDate: string, endDate: string): KasaHareketImportHttpRequest {
    const branchNo = this.getSelectedBranchNo();
    const selectedNos = this.selectedCashRegisterNos();

    return {
      startDate,
      endDate,
      branches: branchNo ? [branchNo] : [],
      cashRegisters: selectedNos.length
        ? selectedNos
        : (this.getSelectedCashRegisterNo() ? [this.getSelectedCashRegisterNo()!] : []),
      fileRootPath: this.getOptionalText(this.importForm.controls.fileRootPath.value),
      skipExisting: this.importForm.controls.skipExisting.value,
      dryRun: this.importForm.controls.dryRun.value
    };
  }

  private buildScheduledImportRequest(): KasaHareketScheduledImportHttpRequest {
    return {
      date: this.getOptionalText(this.importForm.controls.scheduledDate.value),
      addDay: this.toOptionalNumber(this.importForm.controls.addDay.value),
      fileRootPath: this.getOptionalText(this.importForm.controls.fileRootPath.value),
      skipExisting: this.importForm.controls.skipExisting.value,
      dryRun: this.importForm.controls.dryRun.value
    };
  }

  private buildReportRequest(date: string) {
    const source = this.reportForm.controls.source.value;
    return {
      date,
      branchNo: this.getSelectedBranchNo(),
      cashRegisterNo: this.getSelectedCashRegisterNo(),
      source: source && source !== 'all' ? source : undefined
    };
  }

  private buildComparisonRequest(date: string) {
    return {
      ...this.buildReportRequest(date),
      tolerance: this.toOptionalNumber(this.comparisonForm.controls.tolerance.value) ?? 0.01
    };
  }

  private buildProcedureRequest(
    action: KasaHareketProcedureAction
  ): Observable<KasaHareketProcedureResultDto> | null {
    const importStart = this.importForm.controls.startDate.value.trim();
    const importEnd = this.importForm.controls.endDate.value.trim();

    if (action === 'mikro-range-transfer') {
      const startDate = importStart;
      const endDate = importEnd;

      if (!this.validateDateRange(startDate, endDate, 'Aralik aktarim tarihleri eksik veya hatali.')) {
        return null;
      }

      return this.kasaIslemleriService.transferKasaHareketRangeToMikro({
        startDate,
        endDate
      });
    }

    const actionDate = importStart;
    if (!actionDate) {
      this.feedback.set({
        tone: 'error',
        title: 'Tarih gerekli',
        message: `${this.getProcedureLabel(action)} icin tarih secin.`
      });
      return null;
    }

    if (action === 'staging-delete') {
      const selectedNos = this.selectedCashRegisterNos();
      return this.kasaIslemleriService.deleteKasaHareketStaging({
        date: actionDate,
        branchNo: this.getSelectedBranchNo(),
        cashRegisterNo: selectedNos.length === 1 ? selectedNos[0] : this.getSelectedCashRegisterNo()
      });
    }

    if (action === 'mikro-delete') {
      if (!this.validateDateRange(
        actionDate,
        importEnd || actionDate,
        'Mikro silme tarihleri eksik veya hatali.'
      )) {
        return null;
      }

      return this.kasaIslemleriService.deleteKasaHareketFromMikro({
        date: actionDate,
        endDate: importEnd && importEnd !== actionDate ? importEnd : null,
        branchNo: this.getSelectedBranchNo()
      });
    }

    return this.kasaIslemleriService.transferKasaHareketToMikro({
      date: actionDate,
      branchNo: this.getSelectedBranchNo()
    });
  }

  protected refreshSelectedTransferStatus(): void {
    const startDate = this.importForm.controls.startDate.value.trim();
    const endDate = this.importForm.controls.endDate.value.trim() || startDate;
    if (!this.validateDateRange(startDate, endDate, 'Durum tarih araligi eksik veya hatali.')) {
      return;
    }

    this.refreshTransferStatus(startDate, endDate);
  }

  private refreshTransferStatus(startDate: string, endDate: string): void {
    if (!startDate || !endDate) {
      return;
    }

    const requestId = ++this.transferStatusRequestId;
    this.transferStatusLoading.set(true);
    this.kasaIslemleriService
      .getKasaHareketTransferStatus(this.buildTransferStatusRequest(startDate, endDate))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.transferStatusRequestId) {
            this.transferStatusLoading.set(false);
          }
        })
      )
      .subscribe({
        next: (status: KasaHareketTransferStatusDto) => {
          if (requestId === this.transferStatusRequestId) {
            this.transferStatus.set(status);
          }
        },
        error: () => undefined
      });
  }

  private buildTransferStatusRequest(startDate: string, endDate: string) {
    const selectedCashRegisters = this.selectedCashRegisterNos();
    return {
      startDate,
      endDate,
      branchNo: this.getSelectedBranchNo(),
      cashRegisterNo:
        selectedCashRegisters.length === 1 ? selectedCashRegisters[0] : null,
      cashRegisterNos:
        selectedCashRegisters.length > 1 ? selectedCashRegisters : undefined
    };
  }

  private getProcedureDateRange(action: KasaHareketProcedureAction): [string, string] {
    if (action === 'mikro-range-transfer') {
      const startDate = this.importForm.controls.startDate.value.trim();
      return [startDate, this.importForm.controls.endDate.value.trim() || startDate];
    }

    const actionDate = this.importForm.controls.startDate.value.trim();
    const endDate = action === 'mikro-delete'
      ? this.importForm.controls.endDate.value.trim() || actionDate
      : actionDate;
    return [actionDate, endDate];
  }

  private buildIssueRow(
    issue: KasaHareketImportIssueDto,
    severity: 'Hata' | 'Uyari',
    index: number
  ): ImportIssueRow {
    return {
      ...issue,
      severity,
      displayMessage: this.sanitizeIssueMessage(issue.message),
      issueId: [
        severity,
        issue.branchNo ?? 'sube',
        issue.cashRegisterNo ?? 'kasa',
        issue.file ?? 'file',
        issue.receiptNo ?? 'fis',
        issue.lineNo ?? index,
        index
      ].join('|')
    };
  }

  private sanitizeIssueMessage(message: string | null | undefined): string {
    const normalized = (message ?? '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!normalized) {
      return 'Bilinmeyen aktarim hatasi.';
    }

    return normalized.length > 500 ? `${normalized.slice(0, 500).trimEnd()}...` : normalized;
  }

  private sortReportRows(rows: KasaHareketReportRowDto[]): KasaHareketReportRowDto[] {
    return [...rows].sort(
      (left, right) =>
        left.branchNo - right.branchNo ||
        left.cashRegisterNo - right.cashRegisterNo ||
        left.date.localeCompare(right.date)
    );
  }

  private sortComparisonRows(
    rows: KasaHareketCashSummaryComparisonRowDto[]
  ): KasaHareketCashSummaryComparisonRowDto[] {
    return [...rows].sort(
      (left, right) =>
        left.branchNo - right.branchNo ||
        left.cashRegisterNo - right.cashRegisterNo ||
        left.status.localeCompare(right.status, 'tr')
    );
  }

  private normalizeComparisonDetail(detail: KasaHareketDetailDto): KasaHareketDetailDto {
    return {
      ...detail,
      summary: {
        ...detail.summary,
        missingReceiptNos: detail.summary?.missingReceiptNos ?? []
      },
      cashierSummaries: detail.cashierSummaries ?? [],
      movementPaymentSummaries: detail.movementPaymentSummaries ?? [],
      cashSummaryPayments: detail.cashSummaryPayments ?? [],
      cashSummaryDocuments: detail.cashSummaryDocuments ?? [],
      receipts: detail.receipts ?? [],
      canceledReceipts: detail.canceledReceipts ?? []
    };
  }

  protected getComparisonStatusClass(status: string | null | undefined): string {
    switch (status) {
      case 'balanced':
        return 'status-balanced';
      case 'difference':
        return 'status-difference';
      case 'missing-cash-summary':
        return 'status-missing-summary';
      case 'missing-movement':
        return 'status-missing-movement';
      default:
        return 'status-unknown';
    }
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = fileName;
    anchor.rel = 'noopener';
    anchor.click();
    URL.revokeObjectURL(objectUrl);
  }

  private toCompactDate(date: string): string {
    return this.toDateQueryValue(date).replace(/-/g, '');
  }

  private validateDateRange(startDate: string, endDate: string, message: string): boolean {
    if (!startDate || !endDate || startDate > endDate) {
      this.feedback.set({
        tone: 'error',
        title: 'Tarih araligi hatali',
        message
      });
      return false;
    }

    return true;
  }

  protected getSelectedBranchNo(): number | null {
    return this.toOptionalNumber(this.scopeForm.getRawValue().branchNo);
  }

  protected getSelectedCashRegisterNo(): number | null {
    return this.toOptionalNumber(this.scopeForm.getRawValue().cashRegisterNo);
  }

  private getOptionalText(value: string | null | undefined): string | null {
    const trimmedValue = value?.trim() ?? '';
    return trimmedValue || null;
  }

  private toOptionalNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    const numericValue = Number(value);

    return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : null;
  }

  private toSafeNumber(value: number | null | undefined): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  }

  private formatJson(value: unknown): string {
    return JSON.stringify(value, null, 2);
  }

  private getToday(): string {
    return formatDateOnly(new Date());
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (typeof error !== 'object' || error === null) {
      return fallback;
    }

    const httpError = error as { error?: unknown; message?: unknown };

    if (typeof httpError.error === 'string' && httpError.error.trim()) {
      return httpError.error;
    }

    if (typeof httpError.error === 'object' && httpError.error !== null) {
      const body = httpError.error as Record<string, unknown>;
      const bodyMessage = body['message'] ?? body['title'] ?? body['detail'];

      if (typeof bodyMessage === 'string' && bodyMessage.trim()) {
        return bodyMessage;
      }
    }

    if (typeof httpError.message === 'string' && httpError.message.trim()) {
      return httpError.message;
    }

    return fallback;
  }

  private getReportExportColumns(): readonly ExcelExportColumn<KasaHareketReportRowDto>[] {
    return [
      { label: 'Tarih', value: 'date', type: 'date' },
      { label: 'Sube No', value: 'branchNo', type: 'number' },
      { label: 'Sube', value: 'branchName' },
      { label: 'Kasa', value: 'cashRegisterNo', type: 'number' },
      { label: 'Kaynak', value: (row) => row.posSourceName || 'Eski Kasa' },
      { label: 'Net', value: 'netAmount', type: 'currency' },
      { label: 'Trendyol', value: (row) => row.trendyolAmount ?? 0, type: 'currency' },
      { label: 'Gider', value: 'expense', type: 'currency' },
      { label: 'Cek', value: 'checkAmount', type: 'currency' },
      { label: 'Fark', value: 'difference', type: 'currency' }
    ];
  }

  private toDateQueryValue(value: string | null | undefined): string {
    const textValue = value?.trim() ?? '';
    return textValue.includes('T') ? textValue.slice(0, 10) : textValue;
  }

  private getComparisonDetailExportSheets(
    detail: KasaHareketDetailDto
  ): readonly ExcelExportSheet<object>[] {
    return [
      {
        sheetName: 'Ozet',
        rows: [detail],
        columns: this.getComparisonDetailSummaryExportColumns()
      },
      {
        sheetName: 'Kasiyer Ozeti',
        rows: detail.cashierSummaries ?? [],
        columns: this.getCashierSummaryExportColumns()
      },
      {
        sheetName: 'Aktarim Odeme',
        rows: detail.movementPaymentSummaries ?? [],
        columns: this.getMovementPaymentExportColumns()
      },
      {
        sheetName: 'Icmal Odeme',
        rows: detail.cashSummaryPayments ?? [],
        columns: this.getCashSummaryPaymentExportColumns()
      },
      {
        sheetName: 'Icmal Belgeleri',
        rows: detail.cashSummaryDocuments ?? [],
        columns: this.getCashSummaryDocumentExportColumns()
      },
      {
        sheetName: 'Fisler',
        rows: detail.receipts ?? [],
        columns: this.getReceiptExportColumns()
      },
      {
        sheetName: 'Iptal Fisler',
        rows: detail.canceledReceipts ?? [],
        columns: this.getReceiptExportColumns()
      },
      {
        sheetName: 'Eksik Fisler',
        rows: this.getMissingReceiptRows(detail),
        columns: this.getMissingReceiptExportColumns()
      }
    ];
  }

  private getComparisonDetailSummaryExportColumns(): readonly ExcelExportColumn<KasaHareketDetailDto>[] {
    return [
      { label: 'Tarih', value: 'date', type: 'date' },
      { label: 'Sube No', value: 'branchNo', type: 'number' },
      { label: 'Sube', value: 'branchName' },
      { label: 'Kasa', value: 'cashRegisterNo', type: 'number' },
      { label: 'Aktarim Z', value: (row) => row.summary.movementZReportAmount, type: 'currency' },
      { label: 'Icmal', value: (row) => row.summary.cashSummaryAmount, type: 'currency' },
      { label: 'Fark', value: (row) => row.summary.differenceAmount, type: 'currency' },
      { label: 'Durum', value: (row) => row.comparison.statusName },
      { label: 'Fis Sayisi', value: (row) => row.summary.receiptCount, type: 'number' },
      { label: 'Donen Fis', value: (row) => row.summary.returnedReceiptCount, type: 'number' },
      { label: 'Iptal Fis', value: (row) => row.summary.canceledReceiptCount, type: 'number' },
      { label: 'Eksik Fis', value: (row) => row.summary.missingReceiptNos.length, type: 'number' },
      { label: 'Min Fis No', value: (row) => row.summary.minReceiptNo, type: 'number' },
      { label: 'Max Fis No', value: (row) => row.summary.maxReceiptNo, type: 'number' },
      { label: 'Icmal Belge', value: (row) => row.summary.cashSummaryDocumentCount, type: 'number' }
    ];
  }

  private getCashierSummaryExportColumns(): readonly ExcelExportColumn<KasaHareketCashierSummaryDto>[] {
    return [
      { label: 'Kasiyer Kodu', value: 'cashierCode' },
      { label: 'Kasiyer', value: 'cashierName' },
      { label: 'Fis', value: 'receiptCount', type: 'number' },
      { label: 'Satir', value: 'lineCount', type: 'number' },
      { label: 'Net', value: 'netAmount', type: 'currency' },
      { label: 'Gider', value: 'expense', type: 'currency' },
      { label: 'Cek', value: 'checkAmount', type: 'currency' },
      { label: 'Z Raporu', value: 'zReportAmount', type: 'currency' }
    ];
  }

  private getMovementPaymentExportColumns(): readonly ExcelExportColumn<KasaHareketMovementPaymentSummaryDto>[] {
    return [
      { label: 'Odeme Tipi', value: 'paymentType', type: 'number' },
      { label: 'Odeme Adi', value: 'paymentTypeName' },
      { label: 'Adet', value: 'paymentCount', type: 'number' },
      { label: 'Tutar', value: 'amount', type: 'currency' }
    ];
  }

  private getCashSummaryPaymentExportColumns(): readonly ExcelExportColumn<KasaHareketCashSummaryPaymentDto>[] {
    return [
      { label: 'Odeme Tipi', value: 'paymentTypeId', type: 'number' },
      { label: 'Odeme Adi', value: 'paymentTypeName' },
      { label: 'Hesap Kodu', value: 'accountCode' },
      { label: 'Fis', value: 'slipCount', type: 'number' },
      { label: 'Tutar', value: 'amount', type: 'currency' },
      { label: 'Karsilastirmada', value: 'isIncludedInComparison', type: 'boolean' }
    ];
  }

  private getCashSummaryDocumentExportColumns(): readonly ExcelExportColumn<KasaHareketCashSummaryDocumentDto>[] {
    return [
      { label: 'Belge No', value: 'documentNo' },
      { label: 'Seri', value: 'documentSerie' },
      { label: 'Sira', value: 'documentOrderNo', type: 'number' },
      { label: 'Kasa', value: 'cashNo', type: 'number' },
      { label: 'Z / Rapor No', value: (row) => row.reportNo ?? row.zReportNo, type: 'text' },
      { label: 'Kasiyer', value: 'cashierName' },
      { label: 'Yonetici', value: 'managerName' },
      { label: 'Tarih', value: 'summaryDate', type: 'date' },
      { label: 'Toplam', value: 'totalAmount', type: 'currency' },
      { label: 'Odeme Satiri', value: 'paymentLineCount', type: 'number' },
      { label: 'Olusturma', value: 'createDate', type: 'datetime' }
    ];
  }

  private getReceiptExportColumns(): readonly ExcelExportColumn<KasaHareketReceiptDto>[] {
    return [
      { label: 'Fis No', value: 'receiptNo', type: 'number' },
      { label: 'Tarih', value: 'date', type: 'date' },
      { label: 'Saat', value: 'time' },
      { label: 'Sube', value: 'branchNo', type: 'number' },
      { label: 'Kasa', value: 'cashRegisterNo', type: 'number' },
      { label: 'Z No', value: 'zNo' },
      { label: 'Belge Tipi', value: 'documentKindName' },
      { label: 'Kasiyer Kodu', value: 'cashierCode' },
      { label: 'Kasiyer', value: 'cashierName' },
      { label: 'Brut', value: 'grossAmount', type: 'currency' },
      { label: 'Kdv', value: 'taxAmount', type: 'currency' },
      { label: 'Indirim', value: 'discountAmount', type: 'currency' },
      { label: 'Net', value: 'netAmount', type: 'currency' },
      { label: 'Gider', value: 'expenseAmount', type: 'currency' },
      { label: 'Cek', value: 'checkAmount', type: 'currency' },
      { label: 'Z Raporu', value: 'zReportAmount', type: 'currency' },
      { label: 'Satir', value: 'lineCount', type: 'number' },
      { label: 'Odeme', value: 'paymentCount', type: 'number' },
      { label: 'Promosyon', value: 'promotionCount', type: 'number' },
      { label: 'Mali Bellek', value: 'fiscalMemoryCode' },
      { label: 'Sonuc', value: 'processResult' },
      { label: 'Iptal Nedeni', value: 'cancelReason', type: 'number' },
      { label: 'Iptal Nedeni Adi', value: 'cancelReasonName' }
    ];
  }

  private getMissingReceiptRows(detail: KasaHareketDetailDto): MissingReceiptRow[] {
    return (detail.summary.missingReceiptNos ?? []).map((receiptNo) => ({ receiptNo }));
  }

  // ==========================================
  // HAREKET DOSYASI KOPYALAMA & DUZELTME
  // ==========================================
  protected onSourceBranchChange(branchNo: number | null): void {
    if (!branchNo) {
      this.sourceCashRegisters.set([]);
      this.dosyaForm.controls.sourceCashRegisterNo.setValue(null);
      return;
    }
    this.kasaIslemleriService
      .getKasaHareketKasalar(branchNo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (regs: KasaHareketCashRegisterDto[]) => {
          if (this.dosyaForm.controls.sourceBranchNo.value === branchNo) {
            this.sourceCashRegisters.set(regs);
          }
        },
        error: () => {
          if (this.dosyaForm.controls.sourceBranchNo.value === branchNo) {
            this.sourceCashRegisters.set([]);
          }
        }
      });
  }

  protected fetchDosyaBilgisi(): void {
    const branchNo = this.dosyaForm.controls.sourceBranchNo.value;
    const cashNo = this.dosyaForm.controls.sourceCashRegisterNo.value;
    const date = this.dosyaForm.controls.date.value;
    if (!branchNo || cashNo === null || cashNo === undefined) {
      this.feedback.set({
        tone: 'error',
        title: 'Eksik Bilgi',
        message: 'Lütfen kaynak şube ve kasa seçimini yapınız.'
      });
      return;
    }
    this.dosyaBilgiLoading.set(true);
    this.kasaIslemleriService
      .getKasaHareketDosyaBilgisi({ branchNo, cashRegisterNo: cashNo, date })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.dosyaBilgiLoading.set(false))
      )
      .subscribe({
        next: (res: KasaHareketDosyaBilgiDto) => {
          this.dosyaBilgi.set(res);
          this.feedback.set({
            tone: res.sourceFileExists ? 'success' : 'info',
            title: 'Dosya Bilgisi Alındı',
            message: res.sourceFileExists
              ? (cashNo === 0 ? res.sourceFilePath : `Dosya mevcut (${res.sourceFileSizeBytes ?? 0} byte).`)
              : 'Belirtilen kasa ve tarihe ait hareket dosyası bulunamadı.'
          });
        },
        error: (err: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Hata',
            message: this.getErrorMessage(err, 'Dosya bilgisi alınamadı.')
          });
        }
      });
  }

  protected fetchDosyaIcerigi(): void {
    const branchNo = this.dosyaForm.controls.sourceBranchNo.value;
    const cashNo = this.dosyaForm.controls.sourceCashRegisterNo.value;
    const date = this.dosyaForm.controls.date.value;
    if (!branchNo || cashNo === null || cashNo === undefined) {
      this.feedback.set({
        tone: 'error',
        title: 'Eksik Bilgi',
        message: 'Lütfen kaynak şube ve kasa numarasını seçiniz.'
      });
      return;
    }
    if (cashNo === 0) {
      this.feedback.set({
        tone: 'info',
        title: 'Bilgi',
        message: 'Dosya içeriğini görüntülemek için lütfen belirli tek bir kasa seçiniz.'
      });
      return;
    }
    this.dosyaIcerikLoading.set(true);
    this.kasaIslemleriService
      .getKasaHareketDosyaIcerigi({ branchNo, cashRegisterNo: cashNo, date })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.dosyaIcerikLoading.set(false))
      )
      .subscribe({
        next: (res: KasaHareketDosyaIcerikDto) => {
          this.dosyaIcerik.set(res);
        },
        error: (err: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Hata',
            message: this.getErrorMessage(err, 'Dosya içeriği okunamadı.')
          });
        }
      });
  }

  protected async executeDosyaKopyala(): Promise<void> {
    const branchNo = this.dosyaForm.controls.sourceBranchNo.value;
    const cashNo = this.dosyaForm.controls.sourceCashRegisterNo.value;
    const date = this.dosyaForm.controls.date.value;
    const overwrite = this.dosyaForm.controls.overwrite.value;

    if (!branchNo || cashNo === null || cashNo === undefined) {
      this.feedback.set({
        tone: 'error',
        title: 'Eksik Bilgi',
        message: 'Kaynak şube ve kasa seçimi zorunludur.'
      });
      return;
    }

    const targetDesc = cashNo === 0 ? 'TÜM kasalara ait' : `${cashNo}. kasa`;
    const confirmed = await this.confirmDialog.confirm({
      title: 'Merkez Klasöre Kopyalama',
      message: `${branchNo}. şube ${targetDesc} hareket dosyasını merkez klasöre kopyalamak istediğinize emin misiniz?`,
      confirmText: 'Kopyala',
      tone: 'info'
    });
    if (!confirmed) {
      return;
    }

    this.dosyaKopyalaLoading.set(true);
    this.kasaIslemleriService
      .kopyalaKasaHareketDosyasi({
        branchNo,
        cashRegisterNo: cashNo,
        date,
        overwrite
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.dosyaKopyalaLoading.set(false))
      )
      .subscribe({
        next: (res: KasaHareketDosyaKopyalaResultDto) => {
          this.dosyaKopyalaResult.set(res);
          this.feedback.set({
            tone: res.success ? 'success' : 'error',
            title: res.success ? 'Kopyalama Basarili' : 'Kopyalama Basarisiz',
            message: res.message
          });
          this.fetchDosyaBilgisi();
        },
        error: (err: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Kopyalama Hatasi',
            message: this.getErrorMessage(err, 'Dosya kopyalama islemi sirasinda hata olustu.')
          });
        }
      });
  }

  // ==========================================
  // EK RAPORLAR & KONTROLLER
  // ==========================================
  protected selectEkRaporTab(subTab: EkRaporSubTab): void {
    this.activeEkRaporTab.set(subTab);
  }

  protected getPosSourceBadgeClass(posSource: string | null | undefined): string {
    switch (posSource) {
      case 'shopigo':
        return 'status-balanced';
      case 'mixed':
        return 'status-warning';
      case 'trendyol':
        return 'status-missing-summary';
      default:
        return 'status-unknown';
    }
  }

  protected fetchEkRapor(): void {
    const subTab = this.activeEkRaporTab();
    const branchNo = this.ekRaporFilterForm.controls.branchNo.value || undefined;
    const date = this.ekRaporFilterForm.controls.date.value;
    const startDate = this.ekRaporFilterForm.controls.startDate.value;
    const endDate = this.ekRaporFilterForm.controls.endDate.value;
    const rawSource = this.ekRaporFilterForm.controls.source.value;
    const source = rawSource && rawSource !== 'all' ? rawSource : undefined;

    if (!this.validateEkRaporDates(subTab, date, startDate, endDate)) {
      return;
    }

    switch (subTab) {
      case 'kasa-z-detay':
        this.kasaZDetayLoading.set(true);
        this.kasaIslemleriService
          .getKasaHareketKasaZDetay({ date, branchNo, source })
          .pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => this.kasaZDetayLoading.set(false))
          )
          .subscribe({
            next: (res: KasaHareketKasaZDetayReportDto) => this.kasaZDetayReport.set(res),
            error: (err: unknown) =>
              this.feedback.set({
                tone: 'error',
                title: 'Hata',
                message: this.getErrorMessage(err, 'Kasa Z Detay raporu alinamadi.')
              })
          });
        break;
      case 'birlik-kart':
        this.birlikKartLoading.set(true);
        this.kasaIslemleriService
          .getKasaHareketBirlikKartRaporu({ date, branchNo, source })
          .pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => this.birlikKartLoading.set(false))
          )
          .subscribe({
            next: (res: KasaHareketBirlikKartReportDto) => this.birlikKartReport.set(res),
            error: (err: unknown) =>
              this.feedback.set({
                tone: 'error',
                title: 'Hata',
                message: this.getErrorMessage(err, 'Birlik Kart raporu alinamadi.')
              })
          });
        break;
      case 'fis-iptal':
        this.fisIptalLoading.set(true);
        this.selectedFisIptalDetay.set(null);
        this.kasaIslemleriService
          .getKasaHareketFisIptalRaporu({ startDate, endDate, branchNo, source })
          .pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => this.fisIptalLoading.set(false))
          )
          .subscribe({
            next: (res: KasaHareketFisIptalReportDto) => this.fisIptalReport.set(res),
            error: (err: unknown) =>
              this.feedback.set({
                tone: 'error',
                title: 'Hata',
                message: this.getErrorMessage(err, 'Fis Iptal raporu alinamadi.')
              })
          });
        break;
      case 'gider-pusulasi':
        this.giderPusulasiLoading.set(true);
        this.selectedGiderPusulasiDetay.set(null);
        this.kasaIslemleriService
          .getKasaHareketGiderPusulasiRaporu({ startDate, endDate, branchNo, source })
          .pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => this.giderPusulasiLoading.set(false))
          )
          .subscribe({
            next: (res: KasaHareketGiderPusulasiReportDto) => this.giderPusulasiReport.set(res),
            error: (err: unknown) =>
              this.feedback.set({
                tone: 'error',
                title: 'Hata',
                message: this.getErrorMessage(err, 'Gider Pusulasi raporu alinamadi.')
              })
          });
        break;
      case 'trendyol':
        this.trendyolLoading.set(true);
        this.kasaIslemleriService
          .getKasaHareketTrendyolRaporu({ startDate, endDate, branchNo, source })
          .pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => this.trendyolLoading.set(false))
          )
          .subscribe({
            next: (res: KasaHareketTrendyolReportDto) => this.trendyolReport.set(res),
            error: (err: unknown) =>
              this.feedback.set({
                tone: 'error',
                title: 'Hata',
                message: this.getErrorMessage(err, 'Trendyol raporu alinamadi.')
              })
          });
        break;
      case 'nakit':
        this.nakitLoading.set(true);
        this.kasaIslemleriService
          .getKasaHareketNakitRaporu({ date, branchNo, source })
          .pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => this.nakitLoading.set(false))
          )
          .subscribe({
            next: (res: KasaHareketNakitReportDto) => this.nakitReport.set(res),
            error: (err: unknown) =>
              this.feedback.set({
                tone: 'error',
                title: 'Hata',
                message: this.getErrorMessage(err, 'Nakit raporu alinamadi.')
              })
          });
        break;
      case 'kdv-uyumsuzluk':
        this.kdvUyumsuzlukLoading.set(true);
        this.kasaIslemleriService
          .getKasaHareketKdvUyumsuzlukRaporu(this.buildKdvUyumsuzlukRequest())
          .pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => this.kdvUyumsuzlukLoading.set(false))
          )
          .subscribe({
            next: (res: KasaHareketVatMismatchReportDto) => this.kdvUyumsuzlukReport.set(res),
            error: (err: unknown) => this.feedback.set({
              tone: 'error', title: 'KDV raporu alinamadi',
              message: this.getErrorMessage(err, 'Fatura KDV uyumsuzluk raporu alinamadi.')
            })
          });
        break;
      case 'magaza-giderleri':
        this.magazaGiderleriLoading.set(true);
        this.clearMagazaGideriQuickFilters();
        this.kasaIslemleriService
          .getKasaHareketMagazaGiderleriRaporu(this.buildMagazaGiderleriRequest())
          .pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => this.magazaGiderleriLoading.set(false))
          )
          .subscribe({
            next: (res: KasaHareketMagazaGiderleriReportDto) => this.magazaGiderleriReport.set(res),
            error: (err: unknown) =>
              this.feedback.set({
                tone: 'error',
                title: 'Hata',
                message: this.getErrorMessage(err, 'Magaza giderleri raporu alinamadi.')
              })
          });
        break;
    }
  }

  protected toggleMagazaGideriTypeFilter(paymentTypeId: number): void {
    this.magazaGideriQuickTypeId.update((current) => (current === paymentTypeId ? null : paymentTypeId));
  }

  protected toggleMagazaGideriBranchFilter(branchNo: number): void {
    this.magazaGideriQuickBranchNo.update((current) => (current === branchNo ? null : branchNo));
  }

  protected clearMagazaGideriQuickFilters(): void {
    this.magazaGideriQuickTypeId.set(null);
    this.magazaGideriQuickBranchNo.set(null);
  }

  protected getMagazaGideriQuickTypeLabel(): string {
    const id = this.magazaGideriQuickTypeId();
    if (id === null) {
      return '';
    }
    const found = this.magazaGideriTypeOptions().find((t) => t.paymentTypeId === id);
    return found ? `${found.paymentTypeId} - ${found.typeName}` : `#${id}`;
  }

  protected getMagazaGideriQuickBranchLabel(): string {
    const branchNo = this.magazaGideriQuickBranchNo();
    if (branchNo === null) {
      return '';
    }
    const found = this.magazaGiderleriReport()?.branchSummaries.find((b) => b.branchNo === branchNo);
    return found ? `${found.branchNo} - ${found.branchName}` : `${branchNo}`;
  }

  protected getMagazaGideriTypeBadgeClass(paymentTypeId: number): string {
    switch (paymentTypeId) {
      case 110:
        return 'type-110';
      case 111:
        return 'type-111';
      case 112:
        return 'type-112';
      case 113:
        return 'type-113';
      default:
        return '';
    }
  }

  protected viewFisIptalDetay(row: KasaHareketFisIptalRowDto): void {
    const documentId = row.documentId || row.faturaGuid;
    if (!documentId) {
      return;
    }
    this.fisIptalDetayLoading.set(true);
    this.kasaIslemleriService
      .getKasaHareketFisIptalDetay(documentId, row.posSource || undefined)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.fisIptalDetayLoading.set(false))
      )
      .subscribe({
        next: (detail: KasaHareketFisIptalDetailDto) => this.selectedFisIptalDetay.set(detail),
        error: (err: unknown) =>
          this.feedback.set({
            tone: 'error',
            title: 'Hata',
            message: this.getErrorMessage(err, 'Fis detaylari alinamadi.')
          })
      });
  }

  protected closeFisIptalDetay(): void {
    this.selectedFisIptalDetay.set(null);
  }

  protected viewGiderPusulasiDetay(row: KasaHareketGiderPusulasiRowDto): void {
    const documentId = row.documentId || row.faturaGuid;
    if (!documentId) {
      return;
    }
    this.giderPusulasiDetayLoading.set(true);
    this.kasaIslemleriService
      .getKasaHareketGiderPusulasiDetay(documentId, row.posSource || undefined)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.giderPusulasiDetayLoading.set(false))
      )
      .subscribe({
        next: (detail: KasaHareketGiderPusulasiDetailDto) => this.selectedGiderPusulasiDetay.set(detail),
        error: (err: unknown) =>
          this.feedback.set({
            tone: 'error',
            title: 'Hata',
            message: this.getErrorMessage(err, 'Gider pusulasi detaylari alinamadi.')
          })
      });
  }

  protected closeGiderPusulasiDetay(): void {
    this.selectedGiderPusulasiDetay.set(null);
  }

  protected exportEkRaporExcel(): void {
    if (this.ekRaporExporting()) {
      return;
    }

    const subTab = this.activeEkRaporTab();
    const branchNo = this.ekRaporFilterForm.controls.branchNo.value || undefined;
    const date = this.ekRaporFilterForm.controls.date.value;
    const startDate = this.ekRaporFilterForm.controls.startDate.value;
    const endDate = this.ekRaporFilterForm.controls.endDate.value;
    const rawSource = this.ekRaporFilterForm.controls.source.value;
    const source = rawSource && rawSource !== 'all' ? rawSource : undefined;

    if (!this.validateEkRaporDates(subTab, date, startDate, endDate)) {
      return;
    }

    let request$: Observable<Blob> | null = null;
    let fileName = '';
    let errorMessage = 'Disa aktarilamadi.';

    switch (subTab) {
      case 'birlik-kart':
        request$ = this.kasaIslemleriService.exportKasaHareketBirlikKartRaporu({
          date,
          branchNo,
          source
        });
        fileName = `birlik-kart-rapor-${this.toCompactDate(date)}.csv`;
        break;
      case 'fis-iptal':
        request$ = this.kasaIslemleriService.exportKasaHareketFisIptalRaporu({
          startDate,
          endDate,
          branchNo,
          source
        });
        fileName =
          `fis-iptal-rapor-${this.toCompactDate(startDate)}-${this.toCompactDate(endDate)}.csv`;
        break;
      case 'gider-pusulasi':
        request$ = this.kasaIslemleriService.exportKasaHareketGiderPusulasiRaporu({
          startDate,
          endDate,
          branchNo,
          source
        });
        fileName =
          `gider-pusulasi-rapor-${this.toCompactDate(startDate)}-${this.toCompactDate(endDate)}.csv`;
        break;
      case 'trendyol':
        request$ = this.kasaIslemleriService.exportKasaHareketTrendyolRaporu({
          startDate,
          endDate,
          branchNo,
          source
        });
        fileName =
          `trendyol-rapor-${this.toCompactDate(startDate)}-${this.toCompactDate(endDate)}.csv`;
        break;
      case 'nakit':
        request$ = this.kasaIslemleriService.exportKasaHareketNakitRaporu({
          date,
          branchNo,
          source
        });
        fileName = `nakit-rapor-${this.toCompactDate(date)}.csv`;
        break;
      case 'kdv-uyumsuzluk':
        request$ = this.kasaIslemleriService.exportKasaHareketKdvUyumsuzlukRaporu(
          this.buildKdvUyumsuzlukRequest()
        );
        fileName =
          `fatura-kdv-uyumsuzluk-${this.toCompactDate(startDate)}-${this.toCompactDate(endDate)}.csv`;
        errorMessage = 'KDV raporu indirilemedi.';
        break;
      case 'kasa-z-detay':
        request$ = this.kasaIslemleriService.exportKasaHareketKasaZDetay({
          date,
          branchNo,
          source
        });
        fileName = `kasa-z-detay-${this.toCompactDate(date)}.csv`;
        break;
      case 'magaza-giderleri':
        request$ = this.kasaIslemleriService.exportKasaHareketMagazaGiderleriRaporu(
          this.buildMagazaGiderleriRequest()
        );
        fileName =
          `magaza-giderleri-${this.toCompactDate(startDate)}-${this.toCompactDate(endDate)}.csv`;
        errorMessage = 'Magaza giderleri raporu indirilemedi.';
        break;
    }

    if (!request$) {
      return;
    }

    this.excelExportErrorMessage.set(null);
    this.ekRaporExporting.set(true);
    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.ekRaporExporting.set(false))
      )
      .subscribe({
        next: (blob: Blob) => this.downloadBlob(blob, fileName),
        error: (err: unknown) =>
          this.excelExportErrorMessage.set(this.getErrorMessage(err, errorMessage))
      });
  }

  private validateEkRaporDates(
    subTab: EkRaporSubTab,
    date: string,
    startDate: string,
    endDate: string
  ): boolean {
    if (
      subTab === 'fis-iptal' ||
      subTab === 'gider-pusulasi' ||
      subTab === 'trendyol' ||
      subTab === 'kdv-uyumsuzluk' ||
      subTab === 'magaza-giderleri'
    ) {
      return this.validateDateRange(
        startDate,
        endDate,
        'Rapor baslangic ve bitis tarihlerini kontrol edin.'
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      this.feedback.set({
        tone: 'error',
        title: 'Tarih hatali',
        message: 'Rapor tarihini secin.'
      });
      return false;
    }

    return true;
  }

  private buildKdvUyumsuzlukRequest(): KasaHareketVatMismatchReportHttpRequest {
    const form = this.ekRaporFilterForm.controls;
    const transferFilter = form.transferredToMikro.value;
    const rawSource = form.source.value;
    return {
      startDate: form.startDate.value,
      endDate: form.endDate.value,
      branchNo: form.branchNo.value || undefined,
      transferredToMikro: transferFilter === 'all' ? undefined : transferFilter === 'transferred',
      source: rawSource && rawSource !== 'all' ? rawSource : undefined
    };
  }

  private buildMagazaGiderleriRequest(): KasaHareketMagazaGiderleriHttpRequest {
    const form = this.ekRaporFilterForm.controls;
    const trimmedSearch = form.searchText.value.trim();
    const minAmount = form.minAmount.value;
    return {
      startDate: form.startDate.value,
      endDate: form.endDate.value,
      branchNo: form.branchNo.value || undefined,
      paymentTypeId: form.paymentTypeId.value || undefined,
      searchText: trimmedSearch.length > 0 ? trimmedSearch : undefined,
      minAmount: minAmount !== null && minAmount !== undefined && !Number.isNaN(Number(minAmount))
        ? Number(minAmount)
        : undefined
    };
  }

  private getMissingReceiptExportColumns(): readonly ExcelExportColumn<MissingReceiptRow>[] {
    return [
      { label: 'Eksik Fis No', value: 'receiptNo', type: 'number' }
    ];
  }
}
