import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { IFurpaWarehouseReceiptAcceptanceResponseApiDto, IFurpaWarehouseReceiptDetailApiDto } from '@interfaces';
import { of, Subject, throwError } from 'rxjs';
import { MalKabulIslemleriService } from '../../../../../core/api/module-services/mal-kabul-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { BrowserCreateDraftStore, buildBrowserCreateDraftScope } from '../../../core/browser-create-draft/browser-create-draft.store';
import { DepolarArasiNakliyeMalKabulFisleriCreateComponent } from './depolar-arasi-nakliye-mal-kabul-fisleri-create.component';

describe('manual warehouse receipt acceptance', () => {
  const user = signal({ userId: 'manual-receiving-user', username: 'manual-receiving-user', depoNo: 120, depoIsmi: 'TARGET', permissions: ['mal-kabul-islemleri.depo-mal-kabulleri.update'] });
  let api: jasmine.SpyObj<MalKabulIslemleriService>;
  let fixture: ComponentFixture<DepolarArasiNakliyeMalKabulFisleriCreateComponent>;
  let component: any;
  let close: jasmine.Spy;
  let store: BrowserCreateDraftStore;
  let receipt: IFurpaWarehouseReceiptDetailApiDto;
  const scope = () => buildBrowserCreateDraftScope(user() as any, 'receiving', 'depolar-arasi-nakliye-mal-kabul.create', 120);
  const result = (patch: Partial<IFurpaWarehouseReceiptAcceptanceResponseApiDto> = {}): IFurpaWarehouseReceiptAcceptanceResponseApiDto => ({
    documentSerie: 'F50', documentOrderNo: 123, warehouseNo: 120, sourceWarehouseNo: 50, transitWarehouseNo: 60, shippingState: 1, isReturn: false,
    lineCount: 1, totalShippedQuantity: 10, totalReceivedQuantity: 8, totalMissingQuantity: 2, totalExcessQuantity: 0, hasDiscrepancy: true,
    differenceResolutionStatus: 'return-created', writeConnectionName: '', lines: [], ...patch
  });

  beforeEach(() => {
    localStorage.clear();
    user.set({ userId: 'manual-receiving-user', username: 'manual-receiving-user', depoNo: 120, depoIsmi: 'TARGET', permissions: ['mal-kabul-islemleri.depo-mal-kabulleri.update'] });
    receipt = {
      header: { documentDate: '2026-12-24', movementDate: '2026-12-24', documentNo: 'FRM123', documentSerie: 'F50', documentOrderNo: 123,
        sourceWarehouseNo: 50, sourceWarehouse: 'SOURCE', targetWarehouseNo: 120, targetWarehouse: 'TARGET', shippingWarehouseNo: 60, shippingState: 0,
        isReturn: false, plaque: '', driverNameSurname: '', driverTckn: '', descriptionEttn: 'ettn', warehouseOrderNo: '', warehouseOrderNos: [], lineCount: 1, totalQuantity: 10, totalAmount: 50 },
      items: [{ movementGuid: 'movement-1', lineNo: 1, stockCode: 'ST1', stockName: 'Product', unitName: 'ADET', unitPointer: 1, quantity: 10, unitPrice: 5,
        lineAmount: 50, description: '', partyCode: 'P1', lotNo: 1, projectCode: '', warehouseOrderNo: '' }]
    };
    api = jasmine.createSpyObj('receiving', ['getDepolarArasiNakliyeMalKabulFisDetayApi', 'kabulEtDepolarArasiNakliyeMalKabulFisi']);
    api.getDepolarArasiNakliyeMalKabulFisDetayApi.and.callFake(() => of(structuredClone(receipt)));
    api.kabulEtDepolarArasiNakliyeMalKabulFisi.and.returnValue(of(result()));
    close = jasmine.createSpy('close');
    TestBed.configureTestingModule({ imports: [DepolarArasiNakliyeMalKabulFisleriCreateComponent], providers: [
      { provide: MalKabulIslemleriService, useValue: api }, { provide: AuthService, useValue: { currentUser: user } },
      { provide: DIALOG_DATA, useValue: null }, { provide: DialogRef, useValue: { close } }
    ] });
    fixture = TestBed.createComponent(DepolarArasiNakliyeMalKabulFisleriCreateComponent);
    component = fixture.componentInstance as any;
    store = TestBed.inject(BrowserCreateDraftStore);
  });
  afterEach(() => { fixture.destroy(); localStorage.clear(); });

  function load(): void {
    component.form.patchValue({ seri: 'F50', sira: 123 });
    component.loadReceiptDetail();
    fixture.detectChanges();
  }
  function enter(quantity = 8): void {
    component.lines.at(0).controls.receivedQuantity.setValue(quantity);
    component.controls.allowDiscrepancy.setValue(true);
  }
  function draft(): any { return { form: structuredClone(component.form.getRawValue()), activeReceipt: structuredClone(component.activeReceipt()) }; }

  it('keeps the existing layout and defaults to shipped quantities without scan or confirmation', () => {
    load();
    expect(component.lines.at(0).controls.receivedQuantity.value).toBe(10);
    expect(component.canSubmitReceipt()).toBeTrue();
    expect(fixture.nativeElement.querySelector('input[formcontrolname="receivedQuantity"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.scan-toolbar')).toBeNull();
    component.submit();
    expect(api.kabulEtDepolarArasiNakliyeMalKabulFisi.calls.mostRecent().args[2]).toEqual({ warehouseNo: 120, allowDiscrepancy: false, createDifferenceReturn: true, lines: [{ movementGuid: 'movement-1', receivedQuantity: 10 }] });
  });

  it('rejects negative and excess normal quantities and permits explicit full return zero', () => {
    load();
    for (const quantity of [-1, 11]) { enter(quantity); component.submit(); }
    expect(api.kabulEtDepolarArasiNakliyeMalKabulFisi).not.toHaveBeenCalled();
    enter(0); component.submit();
    expect(api.kabulEtDepolarArasiNakliyeMalKabulFisi.calls.mostRecent().args[2].lines[0].receivedQuantity).toBe(0);
  });

  it('keeps source-return manual discrepancy flow with automatic return disabled', () => {
    receipt.header.isReturn = true;
    load(); enter(11); component.submit();
    expect(api.kabulEtDepolarArasiNakliyeMalKabulFisi.calls.mostRecent().args[2].createDifferenceReturn).toBeFalse();
  });

  it('requires receiving update permission, rather than create', () => {
    load();
    user.update(value => ({ ...value, permissions: ['mal-kabul-islemleri.depo-mal-kabulleri.create'] }));
    expect(component.canSubmitReceipt()).toBeFalse();
    component.submit();
    expect(api.kabulEtDepolarArasiNakliyeMalKabulFisi).not.toHaveBeenCalled();
  });

  it('rejects secondary source units before acceptance in automatic mode', () => {
    receipt.items[0].unitPointer = 2;
    load(); component.submit();
    expect(api.kabulEtDepolarArasiNakliyeMalKabulFisi).not.toHaveBeenCalled();
    expect(component.submitError()).toContain('ikincil birimli');
  });

  it('persists the frozen request before POST and does not close a pending return', () => {
    load(); enter();
    const pending = new Subject<IFurpaWarehouseReceiptAcceptanceResponseApiDto>();
    api.kabulEtDepolarArasiNakliyeMalKabulFisi.and.callFake((_serie, _order, request) => {
      const saved: any = store.read(scope(), component.browserDraftActiveId())?.payload;
      expect(saved.pendingRequest).toEqual(request);
      return pending;
    });
    component.submit();
    const first = structuredClone(api.kabulEtDepolarArasiNakliyeMalKabulFisi.calls.mostRecent().args[2]);
    pending.next(result({ differenceResolutionStatus: 'return-pending', differenceReturn: { status: 'pending', message: 'Retry later' } })); pending.complete();
    expect(close).not.toHaveBeenCalled();
    expect(component.browserDraftActiveId()).not.toBeNull();
    expect(component.form.disabled).toBeTrue();
    component.lines.at(0).controls.receivedQuantity.setValue(3);
    api.kabulEtDepolarArasiNakliyeMalKabulFisi.and.returnValue(of(result()));
    component.submit();
    expect(api.kabulEtDepolarArasiNakliyeMalKabulFisi.calls.mostRecent().args[2]).toEqual(first);
    expect(close).toHaveBeenCalled();
    expect(component.browserDraftActiveId()).toBeNull();
  });

  for (const status of [400, 422]) {
    it(`unlocks a first HTTP ${status} prewrite rejection and persists editable quantities`, () => {
      load(); enter();
      api.kabulEtDepolarArasiNakliyeMalKabulFisi.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
      component.submit();
      expect(close).not.toHaveBeenCalled();
      expect(component.pendingRequest()).toBeNull();
      expect(component.pendingMessage()).toBe('');
      expect(component.form.enabled).toBeTrue();
      expect(component.submitError()).not.toBe('');
      const saved: any = store.read(scope(), component.browserDraftActiveId())?.payload;
      expect(saved.pendingRequest).toBeNull();
      expect(saved.pendingMessage).toBe('');
      expect(saved.form.lines[0].receivedQuantity).toBe(8);
      enter(7);
      api.kabulEtDepolarArasiNakliyeMalKabulFisi.and.returnValue(of(result()));
      component.submit();
      expect(api.kabulEtDepolarArasiNakliyeMalKabulFisi.calls.mostRecent().args[2].lines[0].receivedQuantity).toBe(7);
      expect(close).toHaveBeenCalled();
    });
  }

  for (const status of [0, 408, 409, 500, 503]) {
    it(`retains a frozen replay after uncertain HTTP ${status}`, () => {
      load(); enter();
      api.kabulEtDepolarArasiNakliyeMalKabulFisi.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
      component.submit();
      expect(close).not.toHaveBeenCalled();
      expect(component.form.disabled).toBeTrue();
      const saved: any = store.read(scope(), component.browserDraftActiveId())?.payload;
      expect(saved.pendingRequest.lines[0].receivedQuantity).toBe(8);
      expect(saved.pendingMessage).toContain('doğrulanamadı');
    });
  }

  for (const firstOutcome of ['unknown', 'pending'] as const) {
    for (const status of [400, 422]) {
      it(`keeps a prior ${firstOutcome} request frozen after retry HTTP ${status}`, () => {
        load(); enter();
        api.kabulEtDepolarArasiNakliyeMalKabulFisi.and.returnValue(firstOutcome === 'unknown'
          ? throwError(() => new HttpErrorResponse({ status: 0 }))
          : of(result({ differenceResolutionStatus: 'return-pending', differenceReturn: { status: 'pending' } })));
        component.submit();
        const original = structuredClone(component.pendingRequest());
        api.kabulEtDepolarArasiNakliyeMalKabulFisi.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
        component.submit();
        expect(close).not.toHaveBeenCalled();
        expect(component.form.disabled).toBeTrue();
        expect(component.pendingRequest()).toEqual(original);
        expect(component.pendingMessage()).not.toBe('');
        expect(api.kabulEtDepolarArasiNakliyeMalKabulFisi.calls.mostRecent().args[2]).toEqual(original);
        const saved: any = store.read(scope(), component.browserDraftActiveId())?.payload;
        expect(saved.pendingRequest).toEqual(original);
        expect(saved.pendingMessage).not.toBe('');
      });
    }
  }

  it('restores pending quantities and exact request without a pending-detail GET', () => {
    load(); enter();
    const payload = { ...draft(), pendingRequest: component.buildRequest(), pendingMessage: 'Unknown outcome' };
    component.resetBrowserDraftForm();
    api.getDepolarArasiNakliyeMalKabulFisDetayApi.calls.reset();
    api.getDepolarArasiNakliyeMalKabulFisDetayApi.and.returnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    component.restoreBrowserDraft(payload);
    expect(api.getDepolarArasiNakliyeMalKabulFisDetayApi).not.toHaveBeenCalled();
    expect(component.lines.at(0).controls.receivedQuantity.value).toBe(8);
    expect(component.pendingRequest()).toEqual(payload.pendingRequest);
    expect(component.form.disabled).toBeTrue();
    expect(close).not.toHaveBeenCalled();
  });

  it('live verifies normal legacy drafts and retains their manual quantities', () => {
    load(); enter(7);
    const payload = draft();
    component.resetBrowserDraftForm();
    api.getDepolarArasiNakliyeMalKabulFisDetayApi.calls.reset();
    component.restoreBrowserDraft(payload);
    expect(api.getDepolarArasiNakliyeMalKabulFisDetayApi).toHaveBeenCalledTimes(1);
    expect(component.lines.at(0).controls.receivedQuantity.value).toBe(7);
    expect(component.canSubmitReceipt()).toBeTrue();
  });

  it('rejects mismatched document/warehouse references and pending movement IDs', () => {
    load(); enter();
    const payload = draft();
    component.resetBrowserDraftForm();
    expect(() => component.restoreBrowserDraft({ ...payload, form: { ...payload.form, seri: 'OTHER' } })).toThrow();
    user.update(value => ({ ...value, depoNo: 121 }));
    expect(() => component.restoreBrowserDraft(payload)).toThrow();
    user.update(value => ({ ...value, depoNo: 120 }));
    component.restoreBrowserDraft({ ...payload, pendingRequest: { warehouseNo: 120, allowDiscrepancy: true, createDifferenceReturn: true, lines: [{ movementGuid: 'foreign', receivedQuantity: 8 }] } });
    expect(component.activeReceipt()).toBeNull();
    expect(component.canSubmitReceipt()).toBeFalse();
  });

  it('cannot open another user browser draft', () => {
    const foreign = { ...scope(), userId: 'another-user' };
    const saved = store.save(foreign, { title: 'Foreign', lineCount: 0, payload: { form: { seri: 'F50', sira: 123, adminWarehouseNo: null, allowDiscrepancy: false, lines: [] }, activeReceipt: null } });
    expect(saved.ok).toBeTrue();
    if (!saved.ok) return;
    component.openBrowserDraft(saved.record.id);
    expect(component.browserDraftHasError()).toBeTrue();
    expect(api.getDepolarArasiNakliyeMalKabulFisDetayApi).not.toHaveBeenCalled();
  });
});
