import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { KasaIslemleriService } from '../../../../core/api/module-services/kasa-islemleri.service';

import { KasaHareketGunlukSatisIadeRaporuComponent } from './gunluk-satis-iade-raporu.component';

describe('KasaHareketGunlukSatisIadeRaporuComponent', () => {
  function setup() {
    const getKasaHareketGunlukSatisIadeRaporu = jasmine
      .createSpy('getKasaHareketGunlukSatisIadeRaporu')
      .and.returnValue(of([]));

    TestBed.configureTestingModule({
      imports: [KasaHareketGunlukSatisIadeRaporuComponent],
      providers: [
        {
          provide: KasaIslemleriService,
          useValue: { getKasaHareketGunlukSatisIadeRaporu }
        }
      ]
    });

    const fixture: ComponentFixture<KasaHareketGunlukSatisIadeRaporuComponent> =
      TestBed.createComponent(KasaHareketGunlukSatisIadeRaporuComponent);
    fixture.componentRef.setInput('branches', []);
    fixture.detectChanges();

    return {
      fixture,
      component: fixture.componentInstance as any,
      getKasaHareketGunlukSatisIadeRaporu
    };
  }

  it('does not request the report when the date range is invalid', () => {
    const { component, getKasaHareketGunlukSatisIadeRaporu } = setup();
    component.filterForm.setValue({
      startDate: '2026-12-07',
      endDate: '2026-12-07',
      branchNo: null,
      source: 'all'
    });

    component.fetchReport();

    expect(getKasaHareketGunlukSatisIadeRaporu).not.toHaveBeenCalled();
    expect(component.queried()).toBeTrue();
    expect(component.errorMessage()).toContain('Baslangic tarihi');
  });

  it('requests the report with the selected date range and branch', () => {
    const { component, getKasaHareketGunlukSatisIadeRaporu } = setup();
    component.filterForm.setValue({
      startDate: '2026-12-01',
      endDate: '2026-12-08',
      branchNo: 116,
      source: 'all'
    });

    component.fetchReport();

    expect(getKasaHareketGunlukSatisIadeRaporu).toHaveBeenCalledOnceWith({
      startDate: '2026-12-01',
      endDate: '2026-12-08',
      branchNo: 116
    });
    expect(component.queried()).toBeTrue();
    expect(component.loading()).toBeFalse();
  });

  it('passes the selected POS source filter when not all', () => {
    const { component, getKasaHareketGunlukSatisIadeRaporu } = setup();
    component.filterForm.setValue({
      startDate: '2026-12-01',
      endDate: '2026-12-08',
      branchNo: 116,
      source: 'trendyol'
    });

    component.fetchReport();

    expect(getKasaHareketGunlukSatisIadeRaporu).toHaveBeenCalledOnceWith({
      startDate: '2026-12-01',
      endDate: '2026-12-08',
      branchNo: 116,
      source: 'trendyol'
    });
  });
});
