import { CommonModule } from '@angular/common';
import { Component, DestroyRef, Injector, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, Subscription } from 'rxjs';
import type {
  AnnouncementDto,
  AnnouncementSummaryDto,
  CreateFeedbackItemHttpRequest,
  FeedbackItemDto,
  FeedbackItemType,
  FeedbackPriority,
  FeedbackStatus,
  FeedbackSummaryDto,
  HomePriorityItemDto,
  HomePriorityMetricDto,
  HomeWarehousePrioritiesDto
} from '@interfaces';

import { HomeService } from '../../../core/api/module-services/home.service';
import { OrtakIslemlerService } from '../../../core/api/module-services/ortak-islemler.service';
import { AuthService } from '../../../core/auth/services/auth.service';
import {
  currentUserCanUseAllWarehouses,
  formatCurrentWarehouseLabel
} from '../../tasks/core/admin-warehouse.helpers';

interface FeedbackOption<T extends string> {
  value: T;
  label: string;
}

interface FeedbackMessage {
  tone: 'error' | 'info' | 'success';
  title: string;
  text: string;
}

const BACKEND_ROUTE_MAP: Readonly<Record<string, string>> = {
  '/operasyon-islemleri/belge-akis-takibi': '/docs/api/belge-akis-takibi',
  '/operasyon-islemleri/depo-operasyon-paneli': '/docs/api/depo-operasyon-paneli',
  '/operasyon-islemleri/urun-dagilimlari': '/docs/api/urun-dagilimlari',
  '/sevk-islemleri/giden-depolar-arasi-sevkler': '/docs/api/giden-depolar-arasi-sevkler',
  '/sevk-islemleri/giden-firma-sevkleri': '/docs/api/giden-firma-sevkleri',
  '/iade-islemleri/giden-depo-iadeleri': '/docs/api/giden-depo-iadeleri',
  '/iade-islemleri/firma-iadeleri': '/docs/api/firma-iadeleri',
  '/mal-kabul-islemleri/depo-mal-kabulleri': '/docs/api/depo-mal-kabulleri',
  '/siparis-islemleri/verilen-depo-siparisleri': '/docs/api/verilen-depo-siparisleri',
  '/siparis-islemleri/verilen-firma-siparisleri': '/docs/api/verilen-firma-siparisleri',
  '/stok-islemleri/stok-anomali-merkezi': '/docs/api/stok-anomali-merkezi',
  '/ortak-islemler/sikayet-oneri': '/docs/api/sikayet-oneri',
  '/yonetim/sikayet-oneri': '/docs/api/sikayet-oneri'
};
const HOME_WAREHOUSE_PRIORITIES_PERMISSION = 'home.depo-oncelikleri.all-warehouses';
const ANNOUNCEMENT_MANAGEMENT_TASK_ID = 'duyurular';
const MINIMUM_OPERATIONAL_START_DATE = '2026-11-01';

