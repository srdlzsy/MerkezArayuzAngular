import type { Type } from '@angular/core';

import { FiyatetiketComponent } from './a4-fiyat-etiketi/fiyatetiket.component';
import { A5DortluFiyatEtiketiComponent } from './a5-dortlu-fiyat-etiketi/a5-dortlu-fiyat-etiketi.component';
import { A5GrupKampanyaEtiketiComponent } from './a5-grup-kampanya-etiketi/a5-grup-kampanya-etiketi.component';
import { A5IkiliFurparaKartEtiketiComponent } from './a5-ikili-furpara-kart-etiketi/a5-ikili-furpara-kart-etiketi.component';
import { A5IkiliAyinUrunuFiyatEtiketi } from './a5-ikili-ayin-urunu-fiyat-etiketi/a5-ikili-ayin-urunu-fiyat-etiketi';
import { A5IkiliFiyatEtiketiComponent } from './a5-ikili-fiyat-etiketi/a5-ikili-fiyat-etiketi.component';
import { A5PromosyonEtiketiComponent } from './a5-promosyon-etiketi/a5-promosyon-etiketi.component';
import { A5TekliFiyatEtiketiComponent } from './a5-tekli-fiyat-etiketi/a5-tekli-fiyat-etiketi.component';
import { KompaktFiyatEtiketiComponent } from './kompakt-fiyat-etiketi/kompakt-fiyat-etiketi.component';
import { MarkaIndirimKartiComponent } from './marka-indirim-karti/marka-indirim-karti.component';
import { RafEtiketA5Component } from './raf-etiket-a5/raf-etiket-a5.component';
import { RafetiketiComponent } from './raf-etiketi/rafetiketi.component';
import { SerbestAfisEtiketiComponent } from './serbest-afis-etiketi/serbest-afis-etiketi.component';

export interface IEtiketTipiConfig {
  etiketIsmi: string;
  etiketTipi: string;
  ozelCss: string;
  sunumTipi:
    | 'rack_label'
    | 'rack_label_a4'
    | 'rack_label_a5_landscape'
    | 'a4_pricelabel'
    | 'a5_pricelabel'
    | 'a5_quad_pricelabel'
    | 'a5_six_pricelabel'
    | 'a4_eight_pricelabel'
    | 'a5_cardlabel'
    | 'a5_single_pricelabel'
    | 'a5_pricelabel_advantage'
    | 'a5_pricelabel_advantage_product'
    | 'a5_promo_pricelabel'
    | 'a5_promo_banner'
    | 'a4_promo_banner'
    | 'a4_poster_vertical'
    | 'a4_announcement_poster'
    | 'a5_manual_price_poster'
    | 'a5_brand_discount_card'
    | 'a4_dual_brand_discount_card'
    | 'unsupported';
  kategori: 'raf' | 'fiyat' | 'kampanya';
  formatEtiketi: string;
  manuelTasarim?: boolean;
  urunSartsiz?: boolean;
  veriKumesi?: 'tum-urunler' | 'promosyonlu-urunler';
  kullanimaHazir: boolean;
  component: Type<unknown> | null;
  sayfaKapasitesi: number;
  aciklama: string;
}

