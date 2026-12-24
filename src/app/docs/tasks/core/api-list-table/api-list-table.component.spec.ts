import { TestBed } from '@angular/core/testing';

import { InPlacePrintService, type InPlacePrintRequest } from '../document-print/in-place-print.service';
import { ApiListTableComponent } from './api-list-table.component';
import {
  buildWarehouseMovementListColumns,
  DEPOLAR_ARASI_SIPARIS_LIST_COLUMNS,
  FIRMA_SIPARISI_LIST_COLUMNS,
  FIRMA_STOK_HAREKETI_LIST_COLUMNS
} from './api-list-table-column-presets';
import { ApiListTableColumn } from './api-list-table.types';

interface TestRow {
  id: number;
  name: string;
  amount: number;
}

interface TableTestAccess {
  updateFilter(value: string): void;
  updatePageSize(value: string | number): void;
  goToPage(page: number): void;
  toggleSort(key: string): void;
  sortedRows(): TestRow[];
  pagedRows(): TestRow[];
  pageSize(): number;
  getSortIndicator(key: string): string;
  getSortIcon(key: string): string;
  formatDateOnly(value: unknown): string;
  printList(): Promise<void>;
}

describe('ApiListTableComponent', () => {
  it('distinguishes difference-return retries from read-only preview actions', () => {
    const component = createComponent() as unknown as { getActionIcon(label: string, key: string): string };
    expect(component.getActionIcon('Iadeyi Yeniden Dene', 'retry-difference-return')).toBe('fa-rotate-right');
    expect(component.getActionIcon('Detay', '')).toBe('fa-eye');
  });

  const rows: TestRow[] = [
    { id: 1, name: 'Zeytin', amount: 3 },
    { id: 2, name: 'Armut', amount: 1 },
    { id: 3, name: 'Muz', amount: 2 }
  ];
  const columns: ApiListTableColumn<TestRow>[] = [
    { key: 'name', label: 'Urun' },
    { key: 'amount', label: 'Miktar' }
  ];

  function createComponent(): TableTestAccess {
    TestBed.configureTestingModule({
      imports: [ApiListTableComponent],
      providers: [
        {
          provide: InPlacePrintService,
          useValue: { print: jasmine.createSpy('print').and.resolveTo(true) }
        }
      ]
    });

    const fixture = TestBed.createComponent(ApiListTableComponent<TestRow>);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('columns', columns);
    fixture.detectChanges();
    return fixture.componentInstance as unknown as TableTestAccess;
  }

  it('cycles sorting through ascending, descending and original API order', () => {
    const component = createComponent();

    component.toggleSort('name');
    expect(component.sortedRows().map((row) => row.id)).toEqual([2, 3, 1]);
    expect(component.getSortIndicator('name')).toBe('^');
    expect(component.getSortIcon('name')).toBe('fa-sort-up');

    component.toggleSort('name');
    expect(component.sortedRows().map((row) => row.id)).toEqual([1, 3, 2]);
    expect(component.getSortIndicator('name')).toBe('v');
    expect(component.getSortIcon('name')).toBe('fa-sort-down');

    component.toggleSort('name');
    expect(component.sortedRows().map((row) => row.id)).toEqual([1, 2, 3]);
    expect(component.getSortIndicator('name')).toBe('--');
    expect(component.getSortIcon('name')).toBe('fa-sort');
  });

  it('filters before pagination and resets to the first page', () => {
    const component = createComponent();

    component.updatePageSize(1);
    component.goToPage(3);
    expect(component.pagedRows()[0].id).toBe(3);

    component.updateFilter('armut');
    expect(component.pagedRows().map((row) => row.id)).toEqual([2]);
  });

  it('shows 25 rows by default and formats document dates without a time', () => {
    const component = createComponent();

    expect(component.pageSize()).toBe(25);
    expect(component.formatDateOnly('2026-10-26T14:35:00')).toBe('26.10.2026');
  });

  it('shows 25 as the selected page size in the control', () => {
    TestBed.configureTestingModule({
      imports: [ApiListTableComponent],
      providers: [
        {
          provide: InPlacePrintService,
          useValue: { print: jasmine.createSpy('print').and.resolveTo(true) }
        }
      ]
    });
    const fixture = TestBed.createComponent(ApiListTableComponent<TestRow>);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('columns', columns);
    fixture.detectChanges();

    const pageSizeSelect = fixture.nativeElement.querySelector(
      '.control-field-size select'
    ) as HTMLSelectElement;

    expect(pageSizeSelect.value).toBe('25');
  });

  it('wraps full column labels instead of shortening them with ellipses', () => {
    TestBed.configureTestingModule({
      imports: [ApiListTableComponent],
      providers: [
        {
          provide: InPlacePrintService,
          useValue: { print: jasmine.createSpy('print').and.resolveTo(true) }
        }
      ]
    });
    const fixture = TestBed.createComponent(ApiListTableComponent<TestRow>);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('columns', [
      { key: 'name', label: 'Belge Tarihi', tableWidth: '72px' }
    ] satisfies ApiListTableColumn<TestRow>[]);
    fixture.componentRef.setInput('fitToWidth', true);
    fixture.detectChanges();

    const header = fixture.nativeElement.querySelector(
      'th[data-key="name"]'
    ) as HTMLElement;
    const label = header.querySelector('.sort-label') as HTMLElement;
    const labelStyle = getComputedStyle(label);

    expect(label.textContent?.trim()).toBe('Belge Tarihi');
    expect(header.title).toBe('Belge Tarihi');
    expect(labelStyle.whiteSpace).toBe('normal');
    expect(labelStyle.textOverflow).toBe('clip');
  });

  it('keeps document references and official document numbers in separate columns', () => {
    const columnSets = [
      FIRMA_SIPARISI_LIST_COLUMNS,
      DEPOLAR_ARASI_SIPARIS_LIST_COLUMNS,
      FIRMA_STOK_HAREKETI_LIST_COLUMNS,
      buildWarehouseMovementListColumns('source')
    ];

    for (const columnSet of columnSets) {
      const labels = columnSet.map((column) => column.label);
      expect(labels).toContain('Evrak');
      expect(labels).toContain('Belge No');
      expect(labels).not.toContain('Evrak / Belge No');

      const totalPrintWidth = columnSet.reduce(
        (sum, column) => sum + Number.parseFloat(column.printWidth ?? '0'),
        0
      );
      expect(totalPrintWidth).toBeCloseTo(100, 1);
    }
  });

  it('uses reduced A4 margins when compact printing is enabled', async () => {
    const print = jasmine.createSpy('print').and.resolveTo(true);
    TestBed.configureTestingModule({
      imports: [ApiListTableComponent],
      providers: [{ provide: InPlacePrintService, useValue: { print } }]
    });
    const fixture = TestBed.createComponent(ApiListTableComponent<TestRow>);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('columns', columns);
    fixture.componentRef.setInput('compactPrint', true);
    fixture.detectChanges();

    await (fixture.componentInstance as unknown as TableTestAccess).printList();

    expect(print).toHaveBeenCalled();
    expect(print.calls.mostRecent().args[0].styles).toContain('margin: 5mm 6mm');
    expect(print.calls.mostRecent().args[0].styles).toContain('size: A4 portrait');
  });

  it('excludes a long application layout from pagination without clipping the print rows', async () => {
    const print = jasmine.createSpy('print').and.resolveTo(true);
    TestBed.configureTestingModule({
      imports: [ApiListTableComponent],
      providers: [{ provide: InPlacePrintService, useValue: { print } }]
    });
    const fixture = TestBed.createComponent(ApiListTableComponent<TestRow>);
    const printRows = Array.from({ length: 35 }, (_, index) => ({ id: index, name: `Urun ${index}`, amount: 1 }));
    fixture.componentRef.setInput('rows', printRows);
    fixture.componentRef.setInput('columns', columns);
    fixture.detectChanges();
    await (fixture.componentInstance as unknown as TableTestAccess).printList();
    fixture.detectChanges();

    const request = print.calls.mostRecent().args[0] as InPlacePrintRequest;
    const root = fixture.nativeElement.querySelector('.api-list-print-root') as HTMLElement;
    expect(request.mount).toEqual({ element: root, documentClassName: 'api-list-printing' });
    expect(root.querySelectorAll('tbody tr').length).toBe(35);

    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;left:-10000px;width:198mm;height:100px;border:0';
    document.body.appendChild(frame);
    try {
      const doc = frame.contentDocument!;
      const view = frame.contentWindow!;
      const styles = Array.from(document.querySelectorAll('style'))
        .filter((style) => style.textContent?.includes('.api-list-print-root'))
        .map((style) => style.textContent).join('\n');
      const style = doc.createElement('style');
      style.textContent = `${styles}\n${request.styles}`.replace(/@media print/g, '@media all');
      doc.head.appendChild(style);
      doc.body.classList.add(request.mount!.documentClassName!);
      const application = doc.createElement('app-root');
      application.style.height = '5000px';
      application.style.display = 'block';
      doc.body.append(application);
      const printRoot = doc.importNode(root, true);
      doc.body.append(printRoot);

      expect(view.getComputedStyle(application).display).toBe('none');
      expect(view.getComputedStyle(printRoot).position).toBe('static');
      expect(view.getComputedStyle(doc.body).overflow).toBe('visible');
      expect(printRoot.getBoundingClientRect().height).toBeGreaterThan(100);
      expect(doc.body.getBoundingClientRect().height).toBeLessThan(1050);

      const tbody = printRoot.querySelector('tbody')!;
      const prototypeRow = tbody.firstElementChild!;
      for (let index = 0; index < 180; index += 1) {
        tbody.append(prototypeRow.cloneNode(true));
      }
      expect(doc.body.getBoundingClientRect().height).toBeGreaterThan(1050);
      expect(printRoot.getBoundingClientRect().bottom).toBeGreaterThanOrEqual(
        tbody.lastElementChild!.getBoundingClientRect().bottom
      );
    } finally {
      frame.remove();
    }
  });

  it('keeps portrait A4 by default even for dense tables', async () => {
    const print = jasmine.createSpy('print').and.resolveTo(true);
    TestBed.configureTestingModule({
      imports: [ApiListTableComponent],
      providers: [{ provide: InPlacePrintService, useValue: { print } }]
    });
    const fixture = TestBed.createComponent(ApiListTableComponent<TestRow>);
    const denseColumns = Array.from({ length: 9 }, (_, index) => ({
      key: index % 2 === 0 ? 'name' : 'amount',
      label: `Kolon ${index + 1}`
    })) satisfies ApiListTableColumn<TestRow>[];
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('columns', denseColumns);
    fixture.detectChanges();

    await (fixture.componentInstance as unknown as TableTestAccess).printList();

    expect(print.calls.mostRecent().args[0].styles).toContain('size: A4 portrait');
    expect(print.calls.mostRecent().args[0].styles).toContain('margin: 5mm 6mm');
  });

  it('allows a dense report to keep portrait orientation explicitly', async () => {
    const print = jasmine.createSpy('print').and.resolveTo(true);
    TestBed.configureTestingModule({
      imports: [ApiListTableComponent],
      providers: [{ provide: InPlacePrintService, useValue: { print } }]
    });
    const fixture = TestBed.createComponent(ApiListTableComponent<TestRow>);
    const denseColumns = Array.from({ length: 9 }, (_, index) => ({
      key: index % 2 === 0 ? 'name' : 'amount',
      label: `Kolon ${index + 1}`
    })) satisfies ApiListTableColumn<TestRow>[];
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('columns', denseColumns);
    fixture.componentRef.setInput('printOrientation', 'portrait');
    fixture.detectChanges();

    await (fixture.componentInstance as unknown as TableTestAccess).printList();

    expect(print.calls.mostRecent().args[0].styles).toContain('size: A4 portrait');
  });

  it('toggles column visibility while keeping at least one column visible', () => {
    const component = createComponent() as unknown as {
      visibleColumns(): ApiListTableColumn<TestRow>[];
      toggleColumnVisibility(key: string): void;
      resetColumnVisibility(): void;
    };

    expect(component.visibleColumns().length).toBe(2);

    component.toggleColumnVisibility('amount');
    expect(component.visibleColumns().map((col) => col.key)).toEqual(['name']);

    // Cannot hide the last remaining column
    component.toggleColumnVisibility('name');
    expect(component.visibleColumns().map((col) => col.key)).toEqual(['name']);

    component.resetColumnVisibility();
    expect(component.visibleColumns().length).toBe(2);
  });

  it('shares available width between document columns without forcing horizontal scrolling', () => {
    TestBed.configureTestingModule({
      imports: [ApiListTableComponent],
      providers: [
        {
          provide: InPlacePrintService,
          useValue: { print: jasmine.createSpy('print').and.resolveTo(true) }
        }
      ]
    });

    const fixture = TestBed.createComponent(ApiListTableComponent<Record<string, unknown>>);
    fixture.componentRef.setInput('rows', [{ documentDate: '2026-12-04', documentSerie: 'F51', documentOrderNo: 1 }]);
    fixture.componentRef.setInput('columns', FIRMA_STOK_HAREKETI_LIST_COLUMNS);
    fixture.componentRef.setInput('fitToWidth', true);
    fixture.componentRef.setInput('showSelection', true);
    fixture.componentRef.setInput('additionalActions', [{ key: 'pdf', label: 'PDF' }]);
    fixture.detectChanges();

    const table = fixture.nativeElement.querySelector('.data-table') as HTMLTableElement;
    const customerHeader = table.querySelector('th[data-key="customerSummary"]') as HTMLElement;
    expect(customerHeader.style.width).toContain('calc(');
    expect(getComputedStyle(table).minWidth).toBe('0px');
    expect(
      (fixture.nativeElement.querySelector('.table-wrap') as HTMLElement).style.getPropertyValue(
        '--action-column-width'
      )
    ).toBe('84px');

    const wrapCells = fixture.nativeElement.querySelectorAll('td.cell-wrap');
    expect(wrapCells.length).toBe(2);
  });

  it('grows the action column with the number of icon actions', () => {
    TestBed.configureTestingModule({
      imports: [ApiListTableComponent],
      providers: [
        {
          provide: InPlacePrintService,
          useValue: { print: jasmine.createSpy('print').and.resolveTo(true) }
        }
      ]
    });

    const fixture = TestBed.createComponent<ApiListTableComponent<TestRow>>(ApiListTableComponent);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('columns', columns);
    fixture.componentRef.setInput('additionalActions', [
      { key: 'pdf', label: 'PDF' },
      { key: 'send', label: 'Gonder' },
      { key: 'delete', label: 'Sil' }
    ]);
    fixture.detectChanges();

    const wrapper = fixture.nativeElement.querySelector('.table-wrap') as HTMLElement;
    expect(wrapper.style.getPropertyValue('--action-column-width')).toBe('152px');
  });

  it('uses compact transport and quantity formatting with full-width Belge No in warehouse movements', () => {
    const columns = buildWarehouseMovementListColumns('source');
    const docNoCol = columns.find((col) => col.key === 'documentNo');
    const metaCol = columns.find((col) => col.key === 'shippingMeta');
    const qtyCol = columns.find((col) => col.key === 'quantitySummary');

    expect(docNoCol?.tableWidth).toBe('156px');
    expect(metaCol?.tableWidth).toBe('185px');
    expect(qtyCol?.tableWidth).toBe('132px');

    const sampleRow = {
      plaque: '16BVU305',
      driverNameSurname: 'AHMET YILMAZ',
      lineCount: 76,
      totalQuantity: 1245
    } as never;

    expect(metaCol?.resolveValue?.(sampleRow)).toBe('16BVU305 / AHMET YILMAZ');
    expect(qtyCol?.resolveValue?.(sampleRow)).toBe('76 / 1.245');
  });
});
