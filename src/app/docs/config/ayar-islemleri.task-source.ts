import type { DocsTaskSource } from './docs-task-source.helpers';
import { singleRouteTask } from './docs-task-source.helpers';

export const AYAR_ISLEMLERI_TASK_SOURCE = {
  cihazlar: singleRouteTask(
    {
      id: 'cihazlar',
      title: 'Cihazlar',
      subtitle: 'Sube bazli cihaz tanimlarini, cihaz tiplerini ve ping durumlarini yonetir.',
      baseRouteOrFile: '/api/ayar-islemleri/cihazlar',
      highlights: [
        'Cihaz tipi dropdown kaynagi /cihazlar/tipler endpointidir',
        'Sube filtresi verilmezse tum cihaz kayitlari listelenir',
        'Durum endpointi cihaz ping sonucunu online, latency ve hata alanlariyla dondurur',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'AyarIslemleri Cihazlar',
          description: 'Cihaz tanimlarini ve anlik erisilebilirlik durumlarini yonetir.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/ayar-islemleri/cihazlar/tipler',
              description: 'Cihaz tipi listesini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/cihazlar?branchNo=110',
              description: 'Cihaz tanimlarini sube filtresiyle listeler',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/cihazlar/durum?branchNo=110',
              description: 'Cihaz ping durumlarini getirir',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/cihazlar',
              description: 'Yeni cihaz tanimi olusturur',
              payload: 'CreateDeviceHttpRequest',
            },
            {
              method: 'DELETE',
              path: '/api/ayar-islemleri/cihazlar/{id}',
              description: 'Cihaz tanimini siler',
            },
          ],
        },
      ],
      codeSample: `{
  "branchNo": 110,
  "deviceTypeId": 1,
  "ipAddress": "192.168.1.10",
  "description": "Manav terazisi"
}`,
    },
    () =>
      import('../tasks/settings/cihazlar/list/cihazlar-list.component').then(
        (m) => m.CihazlarListComponent,
      ),
    { accessKeyAliases: ['Cihazlar', 'ayar-cihazlar'] },
  ),
  'sube-ayarlari': singleRouteTask(
    {
      id: 'sube-ayarlari',
      title: 'Sube Ayarlari',
      subtitle: 'Sube IP, terazi klasoru, POSKON/POSGENEL klasorleri ve kasa tanimlarini yonetir.',
      baseRouteOrFile: '/api/ayar-islemleri/sube-ayarlari',
      highlights: [
        'Sube ayarlari branchNo asc siralanir',
        'Terazi tipi ve kasa tipi secimleri /sube-ayarlari/secenekler lookup endpointinden gelir',
        'scalesType yalniz 0=CAS 16 veya 1=CAS 500 olarak gonderilir',
        'Create akisi ilk kasa tanimlarini cashRegisters listesiyle alabilir',
        'Update akisi yalniz sube ayar alanlarini gunceller',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'AyarIslemleri Sube Ayarlari',
          description: 'Sube ayar kayitlarini ve subeye bagli kasa tanimlarini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/ayar-islemleri/sube-ayarlari/secenekler',
              description: 'Terazi tipi ve kasa tipi lookup kataloglarini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/sube-ayarlari',
              description: 'Sube ayarlari listesini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/sube-ayarlari/{branchNo}/kasalar',
              description: 'Subeye bagli kasa tanimlarini getirir',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/sube-ayarlari',
              description: 'Yeni sube ayari olusturur',
              payload: 'CreateBranchSettingsHttpRequest',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/sube-ayarlari/{branchNo}',
              description: 'Sube ayarini gunceller',
              payload: 'UpdateBranchSettingsHttpRequest',
            },
          ],
        },
      ],
      codeSample: `{
  "branchNo": 110,
  "branchIpAddress": "192.168.1.5",
  "branchScalesFolderPath": "TERAZI",
  "scalesType": 1,
  "poskonFolderPath": "POSKON",
  "posGenelFolderPath": "POSGENEL",
  "cashRegisters": [
    { "cashNo": 1, "cashType": 1 }
  ]
}`,
    },
    () =>
      import('../tasks/settings/sube-ayarlari/list/sube-ayarlari-list.component').then(
        (m) => m.SubeAyarlariListComponent,
      ),
    { accessKeyAliases: ['SubeAyarlari', 'sube-ayari'] },
  ),
  'kasa-pos-terminalleri': singleRouteTask(
    {
      id: 'kasa-pos-terminalleri',
      title: 'Kasa POS Terminalleri',
      subtitle:
        'Sube kasa kayitlarini, POS terminal detaylarini ve MESAJ dosyasi durumlarini yonetir.',
      baseRouteOrFile: '/api/ayar-islemleri/kasa-pos-terminalleri',
      highlights: [
        'Kasa tipi ve terminal banka secimi /kasa-pos-terminalleri/secenekler lookup endpointinden gelir',
        'branchNo + cashNo duplicate ise backend 409 doner',
        'Terminal satirlari secili kasa altinda id ile eklenir, guncellenir ve silinir',
        'Ayni terminal numarasi farkli banka satirlarinda tekrar kullanilabilir',
        'Yanlis kasaya baglanan terminal/finans numarasi grubu mevcut konumu gorulerek tum banka satirlariyla birlikte tasinabilir',
        'Banka adlari Mikro odeme katalogundan secilir; API katalog disi banka adini kaydetmez',
        'Eksik terminal/finans no, katalog disi banka ve coklu terminal gruplari sorun listesinde gorulur',
        'Mesaj durumlari POSKON MESAJ.xxx dosyalarindan stateName metniyle hesaplanir',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'AyarIslemleri Kasa POS Terminalleri',
          description: 'Kasa, terminal ve POSKON mesaj durumlarini yonetir.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/secenekler',
              description: 'Kasa tipi ve terminal banka lookup kataloglarini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/kasalar/{cashNo}/terminaller?branchNo=110',
              description: 'Secilen sube ve fiziksel kasa icin Furpa terminal detaylarini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/terminaller/konum?terminalNo=PAV210009468',
              description:
                'Terminal/finans numarasinin bagli oldugu sube, fiziksel kasa ve banka satirlarini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/tanim-sorunlari?branchNo=110',
              description: 'Eksik veya cakisan kasa, terminal/finans no ve banka tanimlarini listeler',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/subeler/{branchNo}/mesaj-durumlari',
              description: 'Sube POSKON mesaj durumlarini getirir',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri',
              description: 'Yeni kasa ve terminal tanimi olusturur',
              payload: 'CreateCashRegisterHttpRequest',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/subeler/{branchNo}/kasalar/{cashNo}/terminaller',
              description: 'Mevcut kasaya terminal banka satiri ekler',
              payload: 'CreateCashRegisterTerminalHttpRequest',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/subeler/{branchNo}/kasalar/{cashNo}/terminaller/{terminalId}',
              description: 'Secili terminal banka satirini gunceller',
              payload: 'CreateCashRegisterTerminalHttpRequest',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/subeler/{branchNo}/kasalar/{cashNo}/tip',
              description: 'Fiziksel kasanin sinifini terminal satirlarina dokunmadan gunceller',
              payload: 'UpdateCashRegisterTypeHttpRequest',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/subeler/{branchNo}/kasalar/{cashNo}/terminal-gruplari/{terminalNo}/tasi',
              description:
                'Terminal/finans no grubundaki tum banka satirlarini dogru sube ve fiziksel kasaya tasir',
              payload: 'MoveCashRegisterTerminalGroupHttpRequest',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/subeler/{branchNo}/kasalar/{cashNo}/terminal-gruplari/{terminalNo}/yeniden-adlandir',
              description:
                'Terminal/finans no grubundaki tum banka satirlarinin PAV/finans numarasini toplu duzeltir veya mevcut gruba birlestirir',
              payload: 'RenameCashRegisterTerminalGroupHttpRequest',
            },
            {
              method: 'DELETE',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/subeler/{branchNo}/kasalar/{cashNo}',
              description: 'Sube kapsaminda kasa tanimini siler',
            },
            {
              method: 'DELETE',
              path: '/api/ayar-islemleri/kasa-pos-terminalleri/subeler/{branchNo}/kasalar/{cashNo}/terminaller/{terminalId}',
              description: 'Secili kasa terminal satirini id ile siler',
            },
          ],
        },
      ],
      codeSample: `{
  "branchNo": 110,
  "cashNo": 1,
  "cashType": 1,
  "terminals": [
    {
      "terminalNo": "POS001",
      "bank": "Akbank",
      "terminalId": "T123456",
      "merchantNo": "M123456"
    }
  ]
}`,
    },
    () =>
      import('../tasks/settings/kasa-pos-terminalleri/list/kasa-pos-terminalleri-list.component').then(
        (m) => m.KasaPosTerminalleriListComponent,
      ),
    { accessKeyAliases: ['KasaPosTerminalleri', 'kasa-pos'] },
  ),
  kasiyerler: singleRouteTask(
    {
      id: 'kasiyerler',
      title: 'Kasiyerler',
      subtitle:
        'Kasiyer tanimlarini listeler; yetkili kullanici sifreyi gorur, sifirlar ve kaydi gunceller.',
      baseRouteOrFile: '/api/ayar-islemleri/kasiyerler',
      highlights: [
        'Liste endpointi kasiyer sifresi dondurmez',
        'Sifre yalniz detail yetkisiyle secili kasiyer icin ayri endpointten okunur',
        'Olusturma ve sifre sifirlama uretilen sifreyi response icinde dondurur',
        'Update akisi kasiyer sifresini degistirmez',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'AyarIslemleri Kasiyerler',
          description: 'Kasiyer kayitlarini ve sifre mutasyonlarini yonetir.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/ayar-islemleri/kasiyerler',
              description: 'Kasiyerleri sifresiz listeler',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/kasiyerler/{cashierCode}/sifre',
              description: 'Detail yetkisiyle secili kasiyerin sifresini getirir',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/kasiyerler',
              description: 'Yeni kasiyer olusturur',
              payload: 'CreateCashierHttpRequest',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/kasiyerler/{cashierCode}',
              description: 'Kasiyer bilgilerini gunceller',
              payload: 'UpdateCashierHttpRequest',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/kasiyerler/{cashierCode}/sifre-sifirla',
              description: 'Kasiyer sifresini sifirlar',
            },
          ],
        },
      ],
      codeSample: `{
  "cashierName": "Ali Veli",
  "cashierAuthorization": "A"
}`,
    },
    () =>
      import('../tasks/settings/kasiyerler/list/kasiyerler-list.component').then(
        (m) => m.KasiyerlerListComponent,
      ),
    { accessKeyAliases: ['Kasiyerler', 'cashiers'] },
  ),
  soforler: singleRouteTask(
    {
      id: 'soforler',
      title: 'Soforler',
      subtitle:
        'E-irsaliye gonderiminde kullanilacak kayitli sofor, plaka ve TCKN bilgilerini yonetir.',
      baseRouteOrFile: '/api/ayar-islemleri/soforler',
      highlights: [
        'Menu ve route acilisi ayar-islemleri.soforler.manage yetkisiyle yapilir',
        'Liste endpointi ad, soyad, plaka veya TCKN ile arama destekler',
        'E-irsaliye modalinda driverId secilirse manuel plaka/sofor/TCKN zorunlulugu kalkar',
        'Silme fiziksel degil, sofor kaydini pasife alma islemidir',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'AyarIslemleri Soforler',
          description: 'E-irsaliye surucu tanimlarini listeler ve yonetir.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/ayar-islemleri/soforler?search=ali&includeInactive=false&take=20',
              description: 'Soforleri ad, soyad, plaka veya TCKN ile listeler',
              payload: 'DespatchDriverListHttpRequest',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/soforler/{id}',
              description: 'Sofor detayini getirir',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/soforler',
              description: 'Yeni sofor tanimi olusturur',
              payload: 'SaveDespatchDriverHttpRequest',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/soforler/{id}',
              description: 'Sofor tanimini gunceller',
              payload: 'SaveDespatchDriverHttpRequest',
            },
            {
              method: 'DELETE',
              path: '/api/ayar-islemleri/soforler/{id}',
              description: 'Sofor kaydini pasife alir',
            },
          ],
        },
      ],
      codeSample: `{
  "firstName": "Ali",
  "lastName": "Veli",
  "plateNumber": "16 ABC 123",
  "tckn": "11111111111",
  "isActive": true,
  "notes": "Ana sevk soforu"
}`,
    },
    () =>
      import('../tasks/settings/soforler/list/soforler-list.component').then(
        (m) => m.SoforlerListComponent,
      ),
    {
      accessKeyAliases: ['Soforler', 'DespatchDrivers', 'drivers'],
      requiredPermissionCodes: ['ayar-islemleri.soforler.manage'],
    },
  ),
  'api-ayarlari': singleRouteTask(
    {
      id: 'api-ayarlari',
      title: 'API Ayarlari',
      subtitle:
        'Operasyonel API ayarlarini Auth DB override, surum kontrolu ve degisiklik gecmisiyle yonetir.',
      baseRouteOrFile: '/api/ayar-islemleri/api-ayarlari',
      highlights: [
        'Yalniz API tarafindan beyaz listeye alinmis operasyon ayarlari degistirilebilir',
        'DB kaydi yoksa appsettings degeri kesintisiz kullanilmaya devam eder',
        'Degisiklikler IOptionsMonitor kullanan servislerde yeniden baslatma olmadan uygulanir',
        'Kritik bolumler ek kritik-settings yetkisi ve onay gerektirir',
        'Her degisiklik kullanici, zaman, eski-yeni deger ve gerekceyle kaydedilir',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'AyarIslemleri API Ayarlari',
          description: 'Yonetilebilir ayar bolumlerini, aktif kaynagi ve audit gecmisini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/ayar-islemleri/api-ayarlari',
              description: 'Yonetilebilir ayar bolumlerini etkin degerleriyle listeler',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/api-ayarlari/bolumler/{sectionName}',
              description: 'Secili ayar bolumunun etkin ve varsayilan degerini getirir',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/api-ayarlari/bolumler/{sectionName}',
              description: 'Dogrulanan bolum degerini DB override olarak kaydeder',
              payload: 'ApiRuntimeSettingUpdateRequest',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/api-ayarlari/bolumler/{sectionName}/varsayilana-don',
              description: 'DB override kaydini kaldirip appsettings degerini etkinlestirir',
              payload: 'ApiRuntimeSettingResetRequest',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/api-ayarlari/bolumler/{sectionName}/gecmis?take=50',
              description: 'Bolumun degisiklik gecmisini getirir',
            },
          ],
        },
      ],
      codeSample: `{
  "value": {
    "enabled": true,
    "workflowMode": "CaseRequestReference"
  },
  "expectedVersion": 2,
  "changeReason": "Manav kasa referans akisi etkinlestirildi."
}`,
    },
    () =>
      import('../tasks/settings/api-ayarlari/list/api-ayarlari-list.component').then(
        (m) => m.ApiAyarlariListComponent,
      ),
    {
      accessKeyAliases: ['ApiAyarlari', 'runtime-settings', 'api-settings'],
      requiredPermissionCodes: ['ayar-islemleri.api-ayarlari.list'],
    },
  ),
  'veritabani-izleme': singleRouteTask(
    {
      id: 'veritabani-izleme',
      title: 'Veritabani Izleme',
      subtitle:
        'Mikro SQL Server, worker, olay ve guvenli yazma sagligini tek operasyon ekraninda izler.',
      baseRouteOrFile: '/api/ayar-islemleri/veritabani-izleme',
      highlights: [
        'Genel bakis; veritabani, worker, olay ve guvenli yazma durumlarini tek operasyonal ozette birlestirir',
        'Canli veri 10 saniyelik yenileme ile izlenir',
        'AXATA worker ve scheduler heartbeat, kuyruk ve en eski bekleyen is bilgileri izlenir',
        'Guvenli yazmalar salt-okuma yeniden dogrulama, kontrollu tekrar acma, iptal ve audit gecmisiyle kayit bazinda sonuclandirilir',
        'Oturum sonlandirma sadece terminate-session yetkisiyle ve secili oturumun kimligi tekrar dogrulanarak yapilir',
        'KILL sonrasi rollback durumu ayri endpointten izlenir',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'AyarIslemleri Veritabani Izleme',
          description: 'SQL Server DMV ve kontrollu oturum yonetimi endpointlerini sunar.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/ayar-islemleri/veritabani-izleme/genel-bakis',
              description: 'Veritabani, worker, olay ve guvenli yazma sagligini bir arada getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/veritabani-izleme/anlik',
              description: 'Anlik sorgu, kilit, transaction ve bekleme ozetini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/veritabani-izleme/workerlar',
              description: 'Worker heartbeat, aktivite ve kuyruk sagligini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/veritabani-izleme/olaylar?take=100',
              description: 'Kaydedilmis izleme olaylarini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/veritabani-izleme/oturum-sonlandirma-gecmisi?take=100',
              description: 'Oturum sonlandirma audit gecmisini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/veritabani-izleme/guvenli-yazmalar?includeCompleted=false&take=100',
              description: 'Bekleyen ve basarisiz guvenli create yazmalarini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/veritabani-izleme/guvenli-yazmalar/{id}/inceleme-gecmisi',
              description: 'Secili guvenli yazmanin inceleme audit gecmisini getirir',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/veritabani-izleme/guvenli-yazmalar/{id}/yeniden-dogrula',
              description: 'Mikro kaydini yeni yazma yapmadan tekrar dogrular',
              payload: 'SafeWriteReviewHttpRequest',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/veritabani-izleme/guvenli-yazmalar/{id}/tekrar-ac',
              description:
                'Belge bulunmadigi kesinlesirse ayni istek icin kontrollu retry izni verir',
              payload: 'SafeWriteReviewHttpRequest',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/veritabani-izleme/guvenli-yazmalar/{id}/iptal',
              description: 'Takip kaydini gerekceyle iptal eder; Mikro belgesini silmez',
              payload: 'SafeWriteReviewHttpRequest',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/veritabani-izleme/oturumlar/{sessionId}/sonlandir',
              description: 'Oturum kimligini tekrar dogrulayarak sonlandirir',
              payload: 'TerminateDatabaseSessionHttpRequest',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/veritabani-izleme/oturumlar/{sessionId}/rollback-durumu',
              description: 'Sonlandirilan oturumun rollback durumunu getirir',
            },
          ],
        },
      ],
      codeSample: `{
  "expectedLoginTime": "2026-10-07T11:30:54.227",
  "expectedHostProcessId": 9572,
  "expectedProgramName": "Mikro API",
  "reason": "Root blocker kontrol edildi."
}`,
    },
    () =>
      import('../tasks/settings/veritabani-izleme/list/veritabani-izleme-list.component').then(
        (m) => m.VeritabaniIzlemeListComponent,
      ),
    {
      accessKeyAliases: ['VeritabaniIzleme', 'database-monitoring'],
      requiredPermissionCodes: ['ayar-islemleri.veritabani-izleme.manage'],
    },
  ),
  'terminal-cihazlari': singleRouteTask(
    {
      id: 'terminal-cihazlari',
      title: 'Terminal Cihazlari',
      subtitle:
        'Terminal uygulamasi kurulumlarini, aktifliklerini ve kullanilan surumleri depo bazinda izler.',
      baseRouteOrFile: '/api/ayar-islemleri/terminal-cihazlari',
      highlights: [
        'Metrikler APK indirme sayisini degil tekil uygulama kurulumlarini gosterir',
        'Guncel surum bilgisi version manifestinden okunur ve manifest durumu ayrica gosterilir',
        'All-warehouses yetkisi olmayan kullanici yalniz kendi deposunu izler',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'AyarIslemleri Terminal Cihazlari',
          description: 'Terminal kurulumlarini, surumlerini ve son gorulme bilgilerini listeler.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/ayar-islemleri/terminal-cihazlari/ozet?warehouseNo=110',
              description: 'Kurulum, aktiflik, surum ve depo dagilim ozetini getirir',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/terminal-cihazlari?warehouseNo=110&activeWithinDays=7&take=100',
              description: 'Terminal kurulumlarini filtreli olarak listeler',
              payload: 'TerminalInstallationListHttpRequest',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/terminal-cihazlari/{id}',
              description: 'Secili terminal kurulumunun detayini getirir',
            },
          ],
        },
      ],
      codeSample: `{
  "warehouseNo": 110,
  "search": "TC21",
  "appVersion": "1.1.90",
  "isCurrentVersion": false,
  "activeWithinDays": 7,
  "take": 100
}`,
    },
    () =>
      import('../tasks/settings/terminal-cihazlari/list/terminal-cihazlari-list.component').then(
        (m) => m.TerminalCihazlariListComponent,
      ),
    {
      accessKeyAliases: ['TerminalCihazlari', 'terminal-installations'],
      requiredPermissionCodes: ['ayar-islemleri.terminal-cihazlari.manage'],
    },
  ),
  'b2b-ayarlari': singleRouteTask(
    {
      id: 'b2b-ayarlari',
      title: 'B2B Ayarlari',
      subtitle: 'B2B bultenlerini ve B2B kullanici kayitlarini yonetir.',
      baseRouteOrFile: '/api/ayar-islemleri/b2b-ayarlari',
      highlights: [
        'Menu ve route acilisi ayar-islemleri.b2b-ayarlari.manage yetkisiyle yapilir',
        'Bultenler baslik/link/tarih bilgisiyle yonetilir',
        'Kullanici guncelleme sifre veya hesap eslestirme alanlarini degistirmez',
        'Sifre hash ve salt alanlari UI tarafinda hic gosterilmez',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'AyarIslemleri B2B Ayarlari',
          description: 'FurpaB2B bulten ve kullanici kayitlarini listeler ve yonetir.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/ayar-islemleri/b2b-ayarlari/bultenler?search=&take=100',
              description: 'B2B bultenlerini listeler',
              payload: 'B2BBulletinListHttpRequest',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/b2b-ayarlari/bultenler',
              description: 'Yeni B2B bulteni olusturur',
              payload: 'SaveB2BBulletinHttpRequest',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/b2b-ayarlari/bultenler/{id}',
              description: 'B2B bultenini gunceller',
              payload: 'SaveB2BBulletinHttpRequest',
            },
            {
              method: 'DELETE',
              path: '/api/ayar-islemleri/b2b-ayarlari/bultenler/{id}',
              description: 'B2B bultenini siler',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/b2b-ayarlari/kullanicilar?search=&includeInactive=false&take=100',
              description: 'B2B kullanicilarini listeler',
              payload: 'B2BUserListHttpRequest',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/b2b-ayarlari/kullanicilar/{userId}',
              description: 'B2B kullanici detayini ve hesaplarini getirir',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/b2b-ayarlari/kullanicilar/{userId}',
              description: 'B2B kullanici temel bilgilerini gunceller',
              payload: 'UpdateB2BUserHttpRequest',
            },
          ],
        },
      ],
      codeSample: `{
  "userFullName": "Ali Veli",
  "userMail": "ali.veli@example.local",
  "status": true,
  "menus": "Orders,Reports",
  "userEndDate": "2026-12-31T23:59:00"
}`,
    },
    () =>
      import('../tasks/settings/b2b-ayarlari/list/b2b-ayarlari-list.component').then(
        (m) => m.B2BAyarlariListComponent,
      ),
    {
      accessKeyAliases: ['B2BAyarlari', 'b2b-settings'],
      requiredPermissionCodes: ['ayar-islemleri.b2b-ayarlari.manage'],
    },
  ),
  'yeni-kasa-yonetimi': singleRouteTask(
    {
      id: 'yeni-kasa-yonetimi',
      title: 'Yeni Kasa Yönetim Ayarları',
      subtitle: 'Shopigo POS kasa genel ayarları, ödeme yöntemleri, yetki matrisi, müşteri ekranı ve hızlı tuş gruplarını yönetir.',
      baseRouteOrFile: '/api/ayar-islemleri/yeni-kasa-yonetimi',
      highlights: [
        'Alt modül yetkileri: Beş sekme birbirinden bağımsız yetkilendirilir; Angular yalnız izinli sekmeleri gösterir ve API yalnız izinli veri gruplarını açar.',
        'Genel Ayarlar: Fiş/fatura limitleri, nakit limit, yazıcı/kağıt genişliği ve Pavo ayarları.',
        'Ödeme Yöntemleri: Buton sıralaması, aktif/pasif durumu ve Pavo aracı/tip kodları.',
        'Kasa Yetki Matrisi: Personel, Mağaza Yöneticisi ve Müdür rolleri için 37 kasa yetkisi.',
        'Müşteri Ekranı: 1920x1080 JPEG görsel desteği, tarih kısıtı ve slider ayarları.',
        'Hızlı Tuş Grupları: 20 karakter category_key, 283x283 ürün görselleri ve kategori eşleştirme.',
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'Shopigo Kasa Yönetimi',
          description: 'POS kasalarının parametrik ayarlarını ve görsel içeriklerini yönetir.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/ayar-islemleri/yeni-kasa-yonetimi/genel-ayarlar',
              description: 'Kasa genel ayarlarını getirir',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/yeni-kasa-yonetimi/genel-ayarlar',
              description: 'Kasa genel ayarlarını günceller',
              payload: 'UpdateYeniKasaAppSettingsRequest',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/yeni-kasa-yonetimi/odeme-yontemleri',
              description: 'Ödeme yöntemlerini listeler',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/yeni-kasa-yonetimi/odeme-yontemleri',
              description: 'Ödeme yöntemini günceller',
              payload: 'UpdateYeniKasaPaymentMethodRequest',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/yeni-kasa-yonetimi/odeme-yontemleri/siralama',
              description: 'Ödeme yöntemleri sıra ve aktiflik durumunu toplu günceller',
              payload: 'UpdatePaymentMethodsOrderRequest',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/yeni-kasa-yonetimi/yetki-matrisi',
              description: 'Kasa yetki matrisini getirir',
            },
            {
              method: 'PUT',
              path: '/api/ayar-islemleri/yeni-kasa-yonetimi/yetki-matrisi',
              description: 'Rol yetkilerini günceller',
              payload: 'UpdateRolePermissionsRequest',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/yeni-kasa-yonetimi/musteri-ekrani/icerikler',
              description: 'Müşteri ekranı görsellerini listeler',
            },
            {
              method: 'POST',
              path: '/api/ayar-islemleri/yeni-kasa-yonetimi/musteri-ekrani/icerikler',
              description: 'Müşteri ekranına yeni görsel yükler (1920x1080 <= 1.5MB)',
              payload: 'CreateYeniKasaDisplayContentRequest',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/yeni-kasa-yonetimi/hizli-tus/kategoriler',
              description: 'Hızlı tuş gruplarını listeler',
            },
            {
              method: 'GET',
              path: '/api/ayar-islemleri/yeni-kasa-yonetimi/hizli-tus/urunler/{categoryKey}',
              description: 'Kategoriye bağlı hızlı tuş ürünlerini listeler',
            },
          ],
        },
      ],
      codeSample: `{
  "fisFaturaLimit": 9900.00,
  "nakitLimit": 0.00,
  "fisGenislik": "80mm",
  "pavoFis": 1
}`,
    },
    () =>
      import(
        '../tasks/settings/yeni-kasa-yonetimi/list/yeni-kasa-yonetimi-list.component'
      ).then((m) => m.YeniKasaYonetimiListComponent),
    {
      accessKeyAliases: ['YeniKasaYonetimi', 'yeni-kasa-yonetimi', 'shopigo-kasa-yonetimi'],
      requiredPermissionCodes: [
        'ayar-islemleri.yeni-kasa-yonetimi.page',
        'ayar-islemleri.yeni-kasa-yonetimi.list',
      ],
    },
  ),
} as const satisfies Record<string, DocsTaskSource>;
