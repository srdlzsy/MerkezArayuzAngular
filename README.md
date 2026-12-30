# Furpa Merkez • Angular

## İlk inceleme

- [Proje akışı](PROJE_GELISTIRME_REHBERI.md) · [UI standartları](docs/UI_GELISTIRME_STANDARTLARI.md) · [API sözleşmesi](API_SOZLESME_REFERANSI.md) · [İstek ve yanıt örnekleri](UI_API_DOKUMANI.md)
- [Modül ve controller dizini](https://github.com/srdlzsy/MerkezAp-/blob/main/docs/MODUL_REHBERI.md) · [Sunucu rehberleri](https://github.com/srdlzsy/MerkezAp-/blob/main/docs/README.md)
- [Şube seçimi ve kasa analizi](YENI_KASA_ANALIZLERI.md) · [Mal kabul ve fark iadesi](DEPO_MAL_KABUL_BARKOD_VE_FARK_IADESI.md) · [Barkod](docs/BARKOD_COZUMLEME_VE_ARAMA_REHBERI.md) · [SKT](docs/SKT_RAF_KONTROLU.md)
- [Trendyol Go](TRENDYOL_GO_ENTEGRASYONU.md) · [AXATA](AXATA_ENTEGRASYON_ALTYAPISI.md) · [Worker müdahalesi](WORKER_YONETIM_VE_MUDAHALE_REHBERI.md)

Bir hatayı izlerken önce Ağ sekmesinde istek yolu, durum kodu ve depo filtresini kontrol edin. HTTP yolunu `src/app/core/api/module-services` içinde, servisi çağıran bileşeni `src/app/docs/tasks` altında arayın. DTO, yetki ve görünürlük kontrollerini ayrı ayrı doğrulayın.

Ortak rehberler API deposunun `docs` klasöründen gelir. Değişiklikleri kaynakta yapın ve API deposundan `./tools/Sync-ClientDocs.ps1` ile kontrol edin. Bağlantısı GitHub'a giden ortak belgeler için API deposunda okuma erişimi gerekir.

## Klasorler

- `src/app/core/api/module-services`: backend modullerine gore Angular servisleri
- `angular-interfaces`: UI DTO ve API contract tipleri
- `src/app/docs`: gorev ekranlari, registry ve endpoint referanslari
- `src/environments`: ortam bazli API base url ayarlari

## Gelistirme

```bash
npm install
npm start
```

Detayli proje akisi, yeni modul ekleme adimlari ve gelistirme kurallari icin
[`PROJE_GELISTIRME_REHBERI.md`](PROJE_GELISTIRME_REHBERI.md) dosyasina bakin.

Dogrulama:

```bash
npm run build
npm run test:ci
```

## Bu temizlikte ne degisti

- Guncel OpenAPI ile uyumsuz eski endpoint gosterimleri temizlendi.
- Kullanilmayan placeholder servisler kaldirildi.
- Kullanilmayan DTO siniflari ve eski yorum/ornek bloklari sadelelestirildi.
- Daginik markdown dosyalari tek README altinda toplandi.
