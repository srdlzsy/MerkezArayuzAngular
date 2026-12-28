import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DuzeltmeIslemleriService, PriceChangeLine } from '../../../../../core/api/module-services/duzeltme-islemleri.service';
import { EntegrasyonIslemleriService } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { parsePriceSheet, priceWarning, PriceChangesComponent } from './price-changes.component';

describe('Mikro fiyat değişiklikleri', () => {
  const header = ['Stok Kodu', 'Fiyat'];
  it('keeps leading zeroes and handles decimal commas in Excel', () => {
    expect(parsePriceSheet([header, ['006600', '435,95']])).toEqual([{ stockCode: '006600', price: 435.95 }]);
  });
  it('rejects missing, numeric or duplicate stock codes and invalid prices', () => {
    for (const rows of [[header], [header, [6600, 435]], [header, ['006600', 1], ['006600', 2]],
      [header, ['A', -1]], [header, ['B', '1.000,00']]]) {
      expect(() => parsePriceSheet(rows)).toThrow();
    }
  });
  it('warns on high differences in both directions or currency changes', () => {
    const check = (price: number, currencyType = 0) => priceWarning({
      previousCurrency: 0, previousPrice: 100, salesPrice: { price, currencyType }
    } as PriceChangeLine);
    expect(check(75)).toBeTrue();
    expect(check(125)).toBeTrue();
    expect(check(115)).toBeFalse();
    expect(check(100, 1)).toBeTrue();
  });

  async function create(permissions: string[]) {
    const api = {
      getPriceOptions: () => of({ lists: [{ priceListNo: 3, name: 'Online' }],
        warehouses: [{ warehouseNo: 101, name: 'A', region: 'B1' }, { warehouseNo: 102, name: 'B', region: 'B2' }] }),
      changePrices: jasmine.createSpy('save').and.returnValue(of({ previewVersion: 'v1', changedCount: 1, items: [] }))
    };
    TestBed.configureTestingModule({
      imports: [PriceChangesComponent],
      providers: [
        { provide: DuzeltmeIslemleriService, useValue: api },
        { provide: EntegrasyonIslemleriService, useValue: { getTrendyolGoBulkDispatchStores: () =>
          of([{ warehouseNo: 102 }, { warehouseNo: 200 }]) } },
        { provide: AuthService, useValue: { currentUser: () => ({ depoNo: 101 }),
          getTaskPermissionCodes: () => permissions.map(p => 'duzeltme-islemleri.mikro-evrak-duzenleme.price-' + p) } },
        { provide: AppConfirmDialogService, useValue: { confirm: () => Promise.resolve(true) } }
      ]
    });
    const fixture = TestBed.createComponent(PriceChangesComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, api };
  }

  it('hides the editor for read-only users', async () => {
    const { fixture } = await create(['view']);
    expect(fixture.nativeElement.querySelector('.edit')).toBeNull();
  });

  it('selects only available Trendyol branches and clears stale previews', async () => {
    const { component, fixture, api } = await create(['view', 'manage', 'bulk-manage']);
    component.chooseRegion('B1');
    expect(component.selected()).toEqual([101]);
    component.trendyol();
    await fixture.whenStable();
    expect(component.selected()).toEqual([102]);
    component.code = '006600';
    component.price = 450;
    component.prepare();
    await fixture.whenStable();
    expect(component.preview()?.previewVersion).toBe('v1');
    component.toggle(101);
    await component.save();
    expect(component.preview()).toBeNull();
    expect(api.changePrices).toHaveBeenCalledTimes(1);
  });
});
