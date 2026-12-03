# Furpa Merkez Arayuz Proje Gelistirme Rehberi

Bu dokuman, Furpa Merkez Angular arayuz projesinin nasil calistigini, gelistirme yaparken hangi kurallara dikkat edilecegini ve yeni bir modulun bastan sona nasil eklenecegini anlatir.

Amac sudur:

- Yeni gelen gelistirici projeyi hizli anlayabilsin.
- API dokumani degistiginde neyin nerede guncellenecegi net olsun.
- Ekranlar kullanici ve islem odakli kalsin.
- Yetki, route, tablo, dialog, PDF ve build hatalari tekrar tekrar ayni yerden cikmasin.

Bu projede en onemli kaynak `UI_API_DOKUMANI.md` dosyasidir. Backend sozlesmesi orada degisir; frontend entegrasyonu bu dosyaya gore yapilir.

Bu rehber 10.09.2026 tarihinde mevcut kod yapisina gore guncellenmistir. Kaynaklarin
oncelik sirasi soyledir:

1. API endpoint, request, response ve permission sozlesmesi: `UI_API_DOKUMANI.md`
2. Genel mimari ve gelistirme akisi: `PROJE_GELISTIRME_REHBERI.md`
3. Ortak ekran ve tasarim kurallari: `docs/UI_GELISTIRME_STANDARTLARI.md`
4. Etiket ve fiziksel baski kurallari: `ETIKET_TASARIM_REHBERI.md`
5. Calisan kod ve otomatik testler: son ve dogrulanabilir kaynak

Dokuman ile kod celisirse once API sozlesmesi kontrol edilir, sonra kod ve testler
birlikte guncellenir. Sadece dokumani veya sadece component'i degistirmek entegrasyonu
tamamlanmis saydirmaz.

## 1. Proje Ozeti

Proje, Furpa Merkez icin Angular 20 tabanli bir yonetim arayuzudur.

Kullanici login olur, backendden gelen modul/gorev/yetki agacina gore sol menu olusur. Kullanici sadece yetkisi olan sayfalari gorur ve sadece yetkisi olan aksiyonlari yapar.

Ana is akisi genel olarak soyledir:

1. Kullanici `/login` ekranindan giris yapar.
2. Token ve kullanici bilgisi `AuthService` tarafindan saklanir.
3. `authInterceptor` tum korumali API isteklerine token ekler.
4. Backendden gelen `modules -> menus -> actions` agaci frontend task registry ile eslestirilir.
5. Eslestirilen gorevler sol menude gosterilir.
6. Route acilirken `taskAccessGuard` ilgili task yetkisini kontrol eder.
7. Sayfa, kendi module service'i uzerinden API'yi cagirir.
8. Kullanici liste, filtre, detay, olusturma, guncelleme, PDF veya aktarim islemlerini yapar.

## 2. Hizli Baslangic

Bagimliliklari kur:

```bash
npm install
```

Lokal uygulamayi calistir:

```bash
npm start
```

Build al:

```bash
npm run build
```

Testleri CI modunda calistir:

```bash
npm run test:ci
```

Sadece TypeScript ve Angular template kontrolu icin:

```bash
npx tsc -p tsconfig.app.json --noEmit
```

Whitespace kontrolu icin:

```bash
git diff --check
```

Mimari butceleri kontrol et:

```bash
npm run check:architecture
```

Etiket CSS dosyalarini ve fiziksel baski sozlesmelerini kontrol et:

```bash
npm run check:print-layouts
```

Commit veya teslim oncesi tercih edilen tek komut:

```bash
npm run verify
```

`verify`; mimari kontrolu, baski yerlesim kontrolunu, Chrome Headless testlerini ve
development build'ini sirayla calistirir. Bir ortak altyapi degisikligi bu zincir
gecmeden tamamlanmis kabul edilmemelidir.

## 3. Ana Klasorler

### `src/app`

Angular uygulamanin ana kodudur.

Onemli dosyalar:

- `src/app/app.routes.ts`: Login, dashboard ve tum task route'lari burada baglanir.
- `src/app/app.config.ts`: Router, HTTP interceptor ve API base URL provider burada tanimlanir.
- `src/app/core`: Auth, layout, API altyapisi ve ortak core servisler.
- `src/app/docs`: Sol menu, task registry, ekranlar ve ortak task componentleri.

### `src/app/core/api`

API ile konusan temel katmandir.

- `base-api.service.ts`: Tum module service'lerin kullandigi ortak HTTP helper.
- `api-base-url.token.ts`: API base URL injection token.
- `module-services`: Backend modullerine gore ayrilmis Angular servisleri.

### `src/app/core/auth`

Login, token, kullanici bilgisi, route guard ve interceptor yapisidir.

- `services/auth.service.ts`: Oturum, kullanici, yetki ve token yenileme merkezi.
- `interceptors/auth.interceptor.ts`: API isteklerine `Authorization` header ekler.
- `guards/auth.guards.ts`: Login, auth ve task route korumalarini yapar.
- `models/auth.models.ts`: Auth ve yetki modelleri.

### `src/app/docs/config`

Frontend gorev kayitlarinin merkezidir.

- `docs-task-source.config.ts`: Tum domain task-source dosyalarini birlestirir.
- `docs-task-source.helpers.ts`: `singleRouteTask`, `multiRouteTask`, `referenceTask`, `route` helperlari.
- `docs-menu.config.ts`: Backend gorev agacini frontend route kayitlariyla eslestirir.
- `docs-pages.config.ts`: Task sayfa meta kayitlarini uretir.
- `*.task-source.ts`: Her domainin menu/task/route kayitlari.

### `src/app/docs/tasks`

Gercek ekran componentleri burada durur.

Ornek domainler:

- `orders`: Siparis islemleri.
- `receiving`: Mal kabul islemleri.
- `shipment`: Sevk islemleri.
- `returns`: Iade islemleri.
- `cash-register`: Kasa islemleri.
- `inventory`: Stok/sayim isleri.
- `rapor-islemleri`: Rapor ekranlari.
- `settings`: Ayar islemleri.
- `operation`: Operasyon ekranlari.
- `green-grocer`: Manav/yesillik ekranlari.
- `common`: Duyuru, sikayet/oneri gibi ortak ekranlar.
- `user`: Kullanici ve yetki ekranlari.

### `angular-interfaces`

API request/response DTO tipleri burada tutulur.

Genel kural:

- Backend response/request alani varsa tipi burada olmali.
- Ekran icinde tekrar tekrar inline type uretme.
- Yeni DTO dosyasi acilirsa `angular-interfaces/index.ts` icinden export edilmeli.

### `src/environments`

API adresi ortam bazli buradan gelir.

- `environment.ts`
- `environment.production.ts`

`app.config.ts`, `environment.apiurl` degerini `API_BASE_URL` olarak verir.

## 4. Uygulama Nasil Ayaga Kalkar

### Route akisi

Ana route kaydi `src/app/app.routes.ts` icindedir.

Basit akisi:

1. Bos path `/login` adresine gider.
2. `/login` login componentini lazy load eder.
3. Login olmus kullanici login ekranina giderse `loginRedirectGuard` onu yonlendirir.
4. Korumali alan `AdminLayoutComponent` altinda calisir.
5. `authGuard` oturum var mi kontrol eder.
6. `authChildGuard` child route'larda oturumu yeniler/hydrate eder.
7. `taskAccessGuard` task yetkisini kontrol eder.
8. `/dashboard` ana sayfayi acar.
9. `TASK_ROUTES` icindeki tum task route'lari menu sistemiyle birlikte gelir.

`TASK_ROUTES`, `src/app/docs/tasks/task-routes.ts` icinden gelir:

```ts
export const TASK_ROUTES = buildTaskRoutesFromSource();
```

Yani yeni ekran route'u dogrudan `app.routes.ts` icine eklenmez. Once ilgili `*.task-source.ts` dosyasina kayit girilir.

### Provider akisi

`src/app/app.config.ts` su uc temel seyi baglar:

- `provideRouter(routes)`
- `provideHttpClient(withInterceptors([authInterceptor]))`
- `API_BASE_URL` provider

