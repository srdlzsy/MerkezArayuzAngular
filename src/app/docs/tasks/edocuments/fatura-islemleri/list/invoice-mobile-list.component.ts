import { Component, computed, input, output } from '@angular/core';
import type { InvoiceViewingListItemDto } from '../../../../../core/api/module-services/fatura-islemleri.service';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import type { ApiListTableActionEvent, ApiListTableColumn, ApiListTableRowAction } from '../../../core/api-list-table/api-list-table.types';
import { INVOICE_STATUS_CODE_LABELS } from './fatura-islemleri-sending.helpers';

const money = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

@Component({
  selector: 'app-invoice-mobile-list',
  standalone: true,
  imports: [ApiListTableComponent],
  template: `<app-api-list-table [rows]="rows()" [columns]="columns" [fitToWidth]="true"
    [showPrint]="false" [showRowAction]="canView()" actionLabel="Fatura onizlemesi"
    [showSelection]="canPrint()" [selectionKey]="selectionKey" [selectedRowKeys]="selectedKeys()"
    [selectionActionDisabled]="busy() || !selectedIds().length" [selectionActionLoading]="busy()"
    [additionalActions]="actions()" filterPlaceholder="Fatura, cari, irsaliye veya durum ara"
    (rowAction)="preview.emit($event)" (additionalRowAction)="handleAction($event)"
    (selectionChanged)="updateSelection($event)" (selectionActionRequested)="printSelected.emit()" />`
})
export class InvoiceMobileListComponent {
  readonly rows = input.required<readonly InvoiceViewingListItemDto[]>();
  readonly selectedIds = input<readonly string[]>([]);
  readonly canView = input(false);
  readonly canPrint = input(false);
  readonly busy = input(false);
  readonly printingId = input<string | null>(null);
  readonly updatingId = input<string | null>(null);
  readonly pdfBusy = input(false);
  readonly preview = output<InvoiceViewingListItemDto>();
  readonly pdf = output<InvoiceViewingListItemDto>();
  readonly print = output<InvoiceViewingListItemDto>();
  readonly printSelected = output<void>();
  readonly selectionChanged = output<string[]>();

  protected readonly selectedKeys = computed(() => new Set(this.selectedIds()));
  protected readonly selectionKey = (row: InvoiceViewingListItemDto): string | null =>
    row.isPrinted || this.busy() ? null : row.documentId;
  protected readonly actions = computed<readonly ApiListTableRowAction<InvoiceViewingListItemDto>[]>(() => [
    ...(this.canView() ? [{ key: 'pdf', label: 'Resmi PDF', isDisabled: () => this.pdfBusy() }] : []),
    ...(this.canPrint() ? [{ key: 'print', label: 'Faturayi yazdir',
      isDisabled: (row: InvoiceViewingListItemDto) => row.isPrinted || this.busy()
        || this.printingId() === row.documentId || this.updatingId() === row.documentId }] : [])
  ]);
  protected readonly columns: readonly ApiListTableColumn<InvoiceViewingListItemDto>[] = [
    { key: 'invoiceId', label: 'Fatura No', mobilePriority: 'primary' },
    { key: 'invoiceDate', label: 'Tarih', type: 'date-only', mobilePriority: 'primary' },
    { key: 'customerTitle', label: 'Cari', allowWrap: true, mobilePriority: 'primary',
      resolveValue: row => [row.customerTitle, row.customerTcknVkn].filter(Boolean).join(' / ') },
    { key: 'invoiceTotal', label: 'Tutar', mobilePriority: 'primary',
      resolveSortValue: row => row.invoiceTotal,
      resolveValue: row => `${money.format(row.invoiceTotal)} TL` },
    { key: 'despatchId', label: 'Irsaliye' },
    { key: 'taxTotal', label: 'KDV', resolveSortValue: row => row.taxTotal,
      resolveValue: row => `${money.format(row.taxTotal)} TL` },
    { key: 'invoiceType', label: 'Tip', resolveValue: row => row.invoiceTipType || row.invoiceType },
    { key: 'status', label: 'Durum', resolveValue: row => [row.statusCode,
      row.status?.trim() || INVOICE_STATUS_CODE_LABELS[row.statusCode?.trim() || '']].filter(Boolean).join(' ') },
    { key: 'createDate', label: 'Kayit', type: 'date' },
    { key: 'isPrinted', label: 'Yazdirma', resolveValue: row => row.isPrinted ? 'Yazildi' : 'Yazilmadi' },
    { key: 'mikroDocumentNo', label: 'Mikro', resolveValue: row => row.mikroDocumentNo || (row.isProcessedInMikro ? "Mikro'da var" : '-') },
    { key: 'orderDocumentId', label: 'Siparis' },
    { key: 'mikroAmountDifference', label: 'Tutar Farki',
      resolveSortValue: row => row.mikroAmountDifference,
      resolveValue: row => row.mikroAmountDifference == null ? '-' : `${money.format(row.mikroAmountDifference)} TL` }
  ];

  protected updateSelection(keys: ReadonlySet<string>): void {
    if (!this.canPrint() || this.busy()) return;
    const eligible = new Set(this.rows().filter(row => !row.isPrinted).map(row => row.documentId));
    // Preserve selections outside the current filter, but reject printed or unknown additions.
    const existing = new Set(this.selectedIds());
    const printed = new Set(this.rows().filter(row => row.isPrinted).map(row => row.documentId));
    this.selectionChanged.emit([...keys].filter(key => !printed.has(key) && (eligible.has(key) || existing.has(key))));
  }

  protected handleAction(event: ApiListTableActionEvent<InvoiceViewingListItemDto>): void {
    const action = this.actions().find(item => item.key === event.actionKey);
    if (!action || action.isDisabled?.(event.row)) return;
    if (event.actionKey === 'pdf') this.pdf.emit(event.row);
    if (event.actionKey === 'print') this.print.emit(event.row);
  }
}
