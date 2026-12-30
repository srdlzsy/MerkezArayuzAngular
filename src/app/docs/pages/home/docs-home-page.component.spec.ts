import { Dialog } from '@angular/cdk/dialog';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { Subject, of } from 'rxjs';
import type { HomeWarehousePrioritiesDto } from '@interfaces';
import { HomeService } from '../../../core/api/module-services/home.service';
import { OrtakIslemlerService } from '../../../core/api/module-services/ortak-islemler.service';
import { AuthService } from '../../../core/auth/services/auth.service';
import { DocsHomePageComponent } from './docs-home-page.component';

const response = (isDateRange = false): HomeWarehousePrioritiesDto => ({
  date: '2026-12-18', startDate: '2026-12-10', endDate: '2026-12-18', isDateRange,
  generatedAtUtc: '2026-12-18T12:00:00Z', warehouseNo: 108, warehouseName: 'FETHIYE',
  overallStatus: 'healthy', headline: 'Acil oncelik yok', metrics: [], priorities: [], quickActions: []
});

describe('DocsHomePageComponent date filtering', () => {
  function setup() {
    const home = jasmine.createSpyObj<HomeService>('HomeService', ['getWarehousePriorities']);
    home.getWarehousePriorities.and.returnValue(of(response()));
    const open = jasmine.createSpy('open').and.returnValue({ closed: of(false) });
    const navigate = jasmine.createSpy('navigate').and.resolveTo(true);
    TestBed.configureTestingModule({
      imports: [DocsHomePageComponent],
      providers: [
        { provide: Dialog, useValue: { open } },
        { provide: HomeService, useValue: home },
        { provide: AuthService, useValue: {
          currentUser: signal({ depoNo: 108, permissions: [] }), hasTaskAccess: () => false
        } },
        { provide: OrtakIslemlerService, useValue: {
          getFeedbackSummary: () => of({}), getAnnouncementSummary: () => of({})
        } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
        { provide: Router, useValue: { navigate } }
      ]
    });
    const fixture = TestBed.createComponent(DocsHomePageComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    function setDate(index: number, value: string) {
      const input = root.querySelectorAll<HTMLInputElement>('.priority-tools input[type=date]')[index];
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }
    function selectMode(value: string) {
      const select = root.querySelector<HTMLSelectElement>('.priority-tools select')!;
      select.value = value;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    }
    function apply() {
      root.querySelector<HTMLButtonElement>('.refresh-button')!.click();
      fixture.detectChanges();
    }
    return { fixture, root, home, navigate, open, setDate, selectMode, apply };
  }

  it('shows the last 30 days including today by default', () => {
    const { root, home } = setup();
    const query = home.getWarehousePriorities.calls.mostRecent().args[0];
    expect(query.date).toBeUndefined();
    expect(Date.parse(query.endDate!) - Date.parse(query.startDate!)).toBe(29 * 86400000);
    expect(root.querySelectorAll('.priority-tools input[type=date]').length).toBe(0);
  });

  it('applies both endpoints only after explicit confirmation and shows the loaded period', () => {
    const { root, home, selectMode, setDate, apply } = setup();
    selectMode('range');
    setDate(0, '2026-12-10');
    setDate(1, '2026-12-18');
    expect(home.getWarehousePriorities).toHaveBeenCalledTimes(1);
    home.getWarehousePriorities.and.returnValue(of(response(true)));
    apply();
    expect(home.getWarehousePriorities.calls.mostRecent().args[0]).toEqual({
      startDate: '2026-12-10', endDate: '2026-12-18', warehouseNo: null
    });
    expect(root.textContent).toContain('10.12.2026 - 18.12.2026');
  });

  it('rejects reversed, missing and impossible dates without querying', () => {
    const { home, root, selectMode, setDate, apply } = setup();
    selectMode('range');
    setDate(0, '2026-12-19');
    setDate(1, '2026-12-18');
    apply();
    setDate(0, '');
    apply();
    setDate(0, '2026-02-30');
    apply();
    expect(home.getWarehousePriorities).toHaveBeenCalledTimes(1);
    expect(root.querySelector('.state-error')).not.toBeNull();
  });

  it('supports a single-day explicit range and restores standard mode', () => {
    const { home, selectMode, setDate, apply } = setup();
    selectMode('range');
    setDate(0, '2026-12-18');
    setDate(1, '2026-12-18');
    apply();
    expect(home.getWarehousePriorities.calls.mostRecent().args[0].startDate).toBe('2026-12-18');
    selectMode('standard');
    expect(home.getWarehousePriorities.calls.mostRecent().args[0].startDate).toBeUndefined();
    expect(home.getWarehousePriorities.calls.mostRecent().args[0].endDate).toBeUndefined();
  });

  it('does not let a slower previous request overwrite the selected range', () => {
    const { fixture, root, home, selectMode, setDate, apply } = setup();
    const previous = new Subject<HomeWarehousePrioritiesDto>();
    home.getWarehousePriorities.and.returnValue(previous);
    apply();
    selectMode('range');
    setDate(0, '2026-12-10');
    setDate(1, '2026-12-18');
    home.getWarehousePriorities.and.returnValue(of(response(true)));
    apply();
    previous.next({ ...response(), headline: 'STALE RESULT' });
    fixture.detectChanges();
    expect(root.textContent).not.toContain('STALE RESULT');
    expect(root.textContent).toContain('10.12.2026 - 18.12.2026');
  });

  it('opens exactly the selected priority using the loaded scope even after unsaved date edits', async () => {
    const { open, navigate, home, selectMode, setDate, apply, root } = setup();
    selectMode('range');
    home.getWarehousePriorities.and.returnValue(of({ ...response(true), documentCodes: ['pendingReceiving'], metrics: [{
      code: 'pendingReceiving', label: 'Kabul bekliyor', value: 2, severity: 'info', route: '/receiving'
    }] }));
    apply();
    setDate(0, '2026-12-01');
    const opened = new Promise<void>(resolve => open.and.callFake(() => {
      resolve();
      return {closed: of(false)};
    }));
    root.querySelector<HTMLButtonElement>('.metric-card')!.click();
    await opened;
    expect(open.calls.mostRecent().args[1].data.query).toEqual({
      warehouseNo: 108, startDate: '2026-12-10', endDate: '2026-12-18',
      priorityCode: 'pendingReceiving', page: 1, pageSize: 50
    });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('preserves the date range when navigating to the actual shipment screen', () => {
    const { fixture, home, navigate, selectMode, setDate, apply, root } = setup();
    selectMode('range');
    setDate(0, '2026-12-10');
    setDate(1, '2026-12-18');
    home.getWarehousePriorities.and.returnValue(of({ ...response(true), metrics: [{
      code: 'todayShipment', label: 'Donemdeki Sevk', value: 2, severity: 'info',
      route: '/sevk-islemleri/giden-depolar-arasi-sevkler?warehouseNo=108&startDate=2026-12-10&endDate=2026-12-18'
    }] }));
    apply();
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('.metric-card')!.click();
    expect(navigate).toHaveBeenCalledWith(['/docs/api/giden-depolar-arasi-sevkler'], { queryParams: {
      warehouseNo: '108', startDate: '2026-12-10', endDate: '2026-12-18'
    } });
  });
});
