import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { EntegrasyonIslemleriService, HksOperationDto } from '../../../../core/api/module-services/entegrasyon-islemleri.service';
import { HksComponent } from './hks.component';

describe('HksComponent', () => {
  let fixture: ComponentFixture<HksComponent>;
  let sent: unknown;
  const operation: HksOperationDto = {
    code: 'GenelServisUlkeler', service: 'genel', name: 'GenelServisUlkeler',
    permissionCode: 'entegrasyon-islemleri.hks.references-view',
    isWrite: false, isEnabled: true, requestTemplate: { UlkeId: 0 }
  };

  beforeEach(async () => {
    sent = null;
    await TestBed.configureTestingModule({
      imports: [HksComponent],
      providers: [{
        provide: EntegrasyonIslemleriService,
        useValue: {
          getHksOperations: () => of([operation]),
          executeHksOperation: (_code: string, request: unknown) => {
            sent = request;
            return of({ IslemKodu: 'GTBWSRV0000001', Sonuc: [{ UlkeId: 90 }] });
          }
        }
      }]
    }).compileComponents();
    fixture = TestBed.createComponent(HksComponent);
    fixture.detectChanges();
  });

  it('submits the form values without exposing JSON and displays the response', async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('textarea')).toBeNull();
    const input = fixture.nativeElement.querySelector('.request-form input') as HTMLInputElement;
    input.value = '90';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.execute-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(sent).toEqual({ UlkeId: 90 });
    expect(fixture.nativeElement.textContent).toContain('Islem kodu: GTBWSRV0000001');
    expect(fixture.nativeElement.querySelector('.response-body')?.textContent).toContain('90');
  });
});
