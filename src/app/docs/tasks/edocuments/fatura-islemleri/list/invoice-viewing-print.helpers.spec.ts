import { of, throwError } from 'rxjs';
import type { FaturaIslemleriService, InvoiceViewingListItemDto } from '../../../../../core/api/module-services/fatura-islemleri.service';
import type { PdfPrintService } from '../../../core/document-print/pdf-print.service';
import { printViewingInvoice } from './invoice-viewing-print.helpers';

describe('invoice PDF print fallback boundary', () => {
  let service: jasmine.SpyObj<FaturaIslemleriService>;
  let printer: jasmine.SpyObj<PdfPrintService>;
  const item = { documentId: 'uuid', invoiceId: 'INV-1' } as InvoiceViewingListItemDto;
  beforeEach(() => {
    service = jasmine.createSpyObj('invoices', ['getInvoiceViewingPrintPdf', 'updateInvoiceViewingPrintedState']);
    printer = jasmine.createSpyObj('printer', ['print']);
    service.getInvoiceViewingPrintPdf.and.returnValue(of(new Blob(['%PDF-1.7'])));
    service.updateInvoiceViewingPrintedState.and.returnValue(of({ summary: item, source: 'direct-print-single' }));
    printer.print.and.returnValue(Promise.resolve());
  });

  it('keeps the normal PDF print and printed-state update', async () => {
    const offer = jasmine.createSpy('offer');
    await printViewingInvoice(service, printer, item, 'direct-print-single', offer);
    expect(printer.print).toHaveBeenCalled();
    expect(service.updateInvoiceViewingPrintedState).toHaveBeenCalledOnceWith('uuid', {
      isPrinted: true, source: 'direct-print-single'
    });
    expect(offer).not.toHaveBeenCalled();
  });

  it('offers HTML for a failed single PDF without marking it printed yet', async () => {
    const offer = jasmine.createSpy('offer');
    service.getInvoiceViewingPrintPdf.and.returnValue(throwError(() => new Error('upstream')));
    await expectAsync(printViewingInvoice(service, printer, item, 'direct-print-single', offer)).toBeRejected();
    expect(offer).toHaveBeenCalledTimes(1);
    expect(printer.print).not.toHaveBeenCalled();
    expect(service.updateInvoiceViewingPrintedState).not.toHaveBeenCalled();
  });

  it('does not misclassify printed-state errors or printer errors as PDF fetch failures', async () => {
    const offer = jasmine.createSpy('offer');
    service.updateInvoiceViewingPrintedState.and.returnValue(throwError(() => new Error('update failed')));
    await expectAsync(printViewingInvoice(service, printer, item, 'direct-print-single', offer)).toBeRejected();
    expect(offer).not.toHaveBeenCalled();
    printer.print.and.returnValue(Promise.reject(new Error('printer failed')));
    await expectAsync(printViewingInvoice(service, printer, item, 'direct-print-single', offer)).toBeRejected();
    expect(offer).not.toHaveBeenCalled();
  });

  it('does not open multiple alternative dialogs during bulk PDF printing', async () => {
    const offer = jasmine.createSpy('offer');
    service.getInvoiceViewingPrintPdf.and.returnValue(throwError(() => new Error('upstream')));
    await expectAsync(printViewingInvoice(service, printer, item, 'direct-print-bulk', offer)).toBeRejected();
    expect(offer).not.toHaveBeenCalled();
  });
});