Ayrica `provideZoneChangeDetection({ eventCoalescing: true })`, ayni browser event
dongusunde olusan gereksiz tekrar change detection calismalarini birlestirir. Bu
ayar buyuk operasyon listelerinde genel performans korumasidir; feature bazinda
tekrar tanimlanmaz.

Bu yuzden servislerde manuel base URL tasimaya gerek yoktur. Module service'ler `BaseApiService` uzerinden path verir.

## 5. API Katmani

### Temel servis

Tum API service'ler `BaseApiService` sinifindan turemelidir.

Kullanim:

```ts
@Injectable({ providedIn: 'root' })
export class OrnekService extends BaseApiService {
  getItems(): Observable<OrnekDto[]> {
    return this.get<OrnekDto[]>('ornek-modul/items');
  }
}
```

`BaseApiService` sunlari yapar:

- `get`, `post`, `put`, `patch`, `delete` helperlari verir.
- `getWithQuery` ile query parametrelerini duzgun kurar.
- `getBlob` ve `getBlobWithQuery` ile PDF gibi blob cevaplarini alir.
- `null`, `undefined` ve bos string query degerlerini gondermez.
- Array query degerlerini ayni key ile tekrar tekrar append eder.
- API base URL zaten `/api` ile bitiyorsa path basindaki `api` kismini tekrar eklemez.

Path yazarken tercih:

```ts
this.get<Dto[]>('rapor-islemleri/promosyon-raporlari');
```

Bu da calisir ama gerekmedikce kullanma:

```ts
this.get<Dto[]>('/api/rapor-islemleri/promosyon-raporlari');
```

Sebep: `BaseApiService` zaten base URL ve `/api` tekrarini toparlar.

### Module service dosyalari

Her backend modulunun bir Angular service dosyasi vardir.

Mevcut ana service'ler:

- `arama.service.ts`
- `ayar-islemleri.service.ts`
- `duzeltme-islemleri.service.ts`
- `entegrasyon-islemleri.service.ts`
- `fatura-islemleri.service.ts`
- `green-grocer.service.ts`
- `home.service.ts`
- `iade-islemleri.service.ts`
- `kasa-islemleri.service.ts`
- `kullanici-islemleri.service.ts`
- `mal-kabul-islemleri.service.ts`
- `operasyon-islemleri.service.ts`
- `ortak-islemler.service.ts`
- `rapor-islemleri.service.ts`
- `sayim-islemleri.service.ts`
- `sevk-islemleri.service.ts`
- `siparis-islemleri.service.ts`
- `stok-islemleri.service.ts`
- `taslak.service.ts`

Yeni endpoint mevcut module aitse mevcut service'e eklenir. Yeni backend module geldiyse yeni service dosyasi acilir ve `module-services/index.ts` icinden export edilir.

## 6. Auth, Menu ve Yetki Yapisi

Bu proje icin yetki sistemi en kritik kisimlardan biridir.

Backendden gelen yapida temel kavramlar:

- Module: Ust sorumluluk grubu.
- Menu/Gorev: Sol menude acilabilecek is ekrani.
- Action/Yetki: Sayfa icindeki listele, detay, olustur, guncelle, sil gibi izinler.

Frontend tarafindaki temel kavramlar:

- `taskId`: Frontendin sayfayi tanidigi id.
- `accessKeyAliases`: Backend gorev ismi/kodu frontend task id ile birebir uymuyorsa eslestirme aliaslari.
- `requiredPermissionCodes`: Sayfanin route/menu seviyesinde acilmasi icin gereken action kodlari.
- Action permission code: Sayfa icindeki buton ve islem izinleri.

### Menu nasil olusur

1. Login veya `/auth/me` sonrasi `AuthService.currentUser` dolar.
2. `currentUser.sorumluluklar` veya yeni `modules` yapisi okunur.
3. `docs-menu.config.ts`, backend gorevlerini frontend `DOCS_TASK_REGISTRY` ile eslestirir.
4. Eslestirilen ve acilabilir olan task'lar sol menude gosterilir.

### Task eslestirme

Eslestirme yapilirken su alanlar normalize edilir:

- Task id
- Sayfa basligi
- Route segment
- Backend leaf segment
- `accessKeyAliases`
- Backend `gorev.isim`
- Backend `gorev.sebike`

Turkce karakterler ve bosluklar normalize edilir. Yine de en saglam yol backend kodunu `accessKeyAliases` icine acikca eklemektir.

Ornek:

```ts
soforler: singleRouteTask(
  page,
  () => import('../tasks/settings/soforler/list/soforler-list.component')
    .then((m) => m.SoforlerListComponent),
  {
    accessKeyAliases: ['Soforler', 'DespatchDrivers', 'drivers'],
    requiredPermissionCodes: ['ayar-islemleri.soforler.manage']
  }
)
```

### Sayfa acma yetkisi ile islem yetkisi ayrimi

Bazi gorevlerde sayfa sadece admin tarafinda gorunmeli, ama alt action endpointleri diger kullanicilar tarafindan API seviyesinde kullanilabilmelidir.

Bu durumda:

- Sayfa route/menu acilisi icin `requiredPermissionCodes` kullan.
- Sadece admin ekrani acacaksa `*.manage` veya `*.page` gibi net bir permission iste.
- Sayfa icindeki butonlarda `*.create`, `*.update`, `*.delete`, `*.detail`, `*.list` gibi action kodlarini ayrica kontrol et.

Ornek mantik:

```ts
requiredPermissionCodes: ['green-grocer.product-case-profiles.manage']
```

Buna sahip olmayan kullanici sayfayi menude gormez. Ama backend farkli endpointlerde `detail` veya `list` actionini API amacli kullandirabilir.

### Tum Depolar yetkisi

Depo bazli ekranlarda normal kullanici kendi deposuna gore islem yapar.

Tum depo yetkisi varsa:

- Depo filtresi acilir.
- Kullanici tum depolari veya belirli depoyu sorgulayabilir.

Ortak helper:

```ts
buildAllWarehousesPermissionCode(page.id, page.baseRouteOrFile)
currentUserCanUseAllWarehouses(user, permissionCode)
```

Genel permission formati:

```text
<module>.<menu>.all-warehouses
```

Ozel durumlar `admin-warehouse.helpers.ts` icindeki override listesine eklenir.

Kural:

- Kullanici tum depo yetkisine sahip degilse depo inputu gereksiz yere gosterilmez.
- Cari bul, fiyat gor, siparis, sevk, iade, mal kabul gibi ekranlarda depo alani yetkiye gore acilmalidir.

## 7. Task ve Sayfa Kayit Sistemi

Task kayitlari `src/app/docs/config/*.task-source.ts` dosyalarindadir.

Bir task kaydi iki seyi ayni anda tarif eder:

1. Sayfa dokuman/metaverisi.
2. Route ve component baglantisi.

### `singleRouteTask`

Tek route'lu ekranlarda kullanilir.

```ts
urunler: singleRouteTask(
  {
    id: 'urunler',
    title: 'Urunler',
    subtitle: 'Urun listesini yonetir.',
    baseRouteOrFile: '/api/ornek-modul/urunler',
    highlights: ['Urun kodu ve barkod ile arama destekler'],
    listTitle: 'Endpointler',
    items: []
  },
  () => import('../tasks/ornek/urunler/list/urunler-list.component')
    .then((m) => m.UrunlerListComponent),
  {
    accessKeyAliases: ['ornek-modul.urunler'],
    requiredPermissionCodes: ['ornek-modul.urunler.page']
  }
)
```

### `multiRouteTask`

Liste, detay, olusturma gibi birden fazla route varsa kullanilir.

```ts
multiRouteTask(
  page,
  [
    route('docs/api/ornekler', () => import('...').then((m) => m.OrnekListComponent), {
      isPrimary: true
    }),
    route('docs/api/ornekler/:id', () => import('...').then((m) => m.OrnekDetailComponent))
  ],
  ['ornek-modul.ornekler'],
  ['ornek-modul.ornekler.page']
)
```

### `referenceTask`

