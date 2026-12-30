import { signal } from '@angular/core';
import { TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { EntegrasyonIslemleriService, type TrendyolGoJsonDto } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { DocumentPrintService } from '../../../core/document-print/document-print.service';
import { TrendyolGoListComponent } from './trendyol-go-list.component';

describe('TrendyolGoListComponent scope and navigation', () => {
  let service: jasmine.SpyObj<EntegrasyonIslemleriService>;
  let confirmDialog: jasmine.SpyObj<AppConfirmDialogService>;
  const stores = [
    { storeId: 1, storeName: 'Birinci Magaza', warehouseNo: 110 },
    { storeId: 2, storeName: 'Ikinci Magaza', warehouseNo: 120 }
  ];

  beforeEach(() => {
    service = jasmine.createSpyObj<EntegrasyonIslemleriService>('service', [
      'getTrendyolGoStatus', 'getTrendyolGoStores', 'getTrendyolGoOrders', 'getTrendyolGoBulkDispatchStores',
      'getTrendyolGoProducts', 'getTrendyolGoClaims', 'getTrendyolGoOrderByNumber', 'getTrendyolGoInvoiceAmount',
      'dispatchTrendyolGoDirectPriceStock', 'getTrendyolGoProductBatchRequest', 'lookupTrendyolGoProductsByBarcodes', 'getTrendyolGoWorkflowStatus'
    ]);
    service.getTrendyolGoStatus.and.returnValue(of({ isConnected: true }));
    service.getTrendyolGoStores.and.returnValue(of(stores));
    service.getTrendyolGoBulkDispatchStores.and.returnValue(of(stores));
    service.getTrendyolGoOrders.and.returnValue(of({ content: [] }));
    service.getTrendyolGoProducts.and.returnValue(of({ content: [] }));
    service.getTrendyolGoClaims.and.returnValue(of({ content: [] }));
    service.lookupTrendyolGoProductsByBarcodes.and.returnValue(of([]));
    service.getTrendyolGoWorkflowStatus.and.returnValue(of({ batchWorkflows: [], branchPosSyncTasks: [] }));
    service.getTrendyolGoOrderByNumber.and.returnValue(of({ orderNumber: 'ORDER-1', id: 'pkg-1' }));
    service.dispatchTrendyolGoDirectPriceStock.and.callFake(request => of({
      targetStoresCount: 1, totalItemsDispatched: 1,
      storeResults: [{ ...stores.find(store => store.storeId === request.storeIds?.[0])!,
        itemCount: 1, batchCount: 1, success: true, batchRequestIds: ['test-batch'] }]
    }));
    confirmDialog = jasmine.createSpyObj<AppConfirmDialogService>('confirmDialog', ['confirm']);
    confirmDialog.confirm.and.resolveTo(true);
    TestBed.configureTestingModule({
      imports: [TrendyolGoListComponent],
      providers: [
        { provide: EntegrasyonIslemleriService, useValue: service },
        { provide: AuthService, useValue: {
          currentUser: signal({ permissions: ['orders-view', 'claims-view', 'store-products-view']
            .map(action => `entegrasyon-islemleri.trendyol-go.${action}`) }),
          getTaskPermissionCodes: () => [], getTaskPermissionKeys: () => []
        } },
        { provide: AppConfirmDialogService, useValue: confirmDialog },
        { provide: DocumentPrintService, useValue: {} }
      ]
    });
  });

  function create() {
    const fixture = TestBed.createComponent(TrendyolGoListComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance as any };
  }

  it('shows stored totals without offering item filters when the upstream detail expired', () => {
    const { component, fixture } = create();
    component.canViewWorkflows = () => true;
    service.getTrendyolGoProductBatchRequest.and.returnValue(of({
      status: 'COMPLETED', detailAvailable: false, items: [],
      reporting: { source: 'stored_summary', itemCount: 954, succeededItemCount: 951,
        failedItemCount: 3, pendingItemCount: 0, groups: [] }
    }));
    component.openBatchDetailModal('expired', { kind: 'PriceStock' });
    fixture.detectChanges();
    const modal = fixture.nativeElement.querySelector('.batch-detail-modal') as HTMLElement;
    expect(modal.textContent).toContain('Kayıtlı paket özeti');
    expect(modal.textContent).toContain('951');
    expect(modal.textContent).toContain('Kısmi Tamamlandı (3 Hata)');
    expect(modal.querySelectorAll('button.modal-kpi-card:disabled').length).toBe(4);
    expect(service.lookupTrendyolGoProductsByBarcodes).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('keeps pending rows out of successful filters and paginates deterministically', () => {
    const { component, fixture } = create();
    component.batchDetailBatchId.set('batch');
    component.priceStockBatchResults.set({ batch: { status: 'PROCESSING', items: Array.from({ length: 123 }, (_, index) => ({ barcode: String(index), status: index === 0 ? 'SUCCESS' : 'PENDING' })) } });
    expect(component.pagedBatchDetailItems().length).toBe(50);
    component.batchDetailPage.set(2);
    expect(component.pagedBatchDetailItems()[0].barcode).toBe('100');
    component.batchDetailFilter.set('succeeded');
    expect(component.batchDetailSucceededCount()).toBe(1);
    expect(component.filteredBatchDetailItems().length).toBe(1);
    expect(component.batchDetailCurrentPage()).toBe(0);
    fixture.destroy();
  });

  it('bulk enriches detail on demand, caches identities and hides stock-only prices', async () => {
    const { component, fixture } = create();
    component.canViewWorkflows = () => true;
    service.getTrendyolGoProductBatchRequest.and.returnValue(of({ status: 'COMPLETED', itemCount: 2, failedItemCount: 0, batchRequestType: 'price-and-inventory', items: [{ barcode: '1', status: 'SUCCESS' }, { barcode: '2', status: 'SUCCESS' }] }));
    service.lookupTrendyolGoProductsByBarcodes.and.returnValue(of([{ barcode: '1', stockCode: 'ST1', productName: 'Product 1' }, { barcode: '2', stockCode: 'ST2', productName: 'Product 2' }]));
    expect(service.lookupTrendyolGoProductsByBarcodes).not.toHaveBeenCalled();
    component.openBatchDetailModal('batch', { kind: 'StockOnly' });
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
    expect(component.batchDetailAllItems()[0].productName).toBe('Product 1');
    expect(component.batchDetailShowsPrice()).toBeFalse();
    const modal = fixture.nativeElement.querySelector('.batch-detail-modal') as HTMLElement;
    expect(Array.from(modal.querySelectorAll('th')).some(th => th.textContent?.trim() === 'Fiyat')).toBeFalse();
    expect(modal.textContent).not.toContain('Fiyat ve Stok');
    component.openBatchDetailModal('batch', { kind: 'StockOnly' });
    await Promise.resolve();
    expect(service.getTrendyolGoProductBatchRequest).toHaveBeenCalledTimes(1);
    expect(service.lookupTrendyolGoProductsByBarcodes).toHaveBeenCalledTimes(1);
    component.openBatchDetailModal('batch', { kind: 'StockOnly' }, true);
    expect(service.getTrendyolGoProductBatchRequest).toHaveBeenCalledTimes(2);
    fixture.destroy();
  });

  it('separates POS and batch filters and blocks unauthorized monitoring', () => {
    const { component, fixture } = create();
    component.loadBatchWorkflows();
    expect(service.getTrendyolGoWorkflowStatus).not.toHaveBeenCalled();
    component.batchWorkflows.set([{ status: 'Failed', lastError: 'Marka eşlemesi gerekli', batchRequestId: 'x', warehouseNo: 110, storeId: 1 }]);
    component.branchPosSyncTasks.set([{ status: 'Pending', lastError: 'pg_hba.conf' }, { status: 'Succeeded' }]);
    expect(component.workflowCounts()).toEqual({ all: 3, active: 1, issues: 2, succeeded: 1 });
    component.workflowSource.set('furpa');
    expect(component.filteredBatchWorkflows().length).toBe(1);
    expect(component.visibleWorkflowPosTasks().length).toBe(0);
    component.workflowSource.set('pos');
    component.workflowFilter.set('succeeded');
    expect(component.visibleWorkflowPosTasks().length).toBe(1);
    expect(component.filteredBatchWorkflows().length).toBe(0);
    const past = Array.from({length: 150}, () => ({status: 'Succeeded'}));
    expect(component.queueControls.historyPageItems([...past, { status: 'Pending' }]).length).toBe(101);
    fixture.destroy();
  });

  it('retains the displayed history page when a request fails and clears stale filters from shortcuts', () => {
    const { component, fixture } = create();
    component.canViewWorkflows = () => true;
    component.loadBatchWorkflows();
    component.workflowSearch.set('önceki mağaza');
    component.expandedWorkflowKey.set('old');
    component.openWorkflowsWithFilter('issues');
    expect(component.workflowSearch()).toBe('');
    expect(component.expandedWorkflowKey()).toBeNull();
    expect(component.feedback()?.message ?? '').not.toContain('sipariş bulunamadı');
    service.getTrendyolGoWorkflowStatus.and.returnValue(throwError(() => new Error('offline')));
    component.changeWorkflowHistoryPage(1);
    expect(component.workflowHistoryPage()).toBe(0);
    expect(component.workflowLoadError()).toBeTrue();
    service.getTrendyolGoWorkflowStatus.and.returnValue(of({ batchWorkflows: [], branchPosSyncTasks: [] }));
    component.changeWorkflowHistoryPage(1);
    expect(component.loadedWorkflowPage()).toBe(1);
    expect(component.workflowLoadError()).toBeFalse();
    fixture.destroy();
  });

  it('keeps explicit refresh available after polling has settled', () => {
    const { component, fixture } = create();
    component.canViewWorkflows = () => true;
    component.loadBatchWorkflows();
    expect(component.workflowPollTimer).toBeUndefined();
    component.loadBatchWorkflows();
    expect(service.getTrendyolGoWorkflowStatus).toHaveBeenCalledTimes(2);
    fixture.destroy();
  });

  it('locks before a slow store lookup and confirmation so double clicks dispatch once per store', fakeAsync(() => {
    const { component, fixture } = create();
    component.canUpdate = () => true;
    component.canAccessAllStores = () => true;
    const pendingStores = new Subject<typeof stores>();
    service.getTrendyolGoBulkDispatchStores.and.returnValue(pendingStores);
    let confirm!: (value: boolean) => void;
    confirmDialog.confirm.and.returnValue(new Promise(resolve => { confirm = resolve; }));
    component.directPriceStockForm.controls.targetScope.setValue('all');
    component.dispatchDirectPriceStock();
    component.dispatchDirectPriceStock();
    expect(component.busyAction()).toBe('direct-price-stock-preparing');
    expect(confirmDialog.confirm).not.toHaveBeenCalled();
    pendingStores.next(stores);
    pendingStores.complete();
    flushMicrotasks();
    expect(confirmDialog.confirm).toHaveBeenCalledTimes(1);
    component.dispatchDirectPriceStock();
    flushMicrotasks();
    expect(confirmDialog.confirm).toHaveBeenCalledTimes(1);
    confirm(true);
    flushMicrotasks();
    expect(service.dispatchTrendyolGoDirectPriceStock).toHaveBeenCalledTimes(2);
    expect(service.dispatchTrendyolGoDirectPriceStock.calls.allArgs().map(([request]) => request.storeIds))
      .toEqual([[1], [2]]);
    expect(component.busyAction()).toBeNull();
    fixture.destroy();
  }));

  it('releases the dispatch lock when confirmation is cancelled', async () => {
    const { component } = create();
    component.canUpdate = () => true;
    confirmDialog.confirm.and.resolveTo(false);
    await component.dispatchDirectPriceStock();
    expect(component.busyAction()).toBeNull();
    expect(service.dispatchTrendyolGoDirectPriceStock).not.toHaveBeenCalled();
    await component.dispatchDirectPriceStock();
    expect(confirmDialog.confirm).toHaveBeenCalledTimes(2);
  });

  it('distinguishes barcode scope from extra web stocks and clears selection without dispatching', () => {
    const { component, fixture } = create();
    component.activeView.set('price-stock');
    component.priceStockSubView.set('direct');
    component.directPriceStockForm.controls.targetScope.setValue('multiple');
    component.selectedDirectStoreIds.set(new Set([1, 2]));
    component.selectedDirectBarcodes.set(new Set(['001']));
    fixture.detectChanges();
    const scope = fixture.nativeElement.querySelector('.dispatch-scope') as HTMLElement;
    expect(scope.textContent).toContain('2 seçili şube');
    expect(scope.textContent).toContain('Yalnız 1 seçili barkod');
    expect(scope.textContent).toContain('sadece stok');
    component.directPriceStockForm.controls.syncWebProductPrices.setValue(true);
    fixture.detectChanges();
    expect(scope.textContent).toContain('Yalnız 1 seçili barkod');
    expect(scope.textContent).not.toContain('sadece stok');
    scope.querySelector<HTMLButtonElement>('.clear-barcodes')!.click();
    fixture.detectChanges();
    expect(scope.textContent).toContain('Tüm aktif web ürünleri');
    expect(scope.querySelector('.clear-barcodes')).toBeNull();
    component.directPriceStockForm.controls.search.setValue('süt');
    fixture.detectChanges();
    expect(scope.textContent).toContain('“süt” aramasına uyanlar');
    expect(scope.textContent).not.toContain('Tüm aktif web ürünleri');
    expect(service.dispatchTrendyolGoDirectPriceStock).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('sends a single price and inventory request for all active web products with opt-in and keeps barcode scope', async () => {
    const { component, fixture } = create();
    component.canUpdate = () => true;
    const controls = component.directPriceStockForm.controls;
    expect(controls.syncWebProductPrices.value).toBeFalse();
    controls.syncWebProductStocks.setValue(false);
    controls.search.setValue('süt');
    component.selectedDirectBarcodes.set(new Set(['001']));
    controls.syncWebProductPrices.setValue(true);
    expect(controls.syncWebProductStocks.value).toBeTrue();
    await component.dispatchDirectPriceStock();
    const options = confirmDialog.confirm.calls.mostRecent().args[0];
    const message = typeof options === 'string' ? options : options.message;
    expect(message).toContain('fiyat değişmemiş olsa da');
    expect(message).toContain('seçili 1 barkod');
    expect(message).toContain('“süt”');
    expect(message).not.toContain('sadece stokları');
    expect(service.dispatchTrendyolGoDirectPriceStock).toHaveBeenCalledTimes(1);
    expect(service.dispatchTrendyolGoDirectPriceStock.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
      syncWebProductPrices: true, syncWebProductStocks: false, search: 'süt', barcodes: ['001']
    }));
    controls.syncWebProductStocks.setValue(false);
    expect(controls.syncWebProductPrices.value).toBeFalse();
    fixture.destroy();
  });

  it('confirms the selected price day and preserves the separate stock synchronization option', async () => {
    const { component, fixture } = create();
    component.canUpdate = () => true;
    component.directPriceStockForm.patchValue({ mode: 'changed', sinceDate: '2026-12-24', syncWebProductStocks: true });
    confirmDialog.confirm.and.resolveTo(false);
    await component.dispatchDirectPriceStock();
    const options = confirmDialog.confirm.calls.mostRecent().args[0];
    const message = typeof options === 'string' ? options : options.message;
    expect(message).toContain('Fiyat Günü: 2026-12-24');
    expect(message).toContain('satışa kapatılan ürünler');
    expect(message).toContain('sadece stokları');
    expect(service.dispatchTrendyolGoDirectPriceStock).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('releases the dispatch lock when bulk stores cannot be fetched', async () => {
    const { component } = create();
    component.canUpdate = () => true;
    component.canAccessAllStores = () => true;
    service.getTrendyolGoBulkDispatchStores.and.returnValue(throwError(() => new Error('offline')));
    component.directPriceStockForm.controls.targetScope.setValue('all');
    await component.dispatchDirectPriceStock();
    expect(component.busyAction()).toBeNull();
    expect(confirmDialog.confirm).not.toHaveBeenCalled();
    expect(service.dispatchTrendyolGoDirectPriceStock).not.toHaveBeenCalled();
  });

  it('does not dispatch after leaving the page while confirmation is open', async () => {
    const { component, fixture } = create();
    component.canUpdate = () => true;
    let confirm!: (value: boolean) => void;
    confirmDialog.confirm.and.returnValue(new Promise(resolve => { confirm = resolve; }));
    const operation = component.dispatchDirectPriceStock();
    fixture.destroy();
    confirm(true);
    await operation;
    expect(service.dispatchTrendyolGoDirectPriceStock).not.toHaveBeenCalled();
    expect(component.busyAction()).toBeNull();
  });

  it('does not open confirmation after leaving during a pending store lookup', fakeAsync(() => {
    const { component, fixture } = create();
    component.canUpdate = () => true;
    component.canAccessAllStores = () => true;
    const pendingStores = new Subject<typeof stores>();
    service.getTrendyolGoBulkDispatchStores.and.returnValue(pendingStores);
    component.directPriceStockForm.controls.targetScope.setValue('all');
    component.dispatchDirectPriceStock();
    fixture.destroy();
    pendingStores.next(stores);
    pendingStores.complete();
    flushMicrotasks();
    expect(confirmDialog.confirm).not.toHaveBeenCalled();
    expect(service.dispatchTrendyolGoDirectPriceStock).not.toHaveBeenCalled();
    expect(component.busyAction()).toBeNull();
  }));

  it('uses only bulk-eligible stores in every store selector', async () => {
    service.getTrendyolGoBulkDispatchStores.and.returnValue(of([stores[0]]));
    const { component, fixture } = create();
    component.canUpdate = () => true;
    component.canAccessAllStores = () => true;
    await component.selectAllDirectStores();
    expect([...component.selectedDirectStoreIds()]).toEqual([1]);
    expect(component.stores()).toEqual([stores[0]]);
    expect(component.bulkDispatchStores()).toEqual([stores[0]]);
    expect(fixture.nativeElement.querySelectorAll('#tgo-global-store option').length).toBe(2);
    component.activeView.set('advanced');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('select[formControlName="storeId"] option').length).toBe(2);
    expect(service.getTrendyolGoStores).not.toHaveBeenCalled();
  });

  it('keeps permission failures visible without falling back to the unrestricted store list', () => {
    service.getTrendyolGoBulkDispatchStores.and.returnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    const { component } = create();
    expect(component.stores()).toEqual([]);
    expect(component.selectedStore()).toBeNull();
    expect(component.loadingStores()).toBeFalse();
    expect(component.feedback()?.tone).toBe('error');
    expect(service.getTrendyolGoStores).not.toHaveBeenCalled();
    expect(service.getTrendyolGoOrders).not.toHaveBeenCalled();
    service.getTrendyolGoBulkDispatchStores.and.returnValue(of(stores));
    component.refreshPage();
    expect(component.selectedStore()).toEqual(stores[0]);
    expect(service.getTrendyolGoOrders).toHaveBeenCalledTimes(1);
  });

  it('cancels an old warehouse read before it can replace the newer store selection', () => {
    const slow = new Subject<typeof stores>();
    service.getTrendyolGoBulkDispatchStores.and.returnValues(slow, of([stores[1]]));
    const { component } = create();
    expect(slow.observed).toBeTrue();
    expect(component.loadingStores()).toBeTrue();
    component.loadStores();
    expect(slow.observed).toBeFalse();
    slow.next([stores[0]]);
    expect(component.stores()).toEqual([stores[1]]);
    expect(component.bulkDispatchStores()).toEqual([stores[1]]);
    expect(component.selectedStore()).toEqual(stores[1]);
    expect(component.loadingStores()).toBeFalse();
  });

  it('can refresh claims even if the selectable warehouse endpoint is unavailable', () => {
    service.getTrendyolGoBulkDispatchStores.and.returnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    const { component } = create();
    component.openView('claims');
    service.getTrendyolGoClaims.calls.reset();
    service.getTrendyolGoBulkDispatchStores.calls.reset();
    component.refreshPage();
    expect(service.getTrendyolGoClaims).toHaveBeenCalledTimes(1);
    expect(service.getTrendyolGoBulkDispatchStores).not.toHaveBeenCalled();
  });

  it('clears unavailable stores and selections after refreshing the warehouse list', () => {
    const { component } = create();
    component.selectedDirectStoreIds.set(new Set([1, 2]));
    service.getTrendyolGoBulkDispatchStores.and.returnValue(of([stores[1]]));
    component.loadStores();
    expect([...component.selectedDirectStoreIds()]).toEqual([2]);
    expect(component.selectedStore()).toEqual(stores[1]);
    service.getTrendyolGoBulkDispatchStores.and.returnValue(of([]));
    component.loadStores();
    expect(component.stores()).toEqual([]);
    expect(component.bulkDispatchStores()).toEqual([]);
    expect(component.selectedDirectStoreIds().size).toBe(0);
    expect(component.selectedStore()).toBeNull();
  });

  it('does not insert a hardcoded store into product templates without a selected store', () => {
    service.getTrendyolGoBulkDispatchStores.and.returnValue(of([]));
    const { component } = create();
    component.productBatchForm.controls.body.setValue('unchanged');
    component.applyProductBatchTemplate();
    expect(component.productBatchForm.controls.body.value).toBe('unchanged');
    expect(component.feedback()?.tone).toBe('error');
  });

  it('cancels the outstanding warehouse read when leaving the page', () => {
    const pending = new Subject<typeof stores>();
    service.getTrendyolGoBulkDispatchStores.and.returnValue(pending);
    const { fixture } = create();
    expect(pending.observed).toBeTrue();
    fixture.destroy();
    expect(pending.observed).toBeFalse();
  });

  it('does not fall back to all stores when bulk eligibility cannot be loaded', async () => {
    const { component } = create();
    component.canUpdate = () => true;
    component.canAccessAllStores = () => true;
    service.getTrendyolGoBulkDispatchStores.and.returnValue(throwError(() => new Error('offline')));
    await component.selectAllDirectStores();
    expect(component.bulkDispatchStores()).toEqual([]);
    expect(component.selectedDirectStoreIds().size).toBe(0);
  });

  it('loads orders after selecting the first store, without a spurious startup error', () => {
    const { component } = create();
    expect(service.getTrendyolGoOrders).toHaveBeenCalledTimes(1);
    expect(service.getTrendyolGoOrders.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ storeId: 1, size: 25 }));
    expect(component.feedback()?.tone).not.toBe('error');
    expect(component.lastOrdersLoad().scope).toBe('Birinci Magaza');
  });

  it('keeps POS retry controls available when only database management settings are disabled', () => {
    service.getTrendyolGoStatus.and.returnValue(of({ isConnected: true, managementStorageEnabled: false }));
    const { component, fixture } = create();
    expect(component.storageEnabled()).toBeFalse();
    expect(fixture.nativeElement.textContent).toContain('kasa kuyruğu çalışmaya devam eder');
    component.hasPermission = () => true;
    component.activeView.set('management');
    expect(component.canUpdate()).toBeFalse();
    component.activeManagementTab.set('pos-queue');
    expect(component.canUpdate()).toBeTrue();
  });

  it('cancels old store products and starts the newly selected store even while loading', () => {
    const first = new Subject<TrendyolGoJsonDto>();
    const second = new Subject<TrendyolGoJsonDto>();
    service.getTrendyolGoProducts.and.returnValues(first, second);
    const { component } = create();
    component.openView('store-products');
    expect(first.observed).toBeTrue();

    component.filterForm.controls.storeId.setValue(2);
    expect(first.observed).toBeFalse();
    expect(second.observed).toBeTrue();
    expect(component.storeProductsLoading()).toBeTrue();
    expect(service.getTrendyolGoProducts.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ storeId: 2, size: 25 }));

    second.next({ content: [{ barcode: 'NEW', title: 'New store product' }] });
    second.complete();
    first.next({ content: [{ barcode: 'OLD', title: 'Old store product' }] });
    expect(component.storeProducts().map((item: { barcode: string }) => item.barcode)).toEqual(['NEW']);
    expect(component.storeProductsLoading()).toBeFalse();
  });

  it('replaces a slow order request when a second date preset is chosen', () => {
    const { component } = create();
    const slow = new Subject<TrendyolGoJsonDto>();
    service.getTrendyolGoOrders.and.returnValues(slow, of({ content: [{ orderNumber: 'LATEST' }] }));
    component.setOrderDatePreset('last7days');
    expect(slow.observed).toBeTrue();
    component.setOrderDatePreset('today');
    expect(slow.observed).toBeFalse();
    slow.next({ content: [{ orderNumber: 'OLD' }] });
    expect(component.orders()[0]['orderNumber']).toBe('LATEST');
    expect(component.expandedOrderKeys().size).toBe(0);
  });

  it('refreshes the active claims or products tab rather than unrelated orders', () => {
    const { component } = create();
    component.openView('claims');
    service.getTrendyolGoOrders.calls.reset();
    service.getTrendyolGoClaims.calls.reset();
    component.refreshPage();
    expect(service.getTrendyolGoClaims).toHaveBeenCalledTimes(1);
    expect(service.getTrendyolGoOrders).not.toHaveBeenCalled();
    component.openView('store-products');
    service.getTrendyolGoProducts.calls.reset();
    component.refreshPage();
    expect(service.getTrendyolGoProducts).toHaveBeenCalledTimes(1);
    expect(service.getTrendyolGoOrders).not.toHaveBeenCalled();
  });

  it('keeps the loaded date scope when query fields are edited without fetching', () => {
    const { component } = create();
    const loaded = component.lastOrdersLoad();
    component.filterForm.controls.startDate.setValue('2026-01-01');
    expect(component.lastOrdersLoad()).toBe(loaded);
    expect(service.getTrendyolGoOrders).toHaveBeenCalledTimes(1);
  });

  it('cancels order-number searches when the store changes', () => {
    const { component } = create();
    const pending = new Subject<TrendyolGoJsonDto>();
    service.getTrendyolGoOrderByNumber.and.returnValue(pending);
    component.orderNumberSearch.set('ORDER-1');
    component.searchOrderByNumber();
    expect(pending.observed).toBeTrue();
    component.filterForm.controls.storeId.setValue(2);
    expect(pending.observed).toBeFalse();
    expect(component.loadingDetail()).toBeFalse();
  });

  it('does not put an old order invoice amount into a newly selected order', () => {
    const { component } = create();
    const oldLimits = new Subject<TrendyolGoJsonDto>();
    service.getTrendyolGoInvoiceAmount.and.returnValues(oldLimits, of({ invoiceAmount: 200 }));
    component.prepareInvoice({ id: 'package-1', orderId: 'order-1', orderNumber: 'FIRST' });
    expect(service.getTrendyolGoInvoiceAmount).toHaveBeenCalledWith('order-1', 'package-1');
    component.prepareInvoice({ id: 'package-2', orderId: 'order-2', orderNumber: 'SECOND' });
    expect(service.getTrendyolGoInvoiceAmount).toHaveBeenCalledWith('order-2', 'package-2');
    oldLimits.next({ invoiceAmount: 999 });
    oldLimits.complete();
    expect(component.invoiceForm.controls.invoiceAmount.value).toBe(200);
  });

  it('shows a direct order lookup separately from the previous date-scoped page', () => {
    const { component } = create();
    component.orderNumberSearch.set('ORDER-1');
    component.orderCustomerSearch.set('unrelated customer');
    component.searchOrderByNumber();
    expect(component.orders().length).toBe(1);
    expect(component.lastOrdersLoad().scope).toBe('Sipariş No: ORDER-1');
    expect(component.lastOrdersLoad().startDate).toBe('');
    expect(component.orderCustomerSearch()).toBe('');
  });

  it('does not navigate to a view without its permission', () => {
    const { component } = create();
    component.openView('management');
    expect(component.activeView()).toBe('orders');
  });

  it('cancels outstanding list reads when leaving the page', () => {
    const { component, fixture } = create();
    const pending = new Subject<TrendyolGoJsonDto>();
    service.getTrendyolGoProducts.and.returnValue(pending);
    component.openView('store-products');
    fixture.destroy();
    expect(pending.observed).toBeFalse();
  });
});
