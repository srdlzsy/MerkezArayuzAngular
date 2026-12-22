import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';

import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { AyarIslemleriService } from '../../../../../core/api/module-services/ayar-islemleri.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { KasaPosTerminalleriListComponent } from './kasa-pos-terminalleri-list.component';

describe('POS selection request ordering', () => {
  function setup() {
    const cashRequests = new Map<number, Subject<any[]>>();
    const terminalRequests = new Map<number, Subject<any[]>>();
    TestBed.configureTestingModule({ providers: [
      { provide: AuthService, useValue: {
        currentUser: signal({ depoNo: 145, permissions: [] }), getTaskPermissionCodes: () => []
      } },
      { provide: AramaService, useValue: { listAllWarehouses: () => of([]) } },
      { provide: AppConfirmDialogService, useValue: {} },
      { provide: AyarIslemleriService, useValue: {
        getBranchSettings: () => of([]),
        getCashRegisterSettingsLookups: () => of({ cashTypes: [], terminalBanks: [] }),
        getCashRegisterDefinitionIssues: () => of([]),
        getBranchCashRegistries: (branch: number) => {
          const request = new Subject<any[]>();
          cashRequests.set(branch, request);
          return request;
        },
        getCashRegisterTerminals: (cash: number) => {
          const request = new Subject<any[]>();
          terminalRequests.set(cash, request);
          return request;
        },
        getCashRegisterTerminalLocations: () => of([])
      } }
    ] });
    const component = TestBed.runInInjectionContext(() => new KasaPosTerminalleriListComponent()) as any;
    const cash = (branch: number) => ({ detailId: branch, branchNo: branch,
      cashNo: branch * 10, cashType: 1, cashFinanceNumber: `PAV${branch}` });
    return { component, cashRequests, terminalRequests, cash };
  }

  it('ignores a previous branch response and keeps the selected terminal request busy', () => {
    const { component, cashRequests, cash } = setup();
    component.scopeForm.controls.branchNo.setValue(1);
    component.scopeForm.controls.branchNo.setValue(2);
    cashRequests.get(2)!.next([cash(2)]);
    cashRequests.get(2)!.complete();
    cashRequests.get(1)!.next([cash(1)]);
    cashRequests.get(1)!.complete();
    expect(component.selectedCashRegistry().branchNo).toBe(2);
    expect(component.cashRegistries()).toEqual([cash(2)]);
    expect(component.scopeForm.getRawValue()).toEqual({ branchNo: 2, cashNo: 20 });
    expect(component.loadingAction()).toBe('terminals');
  });

  it('ignores old terminal results after switching cash registers', () => {
    const { component, terminalRequests, cash } = setup();
    component.selectCashRegistry(cash(1));
    component.selectCashRegistry(cash(2));
    terminalRequests.get(20)!.next([]);
    terminalRequests.get(20)!.complete();
    terminalRequests.get(10)!.next([{ id: 1, terminalNo: 'OLD', bank: 'Test' }]);
    terminalRequests.get(10)!.complete();
    expect(component.terminals()).toEqual([]);
    expect(component.terminalDraftForm.controls.terminalNo.value).toBe('PAV2');
  });

  it('keeps manually entered terminal numbers while the list finishes loading', () => {
    const { component, terminalRequests, cash } = setup();
    component.selectCashRegistry(cash(1));
    const control = component.terminalDraftForm.controls.terminalNo;
    control.setValue('MANUAL', { emitEvent: false });
    control.markAsDirty();
    terminalRequests.get(10)!.next([]);
    terminalRequests.get(10)!.complete();
    expect(control.value).toBe('MANUAL');
  });

  it('keeps a new cash form clear when old terminal or cash responses arrive', () => {
    const { component, cashRequests, terminalRequests, cash } = setup();
    component.selectCashRegistry(cash(1));
    component.loadCashRegistries();
    component.newCashRegister();
    cashRequests.get(1)!.next([cash(1)]);
    cashRequests.get(1)!.complete();
    terminalRequests.get(10)!.next([{ id: 1, terminalNo: 'OLD', bank: 'Test' }]);
    terminalRequests.get(10)!.complete();
    expect(component.selectedCashRegistry()).toBeNull();
    expect(component.terminals()).toEqual([]);
    expect(component.terminalDraftForm.controls.terminalNo.value).toBe('');
    expect(component.loadingAction()).toBeNull();
  });
});
