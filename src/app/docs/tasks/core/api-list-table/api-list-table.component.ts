import { CommonModule, DOCUMENT } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';

import {
  ApiListTableActionEvent,
  ApiListTableColumn,
  ApiListTableRowAction,
  ApiListTableRowActionTone
} from './api-list-table.types';
import { ExcelExportButtonComponent } from '../excel-export/excel-export-button.component';
import {
  ExcelExportColumn,
  exportRowsToExcel
} from '../excel-export/excel-export.utils';
import { InPlacePrintService } from '../document-print/in-place-print.service';

type SortDirection = 'asc' | 'desc' | null;
type PrintOrientation = 'auto' | 'portrait' | 'landscape';

@Component({
  selector: 'app-api-list-table',
  standalone: true,
  imports: [CommonModule, ExcelExportButtonComponent],
  templateUrl: './api-list-table.component.html',
  styleUrl: './api-list-table.component.scss'
})
export class ApiListTableComponent<Row extends object = object> {
  private readonly inPlacePrintService = inject(InPlacePrintService);
  private readonly document = inject(DOCUMENT);

  readonly rows = input.required<readonly Row[]>();
  readonly columns = input.required<readonly ApiListTableColumn<Row>[]>();
  readonly printColumns = input<readonly ApiListTableColumn<Row>[] | null>(null);
  readonly actionLabel = input('Detay');
  readonly showRowAction = input(true);
  readonly fitToWidth = input(false);
  readonly additionalActions = input<readonly ApiListTableRowAction<Row>[]>([]);
  readonly filterPlaceholder = input('Seri, sira, firma, depo veya durum ara');
  readonly showPrint = input(true);
  readonly printTitle = input('');
  readonly printSubtitle = input('');
  readonly printNotes = input<readonly string[]>([]);
  readonly printSummaryResolver = input<(rows: readonly Row[]) => readonly string[]>(() => []);
  readonly printSignatureTitle = input('Kontrol Eden');
  readonly compactPrint = input(true);
  readonly printOrientation = input<PrintOrientation>('auto');
  readonly showExport = input(false);
  readonly exportColumns = input<readonly ExcelExportColumn<Row>[] | null>(null);
  readonly exportFileName = input('rapor');
  readonly exportSheetName = input('Rapor');
  readonly showSelection = input(false);
  readonly selectedRowKeys = input<ReadonlySet<string>>(new Set());
  readonly selectionKey = input<(row: Row) => string | null>(() => null);
  readonly selectionActionLabel = input('Secilenleri Yazdir');
  readonly selectionActionDisabled = input(true);
  readonly showSelectionAllAction = input(false);
  readonly selectionAllActionLabel = input('Tumunu Yazdir');
  readonly selectionAllActionDisabled = input(true);
  readonly selectionActionLoading = input(false);
  readonly rowAction = output<Row>();
  readonly additionalRowAction = output<ApiListTableActionEvent<Row>>();
  readonly selectionChanged = output<ReadonlySet<string>>();
  readonly selectionActionRequested = output<void>();
  readonly selectionAllActionRequested = output<void>();

  protected readonly printRootId = `api-list-print-${Math.random().toString(36).slice(2)}`;
  protected readonly pageSizeOptions = [10, 25, 50, 100] as const;
  protected readonly filterTerm = signal('');
  protected readonly selectedStatusFilter = signal('');
  protected readonly hiddenColumnKeys = signal<ReadonlySet<string>>(new Set());
  protected readonly columnPickerOpen = signal(false);
  protected readonly tableControlsExpanded = signal(false);
  protected readonly pageSize = signal(25);
  protected readonly currentPageIndex = signal(1);
  protected readonly sortKey = signal<string | null>(null);
  protected readonly sortDirection = signal<SortDirection>(null);
  protected readonly isExporting = signal(false);
  protected readonly isPrinting = signal(false);
  protected readonly printGeneratedAt = signal('');
  protected readonly exportErrorMessage = signal<string | null>(null);

