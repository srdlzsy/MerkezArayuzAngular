import type { Sorumluluk } from '../../core/auth/models/auth.models';
import { buildDocsMenuForUser, getDocsTask, getDocsTaskContext, getDocsTaskPermissions, hasDocsTaskAccess } from './docs-menu.config';

function pagePermission(sebike: string, id = 1) {
  return { id, isim: 'Sayfa', sebike };
}

describe('docs-menu.config', () => {
  it('opens company order approval under the parent task without adding a duplicate menu item', () => {
    const permissions = [
      pagePermission('siparis-islemleri.verilen-firma-siparisleri.page'),
      { id: 2, isim: 'Listele', sebike: 'siparis-islemleri.verilen-firma-siparisleri.list' },
      { id: 3, isim: 'Guncelle', sebike: 'siparis-islemleri.verilen-firma-siparisleri.update' }
    ];
    const sorumluluklar: Sorumluluk[] = [{
      id: 1, isim: 'Siparis Islemleri', sebike: 'siparis-islemleri',
      gorevler: [{
        id: 11, isim: 'Verilen Firma Siparisleri', sebike: 'verilen-firma-siparisleri',
        yetkiler: permissions
      }]
    }];
    const taskId = 'verilen-firma-siparisleri-onay';

    expect(hasDocsTaskAccess(taskId, sorumluluklar)).toBeTrue();
    expect(getDocsTask(taskId, sorumluluklar)).toBe(sorumluluklar[0].gorevler[0]);
    expect(getDocsTaskPermissions(taskId, sorumluluklar)).toEqual(permissions);
    expect(buildDocsMenuForUser(sorumluluklar)[0].children.map((task) => task.id))
      .toEqual(['verilen-firma-siparisleri']);

    // Endpoint permissions alone must not open a page.
    sorumluluklar[0].gorevler[0].yetkiler = permissions.slice(1);
    expect(hasDocsTaskAccess(taskId, sorumluluklar)).toBeFalse();
    expect(buildDocsMenuForUser(sorumluluklar)).toEqual([]);

    sorumluluklar[0].gorevler[0].yetkiler = permissions.slice(0, 2);
    expect(hasDocsTaskAccess(taskId, sorumluluklar)).toBeFalse();
    expect(getDocsTaskPermissions(taskId, sorumluluklar).some((permission) =>
      permission.sebike?.endsWith('.update')
    )).toBeFalse();
    expect(hasDocsTaskAccess(taskId, [], permissions.map((permission) => permission.sebike)))
      .toBeFalse();
  });

  it('builds the menu directly from the current user permission tree order', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Siparis Islemleri',
        sebike: 'SiparisIslemleri',
        gorevler: [
          {
            id: 11,
            isim: 'Verilen Firma Siparisleri',
            sebike: 'VerilenFirmaSiparisleri',
            yetkiler: [pagePermission('siparis-islemleri.verilen-firma-siparisleri.page')]
          }
        ]
      },
      {
        id: 2,
        isim: 'Kullanici Islemleri',
        sebike: 'KullaniciIslemleri',
        gorevler: [
          {
            id: 21,
            isim: 'Kullanicilar',
            sebike: 'Kullanicilar',
            yetkiler: [pagePermission('kullanici-islemleri.kullanicilar.manage')]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);
    const sectionIds = menu.map((section) => section.id);
    const orderSection = menu.find((section) => section.id === 'siparis-islemleri');
    const userSection = menu.find((section) => section.id === 'kullanici-islemleri');

    expect(sectionIds).toEqual(['siparis-islemleri', 'kullanici-islemleri']);
    expect(orderSection?.label).toBe('Siparis Islemleri');
    expect(orderSection?.children.map((item) => item.id)).toEqual(['verilen-firma-siparisleri']);
    expect(userSection?.children.map((item) => item.id)).toEqual(['kullanicilar']);
  });

  it('matches Turkish characters in incoming task names to menu ids', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Sipari\u015f \u0130\u015flemleri',
        sebike: 'SiparisIslemleri',
        gorevler: [
          {
            id: 11,
            isim: 'Verilen Firma Sipari\u015fleri',
            sebike: 'VerilenFirmaSiparisleri',
            yetkiler: [pagePermission('siparis-islemleri.verilen-firma-siparisleri.page')]
          }
        ]
      }
    ];

    expect(hasDocsTaskAccess('verilen-firma-siparisleri', sorumluluklar)).toBeTrue();
    expect(hasDocsTaskAccess('alinan-firma-siparisleri', sorumluluklar)).toBeFalse();
  });

  it('builds stable section ids from Turkish responsibility names and sebike values', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Sipariş İşlemleri',
        sebike: 'SiparisIslemleri',
        gorevler: [
          {
            id: 11,
            isim: 'Verilen Siparişler',
            sebike: 'VerilenSiparisler',
            yetkiler: [pagePermission('siparis-islemleri.verilen-firma-siparisleri.page')]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(menu.map((section) => section.id)).toEqual(['siparis-islemleri']);
  });

  it('requires ManavMalKabulVeEtiket page permission before showing the menu task', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Kasa Islemleri',
        sebike: 'KasaIslemleri',
        gorevler: [
          {
            id: 11,
            isim: 'Manav Mal Kabul ve Etiket',
            sebike: 'ManavMalKabulVeEtiket',
            yetkiler: [
              {
                id: 1,
                isim: 'Listele',
                sebike: 'kasa-islemleri.manav-mal-kabul-etiket.list'
              }
            ]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('manav-mal-kabul-etiket', sorumluluklar)).toBeFalse();
    expect(hasDocsTaskAccess('etiket-belgeleri', sorumluluklar)).toBeFalse();
    expect(menu).toEqual([]);
  });

  it('routes ManavMalKabulVeEtiket backend key to the dedicated task', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Kasa Islemleri',
        sebike: 'KasaIslemleri',
        gorevler: [
          {
            id: 11,
            isim: 'Manav Mal Kabul ve Etiket',
            sebike: 'ManavMalKabulVeEtiket',
            yetkiler: [pagePermission('kasa-islemleri.manav-mal-kabul-etiket.page')]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('manav-mal-kabul-etiket', sorumluluklar)).toBeTrue();
    expect(hasDocsTaskAccess('etiket-belgeleri', sorumluluklar)).toBeFalse();
    expect(menu[0]?.children.map((item) => item.id)).toEqual(['manav-mal-kabul-etiket']);
  });

  it('shows authorization files when backend returns an alias key', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Operasyon Islemleri',
        sebike: 'Operations',
        gorevler: [
          {
            id: 1,
            isim: 'Authorization Files',
            sebike: 'AuthorizationFiles',
            yetkiler: [pagePermission('operasyon-islemleri.operations.page')]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('authorization-files', sorumluluklar)).toBeTrue();
    expect(menu[0]?.children.map((item) => item.id)).toEqual(['authorization-files']);
  });

  it('routes GreenGrocer operations to the dedicated operation panel', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'GreenGrocer',
        sebike: 'green-grocer',
        gorevler: [
          {
            id: 1,
            isim: 'Operations',
            sebike: 'operations',
            yetkiler: [pagePermission('green-grocer.operations.page')]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('green-grocer-operations', sorumluluklar)).toBeTrue();
    expect(hasDocsTaskAccess('authorization-files', sorumluluklar)).toBeFalse();
    expect(menu[0]?.children.map((item) => item.id)).toEqual(['green-grocer-operations']);
  });

  it('requires GreenGrocer operations page permission before showing the operation panel', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'GreenGrocer',
        sebike: 'green-grocer',
        gorevler: [
          {
            id: 1,
            isim: 'Operations',
            sebike: 'operations',
            yetkiler: [
              {
                id: 1,
                isim: 'Listele',
                sebike: 'green-grocer.operations.list'
              }
            ]
          }
        ]
      }
    ];

    expect(hasDocsTaskAccess('green-grocer-operations', sorumluluklar)).toBeFalse();
    expect(buildDocsMenuForUser(sorumluluklar)).toEqual([]);
  });

  it('matches Axata synchronization task ids from backend menu codes and aliases', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Entegrasyon Islemleri',
        sebike: 'EntegrasyonIslemleri',
        gorevler: [
          {
            id: 1,
            isim: 'Axata Senkronizasyonu',
            sebike: 'AxataSenkronizasyonu',
            yetkiler: [pagePermission('entegrasyon-islemleri.axata-senkronizasyonu.page')]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('axata-senkronizasyonu', sorumluluklar)).toBeTrue();
    expect(menu[0]?.children.map((item) => item.id)).toEqual(['axata-senkronizasyonu']);
  });

  it('keeps product distribution task visible when the backend menu sends it', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Operasyon Islemleri',
        sebike: 'OperasyonIslemleri',
        gorevler: [
          {
            id: 2,
            isim: 'Urun Dagilimlari',
            sebike: 'UrunDagilimlari',
            yetkiler: [pagePermission('operasyon-islemleri.urun-dagilimlari.page')]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('urun-dagilimlari', sorumluluklar)).toBeTrue();
    expect(menu[0]?.children.map((item) => item.id)).toEqual(['urun-dagilimlari']);
  });

  it('matches POS accounting task ids from backend menu codes and aliases', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Entegrasyon Islemleri',
        sebike: 'EntegrasyonIslemleri',
        gorevler: [
          {
            id: 2,
            isim: 'POS Muhasebe Aktarimi',
            sebike: 'PosMuhasebeAktarimi',
            yetkiler: [pagePermission('entegrasyon-islemleri.pos-muhasebe-aktarimi.page')]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('pos-muhasebe-aktarimi', sorumluluklar)).toBeTrue();
    expect(menu[0]?.children.map((item) => item.id)).toEqual(['pos-muhasebe-aktarimi']);
  });

  it('does not grant task access from responsibility name alone when gorev is missing', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Operasyon Islemleri',
        sebike: 'Operations',
        gorevler: []
      }
    ];

    expect(hasDocsTaskAccess('authorization-files', sorumluluklar)).toBeFalse();
  });

  it('drops backend tasks that do not have a frontend route registration', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Deneme Islemleri',
        sebike: 'DenemeIslemleri',
        gorevler: [
          {
            id: 1,
            isim: 'Yeni Gorev',
            sebike: 'YeniGorev',
            yetkiler: []
          }
        ]
      }
    ];

    expect(buildDocsMenuForUser(sorumluluklar)).toEqual([]);
  });

  it('returns backend permissions for the matched task', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Insan Kaynaklari',
        sebike: 'InsanKaynaklari',
        gorevler: [
          {
            id: 1,
            isim: 'insan kaynaklari',
            sebike: 'insan kaynaklari',
            yetkiler: [
              { id: 17, isim: 'Listeleme', sebike: 'liste' },
              { id: 18, isim: 'Detay', sebike: 'ayrinti' },
              { id: 19, isim: 'Ekleme', sebike: 'ekle' },
              { id: 20, isim: 'Guncelleme', sebike: 'guncelle' }
            ]
          }
        ]
      }
    ];

    const permissions = getDocsTaskPermissions('insan-kaynaklari', sorumluluklar, [
      {
        id: 'insan-kaynaklari',
        label: 'Insan Kaynaklari',
        summary: 'Test task',
        route: '/docs/api/insan-kaynaklari',
        pageId: 'insan-kaynaklari',
        requiredPermissionKeys: [],
        accessKeys: ['insan-kaynaklari']
      }
    ]);

    expect(permissions.map((permission) => permission.sebike)).toEqual([
      'liste',
      'ayrinti',
      'ekle',
      'guncelle'
    ]);
  });

  it('returns the matched backend task and responsibility context', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Insan Kaynaklari',
        sebike: 'InsanKaynaklari',
        gorevler: [
          {
            id: 13,
            isim: 'Firma Mal Kabulleri',
            sebike: 'FirmaMalKabulleri',
            yetkiler: [
              { id: 13, isim: 'Listeleme', sebike: 'liste' },
              { id: 14, isim: 'Detay', sebike: 'ayrinti' }
            ]
          }
        ]
      }
    ];

    const task = getDocsTask('firma-mal-kabulleri', sorumluluklar);
    const taskContext = getDocsTaskContext('firma-mal-kabulleri', sorumluluklar);

    expect(task).toEqual(
      jasmine.objectContaining({
        id: 13,
        isim: 'Firma Mal Kabulleri',
        sebike: 'FirmaMalKabulleri'
      })
    );
    expect(taskContext?.sorumluluk.sebike).toBe('InsanKaynaklari');
    expect(taskContext?.gorev.id).toBe(13);
  });

  it('matches backend kebab-case menu codes to existing task routes', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Siparis Islemleri',
        sebike: 'siparis-islemleri',
        gorevler: [
          {
            id: 11,
            isim: 'Verilen Firma Siparisleri',
            sebike: 'verilen-firma-siparisleri',
            yetkiler: [pagePermission('siparis-islemleri.verilen-firma-siparisleri.page')]
          }
        ]
      },
      {
        id: 2,
        isim: 'Mal Kabul Islemleri',
        sebike: 'mal-kabul-islemleri',
        gorevler: [
          {
            id: 21,
            isim: 'Firma Mal Kabulleri',
            sebike: 'firma-mal-kabulleri',
            yetkiler: [pagePermission('mal-kabul-islemleri.firma-mal-kabulleri.page')]
          },
          {
            id: 22,
            isim: 'Mal Kabul Farklari',
            sebike: 'mal-kabul-farklari',
            yetkiler: [pagePermission('mal-kabul-islemleri.mal-kabul-farklari.page')]
          }
        ]
      },
      {
        id: 3,
        isim: 'Sevk Islemleri',
        sebike: 'sevk-islemleri',
        gorevler: [
          {
            id: 31,
            isim: 'Giden Firma Sevkleri',
            sebike: 'giden-firma-sevkleri',
            yetkiler: [pagePermission('sevk-islemleri.giden-firma-sevkleri.page')]
          }
        ]
      },
      {
        id: 4,
        isim: 'Stok Islemleri',
        sebike: 'stok-islemleri',
        gorevler: [
          {
            id: 41,
            isim: 'Masraf Fisleri',
            sebike: 'masraf-fisleri',
            yetkiler: [pagePermission('stok-islemleri.masraf-fisleri.page')]
          },
          {
            id: 42,
            isim: 'Virmanlar',
            sebike: 'virmanlar',
            yetkiler: [pagePermission('stok-islemleri.virmanlar.page')]
          }
        ]
      },
      {
        id: 5,
        isim: 'Kullanici Islemleri',
        sebike: 'kullanici-islemleri',
        gorevler: [
          {
            id: 51,
            isim: 'Kullanicilar',
            sebike: 'kullanicilar',
            yetkiler: [pagePermission('kullanici-islemleri.kullanicilar.manage')]
          }
        ]
      }
    ];

    expect(hasDocsTaskAccess('verilen-firma-siparisleri', sorumluluklar)).toBeTrue();
    expect(hasDocsTaskAccess('firma-mal-kabulleri', sorumluluklar)).toBeTrue();
    expect(hasDocsTaskAccess('mal-kabul-farklari', sorumluluklar)).toBeTrue();
    expect(hasDocsTaskAccess('giden-firma-sevkleri', sorumluluklar)).toBeTrue();
    expect(hasDocsTaskAccess('masraf-fisleri', sorumluluklar)).toBeTrue();
    expect(hasDocsTaskAccess('virmanlar', sorumluluklar)).toBeTrue();
    expect(hasDocsTaskAccess('kullanicilar', sorumluluklar)).toBeTrue();
  });

  it('keeps banknote track task visible when the backend menu sends it', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Kasa Islemleri',
        sebike: 'kasa-islemleri',
        gorevler: [
          {
            id: 11,
            isim: 'Banknot Takipleri',
            sebike: 'banknot-takipleri',
            yetkiler: [pagePermission('kasa-islemleri.banknot-takipleri.page')]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('banknot-takipleri', sorumluluklar)).toBeTrue();
    expect(menu.map((section) => section.children.map((item) => item.id))).toEqual([
      ['banknot-takipleri']
    ]);
  });

  it('keeps kunye label print task visible when the backend menu sends it', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Kasa Islemleri',
        sebike: 'kasa-islemleri',
        gorevler: [
          {
            id: 12,
            isim: 'Kunye Etiket Yazdirma',
            sebike: 'kunye-etiket-yazdirma',
            yetkiler: [pagePermission('kasa-islemleri.kunye-etiket-yazdirma.page')]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('kunye-etiket-yazdirma', sorumluluklar)).toBeTrue();
    expect(menu.map((section) => section.children.map((item) => item.id))).toEqual([
      ['kunye-etiket-yazdirma']
    ]);
  });

  it('keeps manav kunye label print task visible when the backend menu sends it', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Kasa Islemleri',
        sebike: 'kasa-islemleri',
        gorevler: [
          {
            id: 13,
            isim: 'Manav Kunye Etiket Yazdirma',
            sebike: 'ManavKunyeEtiketYazdirma',
            yetkiler: [
              {
                id: 1,
                isim: 'Sayfa',
                sebike: 'kasa-islemleri.manav-kunye-etiket-yazdirma.page'
              },
              {
                id: 2,
                isim: 'Listele',
                sebike: 'kasa-islemleri.manav-kunye-etiket-yazdirma.list'
              }
            ]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('manav-kunye-etiket-yazdirma', sorumluluklar)).toBeTrue();
    expect(menu.map((section) => section.children.map((item) => item.id))).toEqual([
      ['manav-kunye-etiket-yazdirma']
    ]);
  });

  it('keeps cash movement transfer task visible when the backend menu sends it', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Kasa Islemleri',
        sebike: 'kasa-islemleri',
        gorevler: [
          {
            id: 13,
            isim: 'Kasa Hareket Aktarimi',
            sebike: 'kasa-hareket-aktarimi',
            yetkiler: [pagePermission('kasa-islemleri.kasa-hareket-aktarimi.page')]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('kasa-hareket-aktarimi', sorumluluklar)).toBeTrue();
    expect(menu.map((section) => section.children.map((item) => item.id))).toEqual([
      ['kasa-hareket-aktarimi']
    ]);
  });

  it('keeps cash summary entry task visible when the backend menu sends it', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Kasa Islemleri',
        sebike: 'kasa-islemleri',
        gorevler: [
          {
            id: 14,
            isim: 'Icmal Kaydi Girisi',
            sebike: 'IcmalKaydiGirisi',
            yetkiler: [
              pagePermission('kasa-islemleri.icmal-kaydi-girisi.page'),
              {
                id: 2,
                isim: 'Ekle',
                sebike: 'kasa-islemleri.icmal-kaydi-girisi.create'
              }
            ]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('icmal-kaydi-girisi', sorumluluklar)).toBeTrue();
    expect(menu.map((section) => section.children.map((item) => item.id))).toEqual([
      ['icmal-kaydi-girisi']
    ]);
  });

  it('keeps complaint suggestion management task visible when the backend menu sends it', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Ortak Islemler',
        sebike: 'OrtakIslemler',
        gorevler: [
          {
            id: 14,
            isim: 'Sikayet Oneri',
            sebike: 'SikayetOneri',
            yetkiler: [
              {
                id: 1,
                isim: 'Sayfa',
                sebike: 'ortak-islemler.sikayet-oneri.page'
              },
              {
                id: 2,
                isim: 'Listele',
                sebike: 'ortak-islemler.sikayet-oneri.list'
              }
            ]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('sikayet-oneri', sorumluluklar)).toBeTrue();
    expect(menu.map((section) => section.children.map((item) => item.id))).toEqual([
      ['sikayet-oneri']
    ]);
  });

  it('keeps stock reports task visible when the backend menu sends it', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Rapor Islemleri',
        sebike: 'RaporIslemleri',
        gorevler: [
          {
            id: 15,
            isim: 'Stok Raporlari',
            sebike: 'StokRaporlari',
            yetkiler: [
              pagePermission('rapor-islemleri.stok-raporlari.page'),
              {
                id: 2,
                isim: 'Listele',
                sebike: 'rapor-islemleri.stok-raporlari.list'
              }
            ]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('stok-raporlari', sorumluluklar)).toBeTrue();
    expect(menu.map((section) => section.children.map((item) => item.id))).toEqual([
      ['stok-raporlari']
    ]);
  });

  it('keeps promotion reports task visible when the backend menu sends it', () => {
    const sorumluluklar: Sorumluluk[] = [
      {
        id: 1,
        isim: 'Rapor Islemleri',
        sebike: 'rapor-islemleri',
        gorevler: [
          {
            id: 16,
            isim: 'Promosyon Raporlari',
            sebike: 'promosyon-raporlari',
            yetkiler: [
              pagePermission('rapor-islemleri.promosyon-raporlari.page'),
              {
                id: 2,
                isim: 'Listele',
                sebike: 'rapor-islemleri.promosyon-raporlari.list'
              }
            ]
          }
        ]
      }
    ];

    const menu = buildDocsMenuForUser(sorumluluklar);

    expect(hasDocsTaskAccess('promosyon-raporlari', sorumluluklar)).toBeTrue();
    expect(menu.map((section) => section.children.map((item) => item.id))).toEqual([
      ['promosyon-raporlari']
    ]);
  });
});
