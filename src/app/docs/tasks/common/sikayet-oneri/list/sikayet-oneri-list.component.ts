import { CommonModule } from '@angular/common';
import { Component, DestroyRef, HostListener, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import type {
  ChangeFeedbackStatusHttpRequest,
  CreateFeedbackItemHttpRequest,
  FeedbackItemDto,
  FeedbackItemType,
  FeedbackManagementListHttpRequest,
  FeedbackPriority,
  FeedbackStatus
} from '@interfaces';

import { OrtakIslemlerService } from '../../../../../core/api/module-services/ortak-islemler.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { currentUserHasPermission } from '../../../core/admin-warehouse.helpers';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';

interface FeedbackOption<T extends string> {
  value: T;
  label: string;
}

interface Option<T extends string> {
  value: T | '';
  label: string;
}

interface ActionFeedback {
  tone: 'error' | 'info' | 'success';
  title: string;
  message: string;
}

export type DateRangePreset = 'today' | 'last7' | 'last30' | 'thisMonth' | 'all' | 'custom';

const FEEDBACK_LIST_ALL_PERMISSION = 'ortak-islemler.sikayet-oneri.list-all';
const FEEDBACK_LIST_PERMISSION = 'ortak-islemler.sikayet-oneri.list';
const FEEDBACK_UPDATE_PERMISSION = 'ortak-islemler.sikayet-oneri.update';

function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDefaultDateRange(): { startDate: string; endDate: string } {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29);
  return {
    startDate: formatLocalIsoDate(start),
    endDate: formatLocalIsoDate(today)
  };
}

@Component({
  selector: 'app-sikayet-oneri-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './sikayet-oneri-list.component.html',
  styleUrl: './sikayet-oneri-list.component.scss'
})
export class SikayetOneriListComponent {
  protected readonly page: DocsContentPage = DOCS_PAGES['sikayet-oneri'];
  protected readonly statusOptions: readonly Option<FeedbackStatus>[] = [
    { value: '', label: 'Tümü' },
    { value: 'New', label: 'Yeni' },
    { value: 'Read', label: 'Okundu' },
    { value: 'InProgress', label: 'İşlemde' },
    { value: 'Resolved', label: 'Çözüldü' },
    { value: 'Closed', label: 'Kapalı' },
    { value: 'Rejected', label: 'Reddedildi' }
  ];
  protected readonly typeOptions: readonly Option<FeedbackItemType>[] = [
    { value: '', label: 'Tüm Tipler' },
    { value: 'Complaint', label: 'Şikayet' },
    { value: 'Suggestion', label: 'Öneri' }
  ];
  protected readonly updateStatusOptions: readonly FeedbackOption<FeedbackStatus>[] = [
    { value: 'New', label: 'Yeni' },
    { value: 'Read', label: 'Okundu' },
    { value: 'InProgress', label: 'İşlemde' },
    { value: 'Resolved', label: 'Çözüldü' },
    { value: 'Closed', label: 'Kapalı' },
    { value: 'Rejected', label: 'Reddedildi' }
  ];
  protected readonly datePresetOptions: readonly FeedbackOption<Exclude<DateRangePreset, 'custom'>>[] = [
    { value: 'today', label: 'Bugün' },
    { value: 'last7', label: 'Son 7 Gün' },
    { value: 'last30', label: 'Son 30 Gün' },
    { value: 'thisMonth', label: 'Bu Ay' },
    { value: 'all', label: 'Tümü' }
  ];
  protected readonly feedbackTypeOptions: readonly FeedbackOption<FeedbackItemType>[] = [
    { value: 'Complaint', label: 'Şikayet' },
    { value: 'Suggestion', label: 'Öneri' }
  ];
  protected readonly feedbackPriorityOptions: readonly FeedbackOption<FeedbackPriority>[] = [
    { value: 'Low', label: 'Düşük' },
    { value: 'Normal', label: 'Normal' },
    { value: 'High', label: 'Yüksek' }
  ];

  private readonly initialRange = getDefaultDateRange();

