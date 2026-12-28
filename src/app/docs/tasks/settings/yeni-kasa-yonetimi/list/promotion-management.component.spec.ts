import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ShopigoPromotionsService } from '../../../../../core/api/module-services/shopigo-promotions.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { PromotionManagementComponent, simulateOffer, newCampaign } from './promotion-management.component';

describe('Shopigo promosyonları', () => {
  function setup(...actions: string[]) {
    const campaign = { ...newCampaign(), name: 'İkili', version: '123', allBranches: true };
    const row = { id: 5, enabled: true, status: 'Active', campaign };
    const api = {
      catalog: () => of({ items: [row], groups: [], branches: [] }),
      save: jasmine.createSpy('save').and.returnValue(of({ ...row, enabled: false, status: 'Inactive' })),
      state: jasmine.createSpy('state').and.returnValue(of(null))
    };
    TestBed.configureTestingModule({
      imports: [PromotionManagementComponent],
      providers: [
        { provide: ShopigoPromotionsService, useValue: api },
        { provide: AuthService, useValue: {
          currentUser: () => ({ permissions: ['promosyon-list', ...actions].map(a => 'ayar-islemleri.yeni-kasa-yonetimi.' + a) }),
          getTaskPermissionCodes: () => []
        } }
      ]
    });
    const fixture = TestBed.createComponent(PromotionManagementComponent);
    fixture.detectChanges();
    return { api, fixture, page: fixture.componentInstance, row };
  }

  it('liste yetkisi tek başına yazma veya grup yönetimi göstermez', () => {
    const { fixture } = setup();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('İkili');
    expect(text).not.toContain('Yeni kampanya');
    expect(text).not.toContain('Durdur');
    expect(text).not.toContain('Müşteri grupları');
  });

  it('kopyada sürümü ve tarihleri taşımaz, ürünleri tekilleştirir ve pasif kaydeder', () => {
    const { page, fixture, api, row } = setup('promosyon-create');
    page.open(row, 'copy');
    const p = page.editing!;
    expect(p.version).toBeUndefined();
    expect(p.startDate).toBe('');
    p.startDate = '2026-12-28T12:00';
    p.endDate = '2026-12-29T12:00';
    page.bulk = '0012\n0012\n0013';
    page.importCodes();
    fixture.detectChanges();
    expect(p.rule.productDiscounts.length).toBe(2);
    expect(row.campaign.rule.productDiscounts.length).toBe(0);
    expect(simulateOffer(p.rule.productDiscounts[0], 20)).toEqual({ before:40, after:20, saving:20, unit:10 });
    p.allBranches = false;
    page.save(p);
    expect(api.save).not.toHaveBeenCalled();
    p.branchIds = [1];
    page.save(p);
    expect(api.save).toHaveBeenCalledWith(null, p);
    expect(api.state).not.toHaveBeenCalled();
  });

  it('görünen kampanya tipiyle arar ve örnek sepeti Türkçe gösterir', () => {
    const { page, fixture, row } = setup();
    page.search = '  ÜRÜNE ÜRÜN  ';
    expect(page.filtered).toEqual([row]);
    page.open(row, 'view');
    page.offer('0012');
    page.price = 1234.5;
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('1.234,50 TL');
  });

  it('işlem iptal edilirse durum değişmez', () => {
    const { page, api, row } = setup('promosyon-publish');
    spyOn(window, 'confirm').and.returnValue(false);
    page.state(row, 'durdur');
    expect(api.state).not.toHaveBeenCalled();
  });

  it('kural tipi değiştiğinde önceki ürün ve grup alanlarını temizler', () => {
    const { page, fixture } = setup('promosyon-create');
    page.open();
    const p = page.editing!;
    page.offer('0012');
    for (const code of ['PTI1','PUI1','PUI2','PUI3']) {
      page.changeType(p,code);
      fixture.detectChanges();
      expect(p.rule.productDiscounts).toEqual([]);
      expect(p.rule.groups).toEqual([]);
      p.rule.groups.push(2);
    }
  });
});
