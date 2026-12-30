import { Dialog, DialogRef, DIALOG_DATA } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { HomeService } from '../../../core/api/module-services/home.service';
import { OperasyonIslemleriService } from '../../../core/api/module-services/operasyon-islemleri.service';
import { MalKabulIslemleriService } from '../../../core/api/module-services/mal-kabul-islemleri.service';
import { AuthService } from '../../../core/auth/services/auth.service';
import { PdfPrintService } from '../../tasks/core/document-print/pdf-print.service';
import { DocumentHtmlPreviewService } from '../../tasks/core/document-html-preview/document-html-preview.service';
import { PriorityDocumentsDialogComponent } from './priority-documents-dialog.component';

describe('PriorityDocumentsDialogComponent', () => {
  function setup(permissions: string[]) {
    const query = { priorityCode: 'pendingReceiving', warehouseNo: 116,
      startDate: '2026-12-01', endDate: '2026-12-30', page: 1, pageSize: 1 };
    const item = {
      module: 'mal-kabul-islemleri.depo-mal-kabulleri', documentType: 'InterWarehouseShipment',
      documentSerie: 'F50', documentOrderNo: 12, documentDate: '2026-12-21',
      sourceWarehouseNo: 50, targetWarehouseNo: 116, status: 'Kabul bekliyor', waitingDays: 9
    };
    const getPriorityDocuments = jasmine.createSpy('getPriorityDocuments').and.returnValue(of({
      ...query, items: [item], warnings: ['Kısmi veri'], totalCount: 2
    }));
    const getWarehouseReceiptEDespatchPdf = jasmine.createSpy('pdf').and.returnValue(of(new Blob()));
    const print = jasmine.createSpy('print').and.resolveTo();
    TestBed.configureTestingModule({
      imports: [PriorityDocumentsDialogComponent],
      providers: [
        {provide: Dialog, useValue: {}}, {provide: DialogRef, useValue: {}},
        {provide: DIALOG_DATA, useValue: {query, label: 'Bekleyen Kabul', count: 3}},
        {provide: AuthService, useValue: {currentUser: () => ({permissions})}},
        {provide: HomeService, useValue: {getPriorityDocuments}},
        {provide: OperasyonIslemleriService, useValue: {}},
        {provide: MalKabulIslemleriService, useValue: {getWarehouseReceiptEDespatchPdf}},
        {provide: PdfPrintService, useValue: {print}},
        {provide: DocumentHtmlPreviewService, useValue: {}}
      ]
    });
    const fixture = TestBed.createComponent(PriorityDocumentsDialogComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    return {root, query, getPriorityDocuments, getWarehouseReceiptEDespatchPdf, print};
  }

  it('keeps the same filters on the next page and shows updated totals and warnings', () => {
    const {root, query, getPriorityDocuments} = setup([]);
    expect(root.textContent).toContain('F50 / 12');
    expect(root.textContent).toContain('Kısmi veri');
    expect(root.textContent).toContain('güncel sayı 2');
    expect(root.querySelector('nav button')).toBeNull();
    root.querySelector<HTMLButtonElement>('footer button:last-child')!.click();
    expect(getPriorityDocuments.calls.mostRecent().args[0]).toEqual({...query, page: 2, refresh: false});
  });

  it('prints using the target warehouse with detail access and no acceptance permission', () => {
    const {root, getWarehouseReceiptEDespatchPdf, print} = setup(['mal-kabul-islemleri.depo-mal-kabulleri.detail']);
    root.querySelectorAll<HTMLButtonElement>('nav button')[1].click();
    expect(getWarehouseReceiptEDespatchPdf).toHaveBeenCalledWith('F50', 12, 116);
    expect(print).toHaveBeenCalledTimes(1);
  });
});