  protected readonly visibleColumns = computed(() => {
    const allColumns = this.columns();
    const hidden = this.hiddenColumnKeys();

    if (!hidden.size) {
      return allColumns;
    }

    const filtered = allColumns.filter((column) => !hidden.has(column.key));
    return filtered.length ? filtered : allColumns;
  });
  protected readonly hiddenColumnCount = computed(
    () => this.columns().length - this.visibleColumns().length
  );
  protected readonly mobilePrimaryKeys = computed(() => {
    const columns = this.visibleColumns();
    if (columns.length <= 4) {
      return new Set(columns.map((column) => column.key));
    }
    const primary = columns.filter((column) => column.mobilePriority === 'primary');
    const fallback = columns.filter((column) => column.mobilePriority !== 'secondary');
    const selected = primary.length ? primary : fallback.slice(0, 3);
    const status = columns.find((column) => column.type === 'status' && column.mobilePriority !== 'secondary');
    return new Set([...selected.map((column) => column.key), ...(status ? [status.key] : [])]);
  });
  protected readonly actionColumnWidth = computed(() => {
    const actionCount = Number(this.showRowAction()) + this.additionalActions().length;

    if (!actionCount) {
      return '0px';
    }

    return `${Math.max(64, actionCount * 34 + 16)}px`;
  });
  protected readonly fitTableReferenceWidth = computed(() => {
    if (!this.fitToWidth()) {
      return 0;
    }

    let totalWidth = 0;

    if (this.showSelection()) {
      totalWidth += 38;
    }

    for (const column of this.visibleColumns()) {
      const rawWidth = column.tableWidth?.trim() ?? '';

      if (this.fixedDateWidth(column)) {
        totalWidth += this.fixedDateWidth(column);
      } else if (rawWidth.endsWith('px')) {
        const parsed = Number.parseFloat(rawWidth);
        totalWidth += Number.isFinite(parsed) && parsed > 0 ? parsed : 100;
      } else if (column.allowWrap) {
        totalWidth += 300;
      } else if (rawWidth.endsWith('%')) {
        totalWidth += 96;
      } else {
        totalWidth += 108;
      }
    }

    if (this.showRowAction() || this.additionalActions().length > 0) {
      totalWidth += Number.parseFloat(this.actionColumnWidth());
    }

    return totalWidth;
  });

  private readonly fixedDateColumnsWidth = computed(() =>
    this.visibleColumns().reduce((total, column) => total + this.fixedDateWidth(column), 0)
  );

  private fixedDateWidth(column: ApiListTableColumn<Row>): number {
    if (column.type !== 'date' && column.type !== 'date-only') return 0;
    const requested = column.tableWidth?.endsWith('px') ? Number.parseFloat(column.tableWidth) : 0;
    return Math.max(column.type === 'date' ? 144 : 88, requested || 0);
  }

