import { Dialog } from '@angular/cdk/dialog';
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import type { ISummariesCT } from '@interfaces';

import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { IcmalDokumuDetailComponent } from '../detail/icmal-dokumu-detail.component';
import { openDocsTaskDialog } from '../../../core/task-dialog.config';
import {
  currentUserHasPermission,
  normalizePermissionCode
} from '../../../core/admin-warehouse.helpers';
import {
  CASH_SUMMARY_MIN_DATE,
  cashSummaryDateValidator
} from './icmal-date.validation';

interface ActionFeedback {
  tone: 'error' | 'info';
  title: string;
  message: string;
}

type SummarySortKey =
  | 'warehouse'
  | 'documentSerie'
  | 'cashNo'
  | 'zReportNo'
  | 'cashierNo'
  | 'summaryDate'
  | 'total';
type SummarySortDirection = 'asc' | 'desc';

const ICMAL_CREATE_TASK_ID = 'icmal-kaydi-girisi';
const ICMAL_CREATE_PERMISSION = 'kasa-islemleri.icmal-kaydi-girisi.create';

@Component({
  selector: 'app-icmal-dokumu-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './icmal-dokumu-list.component.html',
  styleUrl: './icmal-dokumu-list.component.scss'
})
export class IcmalDokumuListComponent {
  protected readonly page: DocsContentPage = DOCS_PAGES['kasa-sayimlari'];
  protected readonly minTargetDate = CASH_SUMMARY_MIN_DATE;
  protected readonly maxTargetDate = this.getDefaultTargetDate();
  protected readonly filtersForm = new FormGroup({
    targetDate: new FormControl<string>(this.getDefaultTargetDate(), {
      nonNullable: true,
      validators: [Validators.required, cashSummaryDateValidator(this.maxTargetDate)]
    }),
    search: new FormControl<string>('', {
      nonNullable: true
    })
  });

  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(Dialog);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);
  private readonly searchTerm = signal('');
  private readonly currentPage = signal(1);

  protected readonly pageSize = signal(25);
  protected readonly readonlyPageSizeOptions = [10, 25, 50] as const;
  protected readonly summaries = signal<ISummariesCT[]>([]);
  protected readonly feedback = signal<ActionFeedback | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly lastLoadedDate = signal(this.getDefaultTargetDate());
  protected readonly sortKey = signal<SummarySortKey>('summaryDate');
  protected readonly sortDirection = signal<SummarySortDirection>('desc');

  protected readonly currentWarehouseNo = computed(
    () => this.authService.currentUser()?.depoNo ?? null
  );
  protected readonly branchLabel = computed(() => {
    const currentUser = this.authService.currentUser();

    if (!currentUser) {
      return 'Depo secilmedi';
    }

    if (currentUser.depoIsmi && currentUser.depoNo !== null) {
      return `${currentUser.depoIsmi} ${currentUser.depoNo}`;
    }

    return currentUser.depoIsmi || (currentUser.depoNo !== null ? `Depo ${currentUser.depoNo}` : 'Depo secilmedi');
  });
  protected readonly hasActiveSearch = computed(() => !!this.searchTerm());
  protected readonly totalAmount = computed(() =>
    this.filteredSummaries().reduce((total, item) => total + this.toSafeNumber(item.total), 0)
  );
  protected readonly filteredSummaries = computed(() => {
    const query = this.searchTerm().toLocaleLowerCase('tr-TR');
    const reportQuery = this.searchTerm().toLowerCase();

    if (!query) {
      return this.sortSummaries(this.summaries());
    }

    return this.sortSummaries(
      this.summaries().filter((summary) =>
        String(summary.reportNo ?? summary.zReportNo).toLowerCase().includes(reportQuery) ||
        [
          summary.warehouse,
          summary.documentSerie,
          summary.documentOrderNo,
          summary.cashNo,
          summary.cashierNo,
          summary.managerNo,
          summary.total
        ].some((value) => this.toSearchable(value).includes(query))
      )
    );
  });
  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredSummaries().length / this.pageSize()))
  );
  protected readonly currentPageSafe = computed(() =>
    Math.min(this.currentPage(), this.totalPages())
  );
  protected readonly paginatedSummaries = computed(() => {
    const page = this.currentPageSafe();
    const size = this.pageSize();
    const startIndex = (page - 1) * size;

    return this.filteredSummaries().slice(startIndex, startIndex + size);
  });
  protected readonly pageStartIndex = computed(() => {
    if (!this.filteredSummaries().length) {
      return 0;
    }

    return (this.currentPageSafe() - 1) * this.pageSize() + 1;
  });
  protected readonly pageEndIndex = computed(() => {
    if (!this.filteredSummaries().length) {
      return 0;
    }

    return Math.min(this.currentPageSafe() * this.pageSize(), this.filteredSummaries().length);
  });
  protected readonly canGoToPreviousPage = computed(() => this.currentPageSafe() > 1);
  protected readonly canGoToNextPage = computed(
    () => this.currentPageSafe() < this.totalPages()
  );
  protected readonly canCreateIcmal = computed(() => this.hasCreatePermission());

  constructor() {
    this.filtersForm.controls.search.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((query: string | null) => {
        this.searchTerm.set(query?.trim() ?? '');
        this.currentPage.set(1);
      });

    this.loadSummaries();
  }

  protected loadSummaries(): void {
    const targetDate = this.filtersForm.controls.targetDate.value.trim();

    if (!targetDate || this.filtersForm.controls.targetDate.invalid) {
      this.feedback.set({
        tone: 'error',
        title: 'Gecersiz tarih',
        message: `Tarih ${this.minTargetDate} ile ${this.maxTargetDate} arasinda olmalidir.`
      });
      return;
    }

    this.feedback.set(null);
    this.isLoading.set(true);

    this.kasaIslemleriService
      .getIcmaller(targetDate)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false))
      )
      .subscribe({
        next: (summaries: ISummariesCT[]) => {
          this.summaries.set(this.sortSummaries(summaries));
          this.lastLoadedDate.set(targetDate);
          this.currentPage.set(1);

          if (!summaries.length) {
            this.feedback.set({
              tone: 'info',
              title: 'Kayit bulunamadi',
              message: 'Secilen gun icin icmal kaydi donmedi.'
            });
          }
        },
        error: () => {
          this.summaries.set([]);
          this.feedback.set({
            tone: 'error',
            title: 'Liste getirilemedi',
            message: 'Icmal dokumu listesi alinirken bir hata olustu. Tarihi kontrol edip tekrar deneyin.'
          });
        }
      });
  }

  protected openDetail(summary: ISummariesCT): void {
    const dialogRef = openDocsTaskDialog(this.dialog, IcmalDokumuDetailComponent, {
      data: summary,
      width: 'min(1080px, calc(100vw - 1.25rem))',
      height: 'auto',
      maxWidth: 'calc(100vw - 1.25rem)',
      maxHeight: 'calc(100dvh - 1.25rem)',
      panelClass: 'icmal-detail-dialog'
    });

    dialogRef.closed
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result: unknown) => {
        if (this.isDeleteDialogResult(result)) {
          this.loadSummaries();
        }
      });
  }

  protected openCreate(): void {
    void this.router.navigateByUrl('/docs/api/icmal-kaydi-girisi');
  }

  protected clearSearch(): void {
    this.filtersForm.controls.search.setValue('', { emitEvent: false });
    this.searchTerm.set('');
    this.currentPage.set(1);
  }

  protected setSort(key: SummarySortKey): void {
    if (this.sortKey() === key) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortKey.set(key);
      this.sortDirection.set('asc');
    }

    this.currentPage.set(1);
  }

  protected sortIndicator(key: SummarySortKey): string {
    if (this.sortKey() !== key) {
      return '';
    }

    return this.sortDirection() === 'asc' ? '▲' : '▼';
  }

  protected setPageSize(size: number): void {
    if (!this.readonlyPageSizeOptions.includes(size as 10 | 25 | 50)) {
      return;
    }

    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  protected goToPreviousPage(): void {
    this.currentPage.set(Math.max(1, this.currentPageSafe() - 1));
  }

  protected goToNextPage(): void {
    this.currentPage.set(Math.min(this.totalPages(), this.currentPageSafe() + 1));
  }

  protected readonly trackBySummary = (
    index: number,
    summary: ISummariesCT
  ): string => `${summary.documentSerie}|${summary.documentOrderNo}|${summary.cashNo}|${summary.zReportNo}|${index}`;

  protected formatSummaryDate(value: Date | string | null | undefined): string {
    if (!value) {
      return '-';
    }

    const parsedDate = new Date(value);

    if (Number.isNaN(parsedDate.getTime())) {
      return typeof value === 'string' ? value : '-';
    }

    return new Intl.DateTimeFormat('tr-TR', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(parsedDate);
  }

  private getDefaultTargetDate(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private sortSummaries(items: readonly ISummariesCT[]): ISummariesCT[] {
    const key = this.sortKey();
    const direction = this.sortDirection() === 'asc' ? 1 : -1;

    return [...items].sort((left, right) => {
      const leftValue = this.getSummarySortValue(left, key);
      const rightValue = this.getSummarySortValue(right, key);
      const comparison = key === 'zReportNo'
        ? String(leftValue).localeCompare(String(rightValue), 'en', { numeric: true, sensitivity: 'base' })
        : this.compareSummaryValues(leftValue, rightValue);

      if (comparison !== 0) {
        return comparison * direction;
      }

      return this.toSafeNumber(right.documentOrderNo) - this.toSafeNumber(left.documentOrderNo);
    });
  }

  private getSummarySortValue(summary: ISummariesCT, key: SummarySortKey): unknown {
    switch (key) {
      case 'summaryDate':
        return new Date(summary.summaryDate).getTime();
      case 'documentSerie':
        return summary.documentSerie;
      case 'cashNo':
        return summary.cashNo;
      case 'zReportNo':
        return summary.reportNo ?? summary.zReportNo;
      case 'cashierNo':
        return summary.cashierNo;
      case 'total':
        return summary.total;
      case 'warehouse':
        return summary.warehouse;
    }
  }

  private compareSummaryValues(left: unknown, right: unknown): number {
    const leftNumber = this.toNullableNumber(left);
    const rightNumber = this.toNullableNumber(right);

    if (leftNumber !== null && rightNumber !== null) {
      return leftNumber - rightNumber;
    }

    return this.toSearchable(left).localeCompare(this.toSearchable(right), 'tr', {
      numeric: true,
      sensitivity: 'base'
    });
  }

  private toNullableNumber(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === 'string' && value.trim()) {
      const parsedValue = Number(value);
      return Number.isFinite(parsedValue) ? parsedValue : null;
    }

    return null;
  }

  private toSearchable(value: unknown): string {
    if (value === null || value === undefined) {
      return '';
    }

    return String(value).trim().toLocaleLowerCase('tr-TR');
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

  private isDeleteDialogResult(value: unknown): value is { deleted: true } {
    return typeof value === 'object' && value !== null && 'deleted' in value;
  }

  private hasCreatePermission(): boolean {
    const user = this.authService.currentUser();

    if (!user) {
      return false;
    }

    const permissionKeys = [
      ...this.authService.getTaskPermissionCodes(ICMAL_CREATE_TASK_ID),
      ...this.authService.getTaskPermissionKeys(ICMAL_CREATE_TASK_ID)
    ].map((permission) => normalizePermissionCode(permission));
    const normalizedPermissionCode = normalizePermissionCode(ICMAL_CREATE_PERMISSION);
    const normalizedAction = normalizePermissionCode('create');

    return (
      currentUserHasPermission(user, ICMAL_CREATE_PERMISSION) ||
      permissionKeys.includes(normalizedPermissionCode) ||
      permissionKeys.includes(normalizedAction)
    );
  }
}
