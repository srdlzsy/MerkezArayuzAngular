import { Dialog } from '@angular/cdk/dialog';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, Subject } from 'rxjs';
import type { IFurpaGoodsAcceptanceDifferenceApiDto, IFurpaWarehouseReceiptAcceptanceResponseApiDto } from '@interfaces';
import { MalKabulIslemleriService } from '../../../../../core/api/module-services/mal-kabul-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DocumentHtmlPreviewService } from '../../../core/document-html-preview/document-html-preview.service';
import { PdfPrintService } from '../../../core/document-print/pdf-print.service';
import { SafeCreateRecoveryService } from '../../../core/safe-create-recovery.service';
import { MalKabulFarklariListComponent } from './mal-kabul-farklari-list.component';

describe('warehouse difference retry report action', () => {
  const user = signal({ depoNo: 120, permissions: ['mal-kabul-islemleri.depo-mal-kabulleri.update'] });
  const row = { documentSerie: 'F50', documentOrderNo: 123, sourceWarehouseNo: 50, targetWarehouseNo: 120, isReturn: false, differenceResolutionStatus: 'return-pending' } as IFurpaGoodsAcceptanceDifferenceApiDto;
  let api: jasmine.SpyObj<MalKabulIslemleriService>;
  let component: any;
  let reload: jasmine.Spy;
  beforeEach(() => {
    user.set({ depoNo: 120, permissions: ['mal-kabul-islemleri.depo-mal-kabulleri.update'] });
    api = jasmine.createSpyObj('receiving', ['getMalKabulFarklari', 'retryWarehouseReceivingDifferenceReturn']);
    api.getMalKabulFarklari.and.returnValue(of([]));
    TestBed.configureTestingModule({ imports: [MalKabulFarklariListComponent], providers: [
      { provide: MalKabulIslemleriService, useValue: api }, { provide: AuthService, useValue: { currentUser: user } },
      { provide: Dialog, useValue: {} }, { provide: PdfPrintService, useValue: {} }, { provide: DocumentHtmlPreviewService, useValue: {} },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
      { provide: SafeCreateRecoveryService, useValue: { getOperationCode: () => null, recover: () => null } }
    ] }).overrideComponent(MalKabulFarklariListComponent, { set: { template: '' } });
    component = TestBed.createComponent(MalKabulFarklariListComponent).componentInstance as any;
    reload = spyOn(component, 'loadRows');
  });
  function response(pending: boolean): IFurpaWarehouseReceiptAcceptanceResponseApiDto {
    return { documentSerie: 'F50', documentOrderNo: 123, warehouseNo: 120, differenceResolutionStatus: pending ? 'return-pending' : 'return-created',
      differenceReturn: { status: pending ? 'pending' : 'completed', message: pending ? 'Try again later' : 'Return created' } } as IFurpaWarehouseReceiptAcceptanceResponseApiDto;
  }

  it('uses the target warehouse and reloads after a completed stored-plan retry', () => {
    api.retryWarehouseReceivingDifferenceReturn.and.returnValue(of(response(false)));
    component.scope.set('created');
    component.handleAdditionalRowAction({ actionKey: 'retry-difference-return', row });
    expect(api.retryWarehouseReceivingDifferenceReturn).toHaveBeenCalledOnceWith('F50', 123, 120);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(component.returnFeedback()).toBe('Return created');
  });

  it('retains pending feedback without claiming completion or reloading', () => {
    api.retryWarehouseReceivingDifferenceReturn.and.returnValue(of(response(true)));
    component.handleAdditionalRowAction({ actionKey: 'retry-difference-return', row });
    expect(reload).not.toHaveBeenCalled();
    expect(component.returnFeedback()).toBe('Try again later');
  });

  it('rejects read-only users and foreign targets in both rendering and the action handler', () => {
    user.set({ depoNo: 50, permissions: ['mal-kabul-islemleri.depo-mal-kabulleri.update'] });
    expect(component.getAdditionalRowActions()[0].isVisible(row)).toBeFalse();
    component.handleAdditionalRowAction({ actionKey: 'retry-difference-return', row });
    user.set({ depoNo: 120, permissions: ['mal-kabul-islemleri.mal-kabul-farklari.list'] });
    component.handleAdditionalRowAction({ actionKey: 'retry-difference-return', row });
    expect(api.retryWarehouseReceivingDifferenceReturn).not.toHaveBeenCalled();
  });

  it('prevents concurrent retries while a stored plan is being recovered', () => {
    const pending = new Subject<IFurpaWarehouseReceiptAcceptanceResponseApiDto>();
    api.retryWarehouseReceivingDifferenceReturn.and.returnValue(pending);
    component.handleAdditionalRowAction({ actionKey: 'retry-difference-return', row });
    component.handleAdditionalRowAction({ actionKey: 'retry-difference-return', row });
    expect(api.retryWarehouseReceivingDifferenceReturn).toHaveBeenCalledTimes(1);
    pending.next(response(true)); pending.complete();
    expect(component.activityMessage()).toBeNull();
  });
});
