import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  IMuhasebeIslemleriService,
  MuhasebeGunlukKokpitDto,
  MuhasebeIzlemeHttpRequest,
  PosMikroMutabakatDto,
  PosMikroMutabakatHttpRequest,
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
}