  protected columnWidth(column: ApiListTableColumn<Row>): string | null {
    if (!this.fitToWidth()) {
      return column.tableWidth || null;
    }
    const fixedWidth = this.fixedDateWidth(column);
    if (fixedWidth) return `${fixedWidth}px`;
    const reserved = (this.showSelection() ? 38 : 0) + Number.parseFloat(this.actionColumnWidth())
      + this.fixedDateColumnsWidth();
    const total = this.fitTableReferenceWidth() - reserved;
    const width = column.tableWidth?.trim() ?? '';
    const weight = width.endsWith('px') ? Number.parseFloat(width) || 100
      : column.allowWrap ? 300 : width.endsWith('%') ? 96 : 108;
    // Container units resolve to lengths; mixed percentage widths are ignored by fixed table layout.
    return total > 0 ? `calc((100cqw - ${reserved + 2}px) * ${weight / total})` : null;
  }
  protected readonly statusColumn = computed(
    () => this.columns().find((column) => column.type === 'status') ?? null
  );
  protected readonly statusFilterOptions = computed(() => {
    const statusColumn = this.statusColumn();

    if (!statusColumn) {
      return [];
    }

    const counts = new Map<string, number>();

    for (const row of this.rows()) {
      const value = this.formatText(
        this.readCell(row, statusColumn),
        statusColumn.emptyValue || 'Bilinmiyor'
      ).trim();

      if (value) {
        counts.set(value, (counts.get(value) ?? 0) + 1);
      }
    }

    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, 'tr'));
  });
  protected readonly totalCount = computed(() => this.rows().length);
  protected readonly hasActiveFilter = computed(
    () => this.filterTerm().trim().length > 0 || this.selectedStatusFilter().trim().length > 0
  );
  protected readonly filteredRows = computed(() => {
    const term = this.filterTerm().trim().toLocaleLowerCase('tr-TR');
    const selectedStatus = this.selectedStatusFilter().trim();
    const statusColumn = this.statusColumn();
    const rows = this.rows();
    const columns = this.columns();

    if (!term && !selectedStatus) {
      return [...rows];
    }

    return rows.filter((row) => {
      if (selectedStatus && statusColumn) {
        const rowStatus = this.formatText(
          this.readCell(row, statusColumn),
          statusColumn.emptyValue || 'Bilinmiyor'
        ).trim();

        if (rowStatus !== selectedStatus) {
          return false;
        }
      }

      if (term && !this.buildSearchText(row, columns).includes(term)) {
        return false;
      }

      return true;
    });
  });
  protected readonly sortedRows = computed(() => {
    const rows = [...this.filteredRows()];
    const sortKey = this.sortKey();
    const sortDirection = this.sortDirection();

    if (!sortKey || !sortDirection) {
      return rows;
    }

    return rows.sort((left, right) => this.compareRows(left, right, sortKey, sortDirection));
  });
  protected readonly filteredCount = computed(() => this.sortedRows().length);
  protected readonly resolvedPrintColumns = computed(() => this.printColumns() ?? this.columns());
  protected readonly resolvedPrintColumnWidths = computed(() => {
    const columns = this.resolvedPrintColumns();
    if (!columns.length) {
      return new Map<string, string>();
    }

    const explicitWidths = columns.some((column) => !!column.printWidth?.trim());
    const map = new Map<string, string>();

    if (explicitWidths) {
      for (const column of columns) {
        if (column.printWidth?.trim()) {
          map.set(column.key, column.printWidth.trim());
        }
      }
      return map;
    }

    const weights = columns.map((column) => this.resolvePrintColumnWeight(column));
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || 1;
    columns.forEach((column, index) => {
      const pct = Math.round((weights[index] / totalWeight) * 1000) / 10;
      map.set(column.key, `${pct}%`);
    });
    return map;
  });
  protected readonly resolvedPrintOrientation = computed<'portrait' | 'landscape'>(() => {
    const orientation = this.printOrientation();
    return orientation === 'landscape' ? 'landscape' : 'portrait';
  });
  protected readonly usesDensePrintLayout = computed(
    () => this.resolvedPrintColumns().length >= 9
  );
  protected readonly resolvedPrintSummary = computed(() =>
    this.printSummaryResolver()(this.sortedRows())
  );
  protected readonly totalPages = computed(() => {
    const totalRows = this.filteredCount();

    if (!totalRows) {
      return 0;
    }

    return Math.ceil(totalRows / this.pageSize());
  });
  protected readonly currentPage = computed(() => {
    const totalPages = this.totalPages();

    if (!totalPages) {
      return 0;
    }

    return Math.min(this.currentPageIndex(), totalPages);
  });
  protected readonly pagedRows = computed(() => {
    const rows = this.sortedRows();
    const currentPage = this.currentPage();

    if (!currentPage) {
      return [];
    }

    const start = (currentPage - 1) * this.pageSize();
    return rows.slice(start, start + this.pageSize());
  });
  protected readonly rangeStart = computed(() => {
    const currentPage = this.currentPage();

    if (!currentPage || !this.filteredCount()) {
      return 0;
    }

    return (currentPage - 1) * this.pageSize() + 1;
  });
  protected readonly rangeEnd = computed(() => {
    const currentPage = this.currentPage();

    if (!currentPage || !this.filteredCount()) {
      return 0;
    }

    return Math.min(currentPage * this.pageSize(), this.filteredCount());
  });

  protected readonly exportSummary = computed(() => {
    const count = this.filteredCount();
    return count ? `${count} kayit` : 'Kayit yok';
  });
  protected readonly selectableRows = computed(() =>
    this.sortedRows().filter((row) => !!this.getSelectionKey(row))
  );
  protected readonly allSelectableRowsSelected = computed(() => {
    const rows = this.selectableRows();
    const selectedKeys = this.selectedRowKeys();

    return rows.length > 0 && rows.every((row) => selectedKeys.has(this.getSelectionKey(row) as string));
  });
  protected readonly resolvedPrintTitle = computed(
    () => this.printTitle().trim() || this.exportSheetName().trim() || 'Liste Dokumu'
  );
  protected readonly tableAriaLabel = computed(
    () => this.printTitle().trim() || this.exportSheetName().trim() || 'Kayit listesi'
  );
  protected readonly resolvedPrintNotes = computed(() => {
    const notes = this.printNotes().map((note) => note.trim()).filter(Boolean);

    return notes.length
      ? notes
      : [
          'Liste dokumu kontrol amaclidir.',
          'Islem yapmadan once evrak detaylarini kontrol ediniz.'
        ];
  });

  protected updateFilter(value: string): void {
    this.filterTerm.set(value);
    this.currentPageIndex.set(1);
  }

  protected updateStatusFilter(value: string): void {
    this.selectedStatusFilter.set(value);
    this.currentPageIndex.set(1);
  }

  protected clearFilter(): void {
    this.filterTerm.set('');
    this.selectedStatusFilter.set('');
    this.currentPageIndex.set(1);
  }

  protected toggleColumnPicker(): void {
    this.columnPickerOpen.update((open) => !open);
  }

  protected isColumnVisible(key: string): boolean {
    return !this.hiddenColumnKeys().has(key);
  }

  protected toggleColumnVisibility(key: string): void {
    const currentHidden = new Set(this.hiddenColumnKeys());

    if (currentHidden.has(key)) {
      currentHidden.delete(key);
      this.hiddenColumnKeys.set(currentHidden);
      return;
    }

    const totalVisible = this.columns().filter((column) => !currentHidden.has(column.key)).length;
    if (totalVisible <= 1) {
      return;
    }

    currentHidden.add(key);
    this.hiddenColumnKeys.set(currentHidden);
  }

  protected resetColumnVisibility(): void {
    this.hiddenColumnKeys.set(new Set());
  }

  protected updatePageSize(value: string | number): void {
    const parsed = Number(value);

    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }

    this.pageSize.set(parsed);
    this.currentPageIndex.set(1);
  }

  protected goToPage(page: number): void {
    const totalPages = this.totalPages();

    if (!totalPages) {
      this.currentPageIndex.set(1);
      return;
    }

    this.currentPageIndex.set(Math.max(1, Math.min(page, totalPages)));
  }

  protected toggleSort(key: string): void {
    if (this.sortKey() !== key) {
      this.sortKey.set(key);
      this.sortDirection.set('asc');
      return;
    }

    if (this.sortDirection() === 'asc') {
      this.sortDirection.set('desc');
      return;
    }

    if (this.sortDirection() === 'desc') {
      this.sortKey.set(null);
      this.sortDirection.set(null);
      return;
    }

    this.sortDirection.set('asc');
  }

  protected updateMobileSort(key: string): void {
    this.sortKey.set(key || null);
    this.sortDirection.set(key ? this.sortDirection() ?? 'asc' : null);
  }

  protected reverseMobileSort(): void {
    if (this.sortKey()) {
      this.sortDirection.update((direction) => direction === 'desc' ? 'asc' : 'desc');
    }
  }

  protected isSorted(key: string): boolean {
    return this.sortKey() === key && !!this.sortDirection();
  }

  protected getSortIndicator(key: string): string {
    if (this.sortKey() !== key || !this.sortDirection()) {
      return '--';
    }

    return this.sortDirection() === 'asc' ? '^' : 'v';
  }

  protected getSortIcon(key: string): string {
    if (this.sortKey() !== key || !this.sortDirection()) {
      return 'fa-sort';
    }

    return this.sortDirection() === 'asc' ? 'fa-sort-up' : 'fa-sort-down';
  }

  protected getActionIcon(label: string, key = ''): string {
    if (key === 'retry-difference-return') return 'fa-rotate-right';
    const value = `${key} ${label}`.toLocaleLowerCase('tr-TR');

    if (value.includes('delete') || value.includes('sil')) {
      return 'fa-trash-can';
    }

    if (value.includes('e-irsaliye')) {
      return 'fa-file-invoice';
    }

    if (value.includes('yazdir') || value.includes('yazdır')) {
      return 'fa-print';
    }

    if (value.includes('duzenle') || value.includes('düzenle')) {
      return 'fa-pen-to-square';
    }

    if (value.includes('pdf')) {
      return 'fa-file-pdf';
    }

    if (value.includes('gonder') || value.includes('gönder')) {
      return 'fa-paper-plane';
    }

    if (value.includes('timeline') || value.includes('akis') || value.includes('akış')) {
      return 'fa-timeline';
    }

    if (value.includes('performans')) {
      return 'fa-chart-line';
    }

    return 'fa-eye';
  }

  protected getAriaSort(key: string): 'ascending' | 'descending' | 'none' {
    if (this.sortKey() !== key || !this.sortDirection()) {
      return 'none';
    }

    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  protected isRowSelected(row: Row): boolean {
    const key = this.getSelectionKey(row);
    return !!key && this.selectedRowKeys().has(key);
  }

  protected toggleRowSelection(row: Row, checked: boolean): void {
    const key = this.getSelectionKey(row);

    if (!key) {
      return;
    }

    const selectedKeys = new Set(this.selectedRowKeys());
    if (checked) {
      selectedKeys.add(key);
    } else {
      selectedKeys.delete(key);
    }

    this.selectionChanged.emit(selectedKeys);
  }

  protected toggleAllSelectableRows(checked: boolean): void {
    const selectedKeys = new Set(this.selectedRowKeys());

    for (const row of this.selectableRows()) {
      const key = this.getSelectionKey(row);
      if (!key) {
        continue;
      }

      if (checked) {
        selectedKeys.add(key);
      } else {
        selectedKeys.delete(key);
      }
    }

    this.selectionChanged.emit(selectedKeys);
  }

  protected clearSelection(): void {
    if (!this.selectionActionLoading()) this.selectionChanged.emit(new Set());
  }

  protected readonly trackByColumn = (_index: number, column: ApiListTableColumn<Row>): string => column.key;
  protected readonly trackByAdditionalAction = (
    _index: number,
    action: ApiListTableRowAction<Row>
  ): string => action.key;

  protected readonly trackByRow = (index: number, row: Row): string | number => {
    const seri = this.readValue(row, 'seri') ?? this.readValue(row, 'documentSerie');
    const sira = this.readValue(row, 'sira') ?? this.readValue(row, 'documentOrderNo');

    if (seri !== null && seri !== undefined && sira !== null && sira !== undefined) {
      return `${seri}-${sira}`;
    }

    return index;
  };

  protected readCell(row: Row, column: ApiListTableColumn<Row>): unknown {
    return this.resolveCellValue(row, column);
  }

  protected formatText(value: unknown, emptyValue = '-'): string {
    if (value === null || value === undefined) {
      return emptyValue;
    }

    const text = `${value}`.trim();
    return text ? text : emptyValue;
  }

  protected formatDate(value: unknown): string {
    const textValue = this.formatText(value, '');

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

  protected formatDateOnly(value: unknown): string {
    const textValue = this.formatText(value, '');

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

  protected getStatusTone(status: unknown): string {
    const normalized = this.formatText(status, '').toLocaleLowerCase('tr-TR');

    if (
      normalized.includes('tamam') ||
      normalized.includes('kapand') ||
      normalized.includes('onay') ||
      normalized.includes('gonder') ||
      normalized.includes('kesil')
    ) {
      return 'status-pill-success';
    }

    if (
      normalized.includes('bekle') ||
      normalized.includes('hazir') ||
      normalized.includes('taslak') ||
      normalized.includes('olustur')
    ) {
      return 'status-pill-warn';
    }

    if (normalized.includes('iptal') || normalized.includes('red')) {
      return 'status-pill-danger';
    }

    return 'status-pill-neutral';
  }

  protected emitAdditionalRowAction(actionKey: string, row: Row): void {
    this.additionalRowAction.emit({
      actionKey,
      row
    });
  }

  protected getVisibleAdditionalActions(row: Row): readonly ApiListTableRowAction<Row>[] {
    return this.additionalActions().filter((action) => action.isVisible?.(row) ?? true);
  }

  protected isAdditionalActionDisabled(
    action: ApiListTableRowAction<Row>,
    row: Row
  ): boolean {
    return action.isDisabled?.(row) ?? false;
  }

  protected getRowActionToneClass(tone: ApiListTableRowActionTone | undefined): string {
    switch (tone) {
      case 'danger':
        return 'row-action-danger';
      case 'neutral':
        return 'row-action-neutral';
      case 'success':
        return 'row-action-success';
      default:
        return 'row-action-primary';
    }
  }

  protected async exportToExcel(): Promise<void> {
    const rows = this.sortedRows();

    if (!rows.length || this.isExporting()) {
      return;
    }

    this.isExporting.set(true);
    this.exportErrorMessage.set(null);

    try {
      const customExportColumns = this.exportColumns();
      const exportColumns: ExcelExportColumn<Row>[] = customExportColumns?.length
        ? [...customExportColumns]
        : this.columns().map((column) => ({
            label: column.label,
            value: (row) => this.resolveCellValue(row, column),
            type:
              column.type === 'date'
                ? 'datetime'
                : column.type === 'date-only'
                  ? 'date'
                  : 'text'
          }));

      await exportRowsToExcel({
        fileName: this.exportFileName(),
        sheetName: this.exportSheetName(),
        rows,
        columns: exportColumns
      });
    } catch {
      this.exportErrorMessage.set('Excel dosyasi olusturulamadi.');
    } finally {
      this.isExporting.set(false);
    }
  }

  protected async printList(): Promise<void> {
    if (!this.sortedRows().length || this.isPrinting()) {
      return;
    }

    const printRoot = this.document.getElementById(this.printRootId);
    if (!printRoot) {
      return;
    }

    this.printGeneratedAt.set(this.formatPrintDate(new Date()));
    this.isPrinting.set(true);
    const pageMargin = this.compactPrint() ? '5mm 6mm' : '11mm 12mm';
    const pageOrientation = this.resolvedPrintOrientation();

    const started = await this.inPlacePrintService.print({
      styleId: `${this.printRootId}-style`,
      styles: `
      @page {
        size: A4 ${pageOrientation};
        margin: ${pageMargin};
      }

      @media print {
        html,
        body {
          width: auto !important;
          height: auto !important;
          min-height: 0 !important;
          max-height: none !important;
          margin: 0 !important;
          padding: 0 !important;
          background: #fff !important;
          overflow: visible !important;
        }

        body.api-list-printing > :not(#${this.printRootId}) {
          display: none !important;
        }

        #${this.printRootId},
        #${this.printRootId} * {
          visibility: visible !important;
        }

        #${this.printRootId} {
          display: block !important;
          position: static !important;
          inset: auto !important;
          width: 100% !important;
          min-height: 0 !important;
          color: #000 !important;
          background: #fff !important;
        }
      }
    `,
      mount: { element: printRoot, documentClassName: 'api-list-printing' },
      cleanupTimeoutMs: 30_000,
      afterPrint: () => this.isPrinting.set(false)
    });

    if (!started) {
      this.isPrinting.set(false);
    }
  }

  protected formatPrintCell(row: Row, column: ApiListTableColumn<Row>): string {
    const value = this.readCell(row, column);

    if (column.type === 'date') {
      return this.formatDate(value);
    }

    if (column.type === 'date-only') {
      return this.formatDateOnly(value);
    }

    return this.formatText(value, column.emptyValue || '-');
  }

  protected getPrintColumnWidth(column: ApiListTableColumn<Row>): string | null {
    return this.resolvedPrintColumnWidths().get(column.key) ?? column.printWidth ?? null;
  }

  protected getPrintColumnAlign(column: ApiListTableColumn<Row>): string | null {
    return column.printAlign || column.tableAlign || null;
  }

  protected isSingleLinePrintColumn(column: ApiListTableColumn<Row>): boolean {
    return (
      !column.allowWrap &&
      (column.type === 'date-only' ||
        column.type === 'status' ||
        column.printAlign === 'right' ||
        column.tableAlign === 'right')
    );
  }

  private resolvePrintColumnWeight(column: ApiListTableColumn<Row>): number {
    if (column.allowWrap) {
      return 3.1;
    }

    if (column.type === 'date-only' || column.type === 'status') {
      return 1;
    }

    if (column.type === 'date') {
      return 1.3;
    }

    const pxMatch = column.tableWidth?.match(/^(\d+(?:\.\d+)?)px$/i);
    if (pxMatch) {
      const px = Number(pxMatch[1]);
      if (Number.isFinite(px) && px > 0) {
        return Math.min(2.2, Math.max(0.75, px / 105));
      }
    }

    return 1.35;
  }

  private buildSearchText(row: Row, columns: readonly ApiListTableColumn<Row>[]): string {
    return columns
      .map((column) => {
        const value = this.resolveCellValue(row, column);
        const rawText = this.formatText(value, '');

        if (column.type === 'date') {
          return `${rawText} ${this.formatDate(value)}`.trim();
        }

        if (column.type === 'date-only') {
          return `${rawText} ${this.formatDateOnly(value)}`.trim();
        }

        return rawText;
      })
      .join(' ')
      .toLocaleLowerCase('tr-TR');
  }

  protected getSelectionKey(row: Row): string | null {
    return this.selectionKey()(row)?.trim() || null;
  }

  private compareRows(
    left: Row,
    right: Row,
    key: string,
    direction: Exclude<SortDirection, null>
  ): number {
    const column = this.columns().find((candidate) => candidate.key === key);
    const leftValue = this.normalizeComparableValue(
      column?.resolveSortValue ? column.resolveSortValue(left)
        : column ? this.resolveCellValue(left, column) : this.readValue(left, key)
    );
    const rightValue = this.normalizeComparableValue(
      column?.resolveSortValue ? column.resolveSortValue(right)
        : column ? this.resolveCellValue(right, column) : this.readValue(right, key)
    );
    const leftEmpty = leftValue === '';
    const rightEmpty = rightValue === '';

    if (leftEmpty && rightEmpty) {
      return 0;
    }

    if (leftEmpty) {
      return 1;
    }

    if (rightEmpty) {
      return -1;
    }

    let comparison = 0;

    if (typeof leftValue === 'number' && typeof rightValue === 'number') {
      comparison = leftValue - rightValue;
    } else {
      comparison = `${leftValue}`.localeCompare(`${rightValue}`, 'tr', {
        numeric: true,
        sensitivity: 'base'
      });
    }

    return direction === 'desc' ? comparison * -1 : comparison;
  }

  private normalizeComparableValue(value: unknown): number | string {
    if (value === null || value === undefined) {
      return '';
    }

    if (typeof value === 'number') {
      return value;
    }

    if (typeof value === 'boolean') {
      return value ? 1 : 0;
    }

    const text = `${value}`.trim();

    if (!text) {
      return '';
    }

    if (/^\d{4}-\d{2}-\d{2}(?:[T\s].*)?$/.test(text)) {
      const timestamp = Date.parse(text);

      if (!Number.isNaN(timestamp)) {
        return timestamp;
      }
    }

    if (/^-?\d+(?:[.,]\d+)?$/.test(text)) {
      const numericValue = Number(text.replace(',', '.'));

      if (!Number.isNaN(numericValue)) {
        return numericValue;
      }
    }

    return text.toLocaleLowerCase('tr-TR');
  }

  private readValue(row: Row, key: string): unknown {
    return (row as Record<string, unknown>)[key];
  }

  private resolveCellValue(row: Row, column: ApiListTableColumn<Row>): unknown {
    return column.resolveValue ? column.resolveValue(row) : this.readValue(row, column.key);
  }

  private formatPrintDate(value: Date): string {
    return new Intl.DateTimeFormat('tr-TR', {
      dateStyle: 'short',
      timeStyle: 'medium'
    }).format(value);
  }

}
