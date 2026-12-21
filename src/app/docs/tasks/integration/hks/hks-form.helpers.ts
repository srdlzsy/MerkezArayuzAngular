export type HksPath = (string | number)[];

const operationNames: Record<string, string> = {
  GenelServisIller: 'Iller', GenelServisIlceler: 'Ilceler', GenelServisBeldeler: 'Beldeler',
  GenelServisUlkeler: 'Ulkeler', GenelServisHalIciIsyeri: 'Hal ici is yerleri',
  GenelServisIsletmeTurleri: 'Isletme turleri', GenelServisDepolar: 'Depolar',
  GenelServisSubeler: 'Subeler', UrunServiceMalinNiteligi: 'Mal nitelikleri',
  UrunServiceUretimSekilleri: 'Uretim sekilleri', UrunServiceUrunBirimleri: 'Urun birimleri',
  UrunServiceUrunCinsleri: 'Urun cinsleri', UrunServiceUrunMiktarBirimleri: 'Miktar birimleri',
  UrunServiceUrunler: 'Urunler', BildirimServisBelgeTipleriListesi: 'Belge tipleri',
  BildirimServisBildirimEtiket: 'Bildirim etiketi', BildirimServisBildirimTurleri: 'Bildirim turleri',
  BildirimServisBildirimcininYaptigiBildirimListesi: 'Yaptigimiz bildirimler',
  BildirimServisBildirimciyeYapilanBildirimListesi: 'Bize yapilan bildirimler',
  BildirimServisKayitliKisiSorgu: 'Kayitli kisi sorgusu',
  BildirimServisReferansKunyeler: 'Referans kunyeler', BildirimServisSifatListesi: 'Sifat listesi',
  BildirimServisTopluKunye: 'Toplu kunye sorgusu', BildirimServisBildirimKaydet: 'Yeni bildirim kaydi'
};

const fieldNames: Record<string, string> = {
  Id: 'Numara', IlId: 'Il', IlceId: 'Ilce', BeldeId: 'Belde', UlkeId: 'Ulke',
  DepoId: 'Depo', SubeId: 'Sube', IsletmeId: 'Isletme', UrunId: 'Urun',
  MalinKodNo: 'Urun kodu', MalinCinsiId: 'Urun cinsi', MalinMiktari: 'Miktar',
  MiktarBirimId: 'Miktar birimi', MalinSatisFiyat: 'Satis fiyati',
  MalinNiteligi: 'Urun niteligi', GelenUlkeId: 'Geldigi ulke',
  UretimIlId: 'Uretim ili', UretimIlceId: 'Uretim ilcesi', UretimBeldeId: 'Uretim beldesi',
  UretimSekli: 'Uretim sekli', BildirimTuru: 'Bildirim turu',
  BildirimciBilgileri: 'Bildirimci', IkinciKisiBilgileri: 'Ikinci kisi',
  BildirimMalBilgileri: 'Urun bilgileri', MalinGidecekYerBilgileri: 'Gidecegi yer',
  ReferansBildirimKunyeNo: 'Referans kunye numarasi', UniqueId: 'Benzersiz islem numarasi',
  IslemKodu: 'Islem kodu', HataKodlari: 'Hatalar', Sonuc: 'Sonuc',
  KunyeNo: 'Kunye numarasi', KunyeNumarasi: 'Kunye numarasi',
  BaslangicTarihi: 'Baslangic tarihi', BitisTarihi: 'Bitis tarihi',
  Tarih: 'Tarih', Ad: 'Ad', Soyad: 'Soyad', Unvan: 'Unvan',
  VergiNo: 'Vergi numarasi', TcKimlikNo: 'T.C. kimlik numarasi',
  Vkn: 'Vergi numarasi', Tckn: 'T.C. kimlik numarasi',
  AnalizeGonderilecekMi: 'Analize gonderilsin', Mesaj: 'Mesaj'
};

export function hksLabel(name: string): string {
  return operationNames[name] ?? fieldNames[name] ?? name
    .replace(/^(GenelServis|UrunService|BildirimServis)/, '')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2');
}

export function hksEntries(value: unknown): [string, unknown][] {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? Object.entries(value) : [];
}

export function hksAt(value: unknown, path: HksPath): unknown {
  return path.reduce<unknown>((node, key) =>
    node !== null && typeof node === 'object' ? (node as Record<string | number, unknown>)[key] : undefined,
  value);
}

export function hksTemplateAt(value: unknown, path: HksPath): unknown {
  return path.reduce<unknown>((node, key) => {
    if (Array.isArray(node) && typeof key === 'number') return node[key] ?? node[0];
    return node !== null && typeof node === 'object'
      ? (node as Record<string | number, unknown>)[key] : undefined;
  }, value);
}

export function hksSet(value: unknown, path: HksPath, next: unknown): void {
  const parent = hksAt(value, path.slice(0, -1));
  const key = path.at(-1);
  if (parent !== null && typeof parent === 'object' && key !== undefined) {
    (parent as Record<string | number, unknown>)[key] = next;
  }
}

export function hksClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function hksInputType(value: unknown): 'checkbox' | 'number' | 'date' | 'text' {
  if (typeof value === 'boolean') return 'checkbox';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value)) return 'date';
  return 'text';
}

export function hksFormValue(value: unknown, raw: string | number | boolean | null): unknown {
  if (typeof value === 'boolean') return raw === true;
  if (typeof value === 'number') {
    if (raw === '' || raw === null) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (hksInputType(value) === 'date') return raw ? `${raw}T00:00:00` : '';
  return raw;
}

export function hksDisplayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'boolean') return value ? 'Evet' : 'Hayir';
  return String(value);
}