  protected readonly filterForm = new FormGroup({
    status: new FormControl<FeedbackStatus | ''>('', { nonNullable: true }),
    type: new FormControl<FeedbackItemType | ''>('', { nonNullable: true }),
    warehouseNo: new FormControl<number | null>(null),
    startDate: new FormControl<string>(this.initialRange.startDate, { nonNullable: true }),
    endDate: new FormControl<string>(this.initialRange.endDate, { nonNullable: true }),
    take: new FormControl<number>(100, {
      nonNullable: true,
      validators: [Validators.min(1), Validators.max(500)]
    })
  });

  protected readonly statusForm = new FormGroup({
    status: new FormControl<FeedbackStatus>('InProgress', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    adminNote: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.maxLength(1000)]
    })
  });

  protected readonly feedbackForm = new FormGroup({
    type: new FormControl<FeedbackItemType>('Complaint', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    priority: new FormControl<FeedbackPriority>('Normal', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    title: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)]
    }),
    message: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(2000)]
    })
  });

  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly ortakIslemlerService = inject(OrtakIslemlerService);

  protected readonly rows = signal<FeedbackItemDto[]>([]);
  protected readonly selectedItem = signal<FeedbackItemDto | null>(null);
  protected readonly feedback = signal<ActionFeedback | null>(null);
  protected readonly createModalOpen = signal(false);
  protected readonly createModelMessage = signal<ActionFeedback | null>(null);
  protected readonly submittingFeedback = signal(false);
  protected readonly isLoading = signal(false);
  protected readonly isDetailLoading = signal(false);
  protected readonly updatingAction = signal<'read' | 'status' | null>(null);
  protected readonly showAdvancedFilters = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly activeDatePreset = signal<DateRangePreset>('last30');
  protected readonly activeStatusFilter = signal<FeedbackStatus | ''>('');
  protected readonly activeTypeFilter = signal<FeedbackItemType | ''>('');

  protected readonly canViewAll = computed(() =>
    currentUserHasPermission(this.authService.currentUser(), FEEDBACK_LIST_ALL_PERMISSION)
  );
  protected readonly canList = computed(() =>
    currentUserHasPermission(this.authService.currentUser(), FEEDBACK_LIST_PERMISSION)
  );
  protected readonly canUpdate = computed(() =>
    currentUserHasPermission(this.authService.currentUser(), FEEDBACK_UPDATE_PERMISSION)
  );

  protected readonly openCount = computed(
    () => this.rows().filter((row) => !this.isFinalStatus(row.status)).length
  );
  protected readonly newCount = computed(
    () => this.rows().filter((row) => row.status === 'New').length
  );
  protected readonly finalCount = computed(
    () => this.rows().filter((row) => this.isFinalStatus(row.status)).length
  );

  protected readonly visibleRows = computed(() => {
    const query = this.searchQuery().trim().toLocaleLowerCase('tr-TR');
    if (!query) {
      return this.rows();
    }

    return this.rows().filter((row) => {
      const haystack = [
        row.title,
        row.message,
        row.adminNote,
        row.warehouseName,
        row.warehouseNo ? String(row.warehouseNo) : '',
        row.createdByFullName,
        row.createdByUsername,
        this.getStatusLabel(row),
        this.getTypeLabel(row)
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('tr-TR');

      return haystack.includes(query);
    });
  });

  protected readonly selectedScopeLabel = computed(() => {
    if (this.canViewAll()) {
      const warehouseNo = this.toOptionalNumber(this.filterForm.getRawValue().warehouseNo);
      return warehouseNo ? `Depo ${warehouseNo}` : 'Tüm Depolar';
    }

    return 'Kendi Kayıtlarım';
  });

  constructor() {
    effect(() => {
      if (this.canViewAll()) {
        this.filterForm.controls.warehouseNo.enable({ emitEvent: false });
        return;
      }

      this.filterForm.controls.warehouseNo.setValue(null, { emitEvent: false });
      this.filterForm.controls.warehouseNo.disable({ emitEvent: false });
    });

    this.loadRows();
  }

  @HostListener('document:keydown.escape')
  protected handleEscapeKey(): void {
    if (this.createModalOpen()) {
      this.closeCreateModal();
    }
  }

  protected setQuickStatus(status: FeedbackStatus | ''): void {
    this.activeStatusFilter.set(status);
    this.filterForm.controls.status.setValue(status);
    this.loadRows();
  }

  protected setQuickType(type: FeedbackItemType | ''): void {
    this.activeTypeFilter.set(type);
    this.filterForm.controls.type.setValue(type);
    this.loadRows();
  }

  protected applyDatePreset(preset: Exclude<DateRangePreset, 'custom'>): void {
    const today = new Date();
    const todayIso = formatLocalIsoDate(today);
    let startDate = '';
    let endDate = '';

    switch (preset) {
      case 'today':
        startDate = todayIso;
        endDate = todayIso;
        break;
      case 'last7':
        startDate = formatLocalIsoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6));
        endDate = todayIso;
        break;
      case 'last30':
        startDate = formatLocalIsoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29));
        endDate = todayIso;
        break;
      case 'thisMonth':
        startDate = formatLocalIsoDate(new Date(today.getFullYear(), today.getMonth(), 1));
        endDate = todayIso;
        break;
      case 'all':
        startDate = '';
        endDate = '';
        break;
    }

    this.activeDatePreset.set(preset);
    this.filterForm.patchValue({ startDate, endDate });
    this.loadRows();
  }

  protected onManualDateChange(): void {
    this.activeDatePreset.set('custom');
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    this.searchQuery.set(input?.value ?? '');
  }

  protected toggleAdvancedFilters(): void {
    this.showAdvancedFilters.update((value) => !value);
  }

  protected loadRows(clearFeedback = true): void {
    if (!this.canList()) {
      this.rows.set([]);
      this.selectedItem.set(null);
      this.feedback.set({
        tone: 'error',
        title: 'Yetki Yok',
        message: 'Şikayet / Öneri listesini görmek için listeleme yetkisi gerekiyor.'
      });
      return;
    }

    const request = this.buildListRequest();
    if (!request) {
      return;
    }

    this.activeStatusFilter.set(this.filterForm.controls.status.value);
    this.activeTypeFilter.set(this.filterForm.controls.type.value);
    this.isLoading.set(true);
    if (clearFeedback) {
      this.feedback.set(null);
    }

    this.ortakIslemlerService
      .getFeedbackManagementItems(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false))
      )
      .subscribe({
        next: (rows: FeedbackItemDto[]) => {
          const list = rows ?? [];
          this.rows.set(list);

          const currentId = this.selectedItem()?.id;
          const nextSelection =
            (currentId ? list.find((row) => row.id === currentId) : null) ?? list[0] ?? null;

          this.selectedItem.set(nextSelection);
          this.patchStatusForm(nextSelection);
        },
        error: (error: unknown) => {
          this.rows.set([]);
          this.selectedItem.set(null);
          this.feedback.set({
            tone: 'error',
            title: 'Liste yüklenemedi',
            message: this.getErrorMessage(error, 'Şikayet / Öneri listesi alınırken hata oluştu.')
          });
        }
      });
  }

  protected clearFilters(): void {
    const defaultRange = getDefaultDateRange();
    this.searchQuery.set('');
    this.activeStatusFilter.set('');
    this.activeTypeFilter.set('');
    this.activeDatePreset.set('last30');
    this.filterForm.reset({
      status: '',
      type: '',
      warehouseNo: null,
      startDate: defaultRange.startDate,
      endDate: defaultRange.endDate,
      take: 100
    });
    this.loadRows();
  }

  protected openDetail(item: FeedbackItemDto): void {
    this.selectedItem.set(item);
    this.patchStatusForm(item);
    this.isDetailLoading.set(true);

    this.ortakIslemlerService
      .getFeedbackManagementDetail(item.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isDetailLoading.set(false))
      )
      .subscribe({
        next: (detail: FeedbackItemDto) => {
          this.selectedItem.set(detail);
          this.patchStatusForm(detail);
          this.rows.update((rows) => rows.map((row) => (row.id === detail.id ? detail : row)));
        },
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Detay yüklenemedi',
            message: this.getErrorMessage(error, 'Kayıt detayı alınırken hata oluştu.')
          });
        }
      });
  }

  protected openCreateModal(): void {
    this.createModalOpen.set(true);
    this.createModelMessage.set(null);
  }

  protected closeCreateModal(): void {
    if (this.submittingFeedback()) {
      return;
    }

    this.createModalOpen.set(false);
    this.createModelMessage.set(null);
  }

  protected setCreateType(type: FeedbackItemType): void {
    this.feedbackForm.controls.type.setValue(type);
  }

  protected setCreatePriority(priority: FeedbackPriority): void {
    this.feedbackForm.controls.priority.setValue(priority);
  }

  protected setStatusSelection(status: FeedbackStatus): void {
    this.statusForm.controls.status.setValue(status);
  }

  protected submitCreateForm(): void {
    if (this.feedbackForm.invalid) {
      this.feedbackForm.markAllAsTouched();
      this.createModelMessage.set({
        tone: 'error',
        title: 'Eksik veya hatalı alan',
        message: 'Lütfen tüm zorunlu alanları doldurunuz.'
      });
      return;
    }

    const formValue = this.feedbackForm.getRawValue();
    const title = formValue.title.trim();
    const message = formValue.message.trim();

    if (!title || !message) {
      this.feedbackForm.markAllAsTouched();
      this.createModelMessage.set({
        tone: 'error',
        title: 'Eksik alan',
        message: 'Başlık ve mesaj alanları boş bırakılamaz.'
      });
      return;
    }

    const request: CreateFeedbackItemHttpRequest = {
      type: formValue.type,
      priority: formValue.priority,
      title,
      message
    };

    this.submittingFeedback.set(true);
    this.createModelMessage.set(null);

    this.ortakIslemlerService
      .createFeedbackItem(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submittingFeedback.set(false))
      )
      .subscribe({
        next: (created: FeedbackItemDto) => {
          this.feedbackForm.reset({
            type: 'Complaint',
            priority: 'Normal',
            title: '',
            message: ''
          });
          this.createModalOpen.set(false);
          this.feedback.set({
            tone: 'success',
            title: 'Kayıt oluşturuldu',
            message: `${this.getTypeLabel(created)} "${created.title}" (${this.getStatusLabel(created)}) olarak iletildi.`
          });
          this.loadRows(false);
        },
        error: (error: unknown) => {
          this.createModelMessage.set({
            tone: 'error',
            title: 'Kayıt oluşturulamadı',
            message: this.getErrorMessage(error, 'Şikayet / Öneri kaydı oluşturulurken hata oluştu.')
          });
        }
      });
  }

  protected markAsRead(): void {
    const item = this.selectedItem();
    if (!item || !this.canUpdate()) {
      return;
    }

    this.updatingAction.set('read');
    this.feedback.set(null);

    this.ortakIslemlerService
      .markFeedbackAsRead(item.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.updatingAction.set(null))
      )
      .subscribe({
        next: (updated: FeedbackItemDto) => this.applyUpdatedItem(updated, 'Okundu işaretlendi'),
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Okundu işaretlenemedi',
            message: this.getErrorMessage(error, 'Okundu işlemi başarısız oldu.')
          });
        }
      });
  }

  protected changeStatus(): void {
    const item = this.selectedItem();
    if (!item || !this.canUpdate()) {
      return;
    }

    if (this.statusForm.invalid) {
      this.statusForm.markAllAsTouched();
      this.feedback.set({
        tone: 'error',
        title: 'Durum eksik',
        message: 'Durum seçimi zorunludur.'
      });
      return;
    }

    const formValue = this.statusForm.getRawValue();
    const request: ChangeFeedbackStatusHttpRequest = {
      status: formValue.status,
      adminNote: formValue.adminNote.trim()
    };

    this.updatingAction.set('status');
    this.feedback.set(null);

    this.ortakIslemlerService
      .changeFeedbackStatus(item.id, request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.updatingAction.set(null))
      )
      .subscribe({
        next: (updated: FeedbackItemDto) => this.applyUpdatedItem(updated, 'Durum güncellendi'),
        error: (error: unknown) => {
          this.feedback.set({
            tone: 'error',
            title: 'Durum güncellenemedi',
            message: this.getErrorMessage(error, 'Durum değişikliği başarısız oldu.')
          });
        }
      });
  }

  protected getStatusLabel(item: Pick<FeedbackItemDto, 'status' | 'statusName'>): string {
    switch (item.status) {
      case 'New':
        return 'Yeni';
      case 'Read':
        return 'Okundu';
      case 'InProgress':
        return 'İşlemde';
      case 'Resolved':
        return 'Çözüldü';
      case 'Closed':
        return 'Kapalı';
      case 'Rejected':
        return 'Reddedildi';
      default:
        return item.statusName || item.status || '-';
    }
  }

  protected getTypeLabel(item: Pick<FeedbackItemDto, 'type' | 'typeName'>): string {
    switch (item.type) {
      case 'Complaint':
        return 'Şikayet';
      case 'Suggestion':
        return 'Öneri';
      default:
        return item.typeName || item.type || '-';
    }
  }

  protected getPriorityLabel(item: Pick<FeedbackItemDto, 'priority' | 'priorityName'>): string {
    switch (item.priority) {
      case 'High':
        return 'Yüksek';
      case 'Low':
        return 'Düşük';
      case 'Normal':
        return 'Normal';
      default:
        return item.priorityName || item.priority || '-';
    }
  }

  protected getStatusTone(status: FeedbackStatus | string | null): string {
    switch (status) {
      case 'Resolved':
      case 'Closed':
        return 'status-success';
      case 'Rejected':
        return 'status-danger';
      case 'InProgress':
        return 'status-info';
      case 'Read':
        return 'status-warn';
      case 'New':
      default:
        return 'status-new';
    }
  }

  protected getPriorityTone(priority: FeedbackPriority | string | null): string {
    switch (priority) {
      case 'High':
        return 'priority-high';
      case 'Low':
        return 'priority-low';
      default:
        return 'priority-normal';
    }
  }

  protected formatWarehouse(item: FeedbackItemDto): string {
    const name = item.warehouseName?.trim();
    if (name && item.warehouseNo) {
      return `${item.warehouseNo} · ${name}`;
    }
    if (name) {
      return name;
    }
    return item.warehouseNo ? `Depo ${item.warehouseNo}` : 'Genel';
  }

  protected formatDateTime(value: string | null | undefined): string {
    const textValue = value?.trim() ?? '';
    if (!textValue) {
      return '-';
    }

    const date = new Date(textValue);
    if (Number.isNaN(date.getTime())) {
      return textValue;
    }

    return new Intl.DateTimeFormat('tr-TR', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(date);
  }

  protected readonly trackByFeedback = (_index: number, item: FeedbackItemDto): string => item.id;

  private buildListRequest(): FeedbackManagementListHttpRequest | null {
    if (this.filterForm.invalid) {
      this.filterForm.markAllAsTouched();
      this.feedback.set({
        tone: 'error',
        title: 'Filtre hatalı',
        message: 'Limit (Take) değeri 1 ile 500 arasında olmalıdır.'
      });
      return null;
    }

    const formValue = this.filterForm.getRawValue();

    return {
      status: formValue.status || null,
      type: formValue.type || null,
      warehouseNo: this.canViewAll() ? this.toOptionalNumber(formValue.warehouseNo) : null,
      startDate: formValue.startDate.trim() || null,
      endDate: formValue.endDate.trim() || null,
      take: this.toOptionalNumber(formValue.take) ?? 100
    };
  }

  private patchStatusForm(item: FeedbackItemDto | null): void {
    this.statusForm.reset({
      status: (item?.status as FeedbackStatus | undefined) ?? 'InProgress',
      adminNote: item?.adminNote ?? ''
    });
  }

  private applyUpdatedItem(updated: FeedbackItemDto, title: string): void {
    this.selectedItem.set(updated);
    this.patchStatusForm(updated);
    this.rows.update((rows) => rows.map((row) => (row.id === updated.id ? updated : row)));
    this.feedback.set({
      tone: 'success',
      title,
      message: `"${updated.title}" kaydı ${this.getStatusLabel(updated)} durumuna alındı.`
    });
  }

  private isFinalStatus(status: FeedbackStatus | string | null): boolean {
    return status === 'Resolved' || status === 'Closed' || status === 'Rejected';
  }

  private toOptionalNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    const numericValue = Number(value);
    return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : null;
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
}
