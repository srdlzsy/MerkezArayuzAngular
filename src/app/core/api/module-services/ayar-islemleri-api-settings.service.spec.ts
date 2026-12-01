import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { ApiRuntimeSettingSectionDto } from '@interfaces';

import { API_BASE_URL } from '../api-base-url.token';
import { AyarIslemleriService } from './ayar-islemleri.service';

describe('AyarIslemleriService API settings', () => {
  let httpTesting: HttpTestingController;
  let service: AyarIslemleriService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.test/api' },
      ],
    });
    httpTesting = TestBed.inject(HttpTestingController);
    service = TestBed.inject(AyarIslemleriService);
  });

  afterEach(() => httpTesting.verify());

  it('lists manageable runtime sections', () => {
    let result: ApiRuntimeSettingSectionDto[] = [];
    service
      .getApiRuntimeSettings()
      .subscribe((value: ApiRuntimeSettingSectionDto[]) => (result = value));

    const request = httpTesting.expectOne('https://api.test/api/ayar-islemleri/api-ayarlari');
    expect(request.request.method).toBe('GET');
    request.flush([section()]);

    expect(result[0].sectionName).toBe('GreenGrocerProductCases');
  });

  it('encodes section names and sends optimistic version on update', () => {
    service
      .updateApiRuntimeSetting('FaturaGoruntuleme:AutomaticSynchronization', {
        value: { enabled: true },
        expectedVersion: 3,
        changeReason: 'Zamanlama duzeltildi.',
      })
      .subscribe();

    const request = httpTesting.expectOne(
      'https://api.test/api/ayar-islemleri/api-ayarlari/bolumler/FaturaGoruntuleme%3AAutomaticSynchronization',
    );
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.expectedVersion).toBe(3);
    request.flush(section());
  });

  it('resets only the database override and requests history', () => {
    service
      .resetApiRuntimeSetting('DocumentFlowTracking', {
        expectedVersion: 2,
        changeReason: 'Dosya ayarina donuldu.',
      })
      .subscribe();

    const reset = httpTesting.expectOne(
      'https://api.test/api/ayar-islemleri/api-ayarlari/bolumler/DocumentFlowTracking/varsayilana-don',
    );
    expect(reset.request.method).toBe('POST');
    reset.flush(section());

    service.getApiRuntimeSettingHistory('DocumentFlowTracking', 25).subscribe();
    const history = httpTesting.expectOne(
      'https://api.test/api/ayar-islemleri/api-ayarlari/bolumler/DocumentFlowTracking/gecmis?take=25',
    );
    expect(history.request.method).toBe('GET');
    history.flush([]);
  });

  function section(): ApiRuntimeSettingSectionDto {
    return {
      sectionName: 'GreenGrocerProductCases',
      displayName: 'Manav Kasa Akisi',
      description: 'Test',
      category: 'Manav ve Depo',
      riskLevel: 'Yuksek',
      isCritical: true,
      source: 'Configuration',
      version: null,
      effectiveValue: { enabled: false },
      defaultValue: { enabled: false },
      fields: [],
      updatedBy: null,
      updatedAtUtc: null,
      changeReason: null,
    };
  }
});
