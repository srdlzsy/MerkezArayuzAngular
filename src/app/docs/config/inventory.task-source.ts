import type { DocsTaskSource } from './docs-task-source.helpers';
import { singleRouteTask } from './docs-task-source.helpers';

export const INVENTORY_TASK_SOURCE = {
  'et-parcalama': singleRouteTask(
    {
      id: 'et-parcalama',
      title: 'Et Parcalama',
      subtitle: 'Karkas et parcalama (tek virman fisi + NRV maliyet dagitimi), sablonlar ve merkez randiman raporu.',
      baseRouteOrFile: '/api/stok-islemleri/et-parcalama',
      highlights: [
        'Tek Mikro Stok Virman Fisi (evraktip=6, proje=ET-PARCALAMA) ile karkas cikis ve parca girisi yapar',
        'Karkas maliyetini cikti parcalarina guncel satis degeri oraniyla (NRV) kurusuna kadar dagitir',
        'Kesim kaybi (fire) ve ana et / yan urun randimanini sube ve karkas bazinda izler',
        'AuthDb uzerinde ek tablo acmadan mevcut ayar deposu ve Mikro verisiyle calisir',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'EtParcalamaController',
          description: 'Et parcalama sablonlari, NRV maliyet onizleme, virman kaydi ve randiman raporu.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/stok-islemleri/et-parcalama/sablonlar',
              description: 'Karkas parcalama sablonlarini getirir',
            },
            {
              method: 'POST',
              path: '/api/stok-islemleri/et-parcalama/onizleme',
              description: 'NRV maliyet dagitimi ve randiman onizlemesi hesaplar',
            },
            {
              method: 'POST',
              path: '/api/stok-islemleri/et-parcalama',
              description: 'Mikro tek virman fisi ile et parcalama kaydeder',
            },
            {
              method: 'GET',
              path: '/api/stok-islemleri/et-parcalama',
              description: 'Tarih ve depo bazli parcalama gecmisi ve randiman raporu',
            },
          ],
        },
      ],
      codeSample: `{
  "warehouseNo": 116,
  "sourceStockCode": "078750",
  "sourceQuantityKg": 100,
  "outputLines": [
    { "outputStockCode": "016955", "quantityKg": 5 },
    { "outputStockCode": "015614", "quantityKg": 25 },
    { "outputStockCode": "015734", "quantityKg": 45 }
  ]
}`,
    },
    () =>
      import('../tasks/inventory/et-parcalama/et-parcalama.component').then(
        (m) => m.EtParcalamaComponent,
      ),
    { accessKeyAliases: ['stok-islemleri.et-parcalama', 'EtParcalama'] },
  ),
  'skt-raf-kontrolu': singleRouteTask(
    {
      id: 'skt-raf-kontrolu',
      title: 'SKT Raf Kontrolu',
      subtitle: 'Magaza raflarindaki son kullanma tarihlerini ve alinan aksiyonlari takip eder.',
      baseRouteOrFile: '/api/stok-islemleri/skt-raf-kontrolu',
      highlights: [
        'Mikro stok hareketlerine, sayima ve PARTILOT tablolarina yazmaz',
        'Son raf gozlemleri AuthDB uzerinde tarihce olarak saklanir',
        'ADET urunlerde kusurat engellenir; ondalikli urunlerde miktar serbesttir',
        'Ayni urunun birden fazla SKT tarihi tek kontrolde kaydedilebilir',
        'Indirim, tedarikci iadesi, raftan kaldirma ve zayiat aksiyonlari izlenir',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'SktRafKontroluController',
          description: 'SKT gozlemlerini listeler, kaydeder ve aksiyon gecmisini tutar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/stok-islemleri/skt-raf-kontrolu',
              description: 'Son raf kontrollerini listeler',
            },
            {
              method: 'GET',
              path: '/api/stok-islemleri/skt-raf-kontrolu/oneriler',
              description: 'Mikro SKT urun onerilerini getirir',
            },
            {
              method: 'POST',
              path: '/api/stok-islemleri/skt-raf-kontrolu',
              description: 'Yeni raf kontrolu kaydeder',
              payload: 'ExpiryShelfCreateHttpRequest',
            },
            {
              method: 'POST',
              path: '/api/stok-islemleri/skt-raf-kontrolu/{id}/aksiyonlar',
              description: 'Kontrole aksiyon ekler',
              payload: 'ExpiryShelfActionHttpRequest',
            },
          ],
        },
      ],
      codeSample: `{
  "clientRequestId": "8f8ce44d-6f93-4c79-92a0-7d7d936970fd",
  "warehouseNo": 116,
  "stockCode": "012345",
  "barcode": "8690000000001",
  "batches": [
    { "expiryDate": "2026-12-20", "quantity": 8 },
    { "expiryDate": "2027-01-05", "quantity": 12 }
  ]
}`,
    },
    () =>
      import('../tasks/inventory/skt-raf-kontrolu/skt-raf-kontrolu.component').then(
        (m) => m.SktRafKontroluComponent,
      ),
    { accessKeyAliases: ['stok-islemleri.skt-raf-kontrolu', 'SktRafKontrolu'] },
  ),
  'stok-anomali-merkezi': singleRouteTask(
    {
      id: 'stok-anomali-merkezi',
      title: 'Stok Anomali Merkezi',
      subtitle:
        'Mikro stok hareketlerini tarayip supheli stok, belge ve transfer durumlarini izler.',
      baseRouteOrFile: '/api/stok-islemleri/stok-anomali-merkezi',
      highlights: [
        'Mikro verisine yazma yapmaz; anomalileri Auth veritabaninda takip eder',
        'all-warehouses yoksa kapsam ana kullanici deposudur; relatedWarehouseNo sadece bilgi alanidir',
        'stok-islemleri.stok-anomali-merkezi.all-warehouses yetkisi tum ana depo kapsamini acar',
        'Negatif stok, duplicate belge, kabul farki, yuksek miktar, hareketsiz stok ve bekleyen transferleri yakalar',
        'Anomaliler satin almaci kodu/adi ve atanmis/atanmamis filtresiyle izlenebilir',
        'Satir detayinda evidence/events gorulur ve durum Acknowledged, Resolved veya Ignored yapilir',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'StockAnomalyCenterController',
          description:
            'Stok anomalilerini listeler, tarar, detay ve durum guncelleme akisini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/stok-islemleri/stok-anomali-merkezi?status=Open&take=100',
              description: 'Anomali listesini getirir',
            },
            {
              method: 'GET',
              path: '/api/stok-islemleri/stok-anomali-merkezi/satin-almacilar?warehouseNo=110&status=Open',
              description: 'Anomalilerdeki satin almacilari ve anomali sayilarini getirir',
            },
            {
              method: 'GET',
              path: '/api/stok-islemleri/stok-anomali-merkezi/{id}',
              description: 'Anomali detayini ve olay gecmisini getirir',
            },
            {
              method: 'POST',
              path: '/api/stok-islemleri/stok-anomali-merkezi/tara',
              description: 'Mikro verisini tarar ve anomali kayitlarini acar veya gunceller',
              payload: 'StockAnomalyScanHttpRequest',
            },
            {
              method: 'POST',
              path: '/api/stok-islemleri/stok-anomali-merkezi/{id}/durum',
              description: 'Anomali durumunu gunceller',
              payload: 'StockAnomalyStatusUpdateHttpRequest',
            },
          ],
        },
      ],
      codeSample: `{
  "warehouseNo": 110,
  "startDate": "2026-07-01",
  "endDate": "2026-07-02",
  "dormantDays": 90,
  "pendingTransferHours": 24,
  "highQuantityLookbackDays": 30,
  "highQuantityMultiplier": 3,
  "highQuantityMinimum": 100,
  "takePerRule": 250
}`,
    },
    () =>
      import('../tasks/inventory/stok-anomali-merkezi/list/stok-anomali-merkezi-list.component').then(
        (m) => m.StokAnomaliMerkeziListComponent,
      ),
    {
      accessKeyAliases: [
        'stok-islemleri.stok-anomali-merkezi',
        'StokAnomaliMerkezi',
        'StockAnomalyCenter',
      ],
    },
  ),
  'masraf-fisleri': singleRouteTask(
    {
      id: 'masraf-fisleri',
      title: 'Masraf Fisleri',
      subtitle: 'Masraf fisleri icin liste, detay ve olusturma akisi.',
      baseRouteOrFile: '/api/stok-islemleri/masraf-fisleri',
      highlights: [
        'warehouseNo body icinden all-warehouses yetkisi yoksa alinmaz; backend kullanici deposunu kullanir',
        'Create requestinde guvenli retry icin clientRequestId uretilir',
        'Retry izi backendde FR prefixli trace olarak stok hareketine tasinir',
        'sth_isemri_gider_kodu backend tarafinda sabit 0032 yazilir',
        'creator ve acceptor hareket grup kodlarina yazilir',
        'documentSerie backend tarafinda F{loginKullaniciDepoNo} olarak uretilir',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'SarfDepoCikisFisleriController',
          description: 'Masraf fisleri icin liste, detay ve create endpointlerini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/stok-islemleri/masraf-fisleri?WarehouseNo=110&StartDate=2026-04-01&EndDate=2026-04-30',
              description: 'Masraf fislerini listeler',
            },
            {
              method: 'GET',
              path: '/api/stok-islemleri/masraf-fisleri/{seri}/{sira}?warehouseNo=110',
              description: 'Masraf fisi detayini getirir',
            },
            {
              method: 'POST',
              path: '/api/stok-islemleri/masraf-fisleri',
              description: 'Yeni masraf fisi olusturur',
              payload: 'CreateStockReceiptHttpRequest',
            },
          ],
        },
      ],
      codeSample: `{
  "clientRequestId": "bc00ec38-5fbb-4669-87d5-7480f88e1987",
  "creator": "VARDIYA-2",
  "acceptor": "SEF-02",
  "movementDate": "2026-04-21",
  "documentDate": "2026-04-21",
  "documentNo": "",
  "description": "Ic tuketim masrafi",
  "lines": [
    {
      "stockCode": "018888",
      "quantity": 5,
      "unitPointer": 1,
      "description": "",
      "partyCode": "",
      "lotNo": 0,
      "projectCode": ""
    }
  ]
}`,
    },
    () =>
      import('../tasks/inventory/sarf-depo-cikis-fisleri/list/sarf-depo-cikis-fisleri-list.component').then(
        (m) => m.SarfDepoCikisFisleriListComponent,
      ),
    { accessKeyAliases: ['sarf-depo-cikis-fisleri'] },
  ),
  'zayiat-fisleri': singleRouteTask(
    {
      id: 'zayiat-fisleri',
      title: 'Zayiat Fisleri',
      subtitle: 'Zayiat fisleri icin liste, detay ve olusturma akisi.',
      baseRouteOrFile: '/api/stok-islemleri/zayiat-fisleri',
      highlights: [
        'warehouseNo body icinden all-warehouses yetkisi yoksa alinmaz; backend kullanici deposunu kullanir',
        'Create requestinde guvenli retry icin clientRequestId uretilir',
        'Retry izi backendde FR prefixli trace olarak stok hareketine tasinir',
        'backend STOK_HAREKETLERI icin sth_cins = 4 olarak kayit yazar',
        'creator ve acceptor hareket grup kodlarina yazilir',
        'documentSerie backend tarafinda F{loginKullaniciDepoNo} olarak uretilir',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'FireDepoCikisFisleriController',
          description: 'Zayiat fisleri icin liste, detay ve create endpointlerini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/stok-islemleri/zayiat-fisleri?WarehouseNo=110&StartDate=2026-04-01&EndDate=2026-04-30',
              description: 'Zayiat fislerini listeler',
            },
            {
              method: 'GET',
              path: '/api/stok-islemleri/zayiat-fisleri/{seri}/{sira}?warehouseNo=110',
              description: 'Zayiat fisi detayini getirir',
            },
            {
              method: 'POST',
              path: '/api/stok-islemleri/zayiat-fisleri',
              description: 'Yeni zayiat fisi olusturur',
              payload: 'CreateStockReceiptHttpRequest',
            },
          ],
        },
      ],
      codeSample: `{
  "clientRequestId": "3e39228d-5429-4f1e-b521-60b7e82b2c25",
  "creator": "VARDIYA-1",
  "acceptor": "SEF-01",
  "movementDate": "2026-04-21",
  "documentDate": "2026-04-21",
  "documentNo": "",
  "description": "Gun sonu zayiat",
  "lines": [
    {
      "stockCode": "015792",
      "quantity": 2,
      "unitPointer": 1,
      "description": "",
      "partyCode": "",
      "lotNo": 0,
      "projectCode": ""
    }
  ]
}`,
    },
    () =>
      import('../tasks/inventory/fire-depo-cikis-fisleri/list/fire-depo-cikis-fisleri-list.component').then(
        (m) => m.FireDepoCikisFisleriListComponent,
      ),
    { accessKeyAliases: ['fire-depo-cikis-fisleri'] },
  ),
  virmanlar: singleRouteTask(
    {
      id: 'virmanlar',
      title: 'Virmanlar',
      subtitle: 'Virmanlar icin liste, detay ve olusturma akisi.',
      baseRouteOrFile: '/api/stok-islemleri/virmanlar',
      highlights: [
        'warehouseNo body icinden all-warehouses yetkisi yoksa alinmaz; backend kullanici deposunu kullanir',
        'Create requestinde guvenli retry icin clientRequestId uretilir',
        'Retry izi backendde FR prefixli trace olarak stok hareketine tasinir',
        'movementType satir bazinda sth_tip kolonuna yazilir; 2 gonderilirse backend giris ve cikis olarak iki stok hareketi acar',
        'giris ve cikis depo no eski yapiya uygun olarak kullanici deposuna yazilir',
        'documentSerie backend tarafinda F{loginKullaniciDepoNo} olarak uretilir',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'StokVirmanCikisFisleriController',
          description: 'Virman fisleri icin liste, detay ve create endpointlerini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/stok-islemleri/virmanlar?WarehouseNo=110&StartDate=2026-04-01&EndDate=2026-04-30',
              description: 'Virman evraklarini listeler',
            },
            {
              method: 'GET',
              path: '/api/stok-islemleri/virmanlar/{seri}/{sira}?warehouseNo=110',
              description: 'Virman detayini getirir',
            },
            {
              method: 'POST',
              path: '/api/stok-islemleri/virmanlar',
              description: 'Yeni virman evragi olusturur',
              payload: 'CreateVirmanHttpRequest',
            },
          ],
        },
      ],
      codeSample: `{
  "clientRequestId": "527c6a79-f98b-438d-92f7-9f1cfc16cd64",
  "movementDate": "2026-04-21",
  "documentDate": "2026-04-21",
  "documentNo": "",
  "description": "Reyon duzenleme virmani",
  "lines": [
    {
      "stockCode": "015792",
      "movementType": 2,
      "quantity": 3,
      "unitPointer": 1,
      "description": "",
      "partyCode": "",
      "lotNo": 0,
      "projectCode": ""
    }
  ]
}`,
    },
    () =>
      import('../tasks/inventory/stok-virman-cikis-fisleri/list/stok-virman-cikis-fisleri-list.component').then(
        (m) => m.StokVirmanCikisFisleriListComponent,
      ),
    { accessKeyAliases: ['stok-virman-cikis-fisleri'] },
  ),
  'sayim-sonuclari': singleRouteTask(
    {
      id: 'sayim-sonuclari',
      title: 'Sayim Sonuclari',
      subtitle: 'Sayim sonuclari icin yeni stok API route’lariyla liste, detay ve create akisi.',
      baseRouteOrFile: '/api/stok-islemleri/sayim-sonuclari',
      highlights: [
        'Detay acarken documentNo ile birlikte documentDate query parametresi zorunludur',
        'Offline durum sorgusu destekli create akisi icin clientRequestId uretilir',
        'Retry izi backendde FR prefixli trace olarak sayim seri alanina tasinir',
        'Barkod bos gonderilirse backend stok kodundan barkod bulmaya calisabilir',
      ],
      listTitle: 'Islem Adimlari',
      items: [
        {
          name: 'SayimSonuclariController',
          description:
            'Sayim sonucu gecmisini listeler, belge tarihi ile detay verir ve create endpointini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/stok-islemleri/sayim-sonuclari?WarehouseNo=110&StartDate=2026-04-01&EndDate=2026-04-30',
              description: 'Sayim sonuclarini listeler',
            },
            {
              method: 'GET',
              path: '/api/stok-islemleri/sayim-sonuclari/{documentNo}?documentDate=2026-04-21&warehouseNo=110',
              description: 'Belge no ve belge tarihi ile detay getirir',
            },
            {
              method: 'POST',
              path: '/api/stok-islemleri/sayim-sonuclari',
              description: 'Yeni sayim sonucu ekler',
              payload: 'CreateInventoryCountHttpRequest',
            },
          ],
        },
      ],
      codeSample: `{
  "clientRequestId": "7c9b31f6-1ab4-4ed1-b02b-2a90e5e7d3fd",
  "name": "Nisan 2026 Genel Sayim",
  "documentDate": "2026-04-21",
  "lines": [
    {
      "stockCode": "015792",
      "quantity": 24,
      "barcode": "8690000000012",
      "unitPointer": 1
    },
    {
      "stockCode": "018888",
      "quantity": 5,
      "unitPointer": 1
    }
  ]
}`,
    },
    () =>
      import('../tasks/counting/sayim-sonuclari/list/sayim-sonuclari-list.component').then(
        (m) => m.SayimSonuclariListComponent,
      ),
  ),
} as const satisfies Record<string, DocsTaskSource>;
