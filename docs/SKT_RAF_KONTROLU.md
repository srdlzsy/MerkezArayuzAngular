# SKT Raf Kontrolu - Istemci Sozlesmesi

## Kayit ve Liste

- Modul rotasi: `/stok-islemleri/skt-raf-kontrolu`.
- API: `/api/stok-islemleri/skt-raf-kontrolu`.
- Her sube + urun + SKT icin son gozlem listelenir. Farkli SKT'ler ayri kayitlarda da korunur.
- Ayni tarihi yeniden kontrol etmek miktari gunceller; onceki miktarla toplamaz.
- Miktar gercek stok degil, son gozlenen raf miktaridir. Satislardan otomatik dusulmez.
- Yeni kontrol mevcut POST sozlesmesi ve `clientRequestId` ile gonderilir.
- `requiresIntegerQuantity` bilgisi ADET disindaki tam sayili birimlerde de korunur.

## Kapatma ve Silme

- Satir komutlari: yeniden kontrol, aksiyon, takibi kapat, kaydi sil (iptal), gecmis.
- Kapatma `TrackingClosed`, silme `RecordCancelled` aksiyonudur.
- `POST /{checkId}/aksiyonlar` govdesi: `batchId`, `type`, `note`; miktar null olur.
- En az 5 karakter neden zorunludur. Onaylanmadan istek gonderilmez.
- Gecmis fiziksel silinmez; kapanan satir aktif listeden ve sayaclardan cikar.
- Kapatilan tarihin daha eski gozlemi kendiliginden yeniden aktiflesmez.
- Eski satira aksiyon `409 / EXPIRY_SHELF_BATCH_CHANGED` donerse liste yenilenmelidir.
- `GET /gecmis?warehouseNo=...&stockCode=...&take=50` onceki gozlemleri ve gerekceleri doner.

## Yetki ve Yayin

- `page/list`: ekran ve liste; `create`: yeni gozlem ve yeniden kontrol.
- `update`: aksiyon, kapatma ve iptal; `detail`: gecmis.
- Depo kapsami API tarafinda sinirlanir. `all-warehouses` olmayan kullanici baska subeye yazamaz.
- Once yeni API, sonra Angular ve terminal paketi yayinlanir. Eski terminal kayit sozlesmesi korunur.
- Bu duzeltme icin ek tablo/migration gerekmez; ilk SKT migration'i uygulanmis olmalidir.
- Onceden gizlenen farkli tarihler yeniden gorunebilir. Rafta kalmayanlar kontrol edilerek kapatilir.