@Component({
  selector: 'app-docs-home-page',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './docs-home-page.component.html',
  styleUrl: './docs-home-page.component.scss'
})
export class DocsHomePageComponent {
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);
  private readonly homeService = inject(HomeService);
  private readonly ortakIslemlerService = inject(OrtakIslemlerService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private prioritiesRequest?: Subscription;

  protected readonly priorityDate = signal(this.getToday());
  private readonly injector = inject(Injector);
  protected readonly priorityDateMode = signal('last30');
  protected readonly priorityStartDate = signal(this.shiftDate(this.getToday(), -29));
  protected readonly priorityEndDate = signal(this.getToday());
  protected readonly priorityWarehouseNoInput = signal('');
  protected readonly warehousePriorities = signal<HomeWarehousePrioritiesDto | null>(null);
  protected readonly prioritiesLoading = signal(false);
  protected readonly prioritiesMessage = signal<FeedbackMessage | null>(null);

  protected readonly feedbackTypeOptions: readonly FeedbackOption<FeedbackItemType>[] = [
    { value: 'Complaint', label: 'Şikayet' },
    { value: 'Suggestion', label: 'Öneri' }
  ];
  protected readonly feedbackPriorityOptions: readonly FeedbackOption<FeedbackPriority>[] = [
    { value: 'Normal', label: 'Normal' },
    { value: 'High', label: 'Yüksek' },
    { value: 'Low', label: 'Düşük' }
  ];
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

  protected readonly feedbackSummary = signal<FeedbackSummaryDto | null>(null);
  protected readonly myFeedbackItems = signal<FeedbackItemDto[]>([]);
  protected readonly announcementSummary = signal<AnnouncementSummaryDto | null>(null);
  protected readonly announcementItems = signal<AnnouncementDto[]>([]);
  protected readonly announcementsLoading = signal(false);
  protected readonly announcementSummaryLoading = signal(false);
  protected readonly announcementMessage = signal<FeedbackMessage | null>(null);
  protected readonly selectedFeedback = signal<FeedbackItemDto | null>(null);
  protected readonly feedbackMessage = signal<FeedbackMessage | null>(null);
  protected readonly feedbackModalOpen = signal(false);
  protected readonly historyOpen = signal(false);
  protected readonly summaryLoading = signal(false);
  protected readonly historyLoading = signal(false);
  protected readonly submittingFeedback = signal(false);

  protected readonly latestStatusLabel = computed(() =>
    this.getStatusLabel(this.feedbackSummary()?.latestStatus ?? null)
  );
  protected readonly latestCreatedLabel = computed(() =>
    this.formatDateTime(this.feedbackSummary()?.latestCreatedAtUtc ?? null)
  );
  protected readonly latestAnnouncementLabel = computed(() =>
    this.formatDateTime(this.announcementSummary()?.latestPublishedAtUtc ?? null)
  );
  protected readonly canOpenAnnouncementManagement = computed(() =>
    this.authService.hasTaskAccess(ANNOUNCEMENT_MANAGEMENT_TASK_ID)
  );
  protected readonly isAdminUser = computed(() =>
    currentUserCanUseAllWarehouses(
      this.authService.currentUser(),
      HOME_WAREHOUSE_PRIORITIES_PERMISSION
    )
  );
  protected readonly priorityScopeLabel = computed(() => {
    const priorities = this.warehousePriorities();

    if (priorities?.warehouseName?.trim() && priorities.warehouseNo) {
      return `${priorities.warehouseName.trim()} (${priorities.warehouseNo})`;
    }

    if (priorities?.warehouseName?.trim()) {
      return priorities.warehouseName.trim();
    }

    if (priorities?.warehouseNo) {
      return `Depo ${priorities.warehouseNo}`;
    }

    return this.isAdminUser() ? 'Tüm Depolar' : this.currentWarehouseLabel();
  });
  constructor() {
    this.applyHomeQueryActions();
    this.loadWarehousePriorities();
    this.loadFeedbackSummary();
    this.loadAnnouncementSummary();
  }

  protected loadWarehousePriorities(refresh = false): void {
    this.prioritiesRequest?.unsubscribe();
    const date = this.priorityDate().trim();
    const isDateRange = this.priorityDateMode() !== 'standard';
    const startDate = this.priorityStartDate().trim();
    const endDate = this.priorityEndDate().trim();

    if (
      isDateRange
        ? !this.isValidPriorityDate(startDate) || !this.isValidPriorityDate(endDate) || startDate > endDate
        : !this.isValidPriorityDate(date)
    ) {
      this.prioritiesMessage.set({
        tone: 'error',
        title: 'Tarih hatalı',
        text: isDateRange
          ? 'Geçerli başlangıç ve bitiş tarihlerini girin. Başlangıç, bitişten sonra olamaz.'
          : 'Depo öncelikleri için geçerli bir tarih seçin.'
      });
      return;
    }

    this.prioritiesLoading.set(true);
    this.prioritiesMessage.set(null);

    this.prioritiesRequest = this.homeService
      .getWarehousePriorities({
        ...(isDateRange ? { startDate, endDate } : { date }),
        ...(refresh ? { refresh: true } : {}),
        warehouseNo: this.isAdminUser() ? this.toOptionalNumber(this.priorityWarehouseNoInput()) : null
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.prioritiesLoading.set(false))
      )
      .subscribe({
        next: (priorities: HomeWarehousePrioritiesDto) => {
          this.warehousePriorities.set({
            ...priorities,
            metrics: priorities.metrics ?? [],
            priorities: (priorities.priorities ?? []).map(item => item.code === 'despatchMetadata'
              ? { ...item, title: 'E-irsaliye kaydı var, Mikro bilgileri doğrulanamadı',
                  description: 'Tekrar göndermeyin. Kontrol adımları için evrakları açın.' }
              : item)
          });
        },
        error: (error: unknown) => {
          this.warehousePriorities.set(null);
          this.prioritiesMessage.set({
            tone: 'error',
            title: 'Öncelikler alınamadı',
            text: this.getErrorMessage(error, 'Depo öncelikleri yüklenirken hata oluştu.')
          });
        }
      });
  }

  protected setPriorityDate(value: string): void {
    this.priorityDate.set(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
      this.loadWarehousePriorities();
    }
  }

  protected setPriorityDateMode(value: string): void {
    this.prioritiesRequest?.unsubscribe();
    this.priorityDateMode.set(value);
    if (value === 'range') return;
    const today = this.getToday();
    const month = today.slice(0, 7) + '-01';
    const previousEnd = this.shiftDate(month, -1);
    const end = value === 'lastMonth' ? previousEnd : value === 'yesterday' ? this.shiftDate(today, -1) : today;
    const start = value === 'lastMonth' ? previousEnd.slice(0, 7) + '-01'
      : value === 'month' ? month : value === 'last30' ? this.shiftDate(today, -29)
      : value === 'last7' ? this.shiftDate(today, -6) : end;
    this.priorityStartDate.set(start);
    this.priorityEndDate.set(end);
    this.loadWarehousePriorities();
  }

  private shiftDate(date: string, days: number): string {
    const result = new Date(date + 'T00:00:00Z');
    result.setUTCDate(result.getUTCDate() + days);
    return result.toISOString().slice(0, 10);
  }

  protected readonly carryEnd = computed(() => {
    const start = this.warehousePriorities()?.startDate;
    return start && start > MINIMUM_OPERATIONAL_START_DATE ? this.shiftDate(start, -1) : '';
  });

  private openingDocuments = false;

  protected opensDocumentsDialog(code: string): boolean {
    return code === 'carryOver' || !!this.warehousePriorities()?.documentCodes?.includes(code);
  }

  protected isMetricActionable(metric: HomePriorityMetricDto): boolean {
    return metric.value > 0 && (!!metric.route || this.opensDocumentsDialog(metric.code));
  }

  protected metricActionLabel(metric: HomePriorityMetricDto): string {
    if (!metric.value) {
      return 'Sorun yok';
    }

    if (this.opensDocumentsDialog(metric.code)) {
      const severity = this.normalize(metric.severity);
      return severity === 'critical' || severity === 'warning'
        ? 'Sorunlu evrakları aç'
        : 'Evrakları incele';
    }

    return metric.route ? 'İlgili ekrana git' : '';
  }

  protected priorityActionLabel(code: string): string {
    return this.opensDocumentsDialog(code) ? 'Evrakları Gör' : 'Ekrana Git';
  }

  protected async openCard(code: string, label: string, count: number, route?: string | null): Promise<void> {
    const board = this.warehousePriorities();
    if (!board || this.prioritiesLoading()) return;
    const carry = code === 'carryOver';
    if (!carry && !board.documentCodes?.includes(code)) {
      this.openPriorityRoute(route);
      return;
    }
    const range = carry ? { startDate: MINIMUM_OPERATIONAL_START_DATE, endDate: this.carryEnd() }
      : board.isDateRange ? { startDate: board.startDate, endDate: board.endDate }
      : { date: board.date };
    if (this.openingDocuments) return;
    this.openingDocuments = true;
    try {
      const [{ PriorityDocumentsDialogComponent }, { Dialog }] = await Promise.all([
        import('./priority-documents-dialog.component'),
        import('@angular/cdk/dialog')
      ]);
      if (this.destroyRef.destroyed || board !== this.warehousePriorities() || this.prioritiesLoading()) return;
      const dialog = this.injector.get(Dialog).open(PriorityDocumentsDialogComponent, {
        width: 'min(1040px, 96vw)', maxWidth: '96vw', maxHeight: '92vh', ariaLabel: label,
        data: { label, count, query: { ...range, warehouseNo: board.warehouseNo, priorityCode: code, page: 1, pageSize: 50 } }
      });
      const documents = dialog.componentInstance;
      dialog.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((changed: unknown) => {
        if (changed || documents?.changed) this.loadWarehousePriorities(true);
      });
    } catch {
      this.prioritiesMessage.set({
        tone: 'error', title: 'Evrak listesi açılamadı',
        text: 'Bağlantınızı kontrol edip sayfayı yenileyin.'
      });
    } finally {
      this.openingDocuments = false;
    }
  }

  protected setPriorityWarehouseNo(value: string): void {
    if (this.isAdminUser()) {
      this.priorityWarehouseNoInput.set(value);
    }
  }

  protected openPriorityRoute(route: string | null | undefined): void {
    const routeText = route?.trim();

    if (!routeText) {
      return;
    }

    const parsedRoute = new URL(routeText, 'http://furpa.local');

    if (parsedRoute.pathname === '/home/sikayet-oneri') {
      this.openFeedbackModal();
      return;
    }

    if (parsedRoute.pathname === '/home/sikayet-oneri/benim') {
      this.historyOpen.set(true);
      this.loadMyFeedbackItems();
      return;
    }

    const targetPath = BACKEND_ROUTE_MAP[parsedRoute.pathname] ?? parsedRoute.pathname;
    const queryParams = this.toQueryParams(parsedRoute.searchParams);

    if (
      parsedRoute.pathname === '/operasyon-islemleri/belge-akis-takibi' &&
      !queryParams['date'] &&
      !queryParams['startDate']
    ) {
      queryParams['date'] = this.warehousePriorities()?.date ?? this.priorityDate();
    }

    if (parsedRoute.pathname === '/stok-islemleri/stok-anomali-merkezi') {
      const endDate = this.warehousePriorities()?.date ?? this.priorityDate();
      if (!queryParams['startDate']) {
        queryParams['startDate'] = this.warehousePriorities()?.startDate ?? this.resolveOperationalStartDate(endDate);
      }
      if (!queryParams['endDate']) {
        queryParams['endDate'] = endDate;
      }
    }

    void this.router.navigate([targetPath], { queryParams });
  }

  protected openFeedbackModal(): void {
    this.feedbackModalOpen.set(true);
    this.feedbackMessage.set(null);
  }

  protected closeFeedbackModal(): void {
    if (this.submittingFeedback()) {
      return;
    }

    this.feedbackModalOpen.set(false);
  }

  protected toggleHistory(): void {
    const nextOpen = !this.historyOpen();
    this.historyOpen.set(nextOpen);

    if (nextOpen) {
      this.loadMyFeedbackItems();
    }
  }

  protected selectFeedback(item: FeedbackItemDto): void {
    this.selectedFeedback.set(item);
  }

  protected submitFeedback(): void {
    if (this.feedbackForm.invalid) {
      this.feedbackForm.markAllAsTouched();
      this.feedbackMessage.set({
        tone: 'error',
        title: 'Form eksik',
        text: 'Baslik ve mesaj alanlari zorunludur.'
      });
      return;
    }

    const formValue = this.feedbackForm.getRawValue();
    const title = formValue.title.trim();
    const message = formValue.message.trim();

    if (!title || !message) {
      this.feedbackForm.markAllAsTouched();
      this.feedbackMessage.set({
        tone: 'error',
        title: 'Form eksik',
        text: 'Baslik ve mesaj alanlari bos birakilamaz.'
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
    this.feedbackMessage.set(null);

    this.ortakIslemlerService
      .createFeedbackItem(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submittingFeedback.set(false))
      )
      .subscribe({
        next: (item: FeedbackItemDto) => {
          this.feedbackModalOpen.set(false);
          this.feedbackForm.reset({
            type: 'Complaint',
            priority: 'Normal',
            title: '',
            message: ''
          });
          this.selectedFeedback.set(item);
          this.feedbackMessage.set({
            tone: 'success',
            title: 'Kayit alindi',
            text: `${item.typeName || 'Kayit'} ${item.statusName || 'Yeni'} durumunda acildi.`
          });
          this.loadFeedbackSummary();
          this.loadWarehousePriorities();

          if (this.historyOpen()) {
            this.loadMyFeedbackItems();
          }
        },
        error: (error: unknown) => {
          this.feedbackMessage.set({
            tone: 'error',
            title: 'Kayit gonderilemedi',
            text: this.getErrorMessage(error, 'Sikayet / oneri kaydi olusturulurken hata olustu.')
          });
        }
      });
  }

  protected loadAnnouncementSummary(): void {
    this.announcementSummaryLoading.set(true);

    this.ortakIslemlerService
      .getAnnouncementSummary()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.announcementSummaryLoading.set(false))
      )
      .subscribe({
        next: (summary: AnnouncementSummaryDto) => this.announcementSummary.set(summary),
        error: (error: unknown) => {
          this.announcementMessage.set({
            tone: 'info',
            title: 'Duyuru ozeti alinamadi',
            text: this.getErrorMessage(error, 'Duyuru ozeti su an alinamadi.')
          });
        }
      });
  }

  protected loadAnnouncements(): void {
    this.announcementsLoading.set(true);
    this.announcementMessage.set(null);

    this.ortakIslemlerService
      .getAnnouncementsInbox({ includeRead: false, take: 5 })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.announcementsLoading.set(false))
      )
      .subscribe({
        next: (items: AnnouncementDto[]) => {
          this.announcementItems.set((items ?? []).map((item) => ({ ...item, targets: item.targets ?? [] })));

          if (!items?.length) {
            this.announcementMessage.set({
              tone: 'info',
              title: 'Duyuru yok',
              text: 'Okunmamis aktif duyuru bulunmuyor.'
            });
          }
        },
        error: (error: unknown) => {
          this.announcementItems.set([]);
          this.announcementMessage.set({
            tone: 'error',
            title: 'Duyurular alinamadi',
            text: this.getErrorMessage(error, 'Duyurular yuklenirken hata olustu.')
          });
        }
      });
  }

  protected markAnnouncementAsRead(item: AnnouncementDto): void {
    this.ortakIslemlerService
      .markAnnouncementAsRead(item.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.announcementItems.update((items) => items.filter((current) => current.id !== item.id));
          this.loadAnnouncementSummary();
        },
        error: (error: unknown) => {
          this.announcementMessage.set({
            tone: 'error',
            title: 'Okundu isaretlenemedi',
            text: this.getErrorMessage(error, 'Duyuru okundu isaretlenirken hata olustu.')
          });
        }
      });
  }

  protected openAnnouncementManagement(): void {
    void this.router.navigate(['/docs/api/duyurular']);
  }

  protected getAnnouncementPriorityTone(priority: string | null | undefined): string {
    switch (priority) {
      case 'Urgent':
        return 'priority-high';
      case 'Important':
        return 'priority-important';
      default:
        return 'priority-normal';
    }
  }
  protected loadFeedbackSummary(): void {
    this.summaryLoading.set(true);

    this.ortakIslemlerService
      .getFeedbackSummary()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.summaryLoading.set(false))
      )
      .subscribe({
        next: (summary: FeedbackSummaryDto) => {
          this.feedbackSummary.set(summary);
        },
        error: (error: unknown) => {
          this.feedbackMessage.set({
            tone: 'info',
            title: 'Ozet alinamadi',
            text: this.getErrorMessage(error, 'Sikayet / oneri ozeti su an alinamadi.')
          });
        }
      });
  }

  protected loadMyFeedbackItems(): void {
    this.historyLoading.set(true);

    this.ortakIslemlerService
      .getMyFeedbackItems()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.historyLoading.set(false))
      )
      .subscribe({
        next: (items: FeedbackItemDto[]) => {
          this.myFeedbackItems.set(items ?? []);
          this.selectedFeedback.set(items?.[0] ?? null);
        },
        error: (error: unknown) => {
          this.myFeedbackItems.set([]);
          this.selectedFeedback.set(null);
          this.feedbackMessage.set({
            tone: 'error',
            title: 'Gecmis yuklenemedi',
            text: this.getErrorMessage(error, 'Sikayet / oneri gecmisi alinirken hata olustu.')
          });
        }
      });
  }

  protected getStatusLabel(status: FeedbackStatus | string | null): string {
    switch (status) {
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
        return 'Kayıt yok';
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
        return 'status-neutral';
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

  protected severityClass(severity: string | null | undefined): string {
    return `severity-${this.normalize(severity) || 'healthy'}`;
  }

  protected overallStatusLabel(status: string | null | undefined): string {
    switch (this.normalize(status)) {
      case 'critical':
        return 'Kritik';
      case 'warning':
        return 'Uyarı';
      case 'info':
        return 'Bilgi';
      case 'healthy':
        return 'Sağlıklı';
      default:
        return status?.trim() || '-';
    }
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

  protected readonly trackPriorityMetric = (
    _index: number,
    item: HomePriorityMetricDto
  ): string => item.code;
  protected readonly trackPriorityItem = (
    _index: number,
    item: HomePriorityItemDto
  ): string => item.code;
  protected readonly trackFeedback = (_index: number, item: FeedbackItemDto): string => item.id;
  protected readonly trackAnnouncement = (_index: number, item: AnnouncementDto): string => item.id;

  private applyHomeQueryActions(): void {
    const feedbackAction = this.activatedRoute.snapshot.queryParamMap.get('feedback')?.trim();

    if (feedbackAction === 'new') {
      this.openFeedbackModal();
      return;
    }

    if (feedbackAction === 'history') {
      this.historyOpen.set(true);
      this.loadMyFeedbackItems();
    }
  }

  private currentWarehouseLabel(): string {
    return formatCurrentWarehouseLabel(this.authService.currentUser());
  }

  private toOptionalNumber(value: string | number | null | undefined): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    const numericValue = Number(value);

    return Number.isFinite(numericValue) && numericValue > 0 ? Math.trunc(numericValue) : null;
  }

  private toQueryParams(searchParams: URLSearchParams): Record<string, string> {
    const queryParams: Record<string, string> = {};

    searchParams.forEach((value, key) => {
      queryParams[key] = value;
    });

    return queryParams;
  }

  private normalize(value: string | null | undefined): string {
    return value?.trim().toLocaleLowerCase('tr-TR') ?? '';
  }

  private resolveOperationalStartDate(dateText: string): string {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
      return MINIMUM_OPERATIONAL_START_DATE;
    }

    return dateText < MINIMUM_OPERATIONAL_START_DATE
      ? dateText
      : MINIMUM_OPERATIONAL_START_DATE;
  }

  private isValidPriorityDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value === '9999-12-31') {
      return false;
    }

    const parsed = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }

  private getToday(): string {
    const now = new Date();
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
    return localDate.toISOString().slice(0, 10);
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
      const bodyMessage = body['message'] ?? body['detail'] ?? body['title'];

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
