import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  HomePriorityPage, HomePriorityDocumentQuery,
  HomeWarehousePrioritiesDto,
  HomeWarehousePrioritiesHttpRequest
} from '@interfaces';

import { BaseApiService } from '../base-api.service';

@Injectable({
  providedIn: 'root'
})
export class HomeService extends BaseApiService {
  getPriorityDocuments(request: HomePriorityDocumentQuery): Observable<HomePriorityPage> {
    return this.getWithQuery<HomePriorityPage, HomePriorityDocumentQuery>(
      'home/depo-oncelikleri/evraklar', request
    );
  }

  getWarehousePriorities(
    request: HomeWarehousePrioritiesHttpRequest
  ): Observable<HomeWarehousePrioritiesDto> {
    return this.getWithQuery<HomeWarehousePrioritiesDto, HomeWarehousePrioritiesHttpRequest>(
      'home/depo-oncelikleri',
      request
    );
  }
}
