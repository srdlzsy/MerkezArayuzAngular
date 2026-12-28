import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { EntegrasyonIslemleriService } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import { TrendyolGoBranchConnectionsComponent } from './trendyol-go-branch-connections.component';

describe('TrendyolGoBranchConnectionsComponent', () => {
  const good = {
    warehouseNo: 101, branchName: 'Şube', branchHost: '10.0.0.2', posHost: '10.0.0.2',
    pingStatus: 'Ok', pingMs: 3, posPort: 5432, posSource: 'Branch', tcpStatus: 'Ok', tcpMs: 9,
    checkedAtUtc: '2026-12-28T09:00:00Z'
  } as const;
  const check = jasmine.createSpy('checkTrendyolGoBranchConnections');
  beforeEach(() => {
    check.calls.reset();
    TestBed.configureTestingModule({
      imports: [TrendyolGoBranchConnectionsComponent],
      providers: [{ provide: EntegrasyonIslemleriService, useValue: { checkTrendyolGoBranchConnections: check } }]
    });
  });

  it('checks on demand and keeps a reachable port distinct from a blocked ping', () => {
    const fixture = TestBed.createComponent(TrendyolGoBranchConnectionsComponent);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    expect(check).not.toHaveBeenCalled();
    check.and.returnValue(of([good, { ...good, warehouseNo: 103, pingStatus: 'Timeout', pingMs: null }]));
    page.check();
    fixture.detectChanges();
    expect(check).toHaveBeenCalledWith('trendyol', undefined);
    expect(page.tcpCount()).toBe(2);
    expect(page.pingCount()).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Zaman aşımı');
    page.onlyIssues.set(true);
    expect(page.visible().length).toBe(1);
    check.and.returnValue(of([{ ...good, warehouseNo: 103 }]));
    page.check(true);
    expect(check).toHaveBeenCalledWith('trendyol', [103]);
    expect(page.visible().length).toBe(2);
    expect(page.issues().length).toBe(0);
  });

  it('clears previous scope and shows a permission error without falling back', () => {
    const page = TestBed.createComponent(TrendyolGoBranchConnectionsComponent).componentInstance;
    check.and.returnValue(of([good]));
    page.check();
    page.select('all');
    expect(page.rows()).toEqual([]);
    check.and.returnValue(throwError(() => ({ status: 403 })));
    page.check();
    expect(check).toHaveBeenCalledWith('all', undefined);
    expect(check).toHaveBeenCalledTimes(2);
    expect(page.error()).toContain('yetkiniz yok');
    expect(page.loading()).toBeFalse();
  });
});