Sadece dokuman/referans sayfasi olacaksa kullanilir. Gercek is ekrani gerekiyorsa tercih edilmez.

## 8. Ortak Ekran Kaliplari

### Liste sayfalari

Bir ekran tarih araligi, depo filtresi, liste, detay ve PDF gibi klasik akisa sahipse once `ApiTaskListPageBase` dusunulmelidir.

Bu base class sunlari hazir verir:

- Baslangic ve bitis tarihi.
- Tum depo yetki kontrolu.
- Depo filtresi.
- Loading, error ve empty state.
- Satir sayisi ve status ozeti.
- Detay dialog acma.
- Olusturma dialog acma.
- PDF loading label destegi.
- Stale request korumasi.

Template:

```ts
templateUrl: '../../../core/api-list-page/api-list-page.template.html'
styleUrl: './ornek-list.component.scss'
```

Yerel SCSS ortak liste stilini yukler:

```scss
@use '../../../core/api-list-page/api-list-page.shared';
```

Bu ayrim bilerek korunur. Ortak template liste davranisini merkezilestirir; yerel
SCSS dosyasi ise ekranin gercekten ihtiyac duydugu az sayida override icin alan
birakir. Ortak template kullanan bir component'in yaninda kullanilmayan eski HTML
dosyasi tutulmaz. `check:architecture` bu tip artik dosyalari hata olarak yakalar.

Her sayfa sadece sunlari saglar:

- `page`
- `tableColumns`
- `detailComponent`
- `createComponent`
- `fetchRows`
- Gerekirse ek satir aksiyonlari

Tarih varsayimi tum standart listelerde bugundur:

```ts
protected getInitialStartDate(): string;
protected getInitialEndDate(): string;
```

Base class bu hook'lari gercekten kullanir. Bir ekran is geregi farkli aralikla
acilacaksa yalniz ilgili hook override edilir. Override yoksa baslangic ve bitis
bugun olur; constructor veya `ngOnInit` icinde ayni tarihi yeniden atama.

Ortak liste yuklemelerinde request id ile eski cevap korumasi vardir. Kullanici
filtreyi hizla degistirdiginde onceki yavas cevap yeni sonucu ezmemelidir.

### Tablo componenti

Ortak tablo:

```text
src/app/docs/tasks/core/api-list-table
```

Ozellikleri:

- Kolon bazli gosterim.
- Arama.
- Siralama.
- Sayfalama.
- Satir aksiyonlari.
- Ek aksiyonlar.
- Excel export.
- `fitToWidth` destegi.

Kolon ornegi:

```ts
protected override readonly tableColumns: readonly ApiListTableColumn<RowDto>[] = [
  { key: 'documentDate', label: 'Tarih', type: 'date' },
  { key: 'documentSerie', label: 'Seri' },
  { key: 'documentOrderNo', label: 'Sira' },
  { key: 'customerName', label: 'Cari' },
  { key: 'warehouseName', label: 'Depo' },
  { key: 'statusName', label: 'Durum', type: 'status' }
];
```

Kural:

- Tabloya sadece kullanici kararini etkileyen alanlar konur.
- Response icindeki her alan tabloya doldurulmaz.
- Onemli ama uzun alanlar detay dialoguna veya satir aciklamasina tasinir.
- Yatay scroll olusmamasi icin kolon sayisi kontrollu tutulur.
- Liste ekranlarinda siralama varsayilan olarak ortak tablo uzerinden gelmelidir.

### Detay sayfalari

Detay ekranlari icin once mevcut base siniflara bak:

- `ApiTaskDetailBase`
- `KalemliTaskDetailBase`
- `SiparisTaskDetailBase`

Evrak kalemleri olan ekranlarda bu base yapilar tekrar yazilmaz. Sayfa sadece veri cekme ve kolon/ozet bilgisini tanimlar.

### Dialog yapisi

Ortak dialog acma helperi:

```ts
openDocsTaskDialog(this.dialog, Component, {
  data,
  width: 'min(1080px, calc(100vw - 1.25rem))'
});
```

`openDocsTaskDialog` varsayilan olarak:

- `disableClose: true`
- `autoFocus: false`
- `restoreFocus: false`
- ortak panel/backdrop classlari

Kural:

- Kayit girisi yapilan kritik dialoglar ekran disina tiklayinca kapanmamalidir.
- Yeni kayit dialogu her acildiginda form temiz baslamalidir.
- Kaydetmeden kapatildiysa yarim form sonraki acilista kalmamali.
- Uzun formlarda dialog icinde bolumler net ayrilmalidir.
- Tabloyu dialog icine koyarken yatay scroll yerine kolon onceligi dusunulmelidir.

### PDF onizleme

PDF gibi blob cevaplari icin:

- Service tarafinda `getBlob` veya `getBlobWithQuery` kullan.
- Ekranda butona basinca loading state goster.
- Ortak liste base kullaniliyorsa `getPdfLoadingRowActions` ile buton labeli `PDF Yukleniyor...` olur.
- Blob geldikten sonra `openBlobInDialog` kullan.

### Yazdirma servisleri

Ekran component'leri dogrudan `window.print()` cagiramaz. Baskinin turune gore
`src/app/docs/tasks/core/document-print` altindaki servislerden biri secilir:

| Ihtiyac | Servis | Kullanim |
|---|---|---|
| Mevcut DOM/etiket root'unu basmak | `InPlacePrintService` | Etiket, künye, icmal gibi uygulama DOM'unda hazirlanan ciktilar |
| Yeni pencerede HTML evrak basmak | `DocumentPrintService` | Liste, tablo, rapor ve evrak takip formu |
| Backendden gelen PDF blob'u basmak | `PdfPrintService` | Fatura ve hazir PDF dokumanlari |

`InPlacePrintService` su ortak sorumluluklari tek yerde yonetir:

- Inline shell style ekleme ve kaldirma
- Harici print stylesheet yukleme ve timeout
- Print root'u gecici olarak `body` altina tasima ve eski yerine geri koyma
- `document.fonts.ready` ve iki animation frame bekleme
- `beforePrint`, `onBeforePrint`, `afterPrint` callback'leri
- Ayni anda ikinci baskiyi engelleme
- `afterprint` gelmezse guvenlik timeout'u ile temizleme

Ornek:

```ts
const started = await this.inPlacePrintService.print({
  styleId: 'ornek-print-shell',
  styles: PRINT_SHELL_STYLES,
  stylesheets: [{ id: 'ornek-print-css', href: '/assets/ornek-print.css' }],
  mount: { element: printRoot, documentClassName: 'ornek-printing' },
  beforePrint: () => this.printComponent?.prepareForPrint(),
  onBeforePrint: () => this.printComponent?.renderBarcodesNow(),
  afterPrint: () => this.resetPrintState()
});
```

`DocumentPrintService.printHtml()` sadece guvenilir uygulama tarafindan uretilen
tam HTML markup icin kullanilir. Kullanici verisi markup'a giriyorsa HTML escape
edilmelidir. Standart tablo/evrak ciktilarinda servisin `print()` metodu tercih
edilir; bu metot alanlari guvenli sekilde escape eder.

`PdfPrintService` blob URL ve gizli iframe yasam dongusunu yonetir. Component
iframe olusturmaz, URL revoke etmez ve zamanlayici tutmaz. Ayni anda yeni PDF
baskisi baslatilirsa onceki oturum iptal edilerek kaynak sizintisi engellenir.

Dogru olmayan kullanim:

```ts
window.print();
iframe.contentWindow?.print();
document.head.appendChild(localPrintStyle);
```

Bu kodlar yalniz ortak `document-print` servislerinin icinde bulunabilir.
`npm run check:architecture` ve `npm run check:print-layouts` yeni dogrudan baski
cagrilarini engeller.

## 9. Tasarim Mantigi

Bu proje operasyonel bir is uygulamasidir. Kullanici ekrana girince teknik dokuman okumamali; isi yapabilmelidir.

Ana prensip:

