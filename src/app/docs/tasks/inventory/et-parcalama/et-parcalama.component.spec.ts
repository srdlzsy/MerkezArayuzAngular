import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AramaService } from '../../../../core/api/module-services/arama.service';
import { StokIslemleriService } from '../../../../core/api/module-services/stok-islemleri.service';
import type { CurrentUser } from '../../../../core/auth/models/auth.models';
import { AuthService } from '../../../../core/auth/services/auth.service';
import { EtParcalamaComponent } from './et-parcalama.component';
import type { MeatBreakdownReportDto, MeatBreakdownTemplateDto } from './et-parcalama.models';

describe('EtParcalamaComponent', () => {
  const sampleTemplate: MeatBreakdownTemplateDto = {
    templateId: 'tpl-1',
    name: 'Dana Karkas Parçalama',
    sourceStockCode: '078750',
    sourceStockName: 'DANA KARKAS KG',
    minExpectedYieldPercent: 88,
    maxExpectedYieldPercent: 100,
    isActive: true,
    notes: null,
    sourceStockOnHandKg: 250,
    latestPurchaseUnitCost: 420,
    latestPurchaseDate: '2026-12-24',
    lines: [
      {
        outputStockCode: '015614',
        outputStockName: 'DANA KIYMA',
        lineCategory: 'MainMeat',
        expectedRatioPercent: 40,
        currentSalesPrice: 590,
        sortOrder: 10,
        isActive: true,
      },
    ],
  };

  const emptyReport: MeatBreakdownReportDto = {
    startDate: '2026-11-25',
    endDate: '2026-12-25',
    warehouseNo: 116,
    totalDocumentCount: 0,
    totalSourceKg: 0,
    totalOutputKg: 0,
    totalMainMeatOutputKg: 0,
    totalByProductOutputKg: 0,
    totalCuttingLossKg: 0,
    overallYieldPercent: 0,
    overallMainMeatYieldPercent: 0,
    overallCuttingLossPercent: 0,
    totalSourceCost: 0,
    lowYieldDocumentCount: 0,
    byWarehouse: [],
    bySourceStock: [],
    items: [],
  };

  function createComponent(user: Partial<CurrentUser>) {
    const currentUser = signal<CurrentUser>({
      userId: 'u1',
      username: 'kasap',
      depoNo: 116,
      depoIsmi: 'MERKEZ 116',
      permissions: [],
      sorumluluklar: [],
      ...user,
    } as CurrentUser);

    const stokService = {
      getMeatBreakdownTemplates: jasmine.createSpy('getMeatBreakdownTemplates').and.returnValue(of([sampleTemplate])),
      getMeatBreakdownSourceSummary: jasmine.createSpy('getMeatBreakdownSourceSummary').and.returnValue(
        of({
          warehouseNo: 116,
          warehouseName: 'MERKEZ 116',
          sourceStockCode: '078750',
          sourceStockName: 'DANA KARKAS KG',
          stockOnHandKg: 250,
          latestPurchaseUnitCost: 420,
          latestPurchaseDate: '2026-12-24',
          costSource: 'LastPurchase',
          template: sampleTemplate,
        }),
      ),
      getMeatBreakdownReport: jasmine.createSpy('getMeatBreakdownReport').and.returnValue(of(emptyReport)),
      previewMeatBreakdown: jasmine.createSpy('previewMeatBreakdown').and.returnValue(of(null)),
    };

    const aramaService = {
      listAllWarehouses: jasmine.createSpy('listAllWarehouses').and.returnValue(of([])),
      searchStock: jasmine.createSpy('searchStock').and.returnValue(of([])),
    };

    TestBed.configureTestingModule({
      imports: [EtParcalamaComponent],
      providers: [
        { provide: StokIslemleriService, useValue: stokService },
        { provide: AramaService, useValue: aramaService },
        { provide: AuthService, useValue: { currentUser } },
      ],
    });

    const fixture = TestBed.createComponent(EtParcalamaComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, stokService };
  }

  it('resolves permissions from both permissions array and sorumluluklar tree', () => {
    const { component } = createComponent({
      permissions: [],
      sorumluluklar: [
        {
          id: 1,
          adi: 'Stok',
          gorevler: [
            {
              sebike: 'stok-islemleri.et-parcalama.page',
              yetkiler: [
                { sebike: 'stok-islemleri.et-parcalama.create' },
                { sebike: 'stok-islemleri.et-parcalama.list' },
              ],
            },
          ],
        },
      ] as unknown as CurrentUser['sorumluluklar'],
    });

    const access = component as unknown as {
      canCreate: () => boolean;
      canList: () => boolean;
      canUpdateTemplates: () => boolean;
    };

    expect(access.canCreate()).toBeTrue();
    expect(access.canList()).toBeTrue();
    expect(access.canUpdateTemplates()).toBeFalse();
  });

  it('clears sourceUnitCostOverride to null instead of 0 when input is emptied', () => {
    const { component } = createComponent({
      permissions: ['stok-islemleri.et-parcalama.create'],
    });

    const access = component as unknown as {
      sourceUnitCostOverride: () => number | null;
      onSourceUnitCostOverrideChanged: (v: number | string | null) => void;
    };

    access.onSourceUnitCostOverrideChanged(450);
    expect(access.sourceUnitCostOverride()).toBe(450);

    access.onSourceUnitCostOverrideChanged(null);
    expect(access.sourceUnitCostOverride()).toBeNull();

    access.onSourceUnitCostOverrideChanged('');
    expect(access.sourceUnitCostOverride()).toBeNull();
  });

  it('opens templates tab when user only has template update permission', () => {
    const { component } = createComponent({
      permissions: ['stok-islemleri.et-parcalama.update'],
    });

    const access = component as unknown as {
      activeTab: () => string;
    };

    expect(access.activeTab()).toBe('templates');
  });

  it('computes expected kg hint, bar segments, and clears entry quantities cleanly', () => {
    const { component } = createComponent({
      permissions: ['stok-islemleri.et-parcalama.create'],
    });

    const access = component as unknown as {
      onSourceQuantityChanged: (v: number | null) => void;
      onEntryQuantityChanged: (idx: number, v: number | null) => void;
      expectedKgForRow: (ratio: number | null) => number | null;
      barSegments: () => { mainPct: number; byPct: number; lossPct: number };
      clearEntryQuantities: () => void;
      entryStats: () => { totalOutputKg: number; filledCount: number };
    };

    access.onSourceQuantityChanged(100);
    expect(access.expectedKgForRow(40)).toBe(40);

    access.onEntryQuantityChanged(0, 75);
    expect(access.barSegments()).toEqual({ mainPct: 75, byPct: 0, lossPct: 25 });
    expect(access.entryStats().filledCount).toBe(1);

    access.clearEntryQuantities();
    expect(access.entryStats().totalOutputKg).toBe(0);
    expect(access.entryStats().filledCount).toBe(0);
  });

  it('includes the active user warehouse in warehouseOptions when lookup list omits it', () => {
    const { component } = createComponent({
      depoNo: 1,
      depoIsmi: 'MERKEZ 1',
      permissions: ['stok-islemleri.et-parcalama.create', 'stok-islemleri.et-parcalama.all-warehouses'],
    });

    const access = component as unknown as {
      warehouseOptions: () => Array<{ warehouseNo: number; warehouseName: string }>;
    };

    expect(access.warehouseOptions()).toEqual([{ warehouseNo: 1, warehouseName: 'MERKEZ 1' }]);
  });

  it('opens on Liste & Rapor tab by default when user has both list and create permissions', () => {
    const { component } = createComponent({
      permissions: ['stok-islemleri.et-parcalama.list', 'stok-islemleri.et-parcalama.create'],
    });

    const access = component as unknown as {
      activeTab: () => string;
      switchTab: (tab: 'entry' | 'report' | 'templates') => void;
    };

    expect(access.activeTab()).toBe('report');
    access.switchTab('entry');
    expect(access.activeTab()).toBe('entry');
  });
});
