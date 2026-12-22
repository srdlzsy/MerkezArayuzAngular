import type { SorumlulukGorevVeYetkiResponseModel } from '@interfaces/rol-yetki.dtos';

import {
  buildDocsRegistryValidationResult
} from './docs-registry-validation.service';
import {
  DOCS_TASK_REGISTRY,
  DocsTaskRegistration,
  normalizeDocsAccessKey
} from './docs-menu.config';

describe('docs-registry-validation.service', () => {
  for (const backendKey of ['VerilenFirmaSiparisleri', 'verilen-firma-siparisleri']) {
    it(`maps the approval subpage to the existing company order task (${backendKey})`, () => {
      const registrations = DOCS_TASK_REGISTRY.filter((task) =>
        ['verilen-firma-siparisleri', 'verilen-firma-siparisleri-onay'].includes(task.id)
      );
      const responsibilities: SorumlulukGorevVeYetkiResponseModel[] = [{
        id: 1,
        isim: 'Siparis Islemleri',
        sebike: 'siparis-islemleri',
        gorevler: [{ id: 1, isim: backendKey, sebike: backendKey, yetkiler: [] }]
      }];
      const result = buildDocsRegistryValidationResult(responsibilities, registrations);

      expect(registrations.length).toBe(2);
      expect(result.unknownBackendTasks).toEqual([]);
      expect(result.unmappedFrontendTasks).toEqual([]);
    });
  }

  function buildRegistration(
    id: string,
    label: string,
    ...extraKeys: string[]
  ): DocsTaskRegistration {
    return {
      id,
      label,
      summary: 'Test task',
      route: `/docs/api/${id}`,
      pageId: id,
      requiredPermissionKeys: [],
      accessKeys: [id, label, ...extraKeys]
        .map((value) => normalizeDocsAccessKey(value))
        .filter((value, index, items) => !!value && items.indexOf(value) === index)
    };
  }

  it('flags backend tasks that do not have a frontend route mapping', () => {
    const registrations = [
      buildRegistration(
        'verilen-firma-siparisleri',
        'Verilen Firma Siparisleri',
        'VerilenFirmaSiparisleri'
      )
    ];
    const sorumluluklar: SorumlulukGorevVeYetkiResponseModel[] = [
      {
        id: 1,
        isim: 'Siparis Islemleri',
        sebike: 'SiparisIslemleri',
        gorevler: [
          {
            id: 1,
            isim: 'Verilen Firma Siparisleri',
            sebike: 'VerilenFirmaSiparisleri',
            yetkiler: []
          },
          {
            id: 2,
            isim: 'Yeni Deneme Gorevi',
            sebike: 'YeniDenemeGorevi',
            yetkiler: []
          }
        ]
      }
    ];

    const result = buildDocsRegistryValidationResult(sorumluluklar, registrations);

    expect(result.unknownBackendTasks).toEqual(['SiparisIslemleri > YeniDenemeGorevi']);
    expect(result.unmappedFrontendTasks).toEqual([]);
  });

  it('flags frontend routes whose backend key no longer matches', () => {
    const registrations = [
      buildRegistration(
        'verilen-firma-siparisleri',
        'Verilen Firma Siparisleri',
        'VerilenFirmaSiparisleri'
      )
    ];
    const sorumluluklar: SorumlulukGorevVeYetkiResponseModel[] = [
      {
        id: 1,
        isim: 'Siparis Islemleri',
        sebike: 'SiparisIslemleri',
        gorevler: [
          {
            id: 1,
            isim: 'Yeni Verilen Siparisler',
            sebike: 'VerilenSiparislerV2',
            yetkiler: []
          }
        ]
      }
    ];

    const result = buildDocsRegistryValidationResult(sorumluluklar, registrations);

    expect(result.unknownBackendTasks).toEqual(['SiparisIslemleri > VerilenSiparislerV2']);
    expect(result.unmappedFrontendTasks).toEqual([
      'verilen-firma-siparisleri -> /docs/api/verilen-firma-siparisleri'
    ]);
  });

  it('accepts backend tasks that match through explicit alias keys', () => {
    const registrations = [
      buildRegistration(
        'authorization-files',
        'Authorization Files',
        'Operations',
        'dosya-gonderimi',
        'AuthorizationFiles'
      )
    ];
    const sorumluluklar: SorumlulukGorevVeYetkiResponseModel[] = [
      {
        id: 1,
        isim: 'Operasyon Islemleri',
        sebike: 'Operations',
        gorevler: [
          {
            id: 1,
            isim: 'Authorization Files',
            sebike: 'AuthorizationFiles',
            yetkiler: []
          }
        ]
      }
    ];

    const result = buildDocsRegistryValidationResult(sorumluluklar, registrations);

    expect(result.unknownBackendTasks).toEqual([]);
    expect(result.unmappedFrontendTasks).toEqual([]);
  });

  it('ignores home feature permissions that intentionally do not have frontend routes', () => {
    const sorumluluklar: SorumlulukGorevVeYetkiResponseModel[] = [
      {
        id: 1,
        isim: 'Home',
        sebike: 'home',
        gorevler: [
          {
            id: 1,
            isim: 'Depo Oncelikleri',
            sebike: 'depo-oncelikleri',
            yetkiler: []
          }
        ]
      }
    ];

    const result = buildDocsRegistryValidationResult(sorumluluklar, []);

    expect(result.unknownBackendTasks).toEqual([]);
    expect(result.unmappedFrontendTasks).toEqual([]);
  });

  it('ignores arama tasks that intentionally do not have frontend routes', () => {
    const registrations = [
      buildRegistration('cari-bul', 'Cari Bul'),
      buildRegistration('fiyat-gor', 'Fiyat Gor')
    ];
    const sorumluluklar: SorumlulukGorevVeYetkiResponseModel[] = [
      {
        id: 1,
        isim: 'Arama Islemleri',
        sebike: 'arama-islemleri',
        gorevler: [
          {
            id: 1,
            isim: 'Fiyat Gor',
            sebike: 'fiyat-gor',
            yetkiler: []
          },
          {
            id: 2,
            isim: 'Cari Bul',
            sebike: 'cari-bul',
            yetkiler: []
          },
          {
            id: 3,
            isim: 'Urunler',
            sebike: 'urunler',
            yetkiler: []
          }
        ]
      }
    ];

    const result = buildDocsRegistryValidationResult(sorumluluklar, registrations);

    expect(result.unknownBackendTasks).toEqual(['arama-islemleri > urunler']);
    expect(result.unmappedFrontendTasks).toEqual([]);
  });

  it('accepts Axata synchronization tasks when backend uses the camel-case menu key', () => {
    const registrations = [
      buildRegistration(
        'axata-senkronizasyonu',
        'Axata Senkronizasyonu',
        'axata-sync',
        'AxataSenkronizasyonu'
      )
    ];
    const sorumluluklar: SorumlulukGorevVeYetkiResponseModel[] = [
      {
        id: 1,
        isim: 'Entegrasyon Islemleri',
        sebike: 'EntegrasyonIslemleri',
        gorevler: [
          {
            id: 1,
            isim: 'Axata Senkronizasyonu',
            sebike: 'AxataSenkronizasyonu',
            yetkiler: []
          }
        ]
      }
    ];

    const result = buildDocsRegistryValidationResult(sorumluluklar, registrations);

    expect(result.unknownBackendTasks).toEqual([]);
    expect(result.unmappedFrontendTasks).toEqual([]);
  });

  it('accepts POS accounting tasks when backend uses the camel-case menu key', () => {
    const registrations = [
      buildRegistration(
        'pos-muhasebe-aktarimi',
        'POS Muhasebe Aktarimi',
        'PosMuhasebeAktarimi'
      )
    ];
    const sorumluluklar: SorumlulukGorevVeYetkiResponseModel[] = [
      {
        id: 1,
        isim: 'Entegrasyon Islemleri',
        sebike: 'EntegrasyonIslemleri',
        gorevler: [
          {
            id: 2,
            isim: 'POS Muhasebe Aktarimi',
            sebike: 'PosMuhasebeAktarimi',
            yetkiler: []
          }
        ]
      }
    ];

    const result = buildDocsRegistryValidationResult(sorumluluklar, registrations);

    expect(result.unknownBackendTasks).toEqual([]);
    expect(result.unmappedFrontendTasks).toEqual([]);
  });
});