1. Once islem: filtrele, listele, sec, incele, kaydet.
2. Sonra bilgi: metrikler, ozetler, durumlar.
3. Teknik detaylar geri planda.
4. Kucuk ekranda her sey tek kolona duzgun dusmeli.
5. Tablo kullanilabilir kalmali.
6. Gereksiz aciklama, endpoint metni ve kalabalik gosterilmemeli.

### Tasarim katmanlari

Global tasarim uc seviyeye ayrilir:

```text
src/styles/_design-tokens.scss
  -> Renk, radius, kontrol boyu, bosluk ve font olcegi degerleri

src/styles/_operational-shell.scss
  -> Sadece .operational-shell altindaki dusuk specificity ortak gorunum

src/styles.scss
  -> Reset, layout, dialog overlay ve gecici geriye uyumluluk kurallari
```

`_design-tokens.scss` yalniz deger tanimlar; kendi basina bir elementi stillendirmez.
Yeni component sabit renk ve olcu kopyalamak yerine token kullanir:

```scss
.panel {
  color: var(--operation-text);
  border: 1px solid var(--operation-border-color);
  border-radius: var(--operation-panel-radius);
  background: var(--operation-surface);
}
```

`_operational-shell.scss` kurallari `:where(...)` ile dusuk specificity kullanir.
Boylece component SCSS'i ortak varsayimi normal bir selector ile ezebilir; yeni
`!important` zinciri olusmaz. CDK dialog overlay'i routed shell disinda yasadigi
icin gerekli dialog uyumluluklari `styles.scss` icinde `.docs-task-dialog-panel`
ile sinirli kalir.

Yeni global selector eklemeden once su karar sirasi uygulanir:

1. Deger tekrar ediyorsa tasarim tokeni ekle veya mevcut tokeni kullan.
2. Tum operasyon ekranlarinin ortak davranisiysa `_operational-shell.scss` dusun.
3. Yalniz bir ekrana aitse component SCSS'inde tut.
4. CDK overlay kaynakliysa `.docs-task-dialog-panel` altinda sinirla.
5. Mevcut bir kurali ezmek icin once specificity kaynagini duzelt; `!important` son care olsun.

Global SCSS'e `.task-page .x`, `.create-page .x` gibi genis ve feature'a ozel
selector eklemek yasaktir. Bir sayfadaki duzeltme diger siparis, iade veya baski
ekranini degistirmemelidir.

### Responsive ve scroll siniri

`min-width: 0`, sabit grid kolonlari ve kontrollu `overflow-x` ortak shell tarafinda
saglanir. Buna ragmen her tabloya cok sayida kolon eklemek kabul edilmez. Yatay
scroll teknik bir emniyet kemeridir, tasarim hedefi degildir.

- Ana is akisi 320px genislikten itibaren kullanilabilir kalir.
- Sabit formatli toolbar, sayac, ikon butonu ve etiket onizlemesi olcu degistirmez.
- Uzun metinler parent'i buyutmez; wrap, clamp veya ellipsis politikasi acik olur.
- Dialog body kayar, dialog baslik ve ana aksiyonlari erisilebilir kalir.
- Sayfa ve dialog icinde kart icine kart kurulmaz.

### Rapor ekranlari

Rapor sayfalarinda kullanici sunlari hemen gormeli:

- Hangi rapora bakiyorum?
- Hangi tarih/sube/depo filtresi var?
- Sonuc nerede?
- Hangi kayda tiklayabilirim?
- Excel/PDF/yenile gibi aksiyonlar nerede?

Gosterilmemesi gerekenler:

- Uzun API pathleri.
- Teknik payload aciklamalari.
- Kullanici kararini etkilemeyen backend alanlari.

Metrikler ve ozetler faydaliysa eklenir, ama tablo ve filtre akisinin onune gecmez.

### Liste ekranlari

Siparis, sevk, iade, mal kabul gibi liste sayfalarinda tablo alanlari response ile uyumlu olmalidir.

Tabloda oncelik:

- Evrak tarihi
- Seri/sira veya belge no
- Cari/firma/sube/depo
- Durum
- Tutar/miktar gibi karar aldiran sayisal alanlar
- Kullanici aksiyonu

Detaya tasinabilecekler:

- Uzun aciklamalar
- Teknik id alanlari
- Backend audit alanlari
- Nadiren gereken opsiyonel alanlar

### Ayar ekranlari

Ayar ekranlari daha form odaklidir.

Kural:

- Arama/filtre ustte.
- Liste solda veya ustte.
- Secili kaydin formu net ayrilmis halde.
- Yeni/guncelle/sil yetkiye gore gorunur.
- Kayit sonucu tek ve net feedback ile verilir.
- Tanim ekranlarinda "bu alan ne ise yarar" bilgisi kisa ve islevsel olmalidir.

### Renk, bosluk ve okunurluk

Yeni SCSS yazarken:

- Kart radius 8px veya daha az tutulur.
- Ic ice kart kullanilmaz.
- Tek renge bogulmus ekran yapilmaz.
- Kucuk ekranda grid tek kolona duser.
- Buton metinleri tasmaz.
- Tablo yatay scrolla mecbur kalmayacak kadar kolon alir.
- Loading, empty ve error state ekransiz birakilmaz.

## 10. Yeni Modul Ekleme Rehberi

Yeni bir modul eklerken bu sirayi takip et.

### Adim 1: API dokumanini oku

Once `UI_API_DOKUMANI.md` icinde modul bolumunu bul.

Kontrol edilecekler:

- Modul adi
- Menu/gorev kodu
- Action permission kodlari
- Endpoint pathleri
- HTTP methodlari
- Query parametreleri
- Request body
- Response body
- Blob/PDF cevabi var mi
- Tum depo yetkisi var mi
- Create/update/delete davranisi
- Geriye uyum alias alani var mi

Kisa arama ornekleri:

```bash
rg -n "Manav Kasa Profilleri|ProductCaseProfiles|product-case-profiles" UI_API_DOKUMANI.md
rg -n "Depolar Arasi Giden Sevki E-Irsaliyeye Donustur" UI_API_DOKUMANI.md
```

### Adim 2: DTO tiplerini ekle

Ilgili DTO dosyasini sec:

- Ayar islemleri ise `angular-interfaces/ayar-islemleri.dtos.ts`
- Rapor ise `angular-interfaces/rapor-islemleri.dtos.ts`
- Siparis ise `angular-interfaces/siparis-islemleri.dtos.ts`
- Sevk/iade/mal kabul ortak ise `angular-interfaces/sevk-iade-malkabul.dtos.ts`
- GreenGrocer ise `angular-interfaces/green-grocer.dtos.ts`

Yeni dosya acilirsa `angular-interfaces/index.ts` icine export ekle.

DTO yazarken:

- API alan adlarini birebir koru.
- `null` donebilen alanlari `| null` yap.
- Opsiyonel request alanlarini `?` ile yaz.
- Tarih alanlarini genelde `string` tut.
- Para/miktar alanlarini `number` tut.
- Backend enum degerleri sabitse union type veya enum kullan.

Ornek:

```ts
export interface OrnekListeDto {
  id: string;
  documentDate: string;
  warehouseNo: number | null;
  warehouseName: string | null;
  statusName: string | null;
}

export interface OrnekListeRequest {
  startDate: string;
  endDate: string;
  warehouseNo?: number | null;
  take?: number | null;
}
```

### Adim 3: Module service metodlarini ekle

Ilgili service dosyasina method ekle.

Ornek:

```ts
getOrnekler(request: OrnekListeRequest): Observable<OrnekListeDto[]> {
  return this.getWithQuery<OrnekListeDto[]>('ornek-modul/ornekler', request);
}

createOrnek(request: SaveOrnekRequest): Observable<OrnekDetailDto> {
  return this.post<OrnekDetailDto, SaveOrnekRequest>('ornek-modul/ornekler', request);
}

deleteOrnek(id: string): Observable<void> {
  return this.delete<void>(`ornek-modul/ornekler/${encodeURIComponent(id)}`);
}
```

Dikkat:

- URL icinde kullanici/veri kaynakli segment varsa `encodeURIComponent` kullan.
- Query parametreleri icin string birlestirme yerine `getWithQuery` kullan.
- PDF icin `getBlobWithQuery` veya `getBlob` kullan.
- Request/response tipi `@interfaces` icinden import edilmeli.

