import { TestBed } from '@angular/core/testing';
import { Subject, finalize, of } from 'rxjs';
import { EntegrasyonIslemleriService } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import {TrendyolIssuesComponent,issueGroups,retryTargets,storesToVerify,mergeReview} from './trendyol-issues.component';
import type {TrendyolIssueRow} from '../../../../../core/api/module-services/entegrasyon-islemleri.service';

describe('Trendyol hata merkezi', () => {
  const row: TrendyolIssueRow = {storeId:1,warehouseNo:101,stockCode:'001',barcode:'B1',
    cause:'CATALOG_PRODUCT_NOT_FOUND',state:'Ready',targetBarcode:'B2',kind:'PriceStock'};

  it('only checks stores that have actionable issues', () => {
    expect(storesToVerify([row,row,{...row,state:'Locked',storeId:2},{...row,state:'Unknown',storeId:3},
      {...row,state:'Queued',storeId:4},{...row,state:'Missing',storeId:5}])).toEqual([1,5]);
  });

  it('keeps sent and uncertain rows out of retries when another product is checked', () => {
    const merged=mergeReview([{...row,state:'Queued'},{...row,state:'Unknown',barcode:'B3'}],
      [row,{...row,barcode:'B4',targetBarcode:'B5'}]);
    expect(merged.map(r=>r.state)).toEqual(['Queued','Ready','Unknown']);
    expect([...retryTargets(merged).get(1)!]).toEqual(['B5']);
  });

  it('stops both active checks without starting the next store', async () => {
    const started: number[] = [];
    const cancelled: number[] = [];
    const service = {
      reviewTrendyolIssues(request: {storeId?: number}) {
        const storeId = request.storeId;
        if (!storeId) return of({ items:[1,2,3].map(id=>({...row, state:'Unchecked', storeId:id})), unidentifiedBatches:0 });
        started.push(storeId);
        return new Subject<never>().pipe(finalize(()=>cancelled.push(storeId)));
      }
    };
    TestBed.configureTestingModule({
      imports:[TrendyolIssuesComponent], providers:[{provide:EntegrasyonIslemleriService,useValue:service}]
    });
    const fixture = TestBed.createComponent(TrendyolIssuesComponent);
    fixture.detectChanges();
    fixture.componentInstance.open('2026-12-30');
    await fixture.whenStable();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    host.querySelector<HTMLButtonElement>('.toolbar .primary')!.click();
    fixture.detectChanges();
    expect(started).toEqual([1,2]);
    host.querySelector<HTMLButtonElement>('.toolbar .danger')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(cancelled).toEqual([1,2]);
    expect(started).toEqual([1,2]);
    expect(host.querySelector('.status-banner')!.textContent).toContain('Kontrol durduruldu');
  });

  it('groups stores and separates different actions', () => {
    const groups=issueGroups([row,{...row,storeId:2,warehouseNo:102},{...row,state:'Locked'}]);
    expect(groups.length).toBe(2);
    expect(groups[0].stores.size).toBe(2);
  });

  it('only retries verified prices once per destination and barcode', () => {
    const targets=retryTargets([row,row,{...row,storeId:2},{...row,storeId:3,kind:'StockOnly'},
      {...row,storeId:4,state:'Locked'}, {...row,storeId:5,state:'Unknown'},{...row,storeId:6,kind:'SaleStatus'}]);
    expect([...targets.keys()]).toEqual([1,2]);
    expect([...targets.get(1)!]).toEqual(['B2']);
  });
});
