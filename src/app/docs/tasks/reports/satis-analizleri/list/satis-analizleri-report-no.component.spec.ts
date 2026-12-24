import { TestBed } from '@angular/core/testing';
import type { BankMovementAnalysisItemDto } from '@interfaces';

import { RaporIslemleriService } from '../../../../../core/api/module-services/rapor-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import { InPlacePrintService } from '../../../core/document-print/in-place-print.service';
import { SatisAnalizleriListComponent } from './satis-analizleri-list.component';

describe('sales analysis bank movement report number', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [ApiListTableComponent],
    providers: [
      { provide: RaporIslemleriService, useValue: {} },
      { provide: AuthService, useValue: { currentUser: () => null } },
      { provide: InPlacePrintService, useValue: {} }
    ]
  }));

  it('preserves reportNo in results and uses it for table, print, search and Excel cell resolution', () => {
    const subject: any = TestBed.runInInjectionContext(() => new SatisAnalizleriListComponent());
    const rows: BankMovementAnalysisItemDto[] = [
      { branchNo: 120, branchName: 'Test', zNo: 0, reportNo: 'AbC-12/34_5.6',
        date: '2026-12-24', cashRegisterNo: 'PAV123', bank: 'Test Bank',
        bankAmount: 125, bankingNumber: 1, terminalId: '123' },
      { branchNo: 120, branchName: 'Test', zNo: 1643, reportNo: null,
        date: '2026-12-24', cashRegisterNo: 'LEG123', bank: 'Test Bank',
        bankAmount: 125, bankingNumber: 1, terminalId: '123' }
    ];
    expect(subject.buildBankMovementResult(rows).rows[0].reportNo).toBe('AbC-12/34_5.6');
    const columns = subject.tableColumns();
    const reportColumn = columns.find((column: any) => column.key === 'zNo');
    expect(reportColumn.type).toBe('text');
    expect(reportColumn.allowWrap).toBeTrue();
    const fixture = TestBed.createComponent(ApiListTableComponent<BankMovementAnalysisItemDto>);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('columns', columns);
    fixture.detectChanges();
    const table: any = fixture.componentInstance;
    expect(fixture.nativeElement.querySelector('td[data-key="zNo"]').textContent).toContain('AbC-12/34_5.6');
    expect(fixture.nativeElement.querySelector('.print-table').textContent).toContain('AbC-12/34_5.6');
    expect(fixture.nativeElement.querySelector('.print-table').textContent).toContain('1643');
    expect(table.resolveCellValue(rows[0], reportColumn)).toBe('AbC-12/34_5.6');
    expect(table.resolveCellValue(rows[1], reportColumn)).toBe(1643);
    table.updateFilter('abc-12/34_5.6');
    expect(table.filteredRows()).toEqual([rows[0]]);
  });
});
