import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  DonemAnaliziDto,
  EBelgeButunlukDto,
  IMuhasebeIslemleriService,
  KdvMatrahMutabakatDto,
  MuhasebeGunlukKokpitDto,
  MuhasebeIzlemeAralikHttpRequest,
  MuhasebeIzlemeHttpRequest,
  PosMikroMutabakatDto,
  PosMikroMutabakatHttpRequest,
  StokLojistikEtkisiDto,
  TahsilatBankaMutabakatDto,
  YevmiyeDetayHttpRequest,
  YevmiyeFisDetayDto,
  YevmiyeSaglikDto,
  ZRaporYevmiyeMutabakatDto
} from '@interfaces';

import { BaseApiService } from '../base-api.service';

@Injectable({ providedIn: 'root' })
export class MuhasebeIslemleriService extends BaseApiService implements IMuhasebeIslemleriService {
  getGunlukOzet(request: MuhasebeIzlemeHttpRequest): Observable<MuhasebeGunlukKokpitDto> {
    return this.getWithQuery('muhasebe-islemleri/izleme/gunluk-ozet', request);
  }

  getPosMikroMutabakat(request: PosMikroMutabakatHttpRequest): Observable<PosMikroMutabakatDto> {
    return this.getWithQuery('muhasebe-islemleri/izleme/pos-mikro-mutabakat', request);
  }

  getZRaporYevmiyeMutabakat(request: MuhasebeIzlemeHttpRequest): Observable<ZRaporYevmiyeMutabakatDto> {
    return this.getWithQuery('muhasebe-islemleri/izleme/z-rapor-yevmiye-mutabakat', request);
  }

  getDonemAnalizi(request: MuhasebeIzlemeAralikHttpRequest): Observable<DonemAnaliziDto> {
    return this.getWithQuery('muhasebe-islemleri/izleme/donem-analizi', request);
  }

  getTahsilatBankaMutabakat(request: MuhasebeIzlemeAralikHttpRequest): Observable<TahsilatBankaMutabakatDto> {
    return this.getWithQuery('muhasebe-islemleri/izleme/tahsilat-banka-mutabakat', request);
  }

  getKdvMatrahMutabakat(request: MuhasebeIzlemeAralikHttpRequest): Observable<KdvMatrahMutabakatDto> {
    return this.getWithQuery('muhasebe-islemleri/izleme/kdv-matrah-mutabakat', request);
  }

  getEBelgeButunluk(request: MuhasebeIzlemeAralikHttpRequest): Observable<EBelgeButunlukDto> {
    return this.getWithQuery('muhasebe-islemleri/izleme/ebelge-butunluk', request);
  }

  getYevmiyeSaglik(request: MuhasebeIzlemeAralikHttpRequest): Observable<YevmiyeSaglikDto> {
    return this.getWithQuery('muhasebe-islemleri/izleme/yevmiye-saglik', request);
  }

  getYevmiyeDetay(request: YevmiyeDetayHttpRequest): Observable<YevmiyeFisDetayDto> {
    return this.getWithQuery('muhasebe-islemleri/izleme/yevmiye-detay', request);
  }

  getStokLojistikEtkisi(request: MuhasebeIzlemeAralikHttpRequest): Observable<StokLojistikEtkisiDto> {
    return this.getWithQuery('muhasebe-islemleri/izleme/stok-lojistik-etkisi', request);
  }
}