### Adim 4: Task source kaydini ekle

Ilgili domain task-source dosyasini bul.

Ornek:

```text
src/app/docs/config/ayar-islemleri.task-source.ts
src/app/docs/config/rapor-islemleri.task-source.ts
src/app/docs/config/green-grocer.task-source.ts
```

Yeni domainse:

1. Yeni `src/app/docs/config/<domain>.task-source.ts` olustur.
2. `docs-task-source.config.ts` icinde import et.
3. `DOCS_DOMAIN_TASK_SOURCES` listesine ekle.

Kayit ornegi:

```ts
export const ORNEK_TASK_SOURCE = {
  'ornek-ekran': singleRouteTask(
    {
      id: 'ornek-ekran',
      title: 'Ornek Ekran',
      subtitle: 'Ornek kayitlari listeler ve yonetir.',
      baseRouteOrFile: '/api/ornek-modul/ornek-ekran',
      highlights: [
        'Liste tarih araligi ile calisir',
        'Tum depo yetkisi olan kullanici depo filtresi kullanabilir'
      ],
      listTitle: 'Endpointler',
      items: [
        {
          name: 'Ornek Liste',
          description: 'Ornek kayitlari getirir.',
          endpoints: [
            {
              method: 'GET',
              path: '/api/ornek-modul/ornek-ekran?startDate=...&endDate=...',
              description: 'Listeyi getirir',
              payload: 'OrnekListeRequest'
            }
          ]
        }
      ]
    },
    () =>
      import('../tasks/ornek/ornek-ekran/list/ornek-ekran-list.component').then(
        (m) => m.OrnekEkranListComponent
      ),
    {
      accessKeyAliases: ['ornek-modul.ornek-ekran', 'OrnekEkran'],
      requiredPermissionCodes: ['ornek-modul.ornek-ekran.page']
    }
  )
} as const satisfies Record<string, DocsTaskSource>;
```

### Adim 5: Component dosyalarini olustur

Klasor yapisi genelde soyle olmali:

```text
src/app/docs/tasks/<domain>/<task>/list/<task>-list.component.ts
src/app/docs/tasks/<domain>/<task>/list/<task>-list.component.html
src/app/docs/tasks/<domain>/<task>/list/<task>-list.component.scss
```

Detay ve create ekranlari gerekiyorsa:

```text
src/app/docs/tasks/<domain>/<task>/detail/<task>-detail.component.ts
src/app/docs/tasks/<domain>/<task>/create/<task>-create.component.ts
```

### Adim 6: Uygun ekran kalibini sec

Karar:

- Tarih/depo/list/detay akisi varsa `ApiTaskListPageBase`.
- Sadece ayar/tanim yonetimi varsa settings shared SCSS ve form/list yapisi.
- Rapor ise sade filtre + sonuc tablo + ozet.
- Kritik form veya uzun akis varsa dialog.
- Sadece API referansi gerekiyorsa `referenceTask`.

### Adim 7: Yetki kontrollerini ekle

Route/menu yetkisi task-source icinde:

```ts
requiredPermissionCodes: ['modul.menu.manage']
```

Sayfa icindeki action yetkileri component icinde:

```ts
protected readonly canCreate = computed(() =>
  hasSettingsPermission(this.authService, TASK_ID, 'modul.menu.create')
);
```

Liste base kullaniliyorsa task permission kodlarini `AuthService` uzerinden okuyup actionlari ona gore gosterebilirsin.

Kural:

- Yetki yoksa buton gizlenir veya disabled olur.
- Yetki yokken API cagrisi yapma.
- Tum depo yetkisi yoksa depo inputu gosterme.
- Backendde action var diye sayfayi herkese acma.

### Adim 8: Tablo kolonlarini response'a gore sec

API response alanlarini kontrol et.

Sorular:

- Kullanici bu listede neyi ayirt etmek zorunda?
- Hangi alan olmadan yanlis kayda tiklayabilir?
- Hangi alan karar vermesini saglar?
- Hangi alan detayda dursa yeter?

Tabloya once bunlari koy:

- Tarih
- Belge no / seri / sira
- Cari / firma / sube / depo
- Durum
- Tutar / miktar / koli / adet gibi operasyonel metrik
- Kisa aciklama gerekiyorsa tek kolon

Koymamaya calis:

- Ham GUID
- Uzun teknik endpoint bilgisi
- Audit alanlari
- Nadir kullanilan flagler
- Ayni bilgiyi tekrar eden alanlar

### Adim 9: Loading, error, empty state ekle

Her API cagrisi icin:

- Loading state
- Error message
- Bos liste durumu
- Basarili kayit feedback'i
- Uzun islemde buton disabled

RxJS cagrilarinda genelde:

```ts
this.isLoading.set(true);
this.service.getItems()
  .pipe(
    takeUntilDestroyed(this.destroyRef),
    finalize(() => this.isLoading.set(false))
  )
  .subscribe({
    next: (rows) => this.rows.set(rows ?? []),
    error: () => this.errorMessage.set('Liste yuklenemedi.')
  });
```

Arka arkaya istek atilabilen sayfalarda stale response korumasi icin request id kullan.

### Adim 10: Dogrula

En azindan:

```bash
npx tsc -p tsconfig.app.json --noEmit
npm run build
```

Riskli ortak davranis degistiyse:

```bash
npm run test:ci
```

Kontrol listesi:

- Build geciyor mu?
- Menu sadece yetkili kullanicida gorunuyor mu?
- Route yetkisiz acilamiyor mu?
- Tum depo yetkisi yoksa depo inputu yok mu?
- Tablo kucuk ekranda bozulmuyor mu?
- Dialog disari tiklayinca yanlislikla kapanmiyor mu?
- Kaydetmeden kapatilan yeni form tekrar acilinca temiz mi?
- PDF butonunda loading gorunuyor mu?
- API payload `UI_API_DOKUMANI.md` ile birebir mi?

## 11. API Dokumani Degisince Entegrasyon Akisi

`UI_API_DOKUMANI.md` degistiginde su sira izlenmeli:

1. Degisen basliklari bul.
2. Eski frontend kayitlarini ara.
3. DTO farklarini guncelle.
4. Service path, query ve body yapisini guncelle.
5. Task-source endpoint metalarini guncelle.
6. Sayfa tablo kolonlarini response'a gore kontrol et.
7. Form validasyonlarini request'e gore kontrol et.
8. Yetki kodlari degistiyse `requiredPermissionCodes`, alias ve action kontrollerini guncelle.
9. Eski endpoint/path kalintisi kalmadi mi `rg` ile ara.
10. Type check ve build al.

Pratik arama:

```bash
rg -n "eski-endpoint|EskiBaslik|permission.old.code" src angular-interfaces UI_API_DOKUMANI.md
```

API dokumani backend icin kaynak, ama frontendde kullanilmayan mobil-only veya webde ihtiyac olmayan endpointleri zorla baglamak gerekmez. Buna karar verildiyse task-source'a gereksiz sayfa eklenmemeli.

## 12. Mevcut Modul Gruplari

### Auth

Login, refresh token, current user ve yetki okuma akisini tasir.

Onemli dosyalar:

- `src/app/core/auth/services/auth.service.ts`
- `src/app/core/auth/interceptors/auth.interceptor.ts`
- `src/app/core/auth/guards/auth.guards.ts`

### Home / Common

Duyurular, sikayet/oneri ve ana ekran ozetleri gibi ortak isleri tasir.

Not:

- Duyuru veya sikayet gibi yeni form dialoglari kapatma davranisi dikkatli olmalidir.
- Yonetim aksiyonlari ile kullanici inbox aksiyonlari ayrilmalidir.

### Arama Islemleri

Cari bul, fiyat gor, urun arama gibi hizli lookup ekranlarini tasir.

Not:

- Tum depo yetkisi yoksa depo girisi gosterilmemeli.
- Arama alanlari kisa, hizli ve klavye dostu olmali.
- Response icindeki karar aldiran alanlar tabloda gorunmeli.

