import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { RaporIslemleriService } from '../../../../../core/api/module-services/rapor-islemleri.service';
import { StokRaporlariListComponent } from './stok-raporlari-list.component';

describe('Stock reports contract and filters', () => {
  let component: any;
  let service: jasmine.SpyObj<RaporIslemleriService>;
  beforeEach(() => {
    service=jasmine.createSpyObj('reports',['getCategorySalesAnalysisReport','getYearSalesComparisonReport',
      'getSubeZayiatFireAnalizi','getAnlikFiyatStok','getStockCategoryOptions']);
    service.getCategorySalesAnalysisReport.and.returnValue(of([]));
    service.getYearSalesComparisonReport.and.returnValue(of([]));
    service.getSubeZayiatFireAnalizi.and.returnValue(of([]));
    TestBed.configureTestingModule({providers:[
      {provide:RaporIslemleriService,useValue:service}, {provide:AramaService,useValue:{}},
      {provide:AuthService,useValue:{currentUser:signal({depoNo:116,roles:[],permissions:[]})}}
    ]});
    component=TestBed.runInInjectionContext(()=>new StokRaporlariListComponent()) as any;
  });

  it('sends category search and model filters', () => {
    component.selectedReport.set('kategori-satis-analizi');
    component.categoryCode.set('01.02'); component.searchText.set('ELMA'); component.modelCode.set('99');
    component.fetchSelectedReport().subscribe();
    expect(service.getCategorySalesAnalysisReport.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
      warehouseNo:undefined,categoryCode:'01.02',search:'ELMA',modelCode:'99'
    }));
  });

  it('sends two independent periods and segment grouping with category descendants', () => {
    component.selectedReport.set('satis-yil-karsilastirma');
    component.filterType.set('category'); component.categoryCode.set('01.02');
    component.comparison.mode.set('custom'); component.comparison.group.set('segment');
    component.comparison.startDate.set('2026-12-01'); component.comparison.endDate.set('2026-12-07');
    component.fetchSelectedReport().subscribe();
    expect(service.getYearSalesComparisonReport.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
      warehouseNo:undefined,filterType:'category',filterValue:'01.02',groupBy:'segment',
      previousStartDate:'2026-12-01',previousEndDate:'2026-12-07'
    }));
    component.comparison.mode.set('previous-year');
    component.fetchSelectedReport().subscribe();
    expect(service.getYearSalesComparisonReport.calls.mostRecent().args[0].previousStartDate).toBeNull();
    expect(service.getYearSalesComparisonReport.calls.mostRecent().args[0].previousEndDate).toBeNull();
  });

  it('rejects incomplete custom dates', () => {
    component.selectedReport.set('satis-yil-karsilastirma'); component.comparison.mode.set('custom');
    expect(component.validateRequest()).toBeFalse();
    component.comparison.startDate.set('2026-12-24'); component.comparison.endDate.set('2026-12-01');
    expect(component.validateRequest()).toBeFalse();
  });

  it('leaves own scope to the API and forwards an authorized manual warehouse to the fire report', () => {
    component.selectedReport.set('sube-zayiat-fire-analizi'); component.fetchSelectedReport().subscribe();
    expect(service.getSubeZayiatFireAnalizi.calls.mostRecent().args[0].warehouseNo).toBeUndefined();
    const auth=TestBed.inject(AuthService) as any;
    auth.currentUser.set({depoNo:116,permissions:['rapor-islemleri.stok-raporlari.all-warehouses']});
    component.scope.set('manual'); component.manualWarehouseNo.set('117');
    component.fetchSelectedReport().subscribe();
    expect(service.getSubeZayiatFireAnalizi.calls.mostRecent().args[0].warehouseNo).toBe(117);
  });

  it('uses actual live stock response fields instead of showing zeroes', () => {
    const result=component.buildLiveStockPriceResult({barcode:'869',stockCode:'A',productName:'ELMA',
      branches:[{warehouseNo:116,branchName:'SUBE',currentQuantity:18,salesPrice:15,latestPurchasePrice:10}]});
    expect(result.metrics[0].value).toBe('18');
    expect(result.metrics[1].value).toBe('1');
    expect(result.note).toContain('ELMA');
  });

  it('displays API comparison amounts and percentage points without multiplying by 100', () => {
    component.selectedReport.set('satis-yil-karsilastirma');
    const row={stockCode:'01',stockName:'KATEGORI',currentAmount:125,previousAmount:100,amountChangePercent:25};
    const columns=component.tableColumns();
    expect(columns.find((column:any)=>column.key==='currentAmount').resolveValue(row)).toContain('125');
    expect(columns.find((column:any)=>column.key==='amountChangePercent').resolveValue(row)).toBe('%25');
  });
});
