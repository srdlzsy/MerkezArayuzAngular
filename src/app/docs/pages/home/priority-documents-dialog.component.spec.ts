import { Dialog, DialogRef, DIALOG_DATA } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import type { HomePriorityDocument } from '@interfaces';
import { IadeIslemleriService } from '../../../core/api/module-services/iade-islemleri.service';
import { SevkIslemleriService } from '../../../core/api/module-services/sevk-islemleri.service';
import { HomeService } from '../../../core/api/module-services/home.service';
import { OperasyonIslemleriService } from '../../../core/api/module-services/operasyon-islemleri.service';
import { MalKabulIslemleriService } from '../../../core/api/module-services/mal-kabul-islemleri.service';
import { AuthService } from '../../../core/auth/services/auth.service';
import { PdfPrintService } from '../../tasks/core/document-print/pdf-print.service';
import { DocumentHtmlPreviewService } from '../../tasks/core/document-html-preview/document-html-preview.service';
import { PriorityDocumentsDialogComponent } from './priority-documents-dialog.component';

describe('PriorityDocumentsDialogComponent', () => {
  const warehouseReturn = { module: 'iade-islemleri.giden-depo-iadeleri', documentType: 'WarehouseReturn',
    status: 'E-irsaliye oluşturulmamış' };
  const permission = warehouseReturn.module + '.detail';
  const receiving = 'mal-kabul-islemleri.depo-mal-kabulleri';
  const acceptPermissions = [receiving + '.detail', receiving + '.update', receiving + '.all-warehouses'];
  function setup(permissions: string[], priorityCode = 'pendingReceiving', row: Partial<HomePriorityDocument> = {}) {
    const query = { priorityCode, warehouseNo: 116,
      startDate: '2026-12-01', endDate: '2026-12-30', page: 1, pageSize: 1 };
    const item = {
      module: 'mal-kabul-islemleri.depo-mal-kabulleri', documentType: 'InterWarehouseShipment',
      documentSerie: 'F50', documentOrderNo: 12, documentDate: '2026-12-21',
      sourceWarehouseNo: 50, targetWarehouseNo: 116, status: 'Kabul bekliyor', waitingDays: 9, ...row
    };
    const getPriorityDocuments = jasmine.createSpy('getPriorityDocuments').and.returnValue(of({
      ...query, items: [item], warnings: ['Kısmi veri'], totalCount: 2
    }));
    const getWarehouseReceiptEDespatchPdf = jasmine.createSpy('pdf').and.returnValue(of(new Blob()));
    const print = jasmine.createSpy('print').and.resolveTo();
    const closed = new Subject<boolean>();
    const open = jasmine.createSpy('open');
    const opened = new Promise<void>(resolve => open.and.callFake(() => {
      resolve();
      return {closed};
    }));
    const header = { documentSerie: 'F50', documentOrderNo: 12, sourceWarehouseNo: 50,
      targetWarehouseNo: 116, targetWarehouse: 'Depo 116', descriptionEttn: '', documentNo: '' };
    const getWarehouseReturnDetail = jasmine.createSpy('getWarehouseReturnDetail').and.returnValue(of({header}));
    const getGidenFirmaSevkDetay = jasmine.createSpy('getGidenFirmaSevkDetay').and.returnValue(of({
      header: {documentSerie: 'F50', documentOrderNo: 12, warehouseNo: 50, customerDisplayName: 'Firma A', documentNo: ''}
    }));
    TestBed.configureTestingModule({
      imports: [PriorityDocumentsDialogComponent],
      providers: [
        {provide: Dialog, useValue: {open}}, {provide: DialogRef, useValue: {}},
        {provide: IadeIslemleriService, useValue: {getWarehouseReturnDetail}},
        {provide: SevkIslemleriService, useValue: {getGidenFirmaSevkDetay}},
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
    return {root, fixture, query, getPriorityDocuments, getWarehouseReceiptEDespatchPdf, print,
      open, opened, closed, item, getWarehouseReturnDetail, header, getGidenFirmaSevkDetay};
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

  it('requires receipt detail, update and all warehouses even when called directly', async () => {
    const permissions = [...acceptPermissions];
    const {root, fixture, item, open} = setup(permissions);
    for (const missing of acceptPermissions) {
      permissions.splice(0, permissions.length, ...acceptPermissions.filter(p => p !== missing));
      fixture.detectChanges();
      expect(root.querySelector('.accept')).toBeNull();
      await fixture.componentInstance['accept'](item);
    }
    expect(open).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Yazdır');
    expect(root.textContent).toContain('PDF');
  });

  it('opens acceptance once with the destination warehouse and refreshes after confirmation', async () => {
    const {root, fixture, open, opened, closed, getPriorityDocuments, query} = setup(acceptPermissions);
    const button = root.querySelector<HTMLButtonElement>('.accept')!;
    button.click();
    button.click();
    await opened;
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.calls.first().args[1].data).toEqual({seri:'F50', sira:12, warehouseNo:116, autoLoad:true});
    expect(getPriorityDocuments).toHaveBeenCalledTimes(1);
    closed.next(true);
    await fixture.whenStable();
    expect(getPriorityDocuments.calls.mostRecent().args[0]).toEqual({...query, refresh:true});
    expect(fixture.componentInstance.changed).toBeTrue();
  });

  it('allows pending warehouse returns, does not refresh on cancel and hides acceptance outside scope', async () => {
    const {root, fixture, opened, closed, query, item, getPriorityDocuments} =
      setup(acceptPermissions, 'pendingReceiving', {documentType:'WarehouseReturn'});
    root.querySelector<HTMLButtonElement>('.accept')!.click();
    await opened;
    closed.next(false);
    await fixture.whenStable();
    expect(getPriorityDocuments).toHaveBeenCalledTimes(1);
    query.priorityCode = 'todayReceiving';
    fixture.detectChanges();
    expect(root.querySelector('.accept')).toBeNull();
    expect(fixture.componentInstance['canAccept'](item)).toBeFalse();
    query.priorityCode = 'pendingReceiving';
    expect(fixture.componentInstance['canAccept']({...item, targetWarehouseNo:null})).toBeFalse();
    expect(fixture.componentInstance['canAccept']({...item, documentType:'CompanyShipment'})).toBeFalse();
  });

  it('opens the return form once with the source warehouse and blocks a second send after success', async () => {
    const {root, fixture, open, opened, closed, getWarehouseReturnDetail, getPriorityDocuments, query} =
      setup([permission], 'despatchMissing', warehouseReturn);
    const button = root.querySelector<HTMLButtonElement>('.send')!;
    button.click();
    button.click();
    await opened;
    expect(getWarehouseReturnDetail).toHaveBeenCalledOnceWith('giden', 'F50', 12, 50);
    expect(open).toHaveBeenCalledTimes(1);
    const data = open.calls.first().args[1].data;
    expect(data.kind).toBe('warehouse-return');
    expect(data.row).toEqual(jasmine.objectContaining({seri: 'F50', sira: 12, warehouseNo: 50, muhatap: 'Depo 116'}));
    data.onSuccess();
    closed.next(true);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getPriorityDocuments).toHaveBeenCalledTimes(2);
    expect(getPriorityDocuments.calls.mostRecent().args[0]).toEqual({...query, refresh: true});
    expect(root.querySelector('.send')).toBeNull();
    expect(root.textContent).toContain('E-irsaliye oluşturuldu');
  });

  it('uses the current company name and leaves the list untouched on cancel', async () => {
    const module = 'sevk-islemleri.giden-firma-sevkleri';
    const {root, fixture, open, opened, closed, getPriorityDocuments, getGidenFirmaSevkDetay} =
      setup([module + '.detail'], 'despatchMissing', {module, documentType: 'CompanyShipment', targetWarehouseNo: null});
    root.querySelector<HTMLButtonElement>('.send')!.click();
    await opened;
    expect(getGidenFirmaSevkDetay).toHaveBeenCalledWith('F50', 12, 50);
    const data = open.calls.first().args[1].data;
    expect(data.kind).toBe('company-shipment');
    expect(data.row.muhatap).toBe('Firma A');
    closed.next(false);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getPriorityDocuments).toHaveBeenCalledTimes(1);
    expect(root.querySelector<HTMLButtonElement>('.send')!.disabled).toBeFalse();
  });

  it('uses the row action in mixed and carry-over lists without parsing the status label', async () => {
    const {root, fixture, item, query, header, open, opened, closed, getWarehouseReturnDetail} =
      setup([permission], 'failedEDespatch', {...warehouseReturn, documentSerie: 'F120', documentOrderNo: 3647,
        sourceWarehouseNo: 120, targetWarehouseNo: 50, despatchAction: 'send'});
    Object.assign(header, {documentSerie: 'F120', documentOrderNo: 3647, sourceWarehouseNo: 120, targetWarehouseNo: 50});
    expect(root.querySelector('.send')?.textContent).toContain('E-İrsaliye Gönder');
    for (const code of ['carryOver', 'warehouseReturnEDespatch', 'failedEDespatch']) {
      query.priorityCode = code;
      expect(fixture.componentInstance['canSend'](item)).toBeTrue();
      expect(fixture.componentInstance['canSend']({...item, despatchAction: 'none'})).toBeFalse();
      expect(fixture.componentInstance['canSend']({...item, flowId: 'flow'})).toBeFalse();
    }
    root.querySelector<HTMLButtonElement>('.send')!.click();
    await opened;
    expect(getWarehouseReturnDetail).toHaveBeenCalledOnceWith('giden', 'F120', 3647, 120);
    expect(open.calls.first().args[1].data.kind).toBe('warehouse-return');
    closed.next(false);
    await fixture.whenStable();
  });

  it('checks current details before a retry and blocks a return already carrying an ETTN', async () => {
    const {root, fixture, item, header, open, getWarehouseReturnDetail} =
      setup([permission], 'failedEDespatch', {...warehouseReturn, status: 'Gönderim hatası', despatchAction: 'retry'});
    expect(root.querySelector('.send')?.textContent).toContain('Tekrar Gönder');
    header.descriptionEttn = 'already-sent';
    await fixture.componentInstance['send'](item);
    expect(getWarehouseReturnDetail).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  });

  it('honors explicit blocks and requires detail permission even for a known action', () => {
    const permissions: string[] = [];
    const {fixture, item} = setup(permissions, 'despatchMissing', {...warehouseReturn, despatchAction: 'send'});
    expect(fixture.componentInstance['canSend'](item)).toBeFalse();
    permissions.push(permission);
    expect(fixture.componentInstance['canSend']({...item, despatchAction: 'none'})).toBeFalse();
    expect(fixture.componentInstance['canSend']({...item, despatchAction: null})).toBeFalse();
  });

  it('keeps older API responses restricted to the authorized missing list', () => {
    const permissions: string[] = [];
    const {root, fixture, query} = setup(permissions, 'despatchMissing', warehouseReturn);
    expect(root.querySelector('.send')).toBeNull();
    permissions.push(permission);
    for (const code of ['despatchVerification', 'despatchReview', 'despatchMetadata', 'failedEDespatch', 'todayShipment']) {
      query.priorityCode = code;
      fixture.detectChanges();
      expect(root.querySelector('.send')).toBeNull();
      expect(root.textContent).toContain('Detay');
    }
  });

  it('explains the Mikro warning without allowing another submission', () => {
    const {root} = setup([permission], 'despatchMetadata', warehouseReturn);
    expect(root.textContent).toContain('Tekrar göndermeyin');
    expect(root.textContent).toContain('ETTN');
    expect(root.querySelector('.send')).toBeNull();
  });

  it('stops if the destination has changed since the list was loaded', async () => {
    const {root, fixture, item, open} = setup([permission], 'despatchMissing',
      {...warehouseReturn, targetWarehouseNo: 117});
    await fixture.componentInstance['send'](item);
    fixture.detectChanges();
    expect(open).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Evrak bilgileri eşleşmedi');
  });

  it('stops if the detail check fails or the return already has an ETTN', async () => {
    const {root, fixture, open, item, getWarehouseReturnDetail, header, getPriorityDocuments} =
      setup([permission], 'despatchMissing', warehouseReturn);
    getWarehouseReturnDetail.and.returnValues(throwError(() => new Error()), of({header: {...header, descriptionEttn: 'sent'}}));
    await fixture.componentInstance['send'](item);
    fixture.detectChanges();
    expect(root.textContent).toContain('formu açılamadı');
    await fixture.componentInstance['send'](item);
    fixture.detectChanges();
    expect(open).not.toHaveBeenCalled();
    expect(root.textContent).not.toContain('E-irsaliye oluşturuldu');
    expect(root.textContent).toContain('Gönderim durumu için evrakı kontrol edin');
    expect(getPriorityDocuments).toHaveBeenCalledTimes(2);
    expect(root.querySelector('.send')).toBeNull();
  });
});
