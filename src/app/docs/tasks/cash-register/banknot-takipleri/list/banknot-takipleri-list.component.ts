import { CommonModule } from '@angular/common';
import { Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import type {
  IFurpaBanknoteTrackApiDto,
  IFurpaBanknoteTrackDailySummaryTotalApiDto,
  IFurpaCreateBanknoteTrackRequestApiDto,
  IFurpaCreateBanknoteTrackResponseApiDto
} from '@interfaces';

import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { DuzeltmeIslemleriService } from '../../../../../core/api/module-services/duzeltme-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import { ApiListTableColumn } from '../../../core/api-list-table/api-list-table.types';
import { ExcelExportColumn } from '../../../core/excel-export/excel-export.utils';
import {
  currentUserHasPermission,
  currentUserCanUseAllWarehouses,
  formatCurrentWarehouseLabel
} from '../../../core/admin-warehouse.helpers';

type WarehouseMode = 'current' | 'all' | 'custom';

const ALL_WAREHOUSES_PERMISSION = 'kasa-islemleri.banknot-takipleri.all-warehouses';

interface ActionFeedback {
  tone: 'error' | 'info' | 'success';
  title: string;
  message: string;
}

function toDateOnly(value: string | null | undefined): string {
  const normalizedValue = value?.trim() ?? '';

  if (!normalizedValue) {
    return '';
  }

  return normalizedValue.includes('T') ? normalizedValue.split('T')[0] ?? normalizedValue : normalizedValue;
}

const AMOUNT_FORMATTER = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function formatAmount(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '';
  }

  return AMOUNT_FORMATTER.format(value);
}

function formatDateDisplay(value: string | null | undefined): string {
  const dateOnly = toDateOnly(value);
  if (!dateOnly) {
    return '';
  }

  const parts = dateOnly.split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }

  return dateOnly;
}

function buildWarehouseLabel(track: IFurpaBanknoteTrackApiDto): string {
  const warehouseName = track.warehouseName?.trim() ?? '';

  if (warehouseName && Number.isFinite(track.warehouseNo)) {
    return `${warehouseName} (${track.warehouseNo})`;
  }

  if (warehouseName) {
    return warehouseName;
  }

  return Number.isFinite(track.warehouseNo) ? `Depo ${track.warehouseNo}` : '';
}

const BANKNOTE_TRACK_COLUMNS: readonly ApiListTableColumn<IFurpaBanknoteTrackApiDto>[] = [
  {
    key: 'banknoteTrackDate',
    label: 'Tarih',
    type: 'date-only',
    tableWidth: '8%',
    printWidth: '9%'
  },
  {
    key: 'warehouseName',
    label: 'Depo',
    resolveValue: (track) => buildWarehouseLabel(track),
    tableWidth: '18%',
    printWidth: '18%'
  },
  {
    key: 'totalAmount',
    label: 'Toplam (TL)',
    resolveValue: (track) => formatAmount(track.totalAmount),
    tableWidth: '9%',
    tableAlign: 'right',
    printWidth: '10%',
    printAlign: 'right'
  },
  {
    key: 'deliveryTotalAmount',
    label: 'Teslim (TL)',
    resolveValue: (track) => formatAmount(track.deliveryTotalAmount),
    tableWidth: '9%',
    tableAlign: 'right',
    printWidth: '10%',
    printAlign: 'right'
  },
  {
    key: 'differenceAmount',
    label: 'Fark (TL)',
    resolveValue: (track) => formatAmount(track.differenceAmount),
    tableWidth: '8%',
    tableAlign: 'right',
    printWidth: '9%',
    printAlign: 'right'
  },
  {
    key: 'deliverer',
    label: 'Teslim Eden',
    tableWidth: '11%',
    printWidth: '11%'
  },
  {
    key: 'receiver',
    label: 'Teslim Alan',
    tableWidth: '11%',
    printWidth: '11%'
  },
  {
    key: 'createDate',
    label: 'Kayıt Tarihi',
    type: 'date',
    tableWidth: '10%',
    printWidth: '12%'
  },
  {
    key: 'banknoteTrackId',
    label: 'ID',
    tableWidth: '8%',
    printWidth: '10%'
  }
];