### Siparis Islemleri

Depo ve firma siparis akislarini tasir.

Not:

- Liste ekraninda belge, depo, cari, durum, miktar/tutar alanlari onceliklidir.
- Create ekranlarinda stok arama, miktar girisi ve kaydet aksiyonlari net ayrilmalidir.
- Manav kasa cozumleme gibi yardimci hesaplar API ile bagliysa kullanici siparis verirken onizleme gorebilmelidir.

### Mal Kabul Islemleri

Firma ve depo kaynakli mal kabul listeleri/detaylari burada yonetilir.

Not:

- Tarih filtresinin hangi alan uzerinden calistigi kullaniciya teknik kalabalik yaratmadan yansitilmalidir.
- Uzun aciklama metinleri sayfayi yormamali.

### Sevk Islemleri

Depo sevkleri, toptan cikislar ve e-irsaliye aksiyonlari burada yogundur.

Not:

- E-irsaliye aksiyonunda kayitli sofor secimi varsa `driverId` ile birlikte cozulmus plaka, ad soyad ve TCKN de gonderilir. Bu genis request hem Durable hem Direct modda calisir.
- Durable mod bos alanlari Auth DB sofor kaydindan tamamlayabilir; Direct mod Auth DB'ye basvurmaz ve request'teki sofor alanlarini kullanir.
- Manuel plaka/sofor/TCKN alanlari sadece gerekli durumda zorunlu olmalidir.
- PDF ve e-irsaliye islemlerinde loading gostermek sarttir.

### Iade Islemleri

Firma ve depo iadeleri icin liste/detay/olusturma akislarini tasir.

Not:

- Iade nedeni, cari/depo ve evrak bilgisi tabloda kaybolmamalidir.
- Fazla kolon eklenecekse once detay dialogu dusunulmelidir.

### Kasa Islemleri

Banknot takipleri, icmal kaydi gibi kasa operasyonlarini tasir.

Not:

- Yeni kayit kisimlari uzunlasiyorsa dialog kullan.
- Banknot girislerinde hesaplanan toplam, fark ve kaydet aksiyonu ayni akista gorunmelidir.

### Rapor Islemleri

Rapor sayfalari kullanici ve islem odakli olmali.

Not:

- Filtreler sade.
- Sonuc tabloyu hemen gosterir.
- Teknik API pathleri operasyon ekraninda gereksizdir.
- Export gerekiyorsa ortak Excel export kullan.

### Ayar Islemleri

Cihazlar, kasa/POS terminalleri, kasiyerler, sube ayarlari, soforler gibi tanim ekranlarini tasir.

Not:

- Liste + secili form yapisi tercih edilir.
- Yetki olmayan aksiyonlar kullaniciya sunulmaz.
- Create/update formlari validasyonlari API dokumani ile uyumlu olur.

### GreenGrocer

Manav/yesillik raporlari, manav kasa profilleri ve kasa cozumleme akislarini tasir.

Not:

- Manav kasa profilleri ekrani stok arama ve aciklayici alanlarla rahat kullanilmalidir.
- Sayfa gorunurlugu ile API action yetkisi karistirilmamalidir.
- Kasa -> yaklasik KG/ADET cozumleme API ile bagliysa siparis akisinda kullaniciya onizleme saglanmalidir.

### Operation

Urun dagilimlari ve operasyonel yardimci akislar burada bulunur.

Not:

- Dialoglar sikisik tabloyu rahatlatmak icin kullanilabilir.
- Oneri satirlari gibi kritik tablolarda bolge, satis, stok, ortalama, gerekce, kilit, koli/adet gibi karar alanlari dengeli gosterilmelidir.
- Hedef, dagitilan ve fark gibi alanlarda backend mantigi ile UI request'i birebir uyumlu olmalidir.

## 13. Responsive Tablo Kurallari

Bu projede hedef yatay scrollu minimuma indirmektir.

Tablo yaparken:

- En fazla karar icin gerekli kolonlari koy.
- Uzun metinleri kisalt veya detayda goster.
- Kolon basliklarini kisa tut.
- Tarihleri gereksiz uzun formatlama.
- Sayisal alanlarda gereksiz ondalik gostermeme.
- Aksiyon kolonunu dar tut.
- Mobilde tablo yerine kompakt satir/card gorunumu gerekiyorsa ortak stile uygun yap.

Onemli:

- Response'da alan var diye tabloya eklenmez.
- Kullanici o alani kullanarak karar veriyorsa tabloya eklenir.
- Karar icin gerekli ama cok yer kapliyorsa detay dialoguna koyulur ve tabloya kisa ozet verilir.

## 14. Form Kurallari

Formlarda genel standart:

- Reactive Forms kullan.
- Required, maxLength, pattern gibi validasyonlari API dokumanina gore yaz.
- Kayit oncesi `markAllAsTouched()` cagir.
- Kayit sirasinda butonu disabled yap.
- Basarili kayit sonrasi listeyi guncelle veya ilgili satiri upsert et.
- Yeni kayit dialogu tekrar acilinca form temiz olsun.
- Update formu secili kayittan dolsun.
- Silme/pasife alma gibi islemlerde onay al.

Payload hazirlarken:

- Bos stringleri gerekirse `null` yap.
- Sayisal alanlari `Number(...)` ile normalize et.
- Plaka gibi alanlarda uppercase gerekiyorsa tek yerde yap.
- TCKN gibi alanlarda sadece rakam gonder.
- API alias kabul etse bile frontend ana yeni alan adini tercih et.

## 15. Hata ve Loading Standartlari

Her ekranda uc durum net olmali:

- Yukleniyor.
- Hata.
- Kayit yok.

Buton loadingleri:

- Kaydet: `Kaydediliyor`
- Listele: `Yukleniyor`
- PDF: `PDF Yukleniyor...`
- E-irsaliye: `Gonderiliyor`

Hata mesaji:

- Backend `detail` donduruyorsa onu kullan.
- Backend `message` donduruyorsa onu kullan.
- String error varsa onu kullan.
- Yoksa kisa ve islem odakli fallback yaz.

Kullaniciya teknik stack trace, raw JSON veya endpoint path gostermemeye calis.

## 16. Kod Yazim Kurallari

### TypeScript

- `strict` ve `strictTemplates` acik.
- `any` kullanma; gerekiyorsa DTO veya local type tanimla.
- `null` ve `undefined` ayrimini net yap.
- Template icinde karmasik expression biriktirme; component method/computed kullan.
- Observable subscriptionlarinda `takeUntilDestroyed` kullan.
- Uzun isteklerde `finalize` ile loading kapat.
- Ayni anda atilan listelerde stale response icin request id kullan.
- Response array gelmezse `rows ?? []` ile guvenli davran.

### Angular component

- Standalone component kullan.
- `imports` listesini temiz tut.
- Signals ve computed yapisini tercih et.
- Form state ile API state'i karistirma.
- UI'da ayni bilgi birden fazla yerde tekrar edilmeyecekse tekrar etme.

### SCSS

- Ortak style varsa onu kullan.
- Component style budget warning siniri 24 kB.
- Gereksiz tekrar eden selectorleri temizle.
- Kucuk ekran icin media query ekle.
- Ic ice kart ve agir dekorasyondan kacin.
- Renkleri tek tona yigma.

### HTML

- Butonlarin disabled/loading hali olsun.
- Form label ve input iliskisi net olsun.
- Gereksiz aciklama metni ekleme.
- Teknik API pathlerini operasyon ekraninda gostermeme.
- Uzun tablo basliklarini kisa tut.

## 17. Build ve Test Stratejisi

Kucuk HTML/SCSS degisikliginde:

```bash
npx tsc -p tsconfig.app.json --noEmit
```

API, DTO, route veya service degistiyse:

```bash
npm run build
```

Ortak helper, menu, guard, tablo veya base class degistiyse:

```bash
npm run test:ci
```

Teslim oncesi tum kontroller:

```bash
npm run verify
```

Kontrol katmanlari:

