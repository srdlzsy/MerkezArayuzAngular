import { Observable } from 'rxjs';
import {
  DonemAnaliziDto,
  EBelgeButunlukDto,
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
} from './muhasebe-islemleri.dtos';

export interface IMuhasebeIslemleriService {
  getGunlukOzet(request: MuhasebeIzlemeHttpRequest): Observable<MuhasebeGunlukKokpitDto>;
  getPosMikroMutabakat(request: PosMikroMutabakatHttpRequest): Observable<PosMikroMutabakatDto>;
  getZRaporYevmiyeMutabakat(request: MuhasebeIzlemeHttpRequest): Observable<ZRaporYevmiyeMutabakatDto>;
  getDonemAnalizi(request: MuhasebeIzlemeAralikHttpRequest): Observable<DonemAnaliziDto>;
  getTahsilatBankaMutabakat(request: MuhasebeIzlemeAralikHttpRequest): Observable<TahsilatBankaMutabakatDto>;
  getKdvMatrahMutabakat(request: MuhasebeIzlemeAralikHttpRequest): Observable<KdvMatrahMutabakatDto>;
  getEBelgeButunluk(request: MuhasebeIzlemeAralikHttpRequest): Observable<EBelgeButunlukDto>;
  getYevmiyeSaglik(request: MuhasebeIzlemeAralikHttpRequest): Observable<YevmiyeSaglikDto>;
  getYevmiyeDetay(request: YevmiyeDetayHttpRequest): Observable<YevmiyeFisDetayDto>;
  getStokLojistikEtkisi(request: MuhasebeIzlemeAralikHttpRequest): Observable<StokLojistikEtkisiDto>;
}