export const ETIKET_TIPLERI: readonly IEtiketTipiConfig[] = [
  {
    etiketIsmi: 'Raf Etiketi',
    etiketTipi: 'rack_label',
    ozelCss: '/assets/rack-label-print.css',
    sunumTipi: 'rack_label',
    kategori: 'raf',
    formatEtiketi: 'Tekli raf',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: RafetiketiComponent,
    sayfaKapasitesi: 1,
    aciklama: 'Tekli raf etiketi baski onizlemesi ve yazdirma akisi.'
  },
  {
    etiketIsmi: 'Raf Etiketi A5',
    etiketTipi: 'rack_label_a4',
    ozelCss: '/assets/rack-label-a4-print.css',
    sunumTipi: 'rack_label_a4',
    kategori: 'raf',
    formatEtiketi: 'A4 / 12 adet',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: RafEtiketA5Component,
    sayfaKapasitesi: 12,
    aciklama: 'Coklu raf etiketi sayfa duzeni ile baski alir.'
  },
  {
    etiketIsmi: 'Raf Etiketi A5 (%100 - Dikey Besleme)',
    etiketTipi: 'rack_label_a5_landscape',
    ozelCss: '/assets/rack-label-a5-landscape-print.css',
    sunumTipi: 'rack_label_a5_landscape',
    kategori: 'raf',
    formatEtiketi: 'A5 yatay',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: false,
    component: RafEtiketA5Component,
    sayfaKapasitesi: 12,
    aciklama: 'Yazici suruculerinde tutarli sonuc vermedigi icin kullanima kapatildi.'
  },
  {
    etiketIsmi: 'A4 Fiyat Etiketi',
    etiketTipi: 'a4_pricelabel',
    ozelCss: '/assets/a4-price-label-print.css',
    sunumTipi: 'a4_pricelabel',
    kategori: 'fiyat',
    formatEtiketi: 'A4 dikey',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: FiyatetiketComponent,
    sayfaKapasitesi: 1,
    aciklama: 'A4 fiyat etiketi baski sabloni.'
  },
  {
    etiketIsmi: 'A4 Sekizli Fiyat Etiketi',
    etiketTipi: 'a4_eight_pricelabel',
    ozelCss: '/assets/a4-eight-price-print.css',
    sunumTipi: 'a4_eight_pricelabel',
    kategori: 'fiyat',
    formatEtiketi: 'A4 / 8 adet',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: KompaktFiyatEtiketiComponent,
    sayfaKapasitesi: 8,
    aciklama: 'A4 dikey sayfada iki sutun ve dort satirlik orta boy fiyat etiketi.'
  },
  {
    etiketIsmi: 'A4 Furpara Kart Etiketi',
    etiketTipi: 'a4_cardlabel',
    ozelCss: '/assets/a4-price-label-print.css',
    sunumTipi: 'unsupported',
    kategori: 'fiyat',
    formatEtiketi: 'A4 dikey',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: false,
    component: null,
    sayfaKapasitesi: 1,
    aciklama: 'Bu tip icin ozel sablon component henuz eklenmedi.'
  },
  {
    etiketIsmi: 'A5 Ikili Fiyat Etiketi',
    etiketTipi: 'a5_pricelabel',
    ozelCss: '/assets/a5-dual-price-print.css',
    sunumTipi: 'a5_pricelabel',
    kategori: 'fiyat',
    formatEtiketi: 'A5 / 2 adet',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: A5IkiliFiyatEtiketiComponent,
    sayfaKapasitesi: 2,
    aciklama: 'A5 ikili fiyat etiketi sabloni.'
  },
  {
    etiketIsmi: 'A5 Dortlu Fiyat Etiketi',
    etiketTipi: 'a5_quad_pricelabel',
    ozelCss: '/assets/a5-quad-price-print.css',
    sunumTipi: 'a5_quad_pricelabel',
    kategori: 'fiyat',
    formatEtiketi: 'A5 / 4 adet',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: A5DortluFiyatEtiketiComponent,
    sayfaKapasitesi: 4,
    aciklama: 'A5 uzerine dortlu fiyat etiketi sabloni.'
  },
  {
    etiketIsmi: 'A5 Altili Fiyat Etiketi',
    etiketTipi: 'a5_six_pricelabel',
    ozelCss: '/assets/a5-six-price-print.css',
    sunumTipi: 'a5_six_pricelabel',
    kategori: 'fiyat',
    formatEtiketi: 'A5 / 6 adet',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: KompaktFiyatEtiketiComponent,
    sayfaKapasitesi: 6,
    aciklama: 'A5 yatay sayfada uc sutun ve iki satirlik kompakt fiyat etiketi.'
  },
  {
    etiketIsmi: 'A5 Ikili Ayin Urunu Fiyat Etiketi',
    etiketTipi: 'a5_pricelabel_advantage_product',
    ozelCss: '/assets/a5-advantage-print_product.css',
    sunumTipi: 'a5_pricelabel_advantage_product',
    kategori: 'fiyat',
    formatEtiketi: 'A5 / 2 adet',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: A5IkiliAyinUrunuFiyatEtiketi,
    sayfaKapasitesi: 2,
    aciklama: 'A5 ikili ayin urunu fiyat etiketi sabloni.'
  },
  {
    etiketIsmi: 'A5 Ikili Furpara Kart Etiketi',
    etiketTipi: 'a5_cardlabel',
    ozelCss: '/assets/a5-dual-price-print.css',
    sunumTipi: 'a5_cardlabel',
    kategori: 'fiyat',
    formatEtiketi: 'A5 / 2 adet',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: A5IkiliFurparaKartEtiketiComponent,
    sayfaKapasitesi: 2,
    aciklama: 'A5 ikili Furpara Kart etiketi sabloni.'
  },
  {
    etiketIsmi: 'A5 Tekli Fiyat Etiketi',
    etiketTipi: 'a5_single_pricelabel',
    ozelCss: '/assets/a5-dual-price-print.css',
    sunumTipi: 'a5_single_pricelabel',
    kategori: 'fiyat',
    formatEtiketi: 'A5 tekli',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: A5TekliFiyatEtiketiComponent,
    sayfaKapasitesi: 1,
    aciklama: 'A5 tekli fiyat etiketi sabloni.'
  },
  {
    etiketIsmi: 'A5 Tekli Furpara Kart Etiketi',
    etiketTipi: 'a5_single_cardlabel',
    ozelCss: '/assets/a5-dual-price-print.css',
    sunumTipi: 'unsupported',
    kategori: 'fiyat',
    formatEtiketi: 'A5 tekli',
    veriKumesi: 'tum-urunler',
    kullanimaHazir: false,
    component: null,
    sayfaKapasitesi: 1,
    aciklama: 'Bu tip icin tekli kart etiketi componenti henuz eklenmedi.'
  },
  {
    etiketIsmi: 'A5 Yatay Promosyon Etiketi',
    etiketTipi: 'a5_promo_pricelabel',
    ozelCss: '/assets/a5-promo-label-print.css',
    sunumTipi: 'a5_promo_pricelabel',
    kategori: 'kampanya',
    formatEtiketi: 'A5 yatay',
    manuelTasarim: true,
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: A5PromosyonEtiketiComponent,
    sayfaKapasitesi: 1,
    aciklama: 'Sol tarafta fiyat ve yasal bilgiler, sag tarafta FURPA logosu ve kampanya mesaji.'
  },
  {
    etiketIsmi: 'A5 Yatay Grup Kampanya Karti',
    etiketTipi: 'a5_promo_banner',
    ozelCss: '/assets/a5-promo-label-print.css',
    sunumTipi: 'a5_promo_banner',
    kategori: 'kampanya',
    formatEtiketi: 'A5 yatay',
    manuelTasarim: true,
    urunSartsiz: true,
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: A5GrupKampanyaEtiketiComponent,
    sayfaKapasitesi: 1,
    aciklama: 'Ayni urun grubu veya cesitleri icin raf onu A5 yatay kampanya baslik karti.'
  },
  {
    etiketIsmi: 'A4 Yatay Kampanya Kartı',
    etiketTipi: 'a4_promo_banner',
    ozelCss: '/assets/a4-promo-banner-print.css',
    sunumTipi: 'a4_promo_banner',
    kategori: 'kampanya',
    formatEtiketi: 'A4 yatay',
    manuelTasarim: true,
    urunSartsiz: true,
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: A5GrupKampanyaEtiketiComponent,
    sayfaKapasitesi: 1,
    aciklama: 'Urun yuklemeden baslik, indirim mesaji ve alt not ile A4 yatay kampanya karti.'
  },
  {
    etiketIsmi: 'A4 Dikey Fırsat Afişi',
    etiketTipi: 'a4_poster_vertical',
    ozelCss: '/assets/a4-poster-vertical-print.css',
    sunumTipi: 'a4_poster_vertical',
    kategori: 'kampanya',
    formatEtiketi: 'A4 dikey',
    manuelTasarim: true,
    urunSartsiz: true,
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: SerbestAfisEtiketiComponent,
    sayfaKapasitesi: 1,
    aciklama: 'Urun yuklemeden vitrin, kapi ve reyon basi icin dikey A4 firsat afisi.'
  },
  {
    etiketIsmi: 'A4 Dikey Mağaza Duyuru Afişi',
    etiketTipi: 'a4_announcement_poster',
    ozelCss: '/assets/a4-poster-vertical-print.css',
    sunumTipi: 'a4_announcement_poster',
    kategori: 'kampanya',
    formatEtiketi: 'A4 dikey',
    manuelTasarim: true,
    urunSartsiz: true,
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: SerbestAfisEtiketiComponent,
    sayfaKapasitesi: 1,
    aciklama: 'Kasa kapali, calisma saatleri, poset veya reyon duyurulari icin urun sartsiz A4 afis.'
  },
  {
    etiketIsmi: 'A5 Yatay Serbest Fiyat Afişi',
    etiketTipi: 'a5_manual_price_poster',
    ozelCss: '/assets/a5-promo-label-print.css',
    sunumTipi: 'a5_manual_price_poster',
    kategori: 'kampanya',
    formatEtiketi: 'A5 yatay',
    manuelTasarim: true,
    urunSartsiz: true,
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: SerbestAfisEtiketiComponent,
    sayfaKapasitesi: 1,
    aciklama: 'Urun yuklemeden eski/yeni fiyat, birim ve katlama payi ile raf onu A5 fiyat afisi.'
  },
  {
    etiketIsmi: 'A5 Yatay Marka İndirim Kartı (Kesik Köşe)',
    etiketTipi: 'a5_brand_discount_card',
    ozelCss: '/assets/a5-promo-label-print.css',
    sunumTipi: 'a5_brand_discount_card',
    kategori: 'kampanya',
    formatEtiketi: 'A5 yatay',
    manuelTasarim: true,
    urunSartsiz: true,
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: MarkaIndirimKartiComponent,
    sayfaKapasitesi: 1,
    aciklama: 'Kesik koseli cerceve ve katlama payi ile marka/cesit indirim raf karti (urun sartsiz).'
  },
  {
    etiketIsmi: 'A4 İkili Marka İndirim Kartı (2×A5 Kesik Köşe)',
    etiketTipi: 'a4_dual_brand_discount_card',
    ozelCss: '/assets/a4-poster-vertical-print.css',
    sunumTipi: 'a4_dual_brand_discount_card',
    kategori: 'kampanya',
    formatEtiketi: 'A4 / 2×A5',
    manuelTasarim: true,
    urunSartsiz: true,
    veriKumesi: 'tum-urunler',
    kullanimaHazir: true,
    component: MarkaIndirimKartiComponent,
    sayfaKapasitesi: 2,
    aciklama: 'Tek A4 dikey sayfada ortadan kesim cizgili 2 adet kesik koseli marka indirim karti.'
  }
];
