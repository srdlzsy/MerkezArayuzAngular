import type { DocsTaskSource } from './docs-task-source.helpers';
import { singleRouteTask } from './docs-task-source.helpers';

export const SHIPMENT_TASK_SOURCE = {
  'giden-firma-sevkleri': singleRouteTask(
    {
      id: 'giden-firma-sevkleri',
      title: 'Giden Firma Sevkleri',
      subtitle: 'Giden firma sevkleri icin liste, detay ve olusturma akisi.',
      baseRouteOrFile: '/api/sevk-islemleri/firma-sevkleri/giden',
      highlights: [
        'Sevk',
        'Liste',
        'Detay',
        'Create requestinde guvenli retry icin clientRequestId uretilir',
        'Belirsiz sonuc once offline-sync durum endpointinden kontrol edilir; yalniz RetrySameRequest karari ayni clientRequestId ile tek guvenli POST hakki verir',
        'E-irsaliye gonderim ve PDF alias route ailesi aktif',
        'Firma e-irsaliye alici aliasini backend VKN/TCKN ile Uyumsofttan cozer; UI alias secmez ve request bodyye Mikro aliasi yazmaz',
        'E-irsaliye gonderiminde 409 Conflict donerse liste yenilenir ve eski dialogdan tekrar gonderim engellenir',
        'Bu JWTli ekran normal /api/sevk-islemleri routeunu kullanir; anonim /api/legacy/e-irsaliye koprusu yalniz eski arayuz icindir'
      ],
      listTitle: 'Controller',
      items: [
        {
          name: 'ToptanCikisIrsaliyeleriController',
          description: 'Toptan cikis irsaliyeleri.'
        }
      ],
      codeSample: `{
  "clientRequestId": "5b0b7e62-3514-43b6-a776-220853ef2c3f",
  "customerCode": "120.01.001",
  "movementDate": "2026-04-17",
  "documentDate": "2026-04-17",
  "documentNo": "",
  "description": "Giden firma sevki",
  "lines": [
    {
      "stockCode": "015792",
      "quantity": 10,
      "unitPointer": 1
    }
  ]
}`
    },
    () =>
      import(
        '../tasks/shipment/giden-firma-sevkleri/list/giden-firma-sevkleri-list.component'
      ).then((m) => m.GidenFirmaSevkleriListComponent),
    { accessKeyAliases: ['toptan-cikis-irsaliyeleri'] }
  ),
  'gelen-firma-sevkleri': singleRouteTask(
    {
      id: 'gelen-firma-sevkleri',
      title: 'Gelen Firma Sevkleri',
      subtitle: 'Gelen firma sevkleri icin liste ve detay akisi.',
      baseRouteOrFile: '/api/sevk-islemleri/firma-sevkleri/gelen',
      highlights: ['Sevk', 'Liste', 'Detay'],
      listTitle: 'Controller',
      items: [
        {
          name: 'ToptanCikisFaturalariController',
          description: 'Toptan cikis faturalari.'
        }
      ]
    },
    () =>
      import(
        '../tasks/shipment/gelen-firma-sevkleri/list/gelen-firma-sevkleri-list.component'
      ).then((m) => m.GelenFirmaSevkleriListComponent),
    { accessKeyAliases: ['toptan-cikis-faturalari'] }
  ),
  'gelen-depolar-arasi-sevkler': singleRouteTask(
    {
      id: 'gelen-depolar-arasi-sevkler',
      title: 'Gelen Depolar Arasi Sevkler',
      subtitle: 'Hedef depo perspektifinden depolar arasi gelen sevk liste ve detay akisi.',
      baseRouteOrFile: '/api/sevk-islemleri/depolar-arasi-sevkler/gelen',
      highlights: [
        'Dagitim',
        'Sevk',
        'Depo operasyonu',
        'Create requestinde guvenli retry icin clientRequestId uretilir',
        'Belirsiz sonuc once offline-sync durum endpointinden kontrol edilir; yalniz RetrySameRequest karari ayni clientRequestId ile tek guvenli POST hakki verir'
      ],
      listTitle: 'Controller',
      items: [
        {
          name: 'DepoDagitimSevkFisleriController',
          description: 'Depo dagitim sevk fisleri.'
        }
      ]
    },
    () =>
      import(
        '../tasks/shipment/depo-dagitim-sevk-fisleri/list/depo-dagitim-sevk-fisleri-list.component'
      ).then((m) => m.DepoDagitimSevkFisleriListComponent),
    { accessKeyAliases: ['depo-dagitim-sevk-fisleri'] }
  ),
  'giden-depolar-arasi-sevkler': singleRouteTask(
    {
      id: 'giden-depolar-arasi-sevkler',
      title: 'Giden Depolar Arasi Sevkler',
      subtitle: 'Kaynak depo perspektifinden depolar arasi giden sevk liste, detay ve olusturma akisi.',
      baseRouteOrFile: '/api/sevk-islemleri/depolar-arasi-sevkler/giden',
      highlights: [
        'Nakliye',
        'Depolar arasi',
        'Sevk',
        'Yazma yolu MikroWriteRouting:InterWarehouseShipment ile Database veya MikroApi olur',
        'Create requestinde guvenli retry icin clientRequestId uretilir',
        'Belirsiz sonuc once offline-sync durum endpointinden kontrol edilir; yalniz RetrySameRequest karari ayni clientRequestId ile tek guvenli POST hakki verir',
        'MIKRO_WRITE_QUEUE_BUSY durumunda Mikro yazimi baslamamistir; form korunur ve kisa bir beklemeden sonra ayni payload ile ayni clientRequestId yeniden gonderilir',
        'Timeout/belirsiz sonuc sonrasi ayni sevki yeni clientRequestId ile gondermek ikinci evrak olusturabilir',
        'Sonuclanmamis create istegi kullanici, istemci, kaynak depo ve islem bazinda yerelde korunur; ekran yeniden acildiginda ayni payload ve clientRequestId ile guvenli recovery yapilir',
        'warehouseOrderLineGuid yoksa backend ayara gore otomatik depo siparisi baglayabilir',
        'Manav depo 56 akisi varsayilan olarak siparis satir GUID baglantisi gondermez',
        'Giden sevk guncelleme sadece e-irsaliye gonderilmemis ve karsi depo kabul etmemis evraklarda calisir',
        'Guncelleme update/add/delete satir aksiyonlariyla calisir; update/delete movementGuid, add stockCode kullanir',
        'Canonical ve giden alias route uzerinden e-irsaliye PDF alinabilir',
        'Depolar arasi e-irsaliyede hedef cari olmadigi icin firma alici alias cozumleme adimi calismaz',
        'E-irsaliye gonderiminde 409 Conflict donerse liste yenilenir ve eski dialogdan tekrar gonderim engellenir',
        'Bu JWTli ekran normal /api/sevk-islemleri routeunu kullanir; anonim /api/legacy/e-irsaliye koprusu yalniz eski arayuz icindir'
      ],
      listTitle: 'Controller',
      items: [
        {
          name: 'DepolarArasiNakliyeSevkFisleriController',
          description: 'Depolar arasi nakliye sevk fisleri.',
          endpoints: [
            {
              method: 'PUT',
              path: '/api/sevk-islemleri/depolar-arasi-sevkler/giden/{seri}/{sira}?warehouseNo=110',
              description: 'Giden depo sevkini update/add/delete satir aksiyonlariyla gunceller'
            }
          ]
        }
      ],
      codeSample: `{
  "clientRequestId": "2e8f99f1-8ad5-4dfb-a375-82b93f9aa101",
  "targetWarehouseNo": 50,
  "transitWarehouseNo": 60,
  "movementDate": "2026-04-17",
  "documentDate": "2026-04-17",
  "documentNo": "",
  "description": "Depolar arasi sevk",
  "lines": [
    {
      "stockCode": "015792",
      "quantity": 10,
      "unitPointer": 1
    }
  ]
}`
    },
    () =>
      import(
        '../tasks/shipment/depolar-arasi-nakliye-sevk-fisleri/list/depolar-arasi-nakliye-sevk-fisleri-list.component'
      ).then((m) => m.DepolarArasiNakliyeSevkFisleriListComponent),
    { accessKeyAliases: ['depolar-arasi-nakliye-sevk-fisleri'] }
  )
} as const satisfies Record<string, DocsTaskSource>;
