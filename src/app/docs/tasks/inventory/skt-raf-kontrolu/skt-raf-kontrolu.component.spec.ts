import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import type { ExpiryShelfCheckDto, ExpiryShelfListItemDto, ExpiryShelfListResponse, ExpiryShelfSuggestionDto } from '@interfaces';
import { StokIslemleriService } from '../../../../core/api/module-services/stok-islemleri.service';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { SktRafKontroluComponent } from './skt-raf-kontrolu.component';

describe('SKT date tracking', () => {
  let service: jasmine.SpyObj<StokIslemleriService>;
  const permissions = signal({ depoNo: 116, permissions: ['page', 'list', 'detail', 'create', 'update']
    .map(action => `stok-islemleri.skt-raf-kontrolu.${action}`) });
  const row: ExpiryShelfListItemDto = {
    checkId: 'check-1', batchId: 'batch-1', warehouseNo: 116, stockCode: '001', stockName: 'Yogurt',
    unitName: 'ADET', requiresIntegerQuantity: true, barcode: '8690000000012', expiryDate: '2027-01-01',
    quantity: 10, daysRemaining: 11, status: 'Tracked', checkedByName: 'Test', checkedAtUtc: '2026-12-21T10:00:00Z',
    note: null, latestAction: null, latestActionAtUtc: null,
  };

  beforeEach(() => {
    permissions.set({ depoNo: 116, permissions: ['page', 'list', 'detail', 'create', 'update']
      .map(action => `stok-islemleri.skt-raf-kontrolu.${action}`) });
    service = jasmine.createSpyObj<StokIslemleriService>('service', [
      'getExpiryShelfChecks', 'searchExpiryShelfSuggestions', 'createExpiryShelfCheck',
      'addExpiryShelfAction', 'getExpiryShelfHistory',
    ]);
    service.getExpiryShelfChecks.and.returnValue(of({
      totalCount: 1, items: [row], summary: { expired: 0, critical: 0, approaching: 0, recheckDue: 0, tracked: 1, safe: 0 },
    }));
    service.searchExpiryShelfSuggestions.and.returnValue(of([]));
    service.createExpiryShelfCheck.and.returnValue(of({} as never));
    service.addExpiryShelfAction.and.returnValue(of({} as never));
    service.getExpiryShelfHistory.and.returnValue(of([]));
    TestBed.configureTestingModule({
      imports: [SktRafKontroluComponent],
      providers: [
        { provide: StokIslemleriService, useValue: service },
        { provide: AuthService, useValue: { currentUser: permissions } },
      ],
    });
  });

  function create() {
    const fixture = TestBed.createComponent(SktRafKontroluComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance as any };
  }

  it('requests product movement estimates and shows one summary for multiple SKT dates', () => {
    service.getExpiryShelfChecks.and.returnValue(of({
      totalCount: 2,
      items: [row, { ...row, batchId: 'batch-2', expiryDate: '2027-01-05', quantity: 15 }],
      summary: { expired: 0, critical: 0, approaching: 0, recheckDue: 0, tracked: 2, safe: 0 },
      movementEstimates: [{ warehouseNo: 116, stockCode: '001', observedQuantity: 25,
        enteredQuantity: 4, exitedQuantity: 7, estimatedRemaining: 22,
        checkedAtUtc: row.checkedAtUtc, status: 'Ready' }],
    }));
    const { fixture } = create();
    expect(service.getExpiryShelfChecks.calls.mostRecent().args[0].includeMovementEstimates).toBeTrue();
    expect(fixture.nativeElement.querySelectorAll('.movement-summary').length).toBe(1);
    expect(fixture.nativeElement.querySelector('.movement-summary').textContent).toContain('22');
  });

  it('requires a reason and sends cancellation without quantity', () => {
    const { component } = create();
    component.openAction(row, 'RecordCancelled');
    component.saveAction();
    expect(service.addExpiryShelfAction).not.toHaveBeenCalled();
    component.setActionNote('Hatali kayit');
    component.setActionQuantity(2);
    component.saveAction();
    expect(service.addExpiryShelfAction).toHaveBeenCalledOnceWith('check-1', {
      batchId: 'batch-1', type: 'RecordCancelled', quantity: null, note: 'Hatali kayit',
    });
    expect(service.getExpiryShelfChecks).toHaveBeenCalledTimes(2);
  });

  it('prefills only the selected date for a recheck without summing quantities', () => {
    const { component } = create();
    component.openRecheck(row);
    expect(component.batches()).toEqual([{ expiryDate: '2027-01-01', quantity: 10 }]);
    component.updateBatch(0, 'quantity', 6);
    component.addBatch();
    component.updateBatch(1, 'expiryDate', '2027-01-05');
    component.updateBatch(1, 'quantity', 4);
    component.save();
    expect(service.createExpiryShelfCheck.calls.mostRecent().args[0].batches).toEqual([
      { expiryDate: '2027-01-01', quantity: 6 }, { expiryDate: '2027-01-05', quantity: 4 },
    ]);
  });

  it('loads scoped history and keeps it available when the active list is empty', () => {
    const { component } = create();
    component.openHistory(row);
    expect(service.getExpiryShelfHistory).toHaveBeenCalledOnceWith({ warehouseNo: 116, stockCode: '001', take: 50 });
  });

  it('does not expose cancellation or recheck controls to list-only users', () => {
    permissions.set({ depoNo: 116, permissions: ['page', 'list'].map(action => `stok-islemleri.skt-raf-kontrolu.${action}`) });
    const { fixture } = create();
    expect(fixture.nativeElement.querySelector('[title="Kaydı sil (iptal)"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[title="Yeniden kontrol et"]')).toBeNull();
  });

  it('blocks duplicate dates and fractional piece quantities before posting', () => {
    const { component } = create();
    component.openRecheck(row);
    component.updateBatch(0, 'quantity', 1.5);
    component.save();
    expect(service.createExpiryShelfCheck).not.toHaveBeenCalled();
    component.updateBatch(0, 'quantity', 2);
    component.addBatch();
    component.updateBatch(1, 'expiryDate', row.expiryDate);
    component.updateBatch(1, 'quantity', 4);
    component.save();
    expect(service.createExpiryShelfCheck).not.toHaveBeenCalled();
  });

  it('cancels an older list query and keeps the latest one loading', () => {
    const { component } = create();
    const older = new Subject<ExpiryShelfListResponse>();
    const latest = new Subject<ExpiryShelfListResponse>();
    service.getExpiryShelfChecks.and.returnValues(older, latest);
    component.load();
    component.setSearch('new');
    component.load();
    expect(older.observed).toBeFalse();
    expect(component.loading()).toBeTrue();
    const response: ExpiryShelfListResponse = {
      items: [{ ...row, stockCode: 'new' }], totalCount: 1,
      summary: { expired: 0, critical: 0, approaching: 0, recheckDue: 0, tracked: 1, safe: 0 }
    };
    latest.next(response);
    latest.complete();
    older.next({ ...response, items: [row] });
    expect(component.response()).toBe(response);
    expect(component.loading()).toBeFalse();
  });

  it('cancels product and history reads when their dialogs close', () => {
    const suggestions = new Subject<ExpiryShelfSuggestionDto[]>();
    const history = new Subject<ExpiryShelfCheckDto[]>();
    service.searchExpiryShelfSuggestions.and.returnValue(suggestions);
    service.getExpiryShelfHistory.and.returnValue(history);
    const { component } = create();
    component.openCreate();
    expect(suggestions.observed).toBeTrue();
    component.closeCreate();
    expect(suggestions.observed).toBeFalse();
    expect(component.suggestionLoading()).toBeFalse();
    component.openHistory(row);
    expect(history.observed).toBeTrue();
    component.closeHistory();
    expect(history.observed).toBeFalse();
    expect(component.historyLoading()).toBeFalse();
    expect(component.historyOpen()).toBeFalse();
  });

  it('keeps the edited batch input mounted and locks it while saving', async () => {
    const pending = new Subject<ExpiryShelfCheckDto>();
    service.createExpiryShelfCheck.and.returnValue(pending);
    const { component, fixture } = create();
    component.openRecheck(row);
    fixture.detectChanges();
    await fixture.whenStable();
    const input = fixture.nativeElement.querySelector('.batch-row input[type="number"]') as HTMLInputElement;
    component.updateBatch(0, 'quantity', 7);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.batch-row input[type="number"]')).toBe(input);
    component.save();
    fixture.detectChanges();
    expect(input.matches(':disabled')).toBeTrue();
    component.updateBatch(0, 'quantity', 9);
    expect(component.batches()[0].quantity).toBe(7);
    pending.complete();
  });

  it('rejects empty batches and non-finite quantities', () => {
    const { component } = create();
    component.openRecheck(row);
    component.batches.set([]);
    component.save();
    component.batches.set([{ expiryDate: row.expiryDate, quantity: Infinity }]);
    component.save();
    expect(service.createExpiryShelfCheck).not.toHaveBeenCalled();
  });
});
