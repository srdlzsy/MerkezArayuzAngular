import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { FaturaIslemleriService, type InvoiceViewingListItemDto } from '../../../../../core/api/module-services/fatura-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DocumentPrintService } from '../../../core/document-print/document-print.service';
import { PdfPrintService } from '../../../core/document-print/pdf-print.service';
import { DocumentHtmlPreviewService } from '../../../core/document-html-preview/document-html-preview.service';
import { FaturaIslemleriListComponent } from './fatura-islemleri-list.component';

describe('FaturaIslemleriListComponent Mikro status preference', () => {
  let service: jasmine.SpyObj<FaturaIslemleriService>;
  let htmlPreview: jasmine.SpyObj<DocumentHtmlPreviewService>;
  let permissions: string[];

  beforeEach(() => {
    permissions = ['fatura-islemleri.fatura-goruntuleme.list'];
    htmlPreview = jasmine.createSpyObj<DocumentHtmlPreviewService>('htmlPreview', ['offer']);
    service = jasmine.createSpyObj<FaturaIslemleriService>('invoices', [
      'listInvoiceViewing', 'getInvoiceViewingPdf', 'getInvoiceViewingHtml', 'updateInvoiceViewingPrintedState']);
    service.listInvoiceViewing.and.returnValue(of({ totalCount: 0, pageNumber: 1, pageSize: 25, items: [] }));
    TestBed.configureTestingModule({
      imports: [FaturaIslemleriListComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { data: { workspace: 'viewing' } } } },
        { provide: AuthService, useValue: {
          currentUser: signal(null),
          getTaskPermissionCodes: (taskId: string) => taskId === 'fatura-goruntuleme'
            ? permissions : [],
          hasTaskAccess: (taskId: string) => taskId === 'fatura-goruntuleme'
        } },
        { provide: FaturaIslemleriService, useValue: service },
        { provide: DocumentPrintService, useValue: {} },
        { provide: PdfPrintService, useValue: {} },
        { provide: DocumentHtmlPreviewService, useValue: htmlPreview }
      ]
    }).overrideComponent(FaturaIslemleriListComponent, { set: { template: '', imports: [] } });
  });

  it('checks Mikro status on the initial list request', () => {
    const component = TestBed.createComponent(FaturaIslemleriListComponent).componentInstance;
    expect(component['viewingFilterForm'].controls.checkMikroStatus.value).toBeTrue();
    expect(service.listInvoiceViewing.calls.mostRecent().args[0].checkMikroStatus).toBeTrue();
  });

  it('pages the applied query, loads all on request and resets when filters are applied', () => {
    service.listInvoiceViewing.and.returnValue(of({ totalCount: 425, pageNumber: 1, pageSize: 200, items: [] }));
    const page = TestBed.createComponent(FaturaIslemleriListComponent).componentInstance;
    const latest = () => service.listInvoiceViewing.calls.mostRecent().args[0];
    expect(latest().paginate).toBeTrue();
    expect(page['viewingPageCount']()).toBe(3);
    page['viewingFilterForm'].controls.checkMikroStatus.setValue(false);
    page['changeViewingPage'](2);
    expect(latest().page).toBe(2);
    expect(latest().checkMikroStatus).toBeTrue();
    page['changeViewingPage'](0);
    expect(latest().paginate).toBeFalse();
    page['applyViewingFilters']();
    expect(latest().page).toBe(1);
    expect(latest().checkMikroStatus).toBeFalse();
  });

  it('sends a dedicated invoice filter and clears it when switching to general search', () => {
    const page = TestBed.createComponent(FaturaIslemleriListComponent).componentInstance;
    const latest = () => service.listInvoiceViewing.calls.mostRecent().args[0];
    const filters = page['viewingFilterForm'];
    filters.patchValue({ searchField: 'InvoiceId', searchText: '  FRM123  ' });
    page['applyViewingFilters']();
    expect(latest().invoiceId).toBe('FRM123');
    expect(latest().searchText).toBeUndefined();

    filters.patchValue({ searchField: 'Any', searchText: 'firma' });
    page['applyViewingFilters']();
    expect(latest().invoiceId).toBeUndefined();
    expect(latest().searchField).toBe('Any');
    expect(latest().searchText).toBe('firma');
  });

  it('respects a manually disabled check when querying again', () => {
    const component = TestBed.createComponent(FaturaIslemleriListComponent).componentInstance;
    component['viewingFilterForm'].controls.checkMikroStatus.setValue(false);
    component['applyViewingFilters']();
    expect(service.listInvoiceViewing.calls.mostRecent().args[0].checkMikroStatus).toBeFalse();
  });

  it('restores the enabled default when filters are reset', () => {
    const component = TestBed.createComponent(FaturaIslemleriListComponent).componentInstance;
    component['viewingFilterForm'].controls.checkMikroStatus.setValue(false);
    component['resetViewingFilters']();
    expect(component['viewingFilterForm'].controls.checkMikroStatus.value).toBeTrue();
    expect(service.listInvoiceViewing.calls.mostRecent().args[0].checkMikroStatus).toBeTrue();
    expect(component['viewingFilterForm'].controls.includeStatuses.value).toBeFalse();
  });

  it('marks an alternative invoice only after its view opens', () => {
    permissions.push('fatura-islemleri.fatura-goruntuleme.detail', 'fatura-islemleri.fatura-goruntuleme.update');
    const item = { documentId: 'uuid', invoiceId: 'TEST', isPrinted: false } as InvoiceViewingListItemDto;
    service.getInvoiceViewingPdf.and.returnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    service.updateInvoiceViewingPrintedState.and.returnValue(of({ summary: { ...item, isPrinted: true }, source: 'alternative-view' }));
    const component = TestBed.createComponent(FaturaIslemleriListComponent).componentInstance;
    component['openViewingPdf'](item);
    expect(htmlPreview.offer).toHaveBeenCalled();
    expect(service.updateInvoiceViewingPrintedState).not.toHaveBeenCalled();
    htmlPreview.offer.calls.mostRecent().args[3]!();
    expect(service.updateInvoiceViewingPrintedState).toHaveBeenCalledOnceWith('uuid', {
      isPrinted: true, source: 'alternative-view'
    });
  });

  it('does not bypass update permission when an alternative invoice opens', () => {
    permissions.push('fatura-islemleri.fatura-goruntuleme.detail');
    const item = { documentId: 'uuid', invoiceId: 'TEST' } as InvoiceViewingListItemDto;
    service.getInvoiceViewingPdf.and.returnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    const component = TestBed.createComponent(FaturaIslemleriListComponent).componentInstance;
    component['openViewingPdf'](item);
    htmlPreview.offer.calls.mostRecent().args[3]!();
    expect(service.updateInvoiceViewingPrintedState).not.toHaveBeenCalled();
    expect(component['feedback']()?.title).toBe('Guncelleme yetkisi gerekli');
  });
});
