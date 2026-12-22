import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import type { BatchApproveCompanyOrdersResultDto, PendingApprovalCompanyOrderItemDto } from '@interfaces';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { SiparisIslemleriService } from '../../../../../core/api/module-services/siparis-islemleri.service';
import { VerilenFirmaSiparisleriOnayListComponent } from './verilen-firma-siparisleri-onay-list.component';

const ORDER: PendingApprovalCompanyOrderItemDto = {
  documentSerie: 'SP', documentOrderNo: 1, branchNo: 116, branchName: 'Ozluce',
  orderDate: '2026-12-22', customerCode: '32003207', customerName: 'Test', customerTitle: '',
  totalAmount: 120, lineCount: 1, canBeCalled: false,
  purchasingPersonCode: 'P1', purchasingPersonName: 'Buyer'
};
const PREFIX = 'siparis-islemleri.verilen-firma-siparisleri.';

describe('Optional company order approval', () => {
  function setup(actions: string[]) {
    const list = jasmine.createSpy('list').and.returnValue(of([ORDER]));
    const approve = jasmine.createSpy('approve').and.returnValue(of({
      totalRequested: 1, approvedCount: 1, approvedDocumentKeys: ['SP-1'], failedDocumentKeys: []
    }));
    TestBed.configureTestingModule({ imports: [VerilenFirmaSiparisleriOnayListComponent], providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { currentUser: signal({ permissions: actions.map(a => PREFIX + a) }) } },
      { provide: SiparisIslemleriService, useValue: {
        getOnayBekleyenVerilenFirmaSiparisleri: list, batchApproveCompanyOrders: approve
      } }
    ] });
    const fixture = TestBed.createComponent(VerilenFirmaSiparisleriOnayListComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, list, approve };
  }

  it('does not query or approve with ordinary list permission', () => {
    const { fixture, component, list, approve } = setup(['list']);
    expect(list).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.btn-approve')).toBeNull();
    component.approveSingle(ORDER);
    expect(approve).not.toHaveBeenCalled();
  });

  it('does not query without approval screen permission', () => {
    const { list } = setup([]);
    expect(list).not.toHaveBeenCalled();
  });

  it('loads the approval list with update permission', () => {
    const { list } = setup(['update']);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('prevents duplicate approvals and refreshes after success', () => {
    const { component, list, approve } = setup(['list', 'update']);
    const pending = new Subject<BatchApproveCompanyOrdersResultDto>();
    approve.and.returnValue(pending);
    component.approveSingle(ORDER);
    component.approveSingle(ORDER);
    component.loadOrders();
    expect(approve).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledTimes(1);
    pending.next({ totalRequested: 1, approvedCount: 1, approvedDocumentKeys: ['SP-1'], failedDocumentKeys: [] });
    pending.complete();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('shows the API business error instead of replacing it', () => {
    const { fixture, component, approve } = setup(['list', 'update']);
    const pending = new Subject<BatchApproveCompanyOrdersResultDto>();
    approve.and.returnValue(pending);
    component.approveSingle(ORDER);
    pending.error(new HttpErrorResponse({ status: 409, error: { detail: 'Siparis kapatilmis.' } }));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Siparis kapatilmis.');
  });
});
