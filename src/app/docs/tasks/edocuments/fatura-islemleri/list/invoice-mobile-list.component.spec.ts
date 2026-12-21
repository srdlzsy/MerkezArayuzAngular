import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import type { InvoiceViewingListItemDto } from '../../../../../core/api/module-services/fatura-islemleri.service';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import { InvoiceMobileListComponent } from './invoice-mobile-list.component';

const invoice = (documentId: string, invoiceTotal = 100, isPrinted = false): InvoiceViewingListItemDto => ({
  documentId, invoiceId: `FEF-${documentId}`, customerTitle: 'Test Firma', customerTcknVkn: '1234567890',
  createDate: '2026-12-18T09:24:50', invoiceDate: '2026-12-18', invoiceType: 'SATIS', invoiceTotal,
  despatchId: null, isProcessed: true, isPrinted, isStandard: true, statusCode: '1300', status: null,
  envelopeIdentifier: null, envelopeStatusCode: null, message: null, taxTotal: 20, taxExclusiveAmount: 80,
  documentCurrencyCode: 'TRY', exchangeRate: 1, orderDocumentId: null, isArchived: false,
  invoiceTipType: null, invoiceTipTypeCode: 0, isSeen: false
});

describe('InvoiceMobileListComponent', () => {
  function setup(rows = [invoice('a'), invoice('b', 200, true)]) {
    TestBed.configureTestingModule({imports: [InvoiceMobileListComponent]});
    const fixture = TestBed.createComponent(InvoiceMobileListComponent);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('canView', true);
    fixture.componentRef.setInput('canPrint', true);
    fixture.detectChanges();
    const table = fixture.debugElement.query(By.directive(ApiListTableComponent)).componentInstance as ApiListTableComponent;
    return {fixture, table, component: fixture.componentInstance};
  }

  it('renders 25 records per page and sorts formatted amounts numerically', () => {
    const {fixture} = setup([invoice('large', 1000), invoice('small', 90),
      ...Array.from({length: 24}, (_, i) => invoice(`more-${i}`, 200))]);
    expect(fixture.nativeElement.querySelectorAll('.data-table tbody tr').length).toBe(25);
    expect(fixture.nativeElement.querySelector('.api-list-print-root')).toBeNull();
    fixture.nativeElement.querySelector('th[data-key="invoiceTotal"] button').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('tbody tr td[data-key="invoiceId"]').textContent).toContain('FEF-small');
  });

  it('keeps hidden existing selections but rejects printed and unknown additions', () => {
    const {fixture, table, component} = setup();
    const selected = jasmine.createSpy('selection');
    component.selectionChanged.subscribe(selected);
    fixture.componentRef.setInput('selectedIds', ['outside']);
    fixture.detectChanges();
    table.selectionChanged.emit(new Set(['a', 'b', 'outside', 'unknown']));
    expect(selected).toHaveBeenCalledOnceWith(['a', 'outside']);
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    table.selectionChanged.emit(new Set(['a']));
    expect(selected).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('tbody tr input').disabled).toBeTrue();
  });

  it('preserves preview, PDF and print outputs without printing already printed invoices', () => {
    const {table, component} = setup();
    const preview = jasmine.createSpy('preview');
    const pdf = jasmine.createSpy('pdf');
    const print = jasmine.createSpy('print');
    component.preview.subscribe(preview);
    component.pdf.subscribe(pdf);
    component.print.subscribe(print);
    table.rowAction.emit(invoice('a'));
    table.additionalRowAction.emit({actionKey: 'pdf', row: invoice('a')});
    table.additionalRowAction.emit({actionKey: 'print', row: invoice('a')});
    table.additionalRowAction.emit({actionKey: 'print', row: invoice('b', 200, true)});
    expect(preview).toHaveBeenCalledTimes(1);
    expect(pdf).toHaveBeenCalledTimes(1);
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('clears selections outside the current filter from the selection toolbar', () => {
    const {fixture, component} = setup();
    const selected = jasmine.createSpy('selection');
    component.selectionChanged.subscribe(selected);
    fixture.componentRef.setInput('selectedIds', ['outside']);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.selection-tools .ghost-action').click();
    expect(selected).toHaveBeenCalledOnceWith([]);
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.selection-tools .ghost-action').disabled).toBeTrue();
  });

  it('hides actions without permissions and blocks busy PDF/print operations', () => {
    const {fixture, table, component} = setup();
    const pdf = jasmine.createSpy('pdf');
    const print = jasmine.createSpy('print');
    component.pdf.subscribe(pdf);
    component.print.subscribe(print);
    fixture.componentRef.setInput('pdfBusy', true);
    fixture.componentRef.setInput('printingId', 'a');
    fixture.detectChanges();
    table.additionalRowAction.emit({actionKey: 'pdf', row: invoice('a')});
    table.additionalRowAction.emit({actionKey: 'print', row: invoice('a')});
    expect(pdf).not.toHaveBeenCalled();
    expect(print).not.toHaveBeenCalled();
    fixture.componentRef.setInput('canView', false);
    fixture.componentRef.setInput('canPrint', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.row-action')).toBeNull();
    expect(fixture.nativeElement.querySelector('.selection-cell')).toBeNull();
  });
});