| Katman | Komut | Yakaladigi sorun |
|---|---|---|
| TypeScript | `npx tsc -p tsconfig.app.json --noEmit` | Tip, import ve temel template baglantilari |
| Mimari | `npm run check:architecture` | Buyuyen kritik component butceleri, global `!important` artisi, artik liste HTML'i, dogrudan baski |
| Baski | `npm run check:print-layouts` | Eksik print CSS, eksik `@page`, degisen fiziksel etiket olculeri, ortak servis disi baski |
| Unit/regresyon | `npm run test:ci` | Servis, base class, yetki ve Chrome layout davranislari |
| Build | `npm run build` | Production bundle, Angular compiler ve style budgetlari |

`scripts/check-architecture.mjs` gecici mimari butceler tanimlar. Amaci buyuk
component'leri bir gecede bolmek degil, daha da buyumelerini engelleyerek yeni
kodu helper, child component veya ortak servise yonlendirmektir. Butceyi hata
aldigi icin yukari cekmek yerine once eklenen sorumlulugu ayir.

`scripts/check-print-layouts.mjs`, Etiket Belgeleri konfigurasyonundaki tum
`ozelCss` dosyalarinin gercekte varligini ve `@page size` sozlesmesini kontrol
eder. Ayrica kritik fiziksel olculeri sabit regresyon sozlesmeleriyle korur.

Chrome layout testleri CSS metnini aramakla yetinmez. Iframe icinde ornek print
DOM'u kurar, `getBoundingClientRect()` sonucunu mm-px toleransiyla olcer ve etiket
kutularinin sayfa sinirini asmadigini dogrular. Bu test fiziksel yazici surucusunu
taklit etmez; surucu ve tepsi yonu her subede gercek kagitla ayrica onaylanir.

Build warningleri onemlidir.

Ozellikle:

- Initial bundle warning: `angular.json` budgetlari.
- Component style warning: SCSS cok buyumus olabilir.
- Template type error: DTO veya null kontrolu eksik olabilir.
- Route import error: task-source lazy import path yanlis olabilir.

## 18. Sik Karsilasilan Problemler

### Menu uyarisi: frontend route karsiligi olmayan gorev

Console'da su tip uyari gorulebilir:

```text
[docs-menu] Kullanici/benim icinde frontend tarafinda route karsiligi olmayan gorevler bulundu.
```

Sebep:

- Backend menu/gorev kodu frontend task registry ile eslesmiyor.
- Frontendde task kaydi eksik.
- Backendde aslinda menu olmayan teknik gorev menu agacina donuyor.
- Alias eksik.

Cozum:

- Gorev gercek sayfa ise ilgili `*.task-source.ts` icine task kaydi ekle.
- Isim farki varsa `accessKeyAliases` ekle.
- Sayfa sadece admin gorunsun isteniyorsa `requiredPermissionCodes` kullan.
- Backendde menu olmamasi gereken teknik gorev varsa backend menu cevabindan cikarilmali.

### Login haric tum API istekleri 400 donuyor

Kontrol sirasina gore bak:

1. API dokumani degisti mi?
2. Request body alan adlari dogru mu?
3. Query parametreleri dogru methodla mi gonderiliyor?
4. Base URL sonunda `/api` varken path tekrar `/api/...` yazilip ciftleniyor mu?
5. Token header gidiyor mu?
6. Backend yeni zorunlu alan ekledi mi?
7. Form bos string gonderiyor, backend null bekliyor olabilir mi?
8. Date formati beklenen formatta mi?

Frontend tarafinda ilk bakilacak yerler:

- DTO
- Module service methodu
- Formdan payload ureten method
- Network tab request payload

### Tablo yatay scroll oluyor

Cozum:

- Kolon sayisini azalt.
- Uzun alanlari detay dialoguna tasi.
- Basliklari kisalt.
- `fitToWidth` kullanilabilir mi kontrol et.
- Gereksiz teknik kolonlari kaldir.
- Mobilde alternate layout dusun.

### Component style budget asiliyor

Budget:

```text
anyComponentStyle warning: 24kB
anyComponentStyle error: 28kB
```

Cozum:

- Tekrarlayan selectorleri birlestir.
- Ortak stilleri shared SCSS'e tasi.
- Gereksiz gradient/dekorasyonlari kaldir.
- HTML yapisi sadelesince SCSS de sadelesir.

### Dialog kapanmamali ama kapaniyor

`openDocsTaskDialog` varsayilan `disableClose: true` verir.

Yine de kontrol et:

- Dialog dogrudan `this.dialog.open` ile mi aciliyor?
- `disableClose: false` override edilmis mi?
- Kapatma butonu kaydetmeden kapatiyorsa form reset akisi dogru mu?

### PDF butonu sessiz kaliyor

Kontrol:

- PDF cagrisi `getBlob`/`getBlobWithQuery` ile mi?
- Loading signal var mi?
- Buton disabled oluyor mu?
- Hata durumunda feedback var mi?
- Blob geldikten sonra `openBlobInDialog` cagiriliyor mu?

### Yetkisiz kullanici depo girebiliyor

Kontrol:

- Sayfa `AuthService.currentUser()` okuyor mu?
- `all-warehouses` permission dogru uretiliyor mu?
- Ozel page id varsa `ALL_WAREHOUSES_PERMISSION_OVERRIDES` gerekli mi?
- Template depo inputunu sadece admin/tum depo yetkisinde mi gosteriyor?

## 19. Yeni Modul Icin Kisa Kontrol Listesi

Bu liste pratikte commit oncesi kullanilabilir.

- `UI_API_DOKUMANI.md` ilgili bolum okundu.
- DTO eklendi/guncellendi.
- Yeni DTO dosyasi varsa `angular-interfaces/index.ts` export edildi.
- Module service methodlari eklendi.
- Task-source kaydi eklendi.
- Yeni task-source dosyasi varsa `docs-task-source.config.ts` icine baglandi.
- `accessKeyAliases` backend gorev kodlariyla uyumlu.
- `requiredPermissionCodes` sayfa gorunurlugunu dogru yonetiyor.
- Action butonlari permission kontrolu yapiyor.
- Tum depo yetkisi dogru isliyor.
- Liste kolonlari response'a gore eksiksiz ama kalabalik degil.
- Dialoglar kayit akisina uygun.
- Loading, error, empty state var.
- PDF/Excel aksiyonlari dogru.
- Kucuk ekranda tablo ve form bozulmuyor.
- Yeni stiller once component SCSS'inde veya tasarim tokeninda cozuldu.
- Global `!important` ve genis feature selector eklenmedi.
- Baskida dogrudan `window.print()` yerine uygun ortak servis kullanildi.
- Yeni etiket tipi config, print component, CSS ve regresyon sozlesmesiyle birlikte eklendi.
- `npx tsc -p tsconfig.app.json --noEmit` gecti.
- `npm run verify` gecti.

## 20. IIS Yayini ve Uygulama Guncellemesi

Canli IIS klasoru her yayinda silinmemelidir. Acik tarayici oturumlari onceki
build'in hashli lazy chunk dosyalarini kullanmaya devam edebilir. Klasor silinirse
bu istekler `404` olur ve kullanici ancak sert yenilemeyle toparlayabilir.

Guvenli yayin sirasi:

1. Production build alinir.
2. Yeni hashli JS, CSS ve asset dosyalari hedefe kopyalanir.
3. Eski hashli dosyalar acik oturumlar icin korunur.
4. `index.html` en son degistirilir.
5. Eski dosyalar yayin aninda degil, uygun bir saklama suresinden sonra temizlenir.

Kurum ici/local IIS yayini icin varsayilan profil kullanilir. Bu profil API'yi
dogrudan `http://10.0.0.100:7508/api` adresinden cagirir:

```powershell
npm run publish:iis -- -DestinationPath "D:\IIS\FurpaAngularUI"
```

Internete acik domain yayini icin `internet` profili secilir. Bu profil API
adresini ayni-origin `/api` yapar ve reverse proxy kuralli `web.config` uretir:

```powershell
npm run publish:iis -- -DestinationPath "D:\IIS\FurpaAngularUI" -BuildProfile internet
```

