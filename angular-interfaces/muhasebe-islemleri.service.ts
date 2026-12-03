import { Observable } from 'rxjs';
import {
  MuhasebeGunlukKokpitDto,
  MuhasebeIzlemeHttpRequest,
  PosMikroMutabakatDto,
  PosMikroMutabakatHttpRequest,
  ZRaporYevmiyeMutabakatDto
} from './muhasebe-islemleri.dtos';

export interface IMuhasebeIslemleriService {
  getGunlukOzet(request: MuhasebeIzlemeHttpRequest): Observable<MuhasebeGunlukKokpitDto>;
  getPosMikroMutabakat(request: PosMikroMutabakatHttpRequest): Observable<PosMikroMutabakatDto>;
  getZRaporYevmiyeMutabakat(request: MuhasebeIzlemeHttpRequest): Observable<ZRaporYevmiyeMutabakatDto>;
}
