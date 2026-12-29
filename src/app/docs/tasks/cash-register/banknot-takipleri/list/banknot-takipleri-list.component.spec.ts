import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import type { IFurpaBanknoteTrackApiDto } from '@interfaces';

import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { DuzeltmeIslemleriService } from '../../../../../core/api/module-services/duzeltme-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import { toExcelWallClockDate } from '../../../core/excel-export/excel-export.utils';
import { BanknotTakipleriListComponent } from './banknot-takipleri-list.component';

describe('BanknotTakipleriListComponent Excel export', () => {
  let fixture: ComponentFixture<BanknotTakipleriListComponent>;
  let api: jasmine.SpyObj<KasaIslemleriService>;

  const tracks: IFurpaBanknoteTrackApiDto[] = Array.from({ length: 30 }, (_, index) => ({
    banknoteTrackId: `TRACK-${index + 1}`,
    warehouseNo: 1,
    warehouseName: 'MERKEZ',
    banknoteTrackDate: '2026-12-23',
    totalAmount: 1234.56,
    deliveryTotalAmount: 1200,
    differenceAmount: 34.56,
    deliverer: index === 0 ? 'Ayse' : 'Mehmet',
    receiver: 'Ali',
    createDate: '2026-12-23T10:00:00'
  }));

  beforeEach(async () => {
    api = jasmine.createSpyObj<KasaIslemleriService>('KasaIslemleriService', ['getBanknotTakipleri']);
    api.getBanknotTakipleri.and.returnValue(of(tracks));

    await TestBed.configureTestingModule({
      imports: [BanknotTakipleriListComponent],
      providers: [
        { provide: KasaIslemleriService, useValue: api },
        { provide: DuzeltmeIslemleriService, useValue: {} },
        {
          provide: AuthService,
          useValue: { currentUser: signal({ depoNo: 1, depoIsmi: 'MERKEZ', permissions: [] }) }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BanknotTakipleriListComponent);
    fixture.detectChanges();
  });

  function table(): ApiListTableComponent<IFurpaBanknoteTrackApiDto> {
    return fixture.debugElement.query(By.directive(ApiListTableComponent)).componentInstance;
  }

  it('enables the shared export for all loaded rows, not only the current page', () => {
    const list = table();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('app-excel-export-button button');

    expect(list.showExport()).toBeTrue();
    expect(list.exportSheetName()).toBe('Banknot Takipleri');
    expect(list.exportFileName()).toMatch(/^Banknot Takipleri \d{2}\.\d{2}\.\d{4}$/);
    expect(list.rows().length).toBe(30);
    expect(button.disabled).toBeFalse();
    expect(button.textContent).toContain('30 kayit');
    expect(api.getBanknotTakipleri).toHaveBeenCalledTimes(1);
  });

  it('updates the export scope with the list filter and disables empty exports', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('app-api-list-table input[type="search"]');
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('app-excel-export-button button');

    input.value = 'Ayse';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(button.textContent).toContain('1 kayit');
    expect(button.disabled).toBeFalse();

    input.value = 'No matching record';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(button.disabled).toBeTrue();
    expect(api.getBanknotTakipleri).toHaveBeenCalledTimes(1);
  });

  it('keeps the filename tied to loaded dates when query fields are edited without listing', () => {
    const originalName = table().exportFileName();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[formControlName="targetDate"]');

    input.value = '2026-12-01';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(table().exportFileName()).toBe(originalName);
    expect(api.getBanknotTakipleri).toHaveBeenCalledTimes(1);
  });

  it('exports branch code and branch name as separate columns with numeric totals', () => {
    const columns = table().exportColumns() ?? [];
    const labels = columns.map((column) => column.label);

    expect(labels).toContain('Şube Kodu');
    expect(labels).toContain('Şube Adı');
    expect(labels).not.toContain('Depo');

    const codeCol = columns.find((column) => column.label === 'Şube Kodu');
    const nameCol = columns.find((column) => column.label === 'Şube Adı');
    const totalCol = columns.find((column) => column.label === 'Toplam (TL)');
    expect(codeCol?.value).toBe('warehouseNo');
    expect(codeCol?.type).toBe('number');
    expect(typeof nameCol?.value === 'function' ? nameCol.value(tracks[0]) : null).toBe('MERKEZ');
    expect(totalCol?.type).toBe('currency');
  });

  it('preserves exact calendar dates and wall-clock timestamps for Excel serial conversion', () => {
    const isoDateOnly = toExcelWallClockDate('2026-12-15', true);
    const isoMidnightLocal = toExcelWallClockDate('2026-12-15T00:00:00', true);
    const isoNextDayMidnight = toExcelWallClockDate('2026-12-16T00:00:00', true);
    const earlyMorningDateTime = toExcelWallClockDate('2026-12-15T00:30:00', false);

    expect(isoDateOnly?.toISOString()).toBe('2026-12-15T00:00:00.000Z');
    expect(isoMidnightLocal?.toISOString()).toBe('2026-12-15T00:00:00.000Z');
    expect(isoNextDayMidnight?.toISOString()).toBe('2026-12-16T00:00:00.000Z');
    expect(earlyMorningDateTime?.toISOString()).toBe('2026-12-15T00:30:00.000Z');
  });
});
