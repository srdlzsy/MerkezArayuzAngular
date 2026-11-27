import type { DocsTaskSource } from './docs-task-source.helpers';
import { singleRouteTask } from './docs-task-source.helpers';

export const OPERATION_TASK_SOURCE = {
  'urun-dagilimlari': singleRouteTask(
    {
      id: 'urun-dagilimlari',
      title: 'Urun Dagilimlari',
      subtitle:
        'Satis verisine gore sube bazli dagilim onerisi uretir, STOK_DAGILIM kaydini ve kesinlestirme akisini yonetir.',
      baseRouteOrFile: '/api/operasyon-islemleri/urun-dagilimlari',
      highlights: [
        'Dagitim merkezleri acilista yuklenir ve oneri akisi bu depoya gore calisir',
        'Veri route ailesi yalniz api/operasyon-islemleri/urun-dagilimlari kokundedir',
        'Liste filtresi status, documentNo, stockCode, distributionCenterWarehouseNo, createdFrom ve createdTo query alanlarini kullanir',
        'Oneri ve guncelleme satirlarinda hedef koli farki sifir olmadan kaydetme aktif olmaz',
        'Dengele endpointi kilitli satirlari koruyarak hedef koli farkini kalan satirlara dagitir',
        'Satir miktarlari quantityUnitName, koli alanlari caseUnitName; satis ve koli paylari yuzde olarak gosterilir',
        'Kaydedildi durumunda guncelle, sil, bolge bilgilendirme ve kesinlestirme aksiyonlari aciktir',
        'Bilgilendirme SMTP aciksa bolge yoneticilerine mail gonderir; kapaliysa eski ozet akisi surer',
        'Kesinlestirme Kaydedildi veya Bilgilendirildi durumunda Mikro depolar arasi siparisleri olusturur'
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'ProductDistributionController',
          description:
            'Urun dagilim onerisi, STOK_DAGILIM kaydi, bolge bilgilendirme ve Mikro siparis kesinlestirme akisini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/operasyon-islemleri/urun-dagilimlari/dagitim-merkezleri',
              description: 'Dagilim cikis deposu olarak kullanilacak dagitim merkezlerini getirir'
            },
            {
              method: 'POST',
              path: '/api/operasyon-islemleri/urun-dagilimlari/oneri',
              description: 'Stok, dagitim merkezi ve hedef koliye gore sube dagilim onerisi uretir'
            },
            {
              method: 'POST',
              path: '/api/operasyon-islemleri/urun-dagilimlari/dengele',
              description: 'Hedef koli ve kilitli satirlara gore dagilim satirlarini yeniden dengeler'
            },
            {
              method: 'GET',
              path: '/api/operasyon-islemleri/urun-dagilimlari?createdFrom=2026-07-24&createdTo=2026-07-24&status=0',
              description: 'Dagilim kayitlarini filtreli olarak listeler'
            },
            {
              method: 'GET',
              path: '/api/operasyon-islemleri/urun-dagilimlari/{documentNo}',
              description: 'Secili dagilim evrakinin satirlarini ve durumunu getirir'
            },
            {
              method: 'POST',
              path: '/api/operasyon-islemleri/urun-dagilimlari',
              description: 'Dengeli dagilim onerisini STOK_DAGILIM kaydi olarak olusturur'
            },
            {
              method: 'PUT',
              path: '/api/operasyon-islemleri/urun-dagilimlari/{documentNo}',
              description: 'Sadece Kaydedildi durumundaki dagilim satirlarini gunceller'
            },
            {
              method: 'POST',
              path: '/api/operasyon-islemleri/urun-dagilimlari/{documentNo}/bilgilendir',
              description: 'Bolge bazli alici ve dagilim ozetini hazirlar, SMTP aciksa mail sonucunu doner'
            },
            {
              method: 'POST',
              path: '/api/operasyon-islemleri/urun-dagilimlari/{documentNo}/kesinlestir',
              description: 'Kaydedildi veya Bilgilendirildi durumundaki dagilimi Mikro siparislerine cevirir'
            },
            {
              method: 'DELETE',
              path: '/api/operasyon-islemleri/urun-dagilimlari/{documentNo}',
              description: 'Sadece Kaydedildi durumundaki dagilim kaydini siler'
            }
          ]
        }
      ],
      codeSample: `{
  "stockCode": "153.01.0001",
  "distributionCenterWarehouseNo": 50,
  "totalCaseQuantity": 2100,
  "targetCaseQuantity": 2100,
  "allocatedCaseQuantity": 2100,
  "salesDayCount": 42,
  "referenceDate": "2026-07-24"
}`
    },
    () =>
      import('../tasks/operation/urun-dagilimlari/list/urun-dagilimlari-list.component').then(
        (m) => m.UrunDagilimlariListComponent
      ),
    {
      accessKeyAliases: [
        'operasyon-islemleri.urun-dagilimlari',
        'UrunDagilimlari',
        'ProductDistribution',
        'FrmDagilim'
      ]
    }
  ),
  'depo-operasyon-paneli': singleRouteTask(
    {
      id: 'depo-operasyon-paneli',
      title: 'Depo Operasyon Paneli',
      subtitle:
        'Aktif depolarin gunluk sevk, iade, mal kabul, bekleyen islem ve e-irsaliye hata durumlarini tek ekranda izler.',
      baseRouteOrFile: '/api/operasyon-islemleri/depo-operasyon-paneli',
      highlights: [
        'Yalnizca Furpa Merkez API tarafindan kaydedilen belge akislarini sayar',
        'Secilen gun icin sevk, iade, mal kabul ve tamamlanmamis operasyon ozetini sunar',
        'Bekleyen ve acik operasyonlari 01.11.2026 ile secilen gun arasinda hesaplar',
        'Kaynak ve hedef depo mantigina gore cikis, iade ve kabul sayaclarini ayri gosterir',
        'Depo sagligini Healthy, Warning ve Critical seviyelerinde gosterir',
        'Depo satirindan filtreli belge akis listesine gecis saglar'
      ],
      listTitle: 'Endpoint',
      items: [
        {
          name: 'WarehouseOperationDashboardController',
          description:
            'Mikro DEPOLAR listesini Auth DB belge akis metrikleriyle birlestirerek merkez yonetim panelini dondurur.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/operasyon-islemleri/depo-operasyon-paneli?date=2026-11-11',
              description: 'Secilen gunun depo operasyon ozetini ve depo bazli saglik metriklerini getirir'
            }
          ]
        }
      ]
    },
    () =>
      import('../tasks/operation/depo-operasyon-paneli/list/depo-operasyon-paneli-list.component').then(
        (m) => m.DepoOperasyonPaneliListComponent
      ),
    {
      accessKeyAliases: [
        'operasyon-islemleri.depo-operasyon-paneli',
        'DepoOperasyonPaneli',
        'WarehouseOperationDashboard'
      ]
    }
  ),
  'axata-depo-kokpiti': singleRouteTask(
    {
      id: 'axata-depo-kokpiti',
      title: 'AXATA Depo Kokpiti',
      subtitle:
        'Depocu icin guvenli aktarim masasi, tarihli AXATA evrak listesi ve canli operasyon raporlarini bir arada sunar.',
      baseRouteOrFile: '/api/operasyon-islemleri/axata-depo-operasyonlari',
      highlights: [
        'Mikro siparislerini AXATA terminaline ve tamamlanan AXATA sevklerini Mikroya tekli veya toplu aktarir',
        'Kokpit metrikleri AXATA kaynagindan salt okunur; aktarim komutlari mevcut guvenli senkronizasyon akisina gider',
        'Siparis, sevk, mal kabul ve yoldaki transferler tarih ve durum bazinda listelenir',
        'Takilan C01 sevkleri gizlenmez; silinmis Mikro siparisine ait kesin AXATA cikislari siparis baglantisiz sevk olarak aktarilir, mevcut Mikro fisi dogrulanan kayitlarda yalniz kuyruk kapatilir',
        'Gun ve tarih araligi kisayollari gercek sorgu araligiyla birebir eslesir; rapor yuzdeleri tasarimi bozmadan 0-100 araliginda cizilir',
        'SIPMASTER -> SIPDETAIL -> SEVK_LINK -> SEVK_DETAIL zincirini izler',
        'Toplayici ve rampa hareketlerini saniyesine kadar takip eder',
        'Fill-rate karisiligini coklu sevk dagilimi kuralina gore hesaplar'
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'AxataDepoOperasyonlariController',
          description: 'AXATA canli operasyon kokpiti ve raporlama servisleri',
          endpoints: [
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/overview', description: 'Canli operasyon kokpiti' },
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/documents', description: 'Tarihli siparis, sevk, mal kabul ve yoldaki transfer listesi' },
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/trace', description: 'Evrak ve siparis izleme' },
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/picking-performance', description: 'Toplayici KPI raporu' },
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/fill-rate', description: 'Magaza karsilama orani' },
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/capacity', description: 'Raf doluluk kapasitesi' }
          ]
        },
        {
          name: 'Mevcut AXATA senkronizasyon akisi',
          description: 'Kolay islem masasi ikinci bir yazma yolu olusturmadan mevcut guvenli endpointleri kullanir',
          endpoints: [
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/overview', description: 'Canli AXATA depo operasyon ozeti' },
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/documents', description: 'Tarih, evrak tipi ve durum filtreli salt okunur AXATA evrak listesi' },
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/trace', description: 'AXATA evraki ile Mikro siparis ve sevk izini birlikte getirir' },
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/picking-performance', description: 'Toplayici ve bolge performansi' },
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/fill-rate', description: 'Magaza ve urun bazli karsilama orani' },
            { method: 'GET', path: '/api/operasyon-islemleri/axata-depo-operasyonlari/capacity', description: 'Raf ve stok yeri kapasitesi' },
            { method: 'GET', path: '/api/integrations/axata-sync/operations/issued-warehouse-order-sync/documents/candidates', description: 'Mikrodan AXATAya gonderilecek siparis adaylari' },
            { method: 'POST', path: '/api/integrations/axata-sync/operations/issued-warehouse-order-sync/documents/dispatch-batch', description: 'Secili siparisleri AXATAya toplu gonderir' },
            { method: 'GET', path: '/api/integrations/axata-sync/operations/received-company-order-sync/documents/candidates', description: 'Mikrodan AXATAya gonderilecek alinan firma siparisi adaylari' },
            { method: 'POST', path: '/api/integrations/axata-sync/operations/received-company-order-sync/documents/dispatch-batch', description: 'Secili alinan firma siparislerini AXATAya toplu gonderir' },
            { method: 'GET', path: '/api/integrations/axata-sync/c01/preview?date={tarih}&take=200', description: 'Secili gundeki Mikro sevk fisi bekleyen AXATA C01 belgeleri' },
            { method: 'POST', path: '/api/integrations/axata-sync/c01/documents/{seri}/{sira}/import', description: 'AXATA sira numarasi ile tekillestirilen C01 sevkini Mikroya aktarir' }
          ]
        }
      ]
    },
    () =>
      import('../tasks/operation/axata-depo-kokpiti/axata-depo-kokpiti.component').then(
        (m) => m.AxataDepoKokpitiComponent
      ),
    {
      accessKeyAliases: [
        'operasyon-islemleri.axata-depo-kokpiti',
        'AxataDepoKokpiti',
        'AxataWarehouseOperations'
      ]
    }
  ),
  'firma-evrak-takibi': singleRouteTask(
    {
      id: 'firma-evrak-takibi',
      title: 'Firma Evrak Takibi',
      subtitle:
        'Secilen gundeki firma mal kabul ve firma iade evraklarini teslim bilgileriyle birlikte izler.',
      baseRouteOrFile: '/api/operasyon-islemleri/firma-evrak-takibi',
      highlights: [
        'Firma mal kabulleri sisteme giris tarihine gore listelenir',
        'Firma iadeleri belge tarihine gore listelenir',
        'Teslim eden, teslim alan, satir ve toplam miktar bilgileri birlikte gosterilir',
        'Baska depo secimi yalniz all-warehouses yetkisiyle kullanilir',
        'Liste salt okunurdur ve Mikro kaydi olusturmaz'
      ],
      listTitle: 'Endpoint',
      items: [
        {
          name: 'CompanyDocumentTrackingController',
          description:
            'Secilen depo ve gundeki firma mal kabul ve firma iade evraklarini tek listede dondurur.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/operasyon-islemleri/firma-evrak-takibi?date=2026-10-06&warehouseNo=149',
              description: 'Firma evraklarini tarih ve yetkili depo kapsaminda getirir'
            }
          ]
        }
      ],
      codeSample: `{
  "date": "2026-10-06",
  "warehouseNo": 149,
  "documentCount": 2,
  "companyReceivingCount": 1,
  "companyReturnCount": 1
}`
    },
    () =>
      import('../tasks/operation/firma-evrak-takibi/list/firma-evrak-takibi-list.component').then(
        (m) => m.FirmaEvrakTakibiListComponent
      ),
    {
      accessKeyAliases: [
        'operasyon-islemleri.firma-evrak-takibi',
        'FirmaEvrakTakibi',
        'CompanyDocumentTracking'
      ]
    }
  ),
  'belge-akis-takibi': singleRouteTask(
    {
      id: 'belge-akis-takibi',
      title: 'Belge Akis ve Hata Takibi',
      subtitle:
        'Sevk, iade, mal kabul, siparis, kasa ve stok belgelerinin akislarini olay timeline ile izler.',
      baseRouteOrFile: '/api/operasyon-islemleri/belge-akis-takibi',
      highlights: [
        'Auth DB document_flows ve document_flow_events kayitlarini okur',
        'Kasa icmali, zayiat, masraf fisi, virman ve stok sayimi hareketlerini de izler',
        'Mikro API teknik yazma audit kayitlari bu ekrandaki belge akislarindan ayridir',
        'mikro_api_write_audits icin UI endpointi yayinlanana kadar audit alanlari bu response modelinde beklenmez',
        'Depo kullanicisi yalnizca kendi deposuyla iliskili akislarini gorur',
        'operasyon-islemleri.belge-akis-takibi.all-warehouses yetkisi olan kullanicilar warehouseNo filtresini kullanabilir',
        'Ekran dogrudan acildiginda bugunu gosterir; operasyon kartlari 01.11.2026 ile secilen gun arasini ilgili preset ile acar',
        'other-failed preset degeri e-irsaliye disindaki basarisiz operasyonlari ayri listeler',
        'trackingEnabled false ise eski kayitlar okunur ama yeni akis yazimi kapali demektir'
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'DocumentFlowTrackingController',
          description:
            'Belge akislarinin ozet listesini ve secili akis icin olay timeline detayini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/operasyon-islemleri/belge-akis-takibi?warehouseNo=1&startDate=2026-11-01&endDate=2026-11-11&preset=other-failed&direction=Outgoing&take=100',
              description: 'Belge akislarini filtreli olarak listeler'
            },
            {
              method: 'GET',
              path: '/api/operasyon-islemleri/belge-akis-takibi/{id}',
              description: 'Belge akis detayini ve event timeline kayitlarini getirir'
            }
          ]
        }
      ],
      codeSample: `{
  "trackingEnabled": true,
  "totalCount": 1,
  "items": [
    {
      "id": "11111111-1111-1111-1111-111111111111",
      "flowKey": "CompanyShipment:1:FRM2026:101",
      "documentType": "CompanyShipment",
      "sourceWarehouseNo": 1,
      "targetWarehouseNo": null,
      "documentNo": "FRM2026000000101",
      "status": "Succeeded",
      "currentStep": "EDespatchSubmission",
      "lastChangedByUserId": null
    }
  ]
}`
    },
    () =>
      import('../tasks/operation/belge-akis-takibi/list/belge-akis-takibi-list.component').then(
        (m) => m.BelgeAkisTakibiListComponent
      ),
    {
      accessKeyAliases: [
        'operasyon-islemleri.belge-akis-takibi',
        'DocumentFlowTracking',
        'BelgeAkisTakibi',
        'belge-akis-ve-hata-takibi'
      ]
    }
  )
} as const satisfies Record<string, DocsTaskSource>;
