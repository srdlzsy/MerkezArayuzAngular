import { DIALOG_DATA, Dialog } from '@angular/cdk/dialog';
import { ElementRef } from '@angular/core';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { Router } from '@angular/router';
import type { ICashRegisterDetails, ISummariesCT } from '@interfaces';
import { Subject, of, throwError } from 'rxjs';

import { KasaIslemleriService } from '../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { InPlacePrintService } from '../../core/document-print/in-place-print.service';
import { KasaHareketAktarimiListComponent } from '../kasa-hareket-aktarimi/list/kasa-hareket-aktarimi-list.component';
import { IcmalDokumuCreateComponent } from './create/icmal-dokumu-create.component';
import { createIcmalDraftPayload } from './create/icmal-dokumu-create-draft';
import { IcmalDokumuDetailComponent } from './detail/icmal-dokumu-detail.component';
import { SummaryPrintComponent, type IcmalSummaryPrintModel } from './detail/summary-print/summary-print.component';
import { IcmalDokumuListComponent } from './list/icmal-dokumu-list.component';

describe('cash summary report number workflows', () => {
  let api: jasmine.SpyObj<KasaIslemleriService>;
  let summary: ISummariesCT;

  beforeEach(() => {
    summary = makeSummary('AbC-12/34_5.6');
    api = jasmine.createSpyObj('KasaIslemleriService', [
      'getIcmaller', 'getZRaporuToplamDeger', 'updateCashSummaryHeader',
      'updateCashSummaryDetails', 'updateCashSummaryBanknotes', 'updateCashSummaryGiftChecks',
      'getKasaKayitDetayi', 'getBankaOdemeTipleri'
    ]);
    api.getIcmaller.and.returnValue(of([]));
    api.getZRaporuToplamDeger.and.returnValue(of(125));
    api.getBankaOdemeTipleri.and.returnValue(of([]));
    api.updateCashSummaryHeader.and.callFake((_serie, _order, request) => of({
      documentSerie: 'F120.4', documentOrderNo: 1,
      ...request, updatedSummaryLineCount: 1, updatedBanknoteLineCount: 0, updatedGiftCheckLineCount: 0
    }));
    api.updateCashSummaryDetails.and.returnValue(of({} as any));
    api.updateCashSummaryBanknotes.and.returnValue(of({} as any));
    api.updateCashSummaryGiftChecks.and.returnValue(of({} as any));
    TestBed.configureTestingModule({
      imports: [SummaryPrintComponent, IcmalDokumuListComponent, IcmalDokumuCreateComponent, IcmalDokumuDetailComponent],
      providers: [
        { provide: DIALOG_DATA, useValue: summary },
        { provide: Dialog, useValue: {} },
        { provide: ElementRef, useValue: new ElementRef(document.createElement('div')) },
        { provide: Router, useValue: {} },
        { provide: AuthService, useValue: {
          currentUser: () => ({ depoNo: 120 }),
          getTaskPermissionCodes: () => [], getTaskPermissionKeys: () => []
        } },
        { provide: KasaIslemleriService, useValue: api },
        { provide: AppConfirmDialogService, useValue: {} },
        { provide: InPlacePrintService, useValue: {} }
      ]
    });
  });

  function createSubject(): any {
    const subject = TestBed.runInInjectionContext(() => new IcmalDokumuCreateComponent());
    const state = subject as any;
    state.cashRegisterDetail.set({ cashRegisterNo: 'PAV123' });
    state.controls.cashNo.setValue(4);
    state.controls.zTotalValue.setValue(125);
    return state;
  }

  function editSubject(): any {
    const subject: any = TestBed.runInInjectionContext(() => new IcmalDokumuDetailComponent());
    subject.canUpdate = () => true;
    subject.cashRegisterDetail.set({ cashRegisterNo: 'PAV123' });
    subject.zTotalValue.set(125);
    spyOn(subject, 'loadEditLookups');
    spyOn(subject, 'loadDetailData');
    spyOn(subject, 'scrollDialogToTop');
    subject.startEdit();
    return subject;
  }

  it('creates a PAV payload without extracting a numeric component', () => {
    const subject = createSubject();
    subject.controls.zReportNo.setValue(' AbC-12/34_5.6 ');
    expect(subject.controls.zReportNo.valid).toBeTrue();
    expect(subject.buildRequest()).toEqual(jasmine.objectContaining({
      zReportNo: 0, reportNo: 'AbC-12/34_5.6'
    }));
    subject.controls.zReportNo.setValue('00042');
    expect(subject.buildRequest()).toEqual(jasmine.objectContaining({ zReportNo: 42, reportNo: '00042' }));
    subject.controls.zReportNo.setValue('2147483648');
    expect(subject.buildRequest()).toEqual(jasmine.objectContaining({ zReportNo: 0, reportNo: '2147483648' }));
    subject.controls.zReportNo.setValue('-123');
    expect(subject.buildRequest()).toEqual(jasmine.objectContaining({ zReportNo: 0, reportNo: '-123' }));
  });

  it('renders numeric legacy create input and restores visible draft text after async PAV lookup', fakeAsync(() => {
    spyOn(IcmalDokumuCreateComponent.prototype, 'ngOnInit');
    const fixture = TestBed.createComponent(IcmalDokumuCreateComponent);
    const subject: any = fixture.componentInstance;
    subject.cashRegisterDetail.set({ cashRegisterNo: 'LEG123' });
    fixture.detectChanges();
    let input = fixture.nativeElement.querySelector('input[formControlName="zReportNo"]') as HTMLInputElement;
    expect(input.type).toBe('number');
    expect(input.min).toBe('1');
    expect(input.step).toBe('1');
    expect(input.closest('label')?.querySelector('span')?.textContent).toBe('Z No');
    subject.controls.cashNo.setValue(4);
    subject.controls.zReportNo.setValue('AbC-42');
    const lookup = new Subject<ICashRegisterDetails | null>();
    api.getKasaKayitDetayi.and.returnValue(lookup);
    subject.restoreBrowserDraft(createIcmalDraftPayload(subject.form, null, null));
    fixture.detectChanges();
    expect(input.value).toBe('');
    expect(subject.controls.zReportNo.value).toBe('AbC-42');
    setTimeout(() => {
      lookup.next({ cashRegisterNo: 'PAV123', bank: '', terminalId: '', merchantNo: '', cashNo: 4, cashType: 1 });
      lookup.complete();
    }, 0);
    tick();
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('input[formControlName="zReportNo"]') as HTMLInputElement;
    expect(input.type).toBe('text');
    expect(input.value).toBe('AbC-42');
    expect(input.maxLength).toBe(40);
    expect(input.closest('label')?.querySelector('span')?.textContent).toBe('Z / Rapor No');
  }));

  it('renders numeric legacy edit input allowing zero and visible text after delayed PAV lookup', fakeAsync(() => {
    spyOn(IcmalDokumuDetailComponent.prototype, 'ngOnInit');
    const fixture = TestBed.createComponent(IcmalDokumuDetailComponent);
    const subject: any = fixture.componentInstance;
    subject.isEditing.set(true);
    subject.cashRegisterDetail.set({ cashRegisterNo: 'LEG123' });
    subject.editableZReportNo.set('0');
    fixture.detectChanges();
    let input = fixture.nativeElement.querySelector('.header-edit-grid label:nth-child(2) input') as HTMLInputElement;
    expect(input.type).toBe('number');
    expect(input.min).toBe('0');
    expect(input.step).toBe('1');
    expect(input.value).toBe('0');
    expect(input.closest('label')?.querySelector('span')?.textContent).toBe('Z No');
    subject.cashRegisterDetail.set(null);
    subject.editableZReportNo.set('AbC-42');
    fixture.detectChanges();
    expect(input.value).toBe('');
    setTimeout(() => subject.cashRegisterDetail.set({ cashRegisterNo: 'PAV123' }), 0);
    tick();
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('.header-edit-grid label:nth-child(2) input') as HTMLInputElement;
    expect(input.type).toBe('text');
    expect(input.value).toBe('AbC-42');
    expect(input.closest('label')?.querySelector('span')?.textContent).toBe('Z / Rapor No');
  }));

  it('revalidates the single field when switching from PAV to a legacy register', () => {
    const subject = createSubject();
    subject.controls.zReportNo.setValue('Abc123');
    expect(subject.controls.zReportNo.valid).toBeTrue();
    subject.cashRegisterDetail.set({ cashRegisterNo: 'LEG123' });
    subject.refreshComputedFormState();
    expect(subject.controls.zReportNo.invalid).toBeTrue();
    subject.controls.zReportNo.setValue('42');
    const request = subject.buildRequest();
    expect(request.zReportNo).toBe(42);
    expect('reportNo' in request).toBeFalse();
    subject.controls.zReportNo.setValue('0');
    expect(subject.controls.zReportNo.invalid).toBeTrue();
  });

  it('restores PAV draft text and clears stale register details while reloading', () => {
    const subject = createSubject();
    subject.controls.zReportNo.setValue('AbC-42');
    const payload = createIcmalDraftPayload(subject.form, null, null);
    subject.cashRegisterDetail.set({ cashRegisterNo: 'LEG123' });
    spyOn(subject, 'loadCashRegisterDetail');
    subject.restoreBrowserDraft(payload);
    expect(subject.controls.zReportNo.value).toBe('AbC-42');
    expect(subject.cashRegisterDetail()).toBeNull();
    expect(subject.loadCashRegisterDetail).toHaveBeenCalledWith(4);
  });

  it('keeps legacy numeric auto-read arguments and never reads a PAV identifier from a file', () => {
    const subject = createSubject();
    subject.controls.zReportNo.setValue('AbC123');
    subject.onZReportNoChanged();
    subject.loadZReportTotal();
    subject.controls.zReportNo.setValue('42');
    subject.loadZReportTotal();
    expect(subject.canReadZReport()).toBeFalse();
    expect(api.getZRaporuToplamDeger).not.toHaveBeenCalled();
    subject.cashRegisterDetail.set({ cashRegisterNo: 'LEG123' });
    subject.refreshComputedFormState();
    subject.onZReportNoChanged();
    expect(api.getZRaporuToplamDeger).toHaveBeenCalledOnceWith('F120.4', 120, 42, 4);
    expect(subject.controls.zTotalValue.value).toBe(125);
  });

  it('initializes edit with reportNo and preserves it in header updates', () => {
    const subject = editSubject();
    expect(subject.editableZReportNo()).toBe('AbC-12/34_5.6');
    subject.updateEditableZTotalValue(130);
    subject.saveEdit();
    expect(api.updateCashSummaryDetails).not.toHaveBeenCalled();
    expect(api.updateCashSummaryBanknotes).not.toHaveBeenCalled();
    expect(api.updateCashSummaryGiftChecks).not.toHaveBeenCalled();
    expect(api.updateCashSummaryHeader).toHaveBeenCalledWith('F120.4', 1, jasmine.objectContaining({
      zReportNo: 0, reportNo: 'AbC-12/34_5.6'
    }));
    expect(summary.reportNo).toBe('AbC-12/34_5.6');
    subject.startEdit();
    subject.updateEditableZReportNo(' New-456 ');
    subject.saveEdit();
    expect(summary.reportNo).toBe('New-456');
    expect(summary.zReportNo).toBe(0);
  });

  it('uses numeric fallback in edit and omits reportNo for legacy header updates', () => {
    summary.reportNo = null;
    summary.zReportNo = 42;
    const subject = editSubject();
    subject.cashRegisterDetail.set({ cashRegisterNo: 'LEG123' });
    expect(subject.editableZReportNo()).toBe('42');
    subject.saveEdit();
    const request = api.updateCashSummaryHeader.calls.mostRecent().args[2];
    expect(request.zReportNo).toBe(42);
    expect('reportNo' in request).toBeFalse();
    subject.startEdit();
    subject.updateEditableZReportNo('0');
    subject.saveEdit();
    expect(api.updateCashSummaryHeader.calls.count()).toBe(2);
    expect(api.updateCashSummaryHeader.calls.mostRecent().args[2].zReportNo).toBe(0);
    expect('reportNo' in api.updateCashSummaryHeader.calls.mostRecent().args[2]).toBeFalse();
  });

  it('updates a PAV punctuation identifier with the numeric zero placeholder', () => {
    const subject = editSubject();
    subject.updateEditableZReportNo('-123');
    subject.saveEdit();
    expect(api.updateCashSummaryHeader).toHaveBeenCalledWith('F120.4', 1, jasmine.objectContaining({
      zReportNo: 0, reportNo: '-123'
    }));
  });

  it('uses the header response identifier and retains it if a later detail update fails', () => {
    const subject = editSubject();
    api.updateCashSummaryHeader.and.returnValue(of({
      documentSerie: 'F120.4', documentOrderNo: 1, zReportNo: 42, reportNo: '00042',
      zTotalValue: 125, summaryDate: '2026-12-24',
      updatedSummaryLineCount: 1, updatedBanknoteLineCount: 0, updatedGiftCheckLineCount: 0
    }));
    api.updateCashSummaryDetails.and.returnValue(throwError(() => new Error('Detail update failed')));
    subject.updateEditableZReportNo('42');
    subject.editableDetails.set([{ typeName: 'Kart', paymentTypeID: 3, amount: 125, slipNumber: 1 }]);
    subject.saveEdit();
    expect(api.updateCashSummaryDetails).toHaveBeenCalledTimes(1);
    expect(subject.feedback().tone).toBe('error');
    expect(summary.reportNo).toBe('00042');
    expect(summary.zReportNo).toBe(42);
  });

  it('skips all writes when the user saves an unchanged document', () => {
    const subject = editSubject();
    subject.saveEdit();
    expect(api.updateCashSummaryHeader).not.toHaveBeenCalled();
    expect(api.updateCashSummaryDetails).not.toHaveBeenCalled();
    expect(api.updateCashSummaryBanknotes).not.toHaveBeenCalled();
    expect(api.updateCashSummaryGiftChecks).not.toHaveBeenCalled();
  });

  it('rejects invalid PAV edits before calling the API', () => {
    const subject = editSubject();
    for (const value of ['', 'A B', 'A'.repeat(41)]) {
      subject.updateEditableZReportNo(value);
      subject.saveEdit();
    }
    expect(api.updateCashSummaryHeader).not.toHaveBeenCalled();
  });

  it('waits for register details before saving a numeric PAV identifier', () => {
    const subject = editSubject();
    subject.updateEditableZReportNo('00042');
    subject.cashRegisterDetail.set(null);
    subject.saveEdit();
    expect(api.updateCashSummaryHeader).not.toHaveBeenCalled();
    expect(summary.reportNo).toBe('AbC-12/34_5.6');
  });

  it('keeps the existing edit permission check', () => {
    const subject = editSubject();
    subject.canUpdate = () => false;
    subject.saveEdit();
    expect(api.updateCashSummaryHeader).not.toHaveBeenCalled();
    expect(subject.feedback().title).toBe('Yetki yok');
  });

  it('renders and searches the preferred report number in the summary list', () => {
    const fixture = TestBed.createComponent(IcmalDokumuListComponent);
    const subject: any = fixture.componentInstance;
    subject.summaries.set([summary, makeSummary(null, 1643)]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('AbC-12/34_5.6');
    expect(fixture.nativeElement.textContent).toContain('1643');
    subject.filtersForm.controls.search.setValue('abc-12/34_5.6');
    expect(subject.filteredSummaries()).toEqual([summary]);
    const asciiIdentifier = makeSummary('ICMAL-42');
    subject.summaries.set([asciiIdentifier]);
    subject.filtersForm.controls.search.setValue('icmal-42');
    expect(subject.filteredSummaries()).toEqual([asciiIdentifier]);
  });

  it('sorts report identifiers naturally without losing large-number precision', () => {
    const subject: any = TestBed.runInInjectionContext(() => new IcmalDokumuListComponent());
    subject.setSort('zReportNo');
    const values = ['A10', '9999999999999999999999999999999999999999', 'A2',
      '9999999999999999999999999999999999999998'];
    expect(subject.sortSummaries(values.map((value) => makeSummary(value))).map((row: ISummariesCT) => row.reportNo))
      .toEqual([values[3], values[1], 'A2', 'A10']);
    expect(subject.sortSummaries([makeSummary(null, 10), makeSummary('2', 2)]).map((row: ISummariesCT) => row.zReportNo))
      .toEqual([2, 10]);
  });

  it('prints the preferred identifier and falls back for old API responses', () => {
    const fixture = TestBed.createComponent(SummaryPrintComponent);
    const model = {
      summary, banknoteMovements: [], giftCheckMovements: [], creditCards: [], foodChecks: [],
      expenseCompass: [], storeExpenses: [], onlineSales: [],
      banknoteTotal: 0, banknoteQuantity: 0, giftCheckTotal: 0, giftCheckQuantity: 0,
      creditCardsTotal: 0, creditCardsQuantity: 0, foodChecksTotal: 0, foodChecksQuantity: 0,
      onlineSalesTotal: 0, onlineSalesQuantity: 0, expenseCompassTotal: 0, expenseCompassQuantity: 0,
      storeExpensesTotal: 0, generalTotal: 0, differenceTotal: 0,
      cashierName: '', managerName: '', zTotalValue: 125, warehouseNo: 120,
      warehouseName: 'Test', cashRegisterDetail: null
    } satisfies IcmalSummaryPrintModel;
    fixture.componentRef.setInput('model', model);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('4 / AbC-12/34_5.6');
    fixture.componentRef.setInput('model', { ...model, summary: makeSummary(undefined, 1643) });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('4 / 1643');
  });

  it('preserves cash-movement report identifiers in mapping, text exports and search requests', () => {
    const subject: any = Object.create(KasaHareketAktarimiListComponent.prototype);
    const row = { reportNo: '000AbC/42', zReportNo: 0 };
    expect(subject.normalizeComparisonDetail({ cashSummaryDocuments: [row] }).cashSummaryDocuments[0].reportNo)
      .toBe('000AbC/42');
    const column = subject.getCashSummaryDocumentExportColumns().find((item: any) => item.label === 'Z / Rapor No');
    expect(column.type).toBe('text');
    expect(column.value(row)).toBe('000AbC/42');
    expect(column.value({ zReportNo: 42 })).toBe(42);
    subject.ekRaporFilterForm = { controls: {
      searchText: new FormControl('  AbC/42  '), minAmount: new FormControl(null),
      startDate: new FormControl('2026-12-24'), endDate: new FormControl('2026-12-24'),
      branchNo: new FormControl(null), paymentTypeId: new FormControl(null)
    } };
    expect(subject.buildMagazaGiderleriRequest().searchText).toBe('AbC/42');
  });
});

function makeSummary(reportNo?: string | null, zReportNo = 0): ISummariesCT {
  return {
    warehouse: 'Test 120', documentSerie: 'F120.4', documentOrderNo: 1, cashNo: 4,
    zReportNo, reportNo, cashierNo: 42, managerNo: 43, summaryDate: new Date('2026-12-24T00:00:00'), total: 125
  };
}