Yalniz build klasoru hazirlanacaksa kullanilacak komutlar:

```powershell
npm run build:local
npm run build:internet
```

`npm run build` geriye uyumluluk icin `build:local` ile aynidir.

Build daha once alinmissa tekrar almadan yayinlamak icin:

```powershell
npm run publish:iis -- -DestinationPath "D:\IIS\FurpaAngularUI" -SkipBuild
```

`-SkipBuild` kullanirken `dist` klasorunun en son hangi profille derlendiginden
emin olunmalidir. Profil karisikligini onlemek icin normal yayinda build adimini
atlamamak tercih edilir.

Hedef yol gercek IIS fiziksel yayin klasoruyle degistirilmelidir. Betik mevcut
klasoru silmez, dosyalari once kopyalar ve `index.html` dosyasini en son yeniler.
Kullanilmayan eski hashli JS/CSS dosyalari varsayilan olarak 14 gun korunur;
farkli saklama suresi gerekiyorsa komuta `-RetainDays 30` eklenebilir.

Uygulama production build kimligini ilk acilista ve pencere yeniden odaklaninca
kontrol eder. Periyodik sorgu yapmaz; art arda odak olaylari da 30 saniyelik
bekleme ile birlestirilir. Yeni build algilanirsa kullanicinin isini zorla kesmez; ekranda
`Yeni surum hazir` bildirimi ve `Guncelle` butonu gosterir. Buton normal yenilemeyle
yeni hashli dosyalara gecer, `Ctrl+Shift+R` gerekmez.

`public/web.config` icindeki `index.html`/uygulama cache politikasinin IIS'e
kopyalandigi ayrica kontrol edilmelidir. Proxy veya load balancer varsa ayni
no-cache davranisi bu katmanlarda da korunmalidir.

### Ayni origin API reverse proxy

Yalniz `build:internet` / `-BuildProfile internet` ile uretilen paket API'yi
dogrudan ozel ag adresinden cagirmak yerine `/api` goreli yolunu kullanir. Build
sonunda internet profiline ait `web.config`, bu yolu asagidaki adrese aktarir:

```text
Tarayici:  http://denetim.furpa.com.tr:31445/api/...
IIS:       http://10.0.0.100:7508/api/...
```

Bu yapi tarayicinin public bir adresten `10.0.0.100` ozel ag adresine dogrudan
istek atmasini engeller. Chrome Local Network Access denetimi ve CORS, tarayici
ile API arasinda devreye girmez; disaridan gorulen UI ve API origin'i aynidir.

`build:local` paketindeki `web.config` API reverse proxy kurali icermez. Kurum
ici istemci API'ye dogrudan gider; IIS tarafinda ARR kurulumu gerekmez.

IIS sunucusunda bir defaya mahsus su bilesenler kurulu olmalidir:

- IIS URL Rewrite Module 2
- Application Request Routing (ARR) 3
- ARR icinde `Enable Proxy` ayari

ARR proxy ayari yonetici PowerShell/cmd oturumunda su komutla da acilabilir:

```powershell
& "$env:windir\System32\inetsrv\appcmd.exe" set config `
  -section:system.webServer/proxy `
  /enabled:"True" `
  /preserveHostHeader:"False" `
  /commit:apphost
```

Kurulumdan sonra kontrol:

```text
http://denetim.furpa.com.tr:31445/api/auth/login
```

Bu adresin artik Angular `index.html` cevabi degil API cevabi vermesi gerekir.
`src/environments/environment.ts` gelistirme ortaminda dogrudan yerel API'yi
kullanmaya devam eder. Production local profil dogrudan API'yi, production
internet profili ise `/api` ayni-origin yolunu kullanir.

## 21. Commit Hazirligi

Commit oncesi kontrol:

```bash
git status --short
git diff --check
npm run verify
```

Commit mesaji genel formati:

```text
feat(scope): kisa aciklama
fix(scope): kisa aciklama
refactor(scope): kisa aciklama
docs(scope): kisa aciklama
```

Ornekler:

```text
feat(settings): sofor yonetimi ve e-irsaliye driver secimi ekle
fix(docs-menu): teknik depo onceligi gorevini menu eslesmesinden cikar
feat(reports): rapor tablolarini responsive alanlarla guncelle
docs(project): gelistirme rehberi ekle
```

## 22. Gelistirme Prensibi

Bu projede iyi ekran su demektir:

- Kullanici ne yapacagini hemen anlar.
- Teknik bilgiyle ugrastirilmaz.
- Yetkisi olmayan islemle karsilasmaz.
- Listeyi filtreler, sonucu gorur, detaya iner, gerekirse aksiyon alir.
- Kucuk ekranda da is akisi bozulmaz.
- API sozlesmesi ile frontend payloadlari birebir uyumludur.
- Build temiz gecer.

Yeni bir is eklerken en dogru baslangic cumlesi sudur:

```text
Bu endpoint kullaniciya hangi isi yaptiracak?
```

Cevap netse ekran sade olur. Cevap karisiksa once akis sadelestirilmeli, sonra kod yazilmalidir.

## 23. Olceklenebilirlik Icin Karar Rehberi

Yeni bir ihtiyacta dosya acmadan once asagidaki karar agaci kullanilir:

```text
Ayni davranis en az iki ekranda var mi?
  Hayir -> Feature component/helper icinde tut.
  Evet
    Is kurali mi?       -> Domain helper veya service.
    Liste davranisi mi? -> ApiTaskListPageBase / ApiListTableComponent.
    Baski oturumu mu?   -> document-print servisleri.
    Sadece deger mi?    -> design token.
    Gorsel varsayim mi? -> operational shell.
```

Abstraction yalniz tekrar var diye kurulmaz. Ortak API gercekten sabit bir
sozlesme sunmali ve feature'larin farkli is kurallarini gizlememelidir. Ornegin
tum liste ekranlarini tek dev component'e koymak yerine ortak filtre/tablo
iskeleti base class'ta, kolonlar ve sorgu feature'da kalir.

### Buyuk componentlerde yeni kodun yeri

Axata, fatura ve evrak duzenleme gibi buyuk componentlere yeni sorumluluk
eklerken su sirayla dusun:

1. Saf hesap veya donusumse `.util.ts` dosyasina cikar.
2. Bir veri grubunu yoneten gorunumse child component yap.
3. HTTP ve oturum yasam dongusu tekrar ediyorsa service yap.
4. Kolon veya sabit konfigurasyonsa `.config.ts`/`.columns.ts` dosyasina cikar.
5. Feature'a ozel state ana component'te kalabilir; global store acmak zorunlu degildir.

Child component API'si kucuk tutulur:

```ts
input.required<ReadonlyArray<RowDto>>();
output<RowDto>();
```

Alt component'in ayni veriyi yeniden API'den cekmesi yerine parent veriyi verir,
alt component kullanici olayini geri yollar. Bu, istek tekrarini ve state
uyusmazligini azaltir.

### Performans sinirlari

- Sayfa acilir acilmaz gerekli olmayan rapor endpointleri cagrilmaz.
- Aramalar en az iki karakter, debounce ve makul `take` ile calisir; barkod veya
  tam stok kodu gibi kesin aramalar domain sozlesmesine gore istisna olabilir.
- Buyuk listeler sayfalama, secili satir anahtari ve `trackBy` kullanir.
- Yuzlerce barkod tek event loop'ta uretilmez; chunk'lara bolunur.
- Ayni filtre icin eski HTTP cevabi yeni sonucu ezemez.
- Loading flag her cikis yolunda `finalize` veya ortak servis cleanup'i ile kapanir.

### Definition of done

Bir is ancak su kosullarda tamamlanmistir:

1. API request/response ve permission sozlesmesi dogru.
2. Normal, loading, empty, error ve yetkisiz durumlar calisiyor.
3. Masaustu ve dar ekran yerlesimi bozulmuyor.
4. Baskili bir akis ise ilk/son sayfa ve uzun veri test edildi.
5. Yeni ortak davranisin testi var.
6. `npm run verify` basarili.
7. Kullaniciya fiziksel veya operasyonel test gerektiren kisim acikca bildirildi.
