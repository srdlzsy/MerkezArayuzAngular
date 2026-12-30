import { TestBed } from '@angular/core/testing';
import type { IFurpaProductSearchItemApiDto, IFurpaSourceWarehouseSearchItemApiDto } from '@interfaces';
import { of } from 'rxjs';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { GreenGrocerService } from '../../../../../core/api/module-services/green-grocer.service';
import { SiparisIslemleriService } from '../../../../../core/api/module-services/siparis-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { VerilenDepoSiparisleriCreateComponent } from './verilen-depo-siparisleri-create.component';

describe('Warehouse order quantity dialog', () => {
  it('leaves the original quantity until an alternate barcode increase is approved', () => {
    TestBed.configureTestingModule({
      imports: [VerilenDepoSiparisleriCreateComponent],
      providers: [
        { provide: AramaService, useValue: { searchSourceWarehouses: () => of([]) } },
        { provide: GreenGrocerService, useValue: { getProductCaseCapabilities: () => of({ modelCodes: [] }) } },
        { provide: SiparisIslemleriService, useValue: {} },
        { provide: AuthService, useValue: { currentUser: () => null } },
      ],
    });
    const fixture = TestBed.createComponent(VerilenDepoSiparisleriCreateComponent);
    const component = fixture.componentInstance;
    component['selectWarehouse']({
      sourceWarehouseNo: 50,
      sourceWarehouseName: 'Merkez',
    } as IFurpaSourceWarehouseSearchItemApiDto);
    fixture.detectChanges();
    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector('.duplicate-dialog');
    const stock = {
      stockCode: '031720',
      stockName: 'COCA COLA 1.5LT',
      barcode: '5449000000439',
      unitName: 'ADET',
      secondaryUnitMultiplier: 6,
    } as IFurpaProductSearchItemApiDto;
    component['addKalem'](stock, dialog);
    const line = component['kalemler'].at(0);
    line.controls.siparisMiktari.setValue(24);
    component['addKalem']({ ...stock, barcode: '5000112672039' }, dialog);
    fixture.detectChanges();
    expect(dialog.open).toBeTrue();
    expect(dialog.textContent).toContain('Yeni toplam 30 ADET');
    expect(line.controls.siparisMiktari.value).toBe(24);
    dialog.querySelector<HTMLButtonElement>('.primary-button')!.click();
    fixture.detectChanges();
    expect(dialog.open).toBeFalse();
    expect(component['kalemler'].length).toBe(1);
    expect(line.controls.siparisMiktari.value).toBe(30);
    expect(line.controls.koliMiktari.value).toBe(5);
  });
});
