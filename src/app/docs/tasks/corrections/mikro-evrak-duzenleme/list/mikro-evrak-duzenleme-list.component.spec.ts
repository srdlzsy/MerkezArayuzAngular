import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import type { MikroDocumentCandidateDto, StockMovementDocumentDto, StockCardDetailDto, StockCardListItemDto } from '@interfaces';
import { DuzeltmeIslemleriService } from '../../../../../core/api/module-services/duzeltme-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { MikroEvrakDuzenlemeListComponent } from './mikro-evrak-duzenleme-list.component';

export function correctionDocument(lineCount = 25): StockMovementDocumentDto {
  return {
    header: { documentSerie: 'F110', documentOrderNo: 123, documentType: 17, movementKind: 0,
      normalReturn: 0, movementTypes: [1], movementTypeNames: ['Çıkış'], lineCount,
      movementDate: '2026-12-21', documentDate: '2026-12-21', goodsAcceptanceDate: '2026-12-21',
      customerTitle: 'UZUN CARİ ÜNVANI GIDA VE İHTİYAÇ MADDELERİ TİCARET ANONİM ŞİRKETİ',
      inputWarehouseNo: 110, outputWarehouseNo: 50, inputWarehouseName: 'KESTEL', outputWarehouseName: 'MERKEZ DEPO',
      totalQuantity: lineCount, totalAmount: 1250 },
    lines: Array.from({length: lineCount}, (_, i) => ({
      movementGuid: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`,
      stockCode: `STK-${i}`, stockName: 'UZUN ÜRÜN İSMİ GIDA VE İHTİYAÇ MADDELERİ 500 GR',
      quantity: 1, unitName: 'ADET', description: '', goodsAcceptanceDate: '2026-12-21'
    }))
  } as StockMovementDocumentDto;
}

describe('MikroEvrakDuzenlemeListComponent workspace', () => {
  let service: jasmine.SpyObj<DuzeltmeIslemleriService>;
  let permissions: ReturnType<typeof signal<string[]>>;
  const prefix = 'duzeltme-islemleri.mikro-evrak-duzenleme.';

  beforeEach(() => {
    permissions = signal(['stock-card-view', 'stock-movement-view', 'stock-movement-manage', 'stock-movement-delete'].map(code => prefix + code));
    service = jasmine.createSpyObj<DuzeltmeIslemleriService>('correction', [
      'getFieldCatalog', 'findDocuments', 'getStockMovementDocument', 'deleteStockMovementDocument',
      'searchStockCards', 'getStockCard'
    ]);
    service.getFieldCatalog.and.returnValue(of({ sections: [] }));
    service.findDocuments.and.returnValue(of([]));
    service.getStockMovementDocument.and.returnValue(of(correctionDocument()));
    TestBed.configureTestingModule({ imports: [MikroEvrakDuzenlemeListComponent], providers: [
      { provide: DuzeltmeIslemleriService, useValue: service },
      { provide: AuthService, useValue: {
        currentUser: signal({ permissions: [], depoNo: 110 }), getTaskPermissionCodes: () => permissions()
      } },
      { provide: AppConfirmDialogService, useValue: {
        confirm: jasmine.createSpy('confirm').and.resolveTo(false),
        prompt: jasmine.createSpy('prompt').and.resolveTo(null)
      } }
    ] });
  });

  function create(load = true) {
    const fixture = TestBed.createComponent(MikroEvrakDuzenlemeListComponent);
    if (load) fixture.componentInstance['selectStockMovementMatch'](correctionDocument());
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  it('opens the first permitted document tab and keeps card-only access usable', () => {
    const { component } = create(false);
    expect(component['activeTab']()).toBe('stock-movement');
    permissions.set([prefix + 'stock-card-view']);
    const cardOnly = TestBed.createComponent(MikroEvrakDuzenlemeListComponent);
    expect(cardOnly.componentInstance['activeTab']()).toBe('stock-card');
    expect(cardOnly.componentInstance['showDocumentFinder']()).toBeFalse();
  });

  it('does not create closed line forms or show technical identities in their headings', () => {
    const { fixture } = create();
    expect(fixture.nativeElement.querySelectorAll('.line-card').length).toBe(25);
    expect(fixture.nativeElement.querySelectorAll('.line-form-grid input').length).toBe(0);
    expect(fixture.nativeElement.querySelectorAll('.line-card summary code').length).toBe(0);
  });

  it('lazily creates an opened line form and preserves draft values when it is closed', async () => {
    const { fixture, component } = create();
    const row = fixture.nativeElement.querySelector('.line-card') as HTMLDetailsElement;
    row.open = true;
    row.dispatchEvent(new Event('toggle'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(row.querySelectorAll('input').length).toBeGreaterThan(0);
    const line = component['stockMovementDraft']()!.lines[0];
    component['setField'](line, 'quantity', 5);
    fixture.detectChanges();
    row.open = false;
    row.dispatchEvent(new Event('toggle'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.line-form-grid input').length).toBe(0);
    expect(component['stockMovementDraft']()!.lines[0].quantity).toBe(5);
  });

  it('keeps long-document headers collapsible without losing edits and shows pending changes beside save', () => {
    const { component, fixture } = create();
    const header = fixture.nativeElement.querySelector('.header-section') as HTMLDetailsElement;
    expect(header.open).toBeFalse();
    header.open = true;
    component['setField'](component['stockMovementDraft']()!.header, 'documentDate', '2026-12-22');
    fixture.detectChanges();
    expect(header.open).toBeTrue();
    header.open = false;
    fixture.detectChanges();
    expect(component['stockMovementDraft']()!.header.documentDate).toBe('2026-12-22');
    expect(fixture.nativeElement.querySelector('.save-state').textContent).toContain('1 değişiklik');
    expect(fixture.nativeElement.querySelectorAll('.line-chevron').length).toBe(25);
  });

  it('opens header fields immediately for a single-line document', () => {
    const { component, fixture } = create(false);
    component['selectStockMovementMatch'](correctionDocument(1));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.header-section').open).toBeTrue();
  });

  it('keeps form fields readonly without manage permission and hides deletion actions', async () => {
    permissions.set([prefix + 'stock-movement-view']);
    const { fixture, component } = create();
    component['expandAllLines'].set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const fields = Array.from(fixture.nativeElement.querySelectorAll('.line-form-grid input')) as HTMLInputElement[];
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.every(input => input.disabled)).toBeTrue();
    expect(fixture.nativeElement.querySelector('.danger-actions')).toBeNull();
  });

  it('retains the typed-confirmation protection before physical deletion', async () => {
    const { component, fixture } = create();
    const danger = fixture.nativeElement.querySelector('.danger-actions') as HTMLDetailsElement;
    expect(danger.open).toBeFalse();
    await component['deleteStockMovement'](true);
    expect(TestBed.inject(AppConfirmDialogService).prompt).toHaveBeenCalled();
    expect(service.deleteStockMovementDocument).not.toHaveBeenCalled();
  });

  it('preserves an in-flight detail loading state after the finder completes', () => {
    const detail = new Subject<StockMovementDocumentDto>();
    service.getStockMovementDocument.and.returnValue(detail);
    service.findDocuments.and.returnValue(of([{
      documentFamily: 'stock-movement', documentSerie: 'F110', documentOrderNo: 123,
      documentType: 17, movementTypes: [1], movementKind: 0, normalReturn: 0,
      inputWarehouseNo: 110, outputWarehouseNo: 50
    } as MikroDocumentCandidateDto]));
    const { component } = create(false);
    component['documentSearch'] = { documentSerie: 'F110', documentOrderNo: 123 };
    component['searchDocuments']();
    expect(component['busyAction']()).toBe('movement-load');
    detail.next(correctionDocument());
    detail.complete();
    expect(component['busyAction']()).toBeNull();
  });

  it('prevents tab changes while writing without blocking read-only navigation', () => {
    const { component } = create(false);
    component['busyAction'].set('movement-save');
    component['selectTab']('stock-card');
    expect(component['activeTab']()).toBe('stock-movement');
    component['busyAction'].set('movement-load');
    component['selectTab']('stock-card');
    expect(component['activeTab']()).toBe('stock-card');
  });

  it('does not copy inactive drafts on every field edit', () => {
    const { component } = create();
    const inactive = { stockCode: 'OTHER', name: 'Other card' } as StockCardDetailDto;
    component['stockCardDraft'].set(inactive);
    component['setField'](component['stockMovementDraft']()!.lines[0], 'quantity', 3);
    expect(component['stockCardDraft']()).toBe(inactive);
  });

  it('blocks finder searches and candidate changes during an active write', async () => {
    const { component, fixture } = create();
    component['documentSearch'] = { documentSerie: 'F110', documentOrderNo: 123 };
    component['busyAction'].set('movement-save');
    fixture.detectChanges();
    component['searchDocuments']();
    component['selectDocumentCandidate']({ documentFamily: 'stock-movement' } as MikroDocumentCandidateDto);
    expect(service.findDocuments).not.toHaveBeenCalled();
    expect(component['selectedDocumentCandidate']()).toBeNull();
    expect(component['busyAction']()).toBe('movement-save');
    expect(fixture.nativeElement.querySelector('.document-finder button').disabled).toBeTrue();
    await fixture.whenStable();
    const inputs = Array.from(fixture.nativeElement.querySelectorAll('.document-finder input')) as HTMLInputElement[];
    expect(inputs.every(input => input.disabled)).toBeTrue();
  });

  it('does not open a finder candidate outside the permitted tab set', () => {
    const { component } = create(false);
    component['selectDocumentCandidate']({ documentFamily: 'company-order' } as MikroDocumentCandidateDto);
    expect(component['activeTab']()).toBe('stock-movement');
    expect(component['selectedDocumentCandidate']()).toBeNull();
  });

  it('shows a clear empty state and handles Turkish case in line searches', () => {
    const { component, fixture } = create();
    component['lineSearchText'].set('ürün');
    fixture.detectChanges();
    expect(component['visibleLineCount']()).toBe(25);
    component['lineSearchText'].set('not-found');
    fixture.detectChanges();
    expect(component['visibleLineCount']()).toBe(0);
    expect(fixture.nativeElement.querySelector('.line-empty-state').textContent).toContain('eşleşen');
  });

  it('keeps the replacement stock search busy after cancelling the older request', () => {
    const older = new Subject<StockCardListItemDto[]>();
    const latest = new Subject<StockCardListItemDto[]>();
    service.searchStockCards.and.returnValues(older, latest);
    const { component } = create(false);
    component['searchStockCards']();
    component['searchStockCards']();
    expect(older.observed).toBeFalse();
    expect(component['busyAction']()).toBe('stock-search');
    latest.next([]);
    latest.complete();
    expect(component['busyAction']()).toBeNull();
  });

  it('keeps the replacement stock detail busy and prevents navigation during writes', () => {
    const older = new Subject<StockCardDetailDto>();
    const latest = new Subject<StockCardDetailDto>();
    service.getStockCard.and.returnValues(older, latest);
    const { component } = create(false);
    component['loadStockCard']('old');
    component['loadStockCard']('new');
    expect(older.observed).toBeFalse();
    expect(component['busyAction']()).toBe('stock-detail');
    latest.complete();
    component['busyAction'].set('stock-save');
    component['loadStockCard']('other');
    component['searchStockCards']();
    expect(service.getStockCard).toHaveBeenCalledTimes(2);
    expect(service.searchStockCards).not.toHaveBeenCalled();
    expect(component['busyAction']()).toBe('stock-save');
  });

  afterEach(() => document.querySelectorAll('.mikro-layout-test').forEach(frame => frame.remove()));

  async function viewport(element: HTMLElement, width: number, height: number, fontSize: number) {
    const frame = document.createElement('iframe');
    frame.className = 'mikro-layout-test';
    frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:${height}px;border:0`;
    document.body.append(frame);
    const target = frame.contentDocument!;
    target.open();
    target.write('<!doctype html><html><head></head><body></body></html>');
    target.close();
    target.documentElement.style.fontSize = `${fontSize}px`;
    const pending = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]')).map(style => {
      const clone = style.cloneNode(true) as HTMLElement;
      const loaded = clone.tagName === 'LINK' ? new Promise<void>((resolve, reject) => {
        clone.onload = () => resolve();
        clone.onerror = () => reject(new Error('Layout stylesheet failed to load'));
      }) : Promise.resolve();
      target.head.append(clone);
      return loaded;
    });
    const root = element.cloneNode(true) as HTMLElement;
    target.body.append(root);
    await Promise.all(pending);
    await new Promise<void>(resolve => frame.contentWindow!.requestAnimationFrame(() => resolve()));
    return { root, document: target, window: frame.contentWindow! };
  }

  for (const [width, height, fontSize] of [[360, 768, 16], [768, 1024, 16], [1024, 768, 16],
    [1366, 768, 16], [1920, 1080, 16], [1366, 768, 20], [667, 375, 16]]) {
    it(`keeps document editing readable at ${width}x${height}, root text ${fontSize}px`, async () => {
      const { fixture } = create();
      fixture.nativeElement.style.display = 'block';
      if (width > 1100) fixture.nativeElement.style.width = `${width - 256}px`;
      const row = fixture.nativeElement.querySelector('.line-card') as HTMLDetailsElement;
      (fixture.nativeElement.querySelector('.header-section') as HTMLDetailsElement).open = true;
      row.open = true;
      row.dispatchEvent(new Event('toggle'));
      fixture.detectChanges();
      await fixture.whenStable();
      const view = await viewport(fixture.nativeElement, width, height, fontSize);
      expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      for (const selector of ['.page-head', '.document-finder', '.document-summary', '.header-section', '.line-card summary', '.line-form-grid', '.editor-actions']) {
        const element = view.root.querySelector(selector) as HTMLElement;
        expect(element.scrollWidth).withContext(selector).toBeLessThanOrEqual(element.clientWidth + 1);
        expect(element.getBoundingClientRect().right).withContext(selector).toBeLessThanOrEqual(width + 1);
      }
      const input = view.root.querySelector('.line-form-grid input') as HTMLElement;
      expect(Number.parseFloat(view.window.getComputedStyle(input).fontSize)).toBeGreaterThanOrEqual(14);
      const label = view.root.querySelector('.line-form-grid .field > span')!;
      expect(Number.parseFloat(view.window.getComputedStyle(label).fontSize)).toBeGreaterThanOrEqual(12);
    });
  }

  it('keeps the global-stock warning visible in the card editor', async () => {
    const { component, fixture } = create(false);
    component['selectTab']('stock-card');
    const stock = { stockCode: 'TEST', name: 'Test stock' } as StockCardDetailDto;
    component['selectedStockCard'].set(stock);
    component['stockCardDraft'].set(stock);
    fixture.detectChanges();
    await fixture.whenStable();
    const view = await viewport(fixture.nativeElement, 1024, 768, 16);
    const warning = view.root.querySelector('.warning-note') as HTMLElement;
    expect(warning.textContent).toContain('tüm depoları');
    expect(view.window.getComputedStyle(warning).display).not.toBe('none');
    expect(warning.getBoundingClientRect().height).toBeGreaterThan(0);
    expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(1025);
  });
});