const BANKNOTE_TRACK_EXPORT_COLUMNS: readonly ExcelExportColumn<IFurpaBanknoteTrackApiDto>[] = [
  { label: 'Tarih', value: 'banknoteTrackDate', type: 'date' },
  { label: 'Şube Kodu', value: 'warehouseNo', type: 'number' },
  { label: 'Şube Adı', value: (track) => track.warehouseName?.trim() ?? '', type: 'text' },
  { label: 'Toplam (TL)', value: 'totalAmount', type: 'currency' },
  { label: 'Teslim (TL)', value: 'deliveryTotalAmount', type: 'currency' },
  { label: 'Fark (TL)', value: 'differenceAmount', type: 'currency' },
  { label: 'Teslim Eden', value: 'deliverer', type: 'text' },
  { label: 'Teslim Alan', value: 'receiver', type: 'text' },
  { label: 'Kayıt Tarihi', value: 'createDate', type: 'datetime' },
  { label: 'ID', value: 'banknoteTrackId', type: 'text' }
];

@Component({
  selector: 'app-banknot-takipleri-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ApiListTableComponent],
  templateUrl: './banknot-takipleri-list.component.html',
  styleUrl: './banknot-takipleri-list.component.scss'
})
export class BanknotTakipleriListComponent {
  protected readonly page: DocsContentPage = DOCS_PAGES['banknot-takipleri'];
  protected readonly tableColumns = BANKNOTE_TRACK_COLUMNS;
  protected readonly exportColumns = BANKNOTE_TRACK_EXPORT_COLUMNS;
  protected readonly filtersForm = new FormGroup({
    targetDate: new FormControl<string>(this.getToday(), {
      nonNullable: true,
      validators: [Validators.required]
    }),
    endDate: new FormControl<string>(this.getToday(), {
      nonNullable: true,
      validators: [Validators.required]
    }),
    search: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.maxLength(100)]
    }),
    customWarehouseNo: new FormControl<number | null>(null)
  });
  protected readonly createForm = new FormGroup({
    banknoteTrackDate: new FormControl<string>(this.getToday(), {
      nonNullable: true,
      validators: [Validators.required]
    }),
    warehouseNo: new FormControl<number | null>(null),
    totalAmount: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0)]
    }),
    deliveryTotalAmount: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0)]
    }),
    deliverer: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(80)]
    }),
    receiver: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(80)]
    })
  });

  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);
  private readonly duzeltmeIslemleriService = inject(DuzeltmeIslemleriService);
  private readonly confirmDialog = inject(AppConfirmDialogService);

  protected readonly warehouseMode = signal<WarehouseMode>('current');
  protected readonly tracks = signal<IFurpaBanknoteTrackApiDto[]>([]);
  protected readonly selectedTrackDetail = signal<IFurpaBanknoteTrackApiDto | null>(null);
  protected readonly createdResponse = signal<IFurpaCreateBanknoteTrackResponseApiDto | null>(null);
  protected readonly feedback = signal<ActionFeedback | null>(null);
  protected readonly createFeedback = signal<ActionFeedback | null>(null);
  protected readonly detailError = signal<string | null>(null);
  protected readonly isCreatePanelOpen = signal(false);
  protected readonly isDetailDialogOpen = computed(
    () => !!this.selectedTrackDetail() || !!this.detailError() || this.isDetailLoading()
  );
  protected readonly isLoading = signal(false);
  protected readonly isDetailLoading = signal(false);
  protected readonly isDeleting = signal(false);
  protected readonly isCreating = signal(false);
  protected readonly isSummaryTotalLoading = signal(false);
  protected readonly lastLoadedDate = signal(this.getToday());
  protected readonly lastLoadedEndDate = signal(this.getToday());
  protected readonly lastLoadedDateRangeLabel = computed(() => {
    const start = formatDateDisplay(this.lastLoadedDate());
    const end = formatDateDisplay(this.lastLoadedEndDate());
    return !end || start === end ? start : `${start} – ${end}`;
  });
  protected readonly maxTargetDate = this.getToday();
  private readonly activeDetailTrackId = signal<string | null>(null);

  protected readonly currentWarehouseNo = computed(
    () => this.authService.currentUser()?.depoNo ?? null
  );
  protected readonly canUseWarehouseScope = computed(() =>
    currentUserCanUseAllWarehouses(this.authService.currentUser(), ALL_WAREHOUSES_PERMISSION)
  );
  protected readonly canDelete = computed(() =>
    currentUserHasPermission(
      this.authService.currentUser(),
      'duzeltme-islemleri.mikro-evrak-duzenleme.banknote-track-delete'
    )
  );
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser())
  );
  protected readonly selectedWarehouseLabel = computed(() => {
    if (!this.canUseWarehouseScope()) {
      return this.currentWarehouseLabel();
    }

    switch (this.warehouseMode()) {
      case 'all':
        return 'Tüm Depolar';
      case 'custom': {
        const warehouseNo = this.toOptionalNumber(this.filtersForm.getRawValue().customWarehouseNo);
        return warehouseNo ? `Depo ${warehouseNo}` : 'Özel Depo';
      }
      case 'current':
      default:
        return this.currentWarehouseLabel();
    }
  });
  protected readonly requestPath = computed(() => {
    const targetDate = this.filtersForm.controls.targetDate.value.trim() || 'YYYY-MM-DD';
    const endDate = this.filtersForm.controls.endDate.value.trim();
    const warehouseNo = this.getRequestedWarehouseNo();
    const params = [`dateToGet=${targetDate}`];

    if (endDate && endDate !== targetDate) {
      params.push(`endDate=${endDate}`);
    }

    if (warehouseNo) {
      params.push(`warehouseNo=${warehouseNo}`);
    }

    const search = this.filtersForm.controls.search.value.trim();
    if (search) {
      params.push(`search=${encodeURIComponent(search)}`);
    }

    return `${this.page.baseRouteOrFile}?${params.join('&')}`;
  });
  protected readonly totalCount = computed(() => this.tracks().length);
  protected readonly totalAmount = computed(() =>
    this.tracks().reduce((total, track) => total + this.toSafeNumber(track.totalAmount), 0)
  );
  protected readonly deliveryTotalAmount = computed(() =>
    this.tracks().reduce(
      (total, track) => total + this.toSafeNumber(track.deliveryTotalAmount),
      0
    )
  );
  protected readonly differenceTotalAmount = computed(() =>
    this.tracks().reduce((total, track) => total + this.toSafeNumber(track.differenceAmount), 0)
  );
  protected readonly differenceSummaryLabel = computed(() => {
    const positiveCount = this.tracks().filter(
      (track) => this.toSafeNumber(track.differenceAmount) > 0
    ).length;
    const negativeCount = this.tracks().filter(
      (track) => this.toSafeNumber(track.differenceAmount) < 0
    ).length;

    return `${positiveCount} pozitif / ${negativeCount} negatif`;
  });

  constructor() {
    this.setCustomWarehouseControlState();
    this.createForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.createdResponse.set(null);
    });
    this.loadTracks();
  }

  protected getSelectedDateRangeLabel(): string {
    const start = formatDateDisplay(this.filtersForm.controls.targetDate.value.trim());
    const end = formatDateDisplay(this.filtersForm.controls.endDate.value.trim());

    if (!start) {
      return end || '-';
    }

    return !end || start === end ? start : `${start} – ${end}`;
  }

  protected loadTracks(): void {
    const targetDate = this.filtersForm.controls.targetDate.value.trim();
    const endDate = this.filtersForm.controls.endDate.value.trim() || targetDate;

    if (!targetDate) {
      this.feedback.set({
        tone: 'error',
        title: 'Tarih gerekli',
        message: 'Banknot takip kayitlarini getirmek icin once baslangic tarihi secin.'
      });
      return;
    }

    if (endDate < targetDate) {
      this.feedback.set({
        tone: 'error',
        title: 'Tarih araligi gecersiz',
        message: 'Bitis tarihi baslangic tarihinden once olamaz.'
      });
      return;
    }

    const inclusiveDayCount = Math.round(
      (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${targetDate}T00:00:00Z`)) / 86_400_000
    ) + 1;
    if (Number.isFinite(inclusiveDayCount) && inclusiveDayCount > 366) {
      this.feedback.set({
        tone: 'error',
        title: 'Tarih araligi cok genis',
        message: 'En fazla 366 gunluk tarih araligi sorgulanabilir.'
      });
      return;
    }

    if (
      this.warehouseMode() === 'custom' &&
      !this.toOptionalNumber(this.filtersForm.getRawValue().customWarehouseNo)
    ) {
      this.feedback.set({
        tone: 'error',
        title: 'Depo gerekli',
        message: 'Ozel depo sorgusu icin depo numarasi girin.'
      });
      return;
    }

    this.feedback.set(null);
    this.detailError.set(null);
    this.selectedTrackDetail.set(null);
    this.activeDetailTrackId.set(null);
    this.isLoading.set(true);

    this.kasaIslemleriService
      .getBanknotTakipleri(
        targetDate,
        this.getRequestedWarehouseNo(),
        this.filtersForm.controls.search.value,
        endDate
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false))
      )
      .subscribe({
        next: (tracks: IFurpaBanknoteTrackApiDto[]) => {
          this.tracks.set(this.sortTracks(tracks ?? []));
          this.lastLoadedDate.set(targetDate);
          this.lastLoadedEndDate.set(endDate);

          if (!tracks?.length) {
            this.feedback.set({
              tone: 'info',
              title: 'Kayit bulunamadi',
              message: 'Secilen tarih araligi ve depo kapsami icin banknot takip kaydi donmedi.'
            });
          }
        },
        error: (error: unknown) => {
          this.tracks.set([]);
          this.selectedTrackDetail.set(null);
          this.feedback.set({
            tone: 'error',
            title: 'Liste getirilemedi',
            message: this.getErrorMessage(error, 'Banknot takip listesi alinirken bir hata olustu.')
          });
        }
      });
  }

  protected updateWarehouseMode(value: string): void {
    if (!this.canUseWarehouseScope()) {
      this.selectWarehouseMode('current');
      return;
    }

    if (value !== 'current' && value !== 'all' && value !== 'custom') {
      return;
    }

    this.selectWarehouseMode(value);
  }

  protected selectWarehouseMode(mode: WarehouseMode): void {
    if (!this.canUseWarehouseScope() && mode !== 'current') {
      this.warehouseMode.set('current');
      this.setCustomWarehouseControlState();
      return;
    }

    if (this.warehouseMode() === mode) {
      return;
    }

    this.warehouseMode.set(mode);
    this.setCustomWarehouseControlState();
  }

  protected openDetail(track: IFurpaBanknoteTrackApiDto): void {
    const banknoteTrackId = this.toSafeText(track.banknoteTrackId);

    this.detailError.set(null);
    this.activeDetailTrackId.set(banknoteTrackId || null);

    if (!banknoteTrackId) {
      this.selectedTrackDetail.set(null);
      this.feedback.set({
        tone: 'error',
        title: 'Detay acilamadi',
        message: 'Secilen kaydin detay anahtari listeden gelmedi.'
      });
      return;
    }

    this.feedback.set(null);
    this.selectedTrackDetail.set(track);
    this.isDetailLoading.set(true);

    this.kasaIslemleriService
      .getBanknotTakipDetayi(banknoteTrackId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isDetailLoading.set(false))
      )
      .subscribe({
        next: (detail: IFurpaBanknoteTrackApiDto) => {
          if (this.activeDetailTrackId() !== banknoteTrackId) {
            return;
          }

          this.selectedTrackDetail.set(detail);
        },
        error: (error: unknown) => {
          if (this.activeDetailTrackId() !== banknoteTrackId) {
            return;
          }

          this.detailError.set(
            this.getErrorMessage(error, 'Banknot takip detayi alinirken bir hata olustu.')
          );
        }
      });
  }

  protected openCreatePanel(): void {
    this.feedback.set(null);
    this.createFeedback.set(null);
    this.resetCreateForm();
    this.isCreatePanelOpen.set(true);
  }

  protected closeCreatePanel(): void {
    if (this.isCreating()) {
      return;
    }

    this.isCreatePanelOpen.set(false);
    this.resetCreateForm();
  }

  protected closeDetail(): void {
    if (this.isDeleting()) {
      return;
    }

    this.activeDetailTrackId.set(null);
    this.selectedTrackDetail.set(null);
    this.detailError.set(null);
    this.isDetailLoading.set(false);
  }

  protected async deleteDetail(): Promise<void> {
    const detail = this.selectedTrackDetail();

    if (!detail || !this.canDelete() || this.isDeleting()) {
      return;
    }

    const banknoteTrackId = this.toSafeText(detail.banknoteTrackId);
    if (!banknoteTrackId) {
      return;
    }

    const confirmed = await this.confirmDialog.prompt({
      title: 'Banknot takip kaydi silinsin mi?',
      message: `${banknoteTrackId} numarali kayit kalici olarak silinecek. Devam etmek icin ID bilgisini yazin.`,
      confirmText: 'Sil',
      cancelText: 'Vazgec',
      tone: 'danger',
      input: {
        label: 'Banknot takip ID',
        placeholder: banknoteTrackId,
        expectedValue: banknoteTrackId,
        required: true
      }
    });

    if (confirmed?.trim() !== banknoteTrackId) {
      return;
    }

    this.isDeleting.set(true);
    this.duzeltmeIslemleriService
      .deleteBanknoteTrack(banknoteTrackId, detail.warehouseNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isDeleting.set(false))
      )
      .subscribe({
        next: () => {
          this.tracks.update((tracks) =>
            tracks.filter((track) => this.toSafeText(track.banknoteTrackId) !== banknoteTrackId)
          );
          this.activeDetailTrackId.set(null);
          this.selectedTrackDetail.set(null);
          this.detailError.set(null);
          this.isDetailLoading.set(false);
          this.feedback.set({
            tone: 'success',
            title: 'Banknot takip silindi',
            message: `${banknoteTrackId} numarali kayit silindi.`
          });
        },
        error: (error: unknown) => {
          this.detailError.set(
            this.getErrorMessage(error, 'Banknot takip kaydi silinemedi.')
          );
        }
      });
  }

  @HostListener('document:keydown.escape')
  protected closeActiveDialogWithEscape(): void {
    if (this.isCreatePanelOpen()) {
      this.closeCreatePanel();
      return;
    }

    if (this.isDetailDialogOpen()) {
      this.closeDetail();
    }
  }
  protected submitCreate(): void {
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      this.createFeedback.set({
        tone: 'error',
        title: 'Form eksik',
        message: 'Yeni kayit icin tarih, tutarlar, teslim eden ve teslim alan alanlari zorunludur.'
      });
      return;
    }

    const request = this.buildCreateRequest();

    this.feedback.set(null);
    this.createFeedback.set(null);
    this.createdResponse.set(null);
    this.isCreating.set(true);

    this.kasaIslemleriService
      .createBanknoteTrack(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isCreating.set(false))
      )
      .subscribe({
        next: (response: IFurpaCreateBanknoteTrackResponseApiDto) => {
          this.createdResponse.set(response);
          this.createFeedback.set({
            tone: response.created ? 'success' : 'info',
            title: response.created ? 'Kayit olusturuldu' : 'Mevcut kayit kullanildi',
            message: response.created
              ? 'Banknot teslim kaydi basariyla olusturuldu.'
              : 'Ayni depo ve gun icin mevcut kayit dondu.'
          });
          this.isCreatePanelOpen.set(true);
          const createdDate = toDateOnly(response.banknoteTrackDate) || this.getToday();
          const currentStart = this.filtersForm.controls.targetDate.value.trim();
          const currentEnd = this.filtersForm.controls.endDate.value.trim();
          if (!currentStart || createdDate < currentStart) {
            this.filtersForm.controls.targetDate.setValue(createdDate);
          }
          if (!currentEnd || createdDate > currentEnd) {
            this.filtersForm.controls.endDate.setValue(createdDate);
          }
          this.createForm.markAsPristine();
          this.loadTracks();
        },
        error: (error: unknown) => {
          this.createFeedback.set({
            tone: 'error',
            title: 'Kayit olusturulamadi',
            message: this.getErrorMessage(error, 'Banknot teslim kaydi olusturulurken bir hata olustu.')
          });
        }
      });
  }

  protected resetCreateForm(): void {
    this.createForm.reset({
      banknoteTrackDate:
        this.filtersForm.controls.endDate.value ||
        this.filtersForm.controls.targetDate.value ||
        this.getToday(),
      warehouseNo:
        this.canUseWarehouseScope() && this.warehouseMode() === 'custom'
          ? this.toOptionalNumber(this.filtersForm.getRawValue().customWarehouseNo) ?? null
          : null,
      totalAmount: null,
      deliveryTotalAmount: null,
      deliverer: '',
      receiver: ''
    });
    this.createdResponse.set(null);
    this.createFeedback.set(null);
  }

  protected loadCreateSummaryTotal(): void {
    if (this.isSummaryTotalLoading()) {
      return;
    }

    const dateToGet = this.createForm.controls.banknoteTrackDate.value.trim();

    if (!dateToGet) {
      this.createFeedback.set({
        tone: 'error',
        title: 'Tarih gerekli',
        message: 'Sayim toplamini almak icin once teslim gununu secin.'
      });
      return;
    }

    this.createFeedback.set(null);
    this.isSummaryTotalLoading.set(true);

    this.kasaIslemleriService
      .getBanknotSayimToplami(dateToGet, this.getCreateWarehouseNo())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSummaryTotalLoading.set(false))
      )
      .subscribe({
        next: (summary: IFurpaBanknoteTrackDailySummaryTotalApiDto) => {
          const summaryTotal = this.toSafeNumber(summary.totalAmount);

          this.createForm.controls.totalAmount.setValue(summaryTotal);
          this.createForm.controls.totalAmount.markAsDirty();
          this.createForm.controls.totalAmount.markAsTouched();

          if (this.toSafeNumber(this.createForm.controls.deliveryTotalAmount.value) === 0) {
            this.createForm.controls.deliveryTotalAmount.setValue(summaryTotal);
            this.createForm.controls.deliveryTotalAmount.markAsDirty();
            this.createForm.controls.deliveryTotalAmount.markAsTouched();
          }

          this.createFeedback.set({
            tone: 'success',
            title: 'Sayim toplami alindi',
            message: `${formatAmount(summary.totalAmount) || '0.00'} TL forma yazildi.`
          });
        },
        error: (error: unknown) => {
          this.createFeedback.set({
            tone: 'error',
            title: 'Sayim toplami alinamadi',
            message: this.getErrorMessage(error, 'Banknot sayim toplami getirilirken bir hata olustu.')
          });
        }
      });
  }

  protected formatDateTime(value: string | null | undefined): string {
    if (!value) {
      return '-';
    }

    const parsedDate = new Date(value);

    if (Number.isNaN(parsedDate.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat('tr-TR', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(parsedDate);
  }

  protected formatCurrency(value: number | null | undefined): string {
    return `${formatAmount(value) || '0,00'} TL`;
  }

  protected copyCreateTotalToDelivery(): void {
    const totalAmount = this.toSafeNumber(this.createForm.controls.totalAmount.value);

    this.createForm.controls.deliveryTotalAmount.setValue(totalAmount);
    this.createForm.controls.deliveryTotalAmount.markAsDirty();
    this.createForm.controls.deliveryTotalAmount.markAsTouched();
    this.createFeedback.set(null);
  }

  protected getCreateScopeLabel(): string {
    if (!this.canUseWarehouseScope()) {
      return this.currentWarehouseLabel();
    }

    const warehouseNo = this.toOptionalNumber(this.createForm.getRawValue().warehouseNo);

    return warehouseNo ? `Depo ${warehouseNo}` : this.currentWarehouseLabel();
  }

  protected getCreateTotalAmount(): number {
    return this.toSafeNumber(this.createForm.controls.totalAmount.value);
  }

  protected getCreateDeliveryTotalAmount(): number {
    return this.toSafeNumber(this.createForm.controls.deliveryTotalAmount.value);
  }

  protected getCreateDifferenceAmount(): number {
    return this.getCreateTotalAmount() - this.getCreateDeliveryTotalAmount();
  }

  protected getDifferenceTone(value: number | null | undefined): 'negative' | 'positive' | 'neutral' {
    const numericValue = this.toSafeNumber(value);

    if (numericValue < 0) {
      return 'negative';
    }

    if (numericValue > 0) {
      return 'positive';
    }

    return 'neutral';
  }

  private buildCreateRequest(): IFurpaCreateBanknoteTrackRequestApiDto {
    const rawValue = this.createForm.getRawValue();

    return {
      banknoteTrackDate: rawValue.banknoteTrackDate,
      totalAmount: this.toSafeNumber(rawValue.totalAmount),
      deliveryTotalAmount: this.toSafeNumber(rawValue.deliveryTotalAmount),
      deliverer: rawValue.deliverer.trim(),
      receiver: rawValue.receiver.trim(),
      warehouseNo: this.canUseWarehouseScope()
        ? this.toOptionalNumber(rawValue.warehouseNo)
        : undefined
    };
  }

  private getCreateWarehouseNo(): number | undefined {
    if (!this.canUseWarehouseScope()) {
      return undefined;
    }

    return this.toOptionalNumber(this.createForm.getRawValue().warehouseNo);
  }

  private getRequestedWarehouseNo(): number | undefined {
    if (!this.canUseWarehouseScope()) {
      return undefined;
    }

    switch (this.warehouseMode()) {
      case 'all':
        return undefined;
      case 'custom':
        return this.toOptionalNumber(this.filtersForm.getRawValue().customWarehouseNo);
      case 'current':
      default:
        return this.currentWarehouseNo() ?? undefined;
    }
  }

  private sortTracks(items: readonly IFurpaBanknoteTrackApiDto[]): IFurpaBanknoteTrackApiDto[] {
    return [...items].sort((left, right) => {
      const rightDate = new Date(right.banknoteTrackDate).getTime();
      const leftDate = new Date(left.banknoteTrackDate).getTime();

      if (rightDate !== leftDate) {
        return rightDate - leftDate;
      }

      return this.toSafeText(right.banknoteTrackId).localeCompare(
        this.toSafeText(left.banknoteTrackId),
        'tr-TR'
      );
    });
  }

  private setCustomWarehouseControlState(): void {
    const control = this.filtersForm.controls.customWarehouseNo;

    if (this.canUseWarehouseScope() && this.warehouseMode() === 'custom') {
      control.enable({ emitEvent: false });
      return;
    }

    control.disable({ emitEvent: false });
  }

  private toSafeNumber(value: unknown): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === 'string' && value.trim()) {
      const parsedValue = Number(value);

      if (Number.isFinite(parsedValue)) {
        return parsedValue;
      }
    }

    return 0;
  }

  private toOptionalNumber(value: unknown): number | undefined {
    const numberValue = this.toSafeNumber(value);

    return numberValue > 0 ? numberValue : undefined;
  }

  private toSafeText(value: unknown): string {
    if (typeof value === 'string') {
      return value.trim();
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
      return `${value}`;
    }

    return '';
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (typeof error !== 'object' || !error) {
      return fallback;
    }

    const possibleError = error as {
      message?: unknown;
      error?: {
        message?: unknown;
        title?: unknown;
        detail?: unknown;
      };
    };
    const apiMessage =
      possibleError.error?.message ?? possibleError.error?.detail ?? possibleError.error?.title;

    if (typeof apiMessage === 'string' && apiMessage.trim()) {
      return apiMessage.trim();
    }

    if (typeof possibleError.message === 'string' && possibleError.message.trim()) {
      return possibleError.message.trim();
    }

    return fallback;
  }

  private getToday(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }
}
