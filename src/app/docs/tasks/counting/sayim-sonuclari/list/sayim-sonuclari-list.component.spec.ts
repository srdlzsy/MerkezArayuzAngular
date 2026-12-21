import { Dialog } from '@angular/cdk/dialog';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';

import { SayimIslemleriService } from '../../../../../core/api/module-services/sayim-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { SafeCreateRecoveryService } from '../../../core/safe-create-recovery.service';
import { SayimSonuclariListComponent } from './sayim-sonuclari-list.component';

describe('SayimSonuclariListComponent date presets', () => {
  beforeEach(() => sessionStorage.clear());

  it('shows the standard shortcuts and loads the range without overriding the session warehouse', () => {
    const getSayimSonuclariListe = jasmine.createSpy('getSayimSonuclariListe').and.returnValue(of([]));
    TestBed.configureTestingModule({
      imports: [SayimSonuclariListComponent],
      providers: [
        { provide: SayimIslemleriService, useValue: { getSayimSonuclariListe } },
        { provide: AuthService, useValue: { currentUser: signal({ depoNo: 110, permissions: [] }) } },
        { provide: Dialog, useValue: {} },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
        { provide: SafeCreateRecoveryService, useValue: { getOperationCode: () => null, recover: () => null } }
      ]
    });
    const fixture = TestBed.createComponent(SayimSonuclariListComponent);
    fixture.detectChanges();
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('.preset-chip')) as HTMLButtonElement[];
    expect(buttons.map((button) => button.textContent?.trim())).toEqual([
      'Bugün', 'Dün', 'Son 7 Gün', 'Son 30 Gün', 'Bu Ay'
    ]);

    buttons[1].click();
    fixture.detectChanges();
    const inputs = fixture.nativeElement.querySelectorAll('input[type="date"]') as NodeListOf<HTMLInputElement>;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayValue = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    expect(inputs[0].value).toBe(yesterdayValue);
    expect(inputs[1].value).toBe(yesterdayValue);
    expect(buttons[1].classList).toContain('is-active');
    expect(getSayimSonuclariListe).toHaveBeenCalledWith(`aralik-${yesterdayValue}-${yesterdayValue}`, undefined);

    buttons[2].click();
    fixture.detectChanges();
    expect(getSayimSonuclariListe).toHaveBeenCalledWith(`aralik-${inputs[0].value}-${inputs[1].value}`, undefined);
    expect(buttons[2].classList).toContain('is-active');
    expect(buttons[1].classList).not.toContain('is-active');
  });
});
