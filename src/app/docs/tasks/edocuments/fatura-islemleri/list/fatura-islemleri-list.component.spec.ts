import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { FaturaIslemleriService } from '../../../../../core/api/module-services/fatura-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DocumentPrintService } from '../../../core/document-print/document-print.service';
import { PdfPrintService } from '../../../core/document-print/pdf-print.service';
import { FaturaIslemleriListComponent } from './fatura-islemleri-list.component';

describe('FaturaIslemleriListComponent Mikro status preference', () => {
  let service: jasmine.SpyObj<FaturaIslemleriService>;

  beforeEach(() => {
    service = jasmine.createSpyObj<FaturaIslemleriService>('invoices', ['listInvoiceViewing']);
    service.listInvoiceViewing.and.returnValue(of({ totalCount: 0, pageNumber: 1, pageSize: 25, items: [] }));
    TestBed.configureTestingModule({
      imports: [FaturaIslemleriListComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { data: { workspace: 'viewing' } } } },
        { provide: AuthService, useValue: {
          currentUser: signal(null),
          getTaskPermissionCodes: (taskId: string) => taskId === 'fatura-goruntuleme'
            ? ['fatura-islemleri.fatura-goruntuleme.list'] : [],
          hasTaskAccess: (taskId: string) => taskId === 'fatura-goruntuleme'
        } },
        { provide: FaturaIslemleriService, useValue: service },
        { provide: DocumentPrintService, useValue: {} },
        { provide: PdfPrintService, useValue: {} }
      ]
    }).overrideComponent(FaturaIslemleriListComponent, { set: { template: '', imports: [] } });
  });

  it('checks Mikro status on the initial list request', () => {
    const component = TestBed.createComponent(FaturaIslemleriListComponent).componentInstance;
    expect(component['viewingFilterForm'].controls.checkMikroStatus.value).toBeTrue();
    expect(service.listInvoiceViewing.calls.mostRecent().args[0].checkMikroStatus).toBeTrue();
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
});
