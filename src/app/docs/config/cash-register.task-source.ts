import type { DocsTaskSource } from './docs-task-source.helpers';
import {
  multiRouteTask,
  route,
  singleRouteTask
} from './docs-task-source.helpers';

export const CASH_REGISTER_TASK_SOURCE = {
  'authorization-files': singleRouteTask(
    {
      id: 'authorization-files',
      title: 'Authorization Files',
      subtitle:
        'Operasyon export joblarini tetikler, durumlarini izler ve authorization file kayitlarini toplu gunceller.',
      baseRouteOrFile: '/api/operations',
      highlights: [
        'Queue tabanli export',
        'Job polling',
        'Authorization file grid',
        'operasyon-islemleri.operations.all-warehouses icin opsiyonel warehouseNo query destegi',
        'Promofile queue/polling destegi',
        'Cari / EFATVNO dosyasi'
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'OperationsController',
          description:
            'Terazi, urun/barcode/PLU, kasiyer ve promosyon exportlerini job olarak baslatir; authorization file kayitlarini da ayni modulden yonetir.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/operations/scalesfile?warehouseNo=110',
              description: 'Terazi export isini kuyruga alir; warehouseNo yalniz all-warehouses depo secimi icindir'
            },
            {
              method: 'GET',
              path: '/api/operations/productbarcodeplunofile?warehouseNo=110',
              description: 'Urun/barcode/PLU export isini kuyruga alir; warehouseNo yalniz all-warehouses depo secimi icindir'
            },
            {
              method: 'GET',
              path: '/api/operations/cashierfile?warehouseNo=110',
              description: 'Kasiyer export isini kuyruga alir; warehouseNo yalniz all-warehouses depo secimi icindir'
            },
            {
              method: 'GET',
              path: '/api/operations/promofile?warehouseNo=110',
              description: 'Promosyon ve yardimci POS dosyalari isini kuyruga alir; warehouseNo yalniz all-warehouses depo secimi icindir'
            },
            {
              method: 'GET',
              path: '/api/operations/customerfile?warehouseNo=110',
              description: 'Cari/vergi no EFATVNO.DAT isini kuyruga alir; warehouseNo yalniz all-warehouses depo secimi icindir'
            },
            {
              method: 'GET',
              path: '/api/operations/jobs/{jobId}',
              description: 'Job durumunu getirir'
            },
            {
              method: 'GET',
              path: '/api/operations/authorization-files',
              description: 'Authorization file kayitlarini listeler'
            },
            {
              method: 'POST',
              path: '/api/operations/authorization-files',
              description: 'Authorization file kayitlarini toplu kaydeder',
              payload: 'SaveAuthorizationFileHttpRequest[]'
            }
          ]
        }
      ]
    },
    () =>
      import('../tasks/cash-register/dosya-gonderimi/list/dosya-gonderimi-list.component').then(
        (m) => m.DosyaGonderimiListComponent
      ),
    { accessKeyAliases: ['operations', 'dosya-gonderimi'] }
  ),
  'etiket-belgeleri': singleRouteTask(
    {
      id: 'etiket-belgeleri',
      title: 'Etiket Belgeleri',
      subtitle:
        'Tarih, belge ve manuel urun ekleme kaynaklarini kullanarak etiket onizleme ve baski alma gorevi.',
      baseRouteOrFile: '/api/kasa-islemleri/etiket-belgeleri',
      highlights: [
        'Tarihe gore urun etiketi',
        'kasa-islemleri.etiket-belgeleri.all-warehouses icin opsiyonel warehouseNo query destegi',
        'Belge bazli yukleme',
        'Baski onizleme ve yazdirma'
      ],
      listTitle: 'Etiket Basim Islem Akisi',
      items: [
        {
          name: 'EtiketBasimController',
          description:
            'Etiket verisi toplama, son belge listesi ve promosyon tabanli baski akisi.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/kasa-islemleri/etiket-belgeleri/fiyati-degisen-urunler?dateTimeFilter=...&warehouseNo=110',
              description: 'Belirli zamandan sonra fiyati degisen urunleri getirir; warehouseNo all-warehouses yetkisiyle opsiyoneldir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/etiket-belgeleri/son-gelen-urunler?warehouseNo=110&take=200',
              description: 'Firma ve depodan mal kabul edilen son farkli urunleri getirir; varsayilan 200, take 1-1000'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/etiket-belgeleri/{documentId}',
              description: 'Belge numarasina gore etiket satirlarini getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/etiket-belgeleri/son?warehouseNo=...&take=10',
              description: 'Depoya ait son 10 belgeyi listeler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/etiket-belgeleri/etiketler?dateToGet=...&warehouseNo=110',
              description: 'Secilen gun icin kunye/tag kayitlarini getirir; warehouseNo all-warehouses yetkisiyle opsiyoneldir'
            }
          ]
        }
      ]
    },
    () =>
      import('../tasks/cash-register/etiket-belgeleri/list/etiket-belgeleri-list.component').then(
        (m) => m.EtiketBelgeleriListComponent
      ),
    { accessKeyAliases: ['EtiketBelgeleri', 'etiket-belgeleri'] }
  ),
  'manav-mal-kabul-etiket': singleRouteTask(
    {
      id: 'manav-mal-kabul-etiket',
      title: 'Manav Mal Kabul ve Etiket',
      subtitle:
        'Manav/depo mal kabul kayitlarini, etiket basimini, Mikro kontrolunu ve rapor akisini yonetir.',
      baseRouteOrFile: '/api/kasa-islemleri/manav-mal-kabul-etiket',
      highlights: [
        'Operasyon resmi hal faturasi secimiyle baslar, manuel kabul istisna akisidir',
        'Gelen faturalar Uyumsoft cache icin /incoming-invoices endpointinden okunur; belge secilince kalemler detay endpointinden yuklenir',
        'Tedarikci ve stok referans aramasi',
        'Kasa/net kilo hesaplama ve etiket onizleme',
        'Mikro aktarim fiyat, KDV ve fatura secimi netlesmeden acilmamalidir'
      ],
      listTitle: 'Manav Mal Kabul ve Etiket Akisi',
      items: [
        {
          name: 'ManavMalKabulVeEtiketController',
          description:
            'Manav_Depo_Mal_Kabul_Etiket kabul kayitlarini yonetir, kilo hesaplar, etiket datasini dondurur ve Mikro mal kabul karsilastirmasini saglar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/acceptance-records?date=2026-07-30',
              description: 'Secilen gunun kabul kayitlarini listeler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/incoming-invoices?startDate=2026-08-14&endDate=2026-08-14&take=100',
              description: 'Gelen fatura basliklarini mal kabul akisi icin listeler',
              payload: 'ManavMalKabulVeEtiketIncomingInvoiceHttpRequest'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/incoming-invoices/{invoiceLookupId}/detail?supplierCode=32000297',
              description: 'Secili gelen faturanin baslik ve kalem detaylarini dondurur',
              payload: 'ManavMalKabulVeEtiketInvoiceDetailQuery'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/incoming-invoices/ettn/{ettn}?supplierCode=32000297',
              description: 'ETTN ile gelen fatura baslik ve kalem detaylarini dondurur',
              payload: 'ManavMalKabulVeEtiketInvoiceDetailQuery'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/suppliers?query=ABC&take=20',
              description: 'Tedarikci arama sonucunu dondurur'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/stocks?query=DOMATES&prefix=MNV&take=20',
              description: 'Stok kodu, stok adi veya barkoda gore stok arar; varsayilan prefix MNV'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/acceptance-records/calculate',
              description: 'Brut kilo, kasa darasi, kasa sayisi ve palet darasindan net/ortalama kilo hesaplar',
              payload: 'ManavMalKabulVeEtiketCalculationHttpRequest'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/acceptance-records',
              description: 'Yeni kabul etiketi kaydi olusturur',
              payload: 'SaveManavMalKabulVeEtiketAcceptanceRecordHttpRequest'
            },
            {
              method: 'PUT',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/acceptance-records/{id}',
              description: 'Aktarilmamis kabul etiketi kaydini gunceller',
              payload: 'SaveManavMalKabulVeEtiketAcceptanceRecordHttpRequest'
            },
            {
              method: 'DELETE',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/acceptance-records/{id}',
              description: 'Aktarilmamis kabul etiketi kaydini siler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/acceptance-records/{id}/label',
              description: 'Kayitli satir icin etiket datasini getirir'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/labels/preview',
              description: 'Kaydetmeden etiket datasini onizler',
              payload: 'SaveManavMalKabulVeEtiketAcceptanceRecordHttpRequest'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/reports/received-products?date=2026-07-30',
              description: 'Gunluk gelen urun raporunu getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/reports/depot-stock?warehouseNo=56&date=2026-07-30',
              description: 'Depo stok raporunu getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/micro/goods-receipts?date=2026-08-13',
              description: 'Canli Mikro manav mal kabul belgelerini belge bazli listeler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/micro/goods-receipts/comparison?date=2026-08-13',
              description: 'Etiket kayitlari ile canli Mikro manav mal kabullerini karsilastirir'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/manav-mal-kabul-etiket/micro/goods-receipts',
              description: 'Fiyatli ve onayli satirlarla Mikro manav mal kabul belgesi olusturur',
              payload: 'ManavMalKabulVeEtiketCreateMicroGoodsReceiptHttpRequest'
            }
          ]
        }
      ]
    },
    () =>
      import('../tasks/cash-register/etiket-basim/list/etiket-basim-list.component').then(
        (m) => m.EtiketBasimListComponent
      ),
    {
      accessKeyAliases: [
        'ManavMalKabulVeEtiket',
        'manav-mal-kabul-etiket',
        'kasa-islemleri.manav-mal-kabul-etiket',
        'EtiketBasim',
        'etiket-basim',
        'kasa-islemleri.etiket-basim'
      ],
      requiredPermissionCodes: ['kasa-islemleri.manav-mal-kabul-etiket.page']
    }
  ),
  'kunye-etiket-yazdirma': singleRouteTask(
    {
      id: 'kunye-etiket-yazdirma',
      title: 'Kunye Etiket Yazdirma',
      subtitle:
        'Kasa Islemleri altindaki tarih bazli kunye etiket onizleme ve yazdirma gorevi.',
      baseRouteOrFile: '/api/kasa-islemleri/kunye-etiket-yazdirma',
      highlights: [
        'Standart kullanicida JWT deposu, Tum Depolar yetkisinde secilen depo',
        'Onizleme ve yazdirma',
        'LabelTagDto response modeli'
      ],
      listTitle: 'Kunye Etiket Yazdirma Akisi',
      items: [
        {
          name: 'KunyeEtiketYazdirmaController',
          description:
            'Kunye bazli etiket verisi toplama, onizleme ve yazdirma endpointini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kunye-etiket-yazdirma?dateToGet=...&warehouseNo=110',
              description:
                'Secilen gun icin yetkili depo kapsamindaki kunye etiket kayitlarini getirir'
            }
          ]
        }
      ]
    },
    () =>
      import('../tasks/cash-register/kunye-etiket-yazdirma/list/kunye-etiket-yazdirma-list.component').then(
        (m) => m.KunyeEtiketYazdirmaListComponent
    ),
    { accessKeyAliases: ['kunye-etiket-yazdirma', 'KunyeEtiketYazdirma'] }
  ),
  'manav-kunye-etiket-yazdirma': singleRouteTask(
    {
      id: 'manav-kunye-etiket-yazdirma',
      title: 'Manav Kunye Etiket Yazdirma',
      subtitle:
        'Kasa Islemleri altindaki depo bazli manav kunye etiketlerini stok, fiyat ve birim bilgileriyle listeler.',
      baseRouteOrFile: '/api/kasa-islemleri/manav-kunye-etiket-yazdirma',
      highlights: [
        'Standart kullanicida JWT deposu, Tum Depolar yetkisinde secilen warehouseNo kullanilir',
        'dateToGet opsiyoneldir; bos ise son 1 ay icinden son kunye kayitlari gelir',
        'KunyeLabelTagDto response modeli stok kodu, satis fiyati ve urun birimi tasir',
        'Endpoint list yetkisine, depo degistirme all-warehouses yetkisine baglidir'
      ],
      listTitle: 'Manav Kunye Etiket Yazdirma Akisi',
      items: [
        {
          name: 'ManavKunyeEtiketYazdirmaController',
          description:
            'Manav stoklari icin depo bazli zengin kunye etiket kayitlarini getirir ve baski akisini besler.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/kasa-islemleri/manav-kunye-etiket-yazdirma/detayli-etiketler?warehouseNo=110&dateToGet=2026-04-24',
              description:
                'Secilen depo ve opsiyonel sevk tarihi icin manav kunye etiketlerini getirir'
            }
          ]
        }
      ]
    },
    () =>
      import('../tasks/cash-register/manav-kunye-etiket-yazdirma/list/manav-kunye-etiket-yazdirma-list.component').then(
        (m) => m.ManavKunyeEtiketYazdirmaListComponent
      ),
    {
      accessKeyAliases: [
        'ManavKunyeEtiketYazdirma',
        'manav-kunye-etiket-yazdirma',
        'kasa-islemleri.manav-kunye-etiket-yazdirma',
        'kasa-islemleri.manav-kunye-etiket-yazdirma.page'
      ],
      requiredPermissionCodes: ['kasa-islemleri.manav-kunye-etiket-yazdirma.page']
    }
  ),
  'kasa-sayimlari': singleRouteTask(
    {
      id: 'kasa-sayimlari',
      title: 'Kasa Sayimlari',
      subtitle:
        'Gunluk kasa sayimi ve icmal kayitlarini liste, rapor, detay, guncelleme ve silme akisiyla izler.',
      baseRouteOrFile: '/api/kasa-islemleri/kasa-sayimlari | /api/kasa-islemleri/kasa-sayimlari/rapor',
      highlights: [
        'Liste ve detay list/detail yetkileriyle okunur',
        'Secili kayit guncelleme kasa-islemleri.kasa-sayimlari.update yetkisine baglidir',
        'Secili kayit silme kasa-islemleri.kasa-sayimlari.delete yetkisine baglidir',
        'Icmal tarihi, Z rapor numarasi ve Z toplami belgeye bagli tum hareketlerle birlikte guncellenir',
        'Detay, banknot ve hediye ceki guncellemeleri patch degildir; UI kalacak tum satirlari son haliyle gonderir',
        'A4 baskida hareket detaylari once, mutabakat ve son ozet sayfanin sonunda gosterilir',
        'Nakit/500 satiri UI tarafindan normal detay gibi yonetilmez; backend banknot toplamindan yeniden uretir',
        'Yeni icmal olusturma ayri Icmal Kaydi Girisi gorevinde acilir'
      ],
      listTitle: 'Liste, Detay, Guncelleme ve Silme Endpointleri',
      items: [
        {
          name: 'KasaSayimlariController',
          description: 'Gunluk kasa icmal kayitlarini, raporunu, detaylarini ve secili kayit aksiyonlarini UI icin sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-sayimlari?dateToGet=...',
              description: 'Secilen gunun kasa sayim satirlarini listeler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-sayimlari/rapor?dateToGet=...',
              description: 'Gunluk depo bazli icmal raporunu getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-sayimlari/{seri}/{sira}/detaylar',
              description: 'Icmal odeme detaylarini getirir'
            },
            {
              method: 'PUT',
              path: '/api/kasa-islemleri/kasa-sayimlari/{seri}/{sira}/baslik',
              description: 'Icmal tarihi, Z rapor numarasi ve Z toplamini bagli hareketlerle birlikte gunceller',
              payload: 'UpdateCashSummaryHeaderHttpRequest'
            },
            {
              method: 'PUT',
              path: '/api/kasa-islemleri/kasa-sayimlari/{seri}/{sira}/detaylar',
              description: 'Secili kasa sayimi odeme satirlarini son durumda kalacak tum detay listesiyle gunceller',
              payload: 'UpdateCashSummaryDetailsHttpRequest'
            },
            {
              method: 'PUT',
              path: '/api/kasa-islemleri/kasa-sayimlari/{seri}/{sira}/banknot-hareketleri',
              description: 'Secili kasa sayimi banknot satirlarini son durumda kalacak tum banknot listesiyle gunceller',
              payload: 'UpdateCashSummaryBanknotesHttpRequest'
            },
            {
              method: 'PUT',
              path: '/api/kasa-islemleri/kasa-sayimlari/{seri}/{sira}/hediye-ceki-hareketleri',
              description: 'Secili kasa sayimi fiziksel hediye ceki satirlarini son durumda kalacak tum hediye ceki listesiyle gunceller',
              payload: 'UpdateCashSummaryGiftChecksHttpRequest'
            },
            {
              method: 'DELETE',
              path: '/api/kasa-islemleri/kasa-sayimlari/{seri}/{sira}',
              description: 'Secili kasa sayimi kaydini siler'
            }
          ]
        }
      ]
    },
    () =>
      import('../tasks/cash-register/icmal-dokumu/list/icmal-dokumu-list.component').then(
        (m) => m.IcmalDokumuListComponent
      ),
    {
      accessKeyAliases: ['KasaSayimlari', 'kasa-islemleri.kasa-sayimlari']
    }
  ),
  'icmal-kaydi-girisi': multiRouteTask(
    {
      id: 'icmal-kaydi-girisi',
      title: 'Icmal Kaydi Girisi',
      subtitle:
        'Kasa icmal kaydi olusturma, lookup ve Z rapor okuma akislarini ayri gorev olarak yonetir.',
      baseRouteOrFile: '/api/kasa-islemleri/kasa-sayimlari',
      highlights: [
        'Yetki kodlari kasa-islemleri.icmal-kaydi-girisi.* ailesindedir',
        'Tum depo yetkisi yoksa WarehouseNo sorulmaz ve backend JWT deposunu kullanir',
        'Tum depo yetkisi varsa hedef sube secilmeli ve WarehouseNo body icinde gonderilmelidir',
        'En az bir paymentTypes, storeExpenses veya banknoteMovements satiri zorunludur',
        'zReportNo Z rapor numarasi, zTotalValue Z rapor tutaridir',
        'total UI tarafinda hesaplanmak zorunda degildir; backend legacy belge toplamlarini kendi hesaplar, UI tercihen 0 gonderir',
        'legacy CARI/Z fark toplaminda paymentTypeNo < 100 odemeler, banknotlardan uretilen nakit toplam ve storeExpenses sayilir; paymentTypeNo = 100 Gider Pusulasi haric tutulur',
        'Create response icindeki total ekranda gosterilen tahsilat toplamindan farkli olabilir; liste, detay ve yazdirma satir tutarlarindan kendi toplamlarini hesaplamalidir',
        'UI create ekraninda Tahsilat Toplami, Magaza Gideri, Gider Pusulasi, Z Fark Bazi, Z Farki ve Genel Bilgi Toplami kavramlari ayrilmalidir',
        'Nakit toplam paymentTypes icinden gonderilmez; backend banknot hareketlerinden 500 satirini uretir',
        'Backend nakit satirinin slipNumber degerini banknot adet toplami olarak yazar',
        'UI sifir tutar/adetli odeme, banknot, hediye ceki veya magaza gideri satirlarini gondermez',
        'Gider Pusulasi paymentTypes icinde paymentTypeNo = 100 olarak, Magaza giderleri storeExpenses icinden dogru tip ve kullanici aciklamasi ile gonderilir',
        'Magaza gider tipi secimi /odeme-tipleri/magaza-masrafi endpointinden yapilir; PaymentTypeNo 110-113 araligi secilebilir gelmelidir',
        'Online odeme lookupu PaymentGenus 5 kayitlariyla geriye uyumlu olarak adinda online gecen kayitlari birlikte dondurur; UI paymentName gosterir, paymentTypeNo gonderir ve secildigi Online/Vadeli kategorisini korur',
        'Belge serisi backend tarafinda F{loginDepoNo}.{cashNo} olarak uretilir',
        'API route ailesi geriye uyumluluk icin kasa-sayimlari altinda kalir'
      ],
      listTitle: 'Giris ve Lookup Endpointleri',
      items: [
        {
          name: 'KasaSayimlariController',
          description: 'Icmal kaydi girisi icin create ve lookup endpointlerini sunar.',
          endpoints: [
            {
              method: 'POST',
              path: '/api/kasa-islemleri/kasa-sayimlari',
              description: 'Yeni icmal kaydi olusturur',
              payload: 'CreateCashSummaryHttpRequest'
            }
          ]
        },
        {
          name: 'Lookup Endpointleri',
          description: 'Icmal giris ekraninda kasiyer, kasa, banknot ve odeme tipi yardimcilari icin kullanilir.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-sayimlari/kasiyerler?filterString=mehmet',
              description: 'Kasiyer arama yardimcisini getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-sayimlari/kasalar?branchNo=110',
              description: 'Secili depoya ait kasa listesini getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-sayimlari/banknot-tipleri',
              description: 'Banknot tiplerini getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-sayimlari/hediye-ceki-tipleri',
              description: 'Hediye ceki tiplerini getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-sayimlari/odeme-tipleri/banka?cashNo=103&branchNo=129',
              description: 'Yalniz secilen sube ve fiziksel kasaya bagli banka terminallerini getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-sayimlari/odeme-tipleri/online',
              description:
                'Online, Trendyol ve Yemek Sepeti gibi odeme tipi lookup kayitlarini gercek paymentGenus bilgisiyle getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-sayimlari/z-rapor-toplam?warehouseNo=110&zReportNo=125&cashNo=1',
              description: 'Paylasim klasorundeki Z raporundan NET CIRO degerini okumaya calisir'
            }
          ]
        }
      ],
      codeSample: `{
  "warehouseNo": 110,
  "cashNo": 1,
  "zReportNo": 125,
  "cashierNo": 1001,
  "managerNo": 1002,
  "zTotalValue": 6500,
  "total": 0,
  "summaryDate": "2026-04-24",
  "giftCheckMovements": [],
  "banknoteMovements": [
    {
      "banknoteType": 1,
      "quantity": 20,
      "total": 4000,
      "value": 200
    }
  ],
  "paymentTypes": [
    {
      "paymentName": "Akbank POS",
      "paymentTypeNo": 1,
      "accountCode": "POS-AKBANK",
      "terminalId": "TERM-01",
      "slipNumber": 12,
      "amountValue": 2500
    }
  ],
  "storeExpenses": []
}`
    },
    [
      route(
        'docs/api/icmal-kaydi-girisi',
        () =>
          import('../tasks/cash-register/icmal-dokumu/create/icmal-dokumu-create.component').then(
            (m) => m.IcmalDokumuCreateComponent
          ),
        {
          data: { title: 'Icmal Kaydi Girisi' },
          isPrimary: true
        }
      ),
      route(
        'docs/api/kasa-sayimlari/ekle',
        () =>
          import('../tasks/cash-register/icmal-dokumu/create/icmal-dokumu-create.component').then(
            (m) => m.IcmalDokumuCreateComponent
          ),
        {
          data: { title: 'Icmal Kaydi Girisi' }
        }
      )
    ],
    ['IcmalKaydiGirisi', 'icmal-dokumu', 'kasa-islemleri.icmal-kaydi-girisi']
  ),
  'birlik-kart-sorgulama': singleRouteTask(
    {
      id: 'birlik-kart-sorgulama',
      title: 'Birlik Kart Sorgulama',
      subtitle:
        'Birlik kart ve indirim ceki kaydini kart/cek no ile sorgular, detayini gosterir ve yetkili kullanicida gunceller.',
      baseRouteOrFile: '/api/kasa-islemleri/birlik-kart-sorgulama',
      highlights: [
        'Ekranda tek ana giris kart veya cek no alanidir',
        'Depo kapsamli degildir; depo secici gosterilmez',
        'Kayit bulunamazsa teknik hata degil sonuc mesaji olarak gosterilir',
        'Detay ve guncelleme isteklerinde sorgudan gelen cekNo kullanilir',
        'Guncelleme sadece update yetkisi olan kullaniciya acilir'
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'BirlikKartSorgulamaController',
          description:
            'Puan DB tarafindaki indirim ceki satirini sorgular, detaylandirir ve yetki varsa gunceller.',
          endpoints: [
            {
              method: 'POST',
              path: '/api/kasa-islemleri/birlik-kart-sorgulama/sorgula',
              description: 'Okutulan veya girilen kart/cek numarasini CEK_NO alaninda arar',
              payload: 'BirlikKartSorgulamaRequest'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/birlik-kart-sorgulama/detay',
              description: 'Sorgudan gelen cekNo ile kaydin detayini getirir',
              payload: 'BirlikKartDetayRequest'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/birlik-kart-sorgulama/guncelle',
              description: 'Ayni cekNo ve cariKod eslesmesiyle kaydi gunceller',
              payload: 'BirlikKartSorgulamaGuncelleRequest'
            }
          ]
        }
      ],
      codeSample: `{
  "kartNo": "123456"
}`
    },
    () =>
      import('../tasks/cash-register/birlik-kart-sorgulama/list/birlik-kart-sorgulama-list.component').then(
        (m) => m.BirlikKartSorgulamaListComponent
      ),
    {
      accessKeyAliases: [
        'BirlikKartSorgulama',
        'birlik-kart-sorgulama',
        'kasa-islemleri.birlik-kart-sorgulama'
      ],
      requiredPermissionCodes: ['kasa-islemleri.birlik-kart-sorgulama.page']
    }
  ),
  'banknot-takipleri': singleRouteTask(
    {
      id: 'banknot-takipleri',
      title: 'Banknot Takipleri',
      subtitle:
        'Gunluk fiziksel para teslim kayitlarini liste, detay ve create rotalariyla ayri Kasa gorevi olarak sunar.',
      baseRouteOrFile: '/api/kasa-islemleri/banknot-takipleri',
      highlights: [
        'Kasa sayimlari altindan ayrilan yeni route ailesidir',
        'warehouseNo bos gonderilirse all-warehouses yetkili kullanici icin tum depolari listeler',
        'Yeni teslim kaydinda totalAmount icmal belge tarihi ve depo filtresine gore sayim-toplami endpointinden doldurulabilir',
        'differenceAmount deliveryTotalAmount - totalAmount olarak gelir',
        'Guncelleme ve silme Mikro Evrak Duzenleme banknot-takipleri endpointleriyle yapilir'
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'BanknotTakipleriController',
          description: 'Gunluk banknot teslim ve toplam kayitlarini yonetir.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/kasa-islemleri/banknot-takipleri?dateToGet=2026-04-24',
              description: 'Secilen gun icin banknot takip kayitlarini listeler; warehouseNo opsiyoneldir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/banknot-takipleri/{banknoteTrackId}',
              description: 'Banknot takip kaydinin detayini getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/banknot-takipleri/sayim-toplami?dateToGet=2026-04-24&warehouseNo=110',
              description: 'Teslim formu icin SummaryDate gunundeki icmal evraklarinin banknot toplam tutarini getirir'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/banknot-takipleri',
              description: 'Gunluk banknot teslim kaydi olusturur',
              payload: 'CreateBanknoteTrackHttpRequest'
            },
            {
              method: 'PUT',
              path: '/api/duzeltme-islemleri/mikro-evrak-duzenleme/banknot-takipleri/{banknoteTrackId}?warehouseNo=110',
              description: 'Banknot takip kaydini Mikro Evrak Duzenleme uzerinden gunceller',
              payload: 'BanknoteTrackPatchHttpRequest'
            },
            {
              method: 'DELETE',
              path: '/api/duzeltme-islemleri/mikro-evrak-duzenleme/banknot-takipleri/{banknoteTrackId}?warehouseNo=110',
              description: 'Banknot takip kaydini Mikro Evrak Duzenleme uzerinden siler'
            }
          ]
        }
      ],
      codeSample: `{
  "banknoteTrackDate": "2026-04-24",
  "totalAmount": 12000,
  "deliveryTotalAmount": 11850,
  "deliverer": "Teslim Eden",
  "receiver": "Teslim Alan"
}`
    },
    () =>
      import('../tasks/cash-register/banknot-takipleri/list/banknot-takipleri-list.component').then(
        (m) => m.BanknotTakipleriListComponent
      ),
    {
      accessKeyAliases: ['banknot-takip', 'BanknotTakipleri'],
      requiredPermissionCodes: ['kasa-islemleri.banknot-takipleri.page']
    }
  ),
  'kasa-cirolari': singleRouteTask(
    {
      id: 'kasa-cirolari',
      title: 'Kasa Ciroları',
      subtitle:
        'Yeni ve eski kasa cirolarını genel, bölge ve şube bazında karşılaştırın. Kasiyer ve vardiya kayıtlarını inceleyin.',
      baseRouteOrFile:
        '/api/kasa-islemleri/kasa-cirolari | /api/kasa-islemleri/kasa-cirolari/yeni | /api/kasa-islemleri/kasa-cirolari/eski | /api/kasa-islemleri/kasa-cirolari/toplam | /api/kasa-islemleri/kasa-cirolari/ozet',
      highlights: [
        'Liste request modeli WarehouseOrderDateRangeHttpRequest yapisindadir',
        'Liste ve özet, tüm depolar yetkisi olmayan kullanıcılarda oturum deposuyla sınırlıdır.',
        'Analizi aç ile bölge, şube, brüt ciro ve ödeme durumuna göre filtreleyebilirsiniz.',
        'Bölge toplamları Mikro depo kartındaki bölge koduna göre hesaplanır. Ortalama sepet, toplam brüt satışın toplam müşteri sayısına bölünmesiyle bulunur.',
        'Özet filtreleri kasiyer listesini değiştirmez. Analizin Excel çıktısı dönem, bölge ve şube sayfalarını içerir.',
        'Yeni kasa rotalari ShopigoCiroConnection ile SHOPIGO kaynagindan okunur',
        'Eski kasa rotalari Summaries ve ozet tarafinda TurnoverTotals/TurnoverDetails kaynaklarini kullanir',
        'source alani satirin new veya old kaynagini gosterir',
        'netCollectionAmount backend tarafinda hesaplanir ve detay kaydi yoksa 404 doner'
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'KasaCirolariController',
          description:
            'Kasa cirolarını vardiya ve kasiyer bazında toplar. Yeni, eski ve toplam rotalarda aynı yanıt modelini kullanır.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari?startDate=2026-05-01&endDate=2026-05-04&warehouseNo=110',
              description: 'Ana rota yeni kasa cirolarini vardiya ve kasiyer bazli ozetler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari/yeni?startDate=2026-05-01&endDate=2026-05-04&warehouseNo=110',
              description: 'Yeni kasa cirolarini vardiya ve kasiyer bazli ozetler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari/eski?startDate=2026-05-01&endDate=2026-05-04&warehouseNo=110',
              description: 'Klasik Mikro Summaries kaynagindaki eski kasa cirolarini listeler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari/toplam?startDate=2026-05-01&endDate=2026-05-04&warehouseNo=110',
              description: 'Yeni ve eski kasa cirolarini ayni response modelinde birlikte listeler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari/ozet?startDate=2026-05-03&endDate=2026-05-05',
              description: 'Ana rota yeni kasa verisini sube bazli ozetler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari/yeni/ozet?startDate=2026-05-03&endDate=2026-05-05',
              description: 'Yeni kasa cirolarini sube bazli ozetler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari/eski/ozet?startDate=2026-05-03&endDate=2026-05-05',
              description: 'Eski kasa cirolarini TurnoverTotals ve TurnoverDetails kaynagindan ozetler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari/toplam/ozet?startDate=2026-05-03&endDate=2026-05-05',
              description: 'Yeni ve eski kasa verilerini sube bazinda birlestirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari/detay?businessDate=2026-05-01&shiftNo=1&cashierCode=1001&warehouseNo=110',
              description: 'Ana detay rotasi yeni kasa kaydi icin odeme tipi ve kasa-banka kirilimini getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari/yeni/detay?businessDate=2026-05-01&shiftNo=1&cashierCode=1001&warehouseNo=110',
              description: 'Yeni kasa kaydi icin odeme tipi ve kasa-banka kirilimini getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari/eski/detay?businessDate=2026-05-01&shiftNo=1&cashierCode=1001&warehouseNo=110',
              description: 'Eski kasa kaydi icin odeme tipi ve kasa-banka kirilimini getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-cirolari/toplam/detay?businessDate=2026-05-01&shiftNo=1&cashierCode=1001&warehouseNo=110',
              description: 'Toplam akista secilen kaydin odeme tipi ve kasa-banka kirilimini getirir'
            }
          ]
        }
      ],
      codeSample: `{
  "header": {
    "businessDate": "2026-05-01T00:00:00",
    "warehouseNo": 110,
    "warehouseName": "KESTEL 1",
    "shiftNo": 1,
    "cashierCode": "1001",
    "cashierName": "MEHMET YILMAZ",
    "productLineCount": 124,
    "totalSalesQuantity": 187.5,
    "totalSalesAmount": 25640.75,
    "paymentLineCount": 18,
    "totalCollectionAmount": 25640.75,
    "totalCustomerCommission": 142.3,
    "netCollectionAmount": 25498.45,
    "source": "new"
  },
  "payments": [
    {
      "paymentTypeNo": 1,
      "paymentTypeName": "Nakit",
      "cashBankCode": "KASA-01",
      "cashBankName": "MAGAZA KASA 1",
      "paymentLineCount": 5,
      "amount": 14320.5,
      "customerCommission": 0,
      "netAmount": 14320.5,
      "source": "new"
    }
  ]
}`
    },
    () =>
      import('../tasks/cash-register/kasa-cirolari/list/kasa-cirolari-list.component').then(
        (m) => m.KasaCirolariListComponent
      )
  ),
  'yeni-kasa-analizleri': singleRouteTask(
    {
      id: 'yeni-kasa-analizleri',
      title: 'Yeni Kasa Analizleri',
      subtitle:
        'ShopigoCiroConnection kaynagindan yeni kasa satislarini ciro, kasa, fis mutabakat, anomali ve odeme tipi sekmeleriyle denetler.',
      baseRouteOrFile: '/api/kasa-islemleri/yeni-kasa-analizleri',
      highlights: [
        'Yalniz yeni kasa Shopigo kaynagini kullanir',
        'startDate ve endDate zorunludur',
        'warehouseNo, cashRegisterNo, cashierCode, take ve onlyProblematic filtreleri desteklenir',
        'Fis mutabakatinda duplicate, eksik odeme, satir toplam farki ve teknik alan sorunlari gorunur',
        'Odeme tipleri payment_methods eslesmesi ve kategori bilgisini gosterir'
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'YeniKasaAnalizleriController',
          description:
            'Yeni kasa satislarini operasyonel denetim, mutabakat ve veri kalitesi analizleri icin listeler.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/kasa-islemleri/yeni-kasa-analizleri/ciro-ozeti?startDate=2026-07-08&endDate=2026-07-08&warehouseNo=110',
              description: 'Sube, kasa ve kasiyer bazinda satis/odeme ciro ozetini verir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/yeni-kasa-analizleri/kasa-ozeti?startDate=2026-07-08&endDate=2026-07-08&warehouseNo=110',
              description: 'Kasa bazinda gunluk odeme kategori kirilimini verir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/yeni-kasa-analizleri/fis-mutabakat?startDate=2026-07-08&endDate=2026-07-08&warehouseNo=110&onlyProblematic=true&take=200',
              description: 'Fis header, urun satiri ve odeme toplamini karsilastirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/yeni-kasa-analizleri/anomaliler?startDate=2026-07-08&endDate=2026-07-08&warehouseNo=110&take=200',
              description: 'Fis mutabakat ve odeme tipi anomalilerini tek listede dondurur'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/yeni-kasa-analizleri/odeme-tipleri?startDate=2026-07-08&endDate=2026-07-08&warehouseNo=110',
              description: 'Yeni kasa odeme kodlari, kategori ve eslesme bilgisini listeler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/yeni-kasa-analizleri/saglik-ozeti?startDate=2026-07-08&endDate=2026-07-08&warehouseNo=110',
              description: 'Sube ve kasa bazinda fis sagligi risk ozetini verir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/yeni-kasa-analizleri/fis-detay?uuid=3f0f6f4a-74d4-4f8f-84f1-2e8d2f2d1d11',
              description: 'Secili fisin ust bilgi, mutabakat, satis, urun ve odeme satirlarini getirir'
            }
          ]
        }
      ],
      codeSample: `{
  "startDate": "2026-07-08",
  "endDate": "2026-07-08",
  "warehouseNo": 110,
  "cashRegisterNo": "1",
  "cashierCode": "1001",
  "take": 500,
  "onlyProblematic": true
}`
    },
    () =>
      import('../tasks/cash-register/yeni-kasa-analizleri/list/yeni-kasa-analizleri-list.component').then(
        (m) => m.YeniKasaAnalizleriListComponent
      ),
    {
      accessKeyAliases: [
        'YeniKasaAnalizleri',
        'kasa-islemleri.yeni-kasa-analizleri',
        'kasa-islemleri.yeni-kasa-analizleri.list'
      ]
    }
  ),
  'kasa-ciro-aktarimi': singleRouteTask(
    {
      id: 'kasa-ciro-aktarimi',
      title: 'Kasa Ciro Aktarimi',
      subtitle:
        'Eski kasa HR dosyalarini okuyup TurnoverTotals, TurnoverDetails ve TurnoverDiscountCardDetails tablolarina ciro ozetlerini aktarir.',
      baseRouteOrFile: '/api/kasa-islemleri/kasa-ciro-aktarimi',
      highlights: [
        'Sube lookup ile aktarim kapsami opsiyonel secilir',
        'branches bos birakilirsa 101..300 araligindaki sube klasorleri taranir',
        'movementRootPath bos birakilirsa backend konfigurasyonu ve fallback path kullanilir',
        'dryRun dosyalari parse eder ve insert/update adetlerini hesaplar, DB yazmaz',
        'Basarili import sonucu Kasa Cirolari ekraninda eski veya toplam kaynaklariyla izlenir'
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'KasaCiroAktarimiController',
          description:
            'HRddMMyy.* dosyalarindan eski kasa ciro tablolarina total, detail ve indirim karti kirilimlarini aktarir.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-ciro-aktarimi/subeler',
              description: 'Kasa ciro aktarimi icin sube listesini getirir'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/kasa-ciro-aktarimi/metin/aktar',
              description: 'Secilen tarih araligi ve subeler icin HR dosyalarindan ciro import eder',
              payload: 'KasaCiroImportHttpRequest'
            }
          ]
        }
      ],
      codeSample: `{
  "startDate": "2026-06-01",
  "endDate": "2026-06-09",
  "branches": [101, 102, 110],
  "movementRootPath": "\\\\10.0.0.55\\kasa\\",
  "dryRun": true
}`
    },
    () =>
      import('../tasks/cash-register/kasa-ciro-aktarimi/list/kasa-ciro-aktarimi-list.component').then(
        (m) => m.KasaCiroAktarimiListComponent
      ),
    {
      accessKeyAliases: ['KasaCiroAktarimi', 'kasa-ciro-aktarimi']
    }
  ),
  'kasa-hareket-aktarimi': singleRouteTask(
    {
      id: 'kasa-hareket-aktarimi',
      title: 'Kasa Hareket Aktarimi',
      subtitle:
        'Eski kasa HR/IP dosyalarini staging tablolara alir, staging hareketlerini Mikro stok hareketlerine aktarir veya aktarimi geri siler.',
      baseRouteOrFile: '/api/kasa-islemleri/kasa-hareket-aktarimi',
      highlights: [
        'Sube ve kasa lookup endpointleriyle import filtreleri hazirlanir',
        'HR hareket importu ve IP iptal belge importu ayri aksiyonlardir',
        'HR/IP satirlari virgullu, noktali virgul, tab veya bosluk ayraclariyla okunabilir',
        'Zamanli import HR ve IP dosyalarini birlikte calistirir',
        'dryRun import dosyalarini parse eder, staging tablolara yazmaz',
        'Mikro aktar/sil endpointleri stored procedure sonucu doner ve document_flows uzerinde yalniz PS serili (PSF haric) basabas POS evraklarini (sth_evraktip 4 ve 16 / cha_evrak_tip 63 ve 61) izler',
        'Satis karsilastirmada Stok / Cari Farki (currentStockDifference), gunluk PS cariye yansimayan BelgeTuru=3 (sth_evraktip=1) stoklarini haric tutarak currentComparableStockAmount - currentAccountAmount uzerinden hesaplanir'
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'KasaHareketAktarimiController',
          description:
            'Kasa hareket dosyalarini import eder, staging temizler, Mikro aktarimini yonetir ve rapor satirlarini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/subeler',
              description: 'Kasa hareket aktarimi icin sube listesini getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/subeler/{branchNo}/kasalar',
              description: 'Secilen subeye ait kasa listesini getirir'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/hareketler/aktar',
              description: 'HR hareket ve IP iptal belge dosyalarini tek istekte staging tablolara aktarir; virgullu, noktali virgul, tab ve bosluk ayraclari desteklenir',
              payload: 'KasaHareketImportHttpRequest'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/iptal-belgeleri/aktar',
              description: 'Geriye uyumluluk icin yalniz IP formatindaki iptal belge dosyalarini staging tablolara aktarir',
              payload: 'KasaHareketImportHttpRequest'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/zamanli-aktarim/calistir',
              description: 'Zamanli HR/IP import akislarini birlikte calistirir',
              payload: 'KasaHareketScheduledImportHttpRequest'
            },
            {
              method: 'DELETE',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/staging',
              description: 'Secilen tarih/sube/kasa filtresi icin staging hareketlerini siler',
              payload: 'KasaHareketDeleteStagingHttpRequest'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/mikro/aktar',
              description: 'Staging hareketlerini Mikro stok hareketlerine aktarir',
              payload: 'KasaHareketMikroTransferHttpRequest'
            },
            {
              method: 'DELETE',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/mikro',
              description: 'Secilen tarih/sube filtresi icin Mikro aktarimini geri siler',
              payload: 'KasaHareketMikroTransferHttpRequest'
            },
            {
              method: 'POST',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/mikro/aralik-aktar',
              description: 'Tarih araligi icin Mikro aktarim procedure akisini calistirir',
              payload: 'KasaHareketMikroTransferRangeHttpRequest'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/rapor?date=2026-06-09&branchNo=110&cashRegisterNo=1',
              description: 'Aktarim rapor satirlarini tarih, sube ve kasa filtresiyle getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/kdv-uyumsuzluk-raporu?startDate=2026-11-01&endDate=2026-11-16&transferredToMikro=false',
              description: 'Eski KDV oranli fatura ve irsaliyeleri Mikro aktarim durumuyla listeler'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/kdv-uyumsuzluk-raporu/excel?startDate=2026-11-01&endDate=2026-11-16',
              description: 'KDV uyumsuzluk listesini muhasebe icin CSV olarak indirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/satis-karsilastirma?date=2026-06-09&branchNo=110',
              description: 'Mikro stok, Mikro cari (PS), Z raporu ve Furpa aktarilan ciro mutabakatini belge turu kirilimlariyla getirir'
            },
            {
              method: 'GET',
              path: '/api/kasa-islemleri/kasa-hareket-aktarimi/gunluk-satis-iade-raporu?StartDate=2026-11-01&EndDate=2026-12-01',
              description: 'Gunluk satis ve iade adet/tutarlarini tarih araligi (bitis haric) ve istege bagli sube filtresiyle getirir'
            }
          ]
        }
      ],
      codeSample: `{
  "startDate": "2026-06-08",
  "endDate": "2026-06-09",
  "branches": [110, 115],
  "cashRegisters": [1, 2],
  "fileRootPath": null,
  "skipExisting": true,
  "dryRun": false
}`
    },
    () =>
      import('../tasks/cash-register/kasa-hareket-aktarimi/list/kasa-hareket-aktarimi-list.component').then(
        (m) => m.KasaHareketAktarimiListComponent
      ),
    {
      accessKeyAliases: ['KasaHareketAktarimi']
    }
  )
} as const satisfies Record<string, DocsTaskSource>;
