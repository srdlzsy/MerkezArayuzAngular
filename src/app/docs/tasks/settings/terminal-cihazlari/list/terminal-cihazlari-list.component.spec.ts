import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { AyarIslemleriService } from '../../../../../core/api/module-services/ayar-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { TerminalCihazlariListComponent } from './terminal-cihazlari-list.component';

describe('Terminal cihaz ölçümleri', () => {
  function render() {
    const api = {
      getTerminalInstallationSummary: jasmine.createSpy().and.returnValue(of({
        registeredInstallationCount: 2, diagnosedCount: 1, pendingDeviceCount: 1, pendingOfflineTotal: 2
      })),
      getTerminalInstallations: jasmine.createSpy().and.returnValue(of([
        { id: 'a', warehouseNo: 110, deviceModel: 'EDA51', diagnostics: {
          usableWidthDp: 360, usableHeightDp: 680, batteryPercent: 0, isCharging: false,
          pendingOfflineCount: 2, lastUpdateErrorCode: 'INVALID_APK', networkType: 'wifi'
        } },
        { id: 'b', warehouseNo: 110 }
      ])),
      getTerminalInstallation: jasmine.createSpy()
    };
    TestBed.configureTestingModule({
      imports: [TerminalCihazlariListComponent],
      providers: [
        { provide: AramaService, useValue: {} },
        { provide: AyarIslemleriService, useValue: api },
        { provide: AuthService, useValue: {
          currentUser: () => ({ depoNo: 110, permissions: ['ayar-islemleri.terminal-cihazlari.list'] }),
          getTaskPermissionCodes: () => []
        } }
      ]
    });
    const fixture = TestBed.createComponent(TerminalCihazlariListComponent);
    const root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    function click(selector: string, index: number) {
      root.querySelectorAll<HTMLElement>(selector)[index].click();
      fixture.detectChanges();
    }
    return { root, click, api };
  }

  it('shows measured values and missing data without reloading on tab changes', () => {
    const {root, click, api} = render();
    click('.device-tabs button', 2);
    expect(root.textContent).toContain('360 × 680 dp');
    click('.device-tabs button', 3);
    expect(root.textContent).toContain('Geçersiz APK');
    click('.device-tabs button', 4);
    expect(root.textContent).toContain('%0 · Şarj olmuyor');
    expect(root.textContent).toContain('Bilinmiyor');
    expect(api.getTerminalInstallations).toHaveBeenCalledTimes(1);
    click('tbody tr', 0);
    expect(api.getTerminalInstallation).not.toHaveBeenCalled();
    expect(root.querySelector('.detail-panel')).toBeNull();
  });

  it('filters the scoped list on the server from the summary', () => {
    const {click, api} = render();
    click('.diagnostic-summary button', 3);
    expect(api.getTerminalInstallations).toHaveBeenCalledWith(jasmine.objectContaining({
      warehouseNo: 110, attention: 'pending'
    }));
  });
});
