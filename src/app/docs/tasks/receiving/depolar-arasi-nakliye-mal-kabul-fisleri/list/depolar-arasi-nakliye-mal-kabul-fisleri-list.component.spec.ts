import { Dialog } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import type { IFurpaWarehouseReceiptListItemApiDto } from '@interfaces';
import { of, Subject, throwError } from 'rxjs';
import { MalKabulIslemleriService } from '../../../../../core/api/module-services/mal-kabul-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DocumentHtmlPreviewService } from '../../../core/document-html-preview/document-html-preview.service';
import { PdfPrintService } from '../../../core/document-print/pdf-print.service';
import { SafeCreateRecoveryService } from '../../../core/safe-create-recovery.service';
import { DepolarArasiNakliyeMalKabulFisleriListComponent } from './depolar-arasi-nakliye-mal-kabul-fisleri-list.component';

describe('warehouse receipts without acceptance permission', () => {
  const row: IFurpaWarehouseReceiptListItemApiDto = {
    documentDate: '2026-12-24', movementDate: '2026-12-24',
    documentNo: 'FRM2026600175117', documentSerie: 'F50', documentOrderNo: 905998194,
    sourceWarehouseNo: 50, sourceWarehouse: 'MERKEZ',
    targetWarehouseNo: 120, targetWarehouse: 'YUNUSELI', shippingWarehouseNo: 60,
    shippingState: 0, isReturn: false, plaque: '', driverNameSurname: '', driverTckn: '',
    descriptionEttn: '00000000-0000-0000-0000-000000000001', warehouseOrderNo: '',
    lineCount: 5, totalQuantity: 148
  };
  const blob = new Blob(['pdf'], { type: 'application/pdf' });
  let api: jasmine.SpyObj<MalKabulIslemleriService>;
  let dialog: { open: jasmine.Spy };
  let print: { print: jasmine.Spy };
  let html: { offer: jasmine.Spy };
  let component: any;
  const user = signal({ depoNo: 120, depoIsmi: 'YUNUSELI', sorumluluklar: [], permissions: ['mal-kabul-islemleri.depo-mal-kabulleri.list'] });

  beforeEach(() => {
    sessionStorage.clear();
    user.update(value => ({ ...value, permissions: ['mal-kabul-islemleri.depo-mal-kabulleri.list'] }));
    api = jasmine.createSpyObj('receiving', [
      'getDepolarArasiNakliyeMalKabulFisleri', 'getWarehouseReceiptEDespatchPdf',
      'getWarehouseReceiptEDespatchHtml', 'acceptWarehouseReceipt'
    ]);
    api.getDepolarArasiNakliyeMalKabulFisleri.and.returnValue(of([row]));
    api.getWarehouseReceiptEDespatchPdf.and.returnValue(of(blob));
    api.getWarehouseReceiptEDespatchHtml.and.returnValue(of({ htmlContent: '<p>Irsaliye</p>' }));
    dialog = { open: jasmine.createSpy('open').and.returnValue({ closed: of(undefined) }) };
    print = { print: jasmine.createSpy('print').and.returnValue(Promise.resolve()) };
    html = { offer: jasmine.createSpy('offer') };
    TestBed.configureTestingModule({
      imports: [DepolarArasiNakliyeMalKabulFisleriListComponent],
      providers: [
        { provide: MalKabulIslemleriService, useValue: api },
        { provide: Dialog, useValue: dialog },
        { provide: PdfPrintService, useValue: print },
        { provide: DocumentHtmlPreviewService, useValue: html },
        { provide: AuthService, useValue: { currentUser: user } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
        { provide: SafeCreateRecoveryService, useValue: { getOperationCode: () => null, recover: () => null } }
      ]
    }).overrideComponent(DepolarArasiNakliyeMalKabulFisleriListComponent, { set: { template: '' } });
    component = TestBed.createComponent(DepolarArasiNakliyeMalKabulFisleriListComponent).componentInstance;
  });

  it('offers PDF and print, but not acceptance, with only list permission', () => {
    expect(component.getAdditionalRowActions().map((action: { key: string }) => action.key))
      .toEqual(['show-pdf', 'print-pdf']);
  });

  it('allows acceptance toolbar and row action with update permission only', () => {
    user.update(value => ({ ...value, permissions: ['mal-kabul-islemleri.depo-mal-kabulleri.update'] }));
    expect(component.canOpenCreate()).toBeTrue();
    expect(component.getAdditionalRowActions().map((action: { key: string }) => action.key)).toContain('accept-receipt');
    component.handleAdditionalRowAction({ actionKey: 'accept-receipt', row });
    expect(dialog.open).toHaveBeenCalled();
  });

  it('does not treat create permission as acceptance permission', () => {
    user.update(value => ({ ...value, permissions: ['mal-kabul-islemleri.depo-mal-kabulleri.create'] }));
    expect(component.canOpenCreate()).toBeFalse();
    expect(component.getAdditionalRowActions().map((action: { key: string }) => action.key)).not.toContain('accept-receipt');
    component.handleAdditionalRowAction({ actionKey: 'accept-receipt', row });
    expect(dialog.open).not.toHaveBeenCalled();
    expect(component.getCreateButtonTitle()).toContain('.update');
  });

  it('opens the source PDF through target warehouse 120, not source warehouse 50', () => {
    component.handleAdditionalRowAction({ actionKey: 'show-pdf', row });
    expect(api.getWarehouseReceiptEDespatchPdf).toHaveBeenCalledOnceWith('F50', 905998194, 120);
    expect(dialog.open).toHaveBeenCalledWith(jasmine.any(Function), jasmine.objectContaining({
      data: { blob, title: row.documentNo }
    }));
    expect(api.acceptWarehouseReceipt).not.toHaveBeenCalled();
    expect(component.activityMessage()).toBeNull();
  });

  it('prints the PDF without any acceptance request', () => {
    component.handleAdditionalRowAction({ actionKey: 'print-pdf', row });
    expect(print.print).toHaveBeenCalledOnceWith({ blob, title: row.documentNo });
    expect(api.acceptWarehouseReceipt).not.toHaveBeenCalled();
    expect(dialog.open).not.toHaveBeenCalled();
  });

  it('still rejects the acceptance action', () => {
    component.handleAdditionalRowAction({ actionKey: 'accept-receipt', row });
    expect(dialog.open).not.toHaveBeenCalled();
    expect(api.acceptWarehouseReceipt).not.toHaveBeenCalled();
    expect(component.errorMessage()).toContain('yetkisi');
  });

  it('offers the same scoped HTML fallback on PDF service failure', () => {
    const error = new HttpErrorResponse({ status: 502 });
    api.getWarehouseReceiptEDespatchPdf.and.returnValue(throwError(() => error));
    component.handleAdditionalRowAction({ actionKey: 'show-pdf', row });
    const [failure, title, load] = html.offer.calls.mostRecent().args;
    expect(failure).toBe(error);
    expect(title).toBe(row.documentNo);
    load().subscribe();
    expect(api.getWarehouseReceiptEDespatchHtml).toHaveBeenCalledOnceWith('F50', 905998194, 120);
    expect(component.activityMessage()).toBeNull();
  });

  it('does not load nonexistent documents', () => {
    const unsent = { ...row, documentNo: '', descriptionEttn: '' };
    expect(component.getAdditionalRowActions().every((action: { isVisible: (value: unknown) => boolean }) => !action.isVisible(unsent))).toBeTrue();
    component.handleAdditionalRowAction({ actionKey: 'show-pdf', row: unsent });
    expect(api.getWarehouseReceiptEDespatchPdf).not.toHaveBeenCalled();
  });

  it('prevents duplicate PDF reads while a request is in flight', () => {
    const pending = new Subject<Blob>();
    api.getWarehouseReceiptEDespatchPdf.and.returnValue(pending);
    component.handleAdditionalRowAction({ actionKey: 'show-pdf', row });
    component.handleAdditionalRowAction({ actionKey: 'print-pdf', row });
    expect(api.getWarehouseReceiptEDespatchPdf).toHaveBeenCalledTimes(1);
    pending.next(blob);
    pending.complete();
    expect(component.activityMessage()).toBeNull();
  });
});
