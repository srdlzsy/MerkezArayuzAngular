import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';

import { EntegrasyonIslemleriService, HksOperationDto } from '../../../../core/api/module-services/entegrasyon-islemleri.service';
import { HksComponent } from './hks.component';

describe('HksComponent', () => {
  let fixture: ComponentFixture<HksComponent>;
  let sent: unknown;
  let api: jasmine.SpyObj<EntegrasyonIslemleriService>;
  const operation: HksOperationDto = {
    code: 'GenelServisUlkeler', service: 'genel', name: 'GenelServisUlkeler',
    permissionCode: 'entegrasyon-islemleri.hks.references-view',
    isWrite: false, isEnabled: true, requestTemplate: { UlkeId: 0 }
  };

  beforeEach(async () => {
    sent = null;
    api = jasmine.createSpyObj<EntegrasyonIslemleriService>('hksApi', ['getHksOperations', 'executeHksOperation']);
    api.getHksOperations.and.returnValue(of([operation]));
    api.executeHksOperation.and.callFake((_code, request) => {
      sent = request;
      return of({ IslemKodu: 'GTBWSRV0000001', Sonuc: [{ UlkeId: 90 }] });
    });
    await TestBed.configureTestingModule({
      imports: [HksComponent],
      providers: [{
        provide: EntegrasyonIslemleriService,
        useValue: api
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

  it('keeps the operation and request fixed until its response arrives', () => {
    const pending = new Subject<unknown>();
    api.executeHksOperation.and.returnValue(pending);
    const component = fixture.componentInstance;
    component['execute']();
    component['chooseGroup']('bildirim');
    component['select']({ ...operation, code: 'Other' });
    component['refresh']();
    component['change'](['UlkeId'], 0, '12');
    fixture.detectChanges();

    expect(component['selected']()?.code).toBe(operation.code);
    expect(component['group']()).toBe('genel');
    expect(component['request']).toEqual({ UlkeId: 0 });
    expect(api.getHksOperations).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('.request-form input').matches(':disabled')).toBeTrue();
    pending.next({ IslemKodu: 'Completed' });
    pending.complete();
    expect(component['running']()).toBeFalse();
    expect(component['responseCode']()).toBe('Completed');
  });

  it('keeps a cleared date input as a date and serializes the replacement date', async () => {
    const component = fixture.componentInstance;
    component['select']({ ...operation, code: 'DateQuery', requestTemplate: { Tarih: '2026-12-21T00:00:00' } });
    fixture.detectChanges();
    await fixture.whenStable();
    const input = fixture.nativeElement.querySelector('input[type="date"]') as HTMLInputElement;
    input.value = '';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(input.type).toBe('date');
    expect(component['request']).toEqual({ Tarih: '' });
    input.value = '2026-12-22';
    input.dispatchEvent(new Event('input'));
    component['execute']();
    expect(sent).toEqual({ Tarih: '2026-12-22T00:00:00' });
  });

  it('creates unique row identifiers without randomUUID and preserves them on refresh', () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis.crypto, 'randomUUID');
    Object.defineProperty(globalThis.crypto, 'randomUUID', { configurable: true, value: undefined });
    try {
      const component = fixture.componentInstance;
      const write = { ...operation, code: 'Write', isWrite: true, requestTemplate: [{ UniqueId: '', Items: [0] }] };
      api.getHksOperations.and.returnValue(of([write]));
      component['select'](write);
      component['addRow']([]);
      component['addRow']([1, 'Items']);
      const request = component['request'] as { UniqueId: string; Items: number[] }[];
      expect(request[0].UniqueId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
      expect(request[0].UniqueId).not.toBe(request[1].UniqueId);
      expect(request[1].Items).toEqual([0, 0]);
      component['refresh']();
      expect(component['request']).toBe(request);
    } finally {
      if (descriptor) Object.defineProperty(globalThis.crypto, 'randomUUID', descriptor);
      else Reflect.deleteProperty(globalThis.crypto, 'randomUUID');
    }
  });
});
