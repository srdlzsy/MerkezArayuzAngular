import { signal } from '@angular/core';
import type { FilteredDateRangeReportHttpRequest, PeriodComparisonHttpRequest, YearSalesComparisonItemDto } from '@interfaces';

type Group = NonNullable<PeriodComparisonHttpRequest['groupBy']>;

export class StockReportPeriodComparison {
  readonly mode = signal<'previous-year' | 'custom'>('previous-year');
  readonly startDate = signal('');
  readonly endDate = signal('');
  readonly group = signal<Group>('stock');
  readonly groups = [
    {value:'stock',label:'Ürün'}, {value:'category',label:'Kategori'},
    {value:'subcategory',label:'Alt Kategori'}, {value:'segment',label:'Segment'},
    {value:'subsegment',label:'Alt Segment'}
  ] as const;

  constructor(private readonly onChange: () => void) {}

  update(field: 'mode' | 'start' | 'end' | 'group', value: string): void {
    if (field === 'mode') this.mode.set(value === 'custom' ? 'custom' : 'previous-year');
    if (field === 'start') this.startDate.set(value);
    if (field === 'end') {
      this.endDate.set(value);
    }
    if (field === 'group') this.group.set(this.groups.find(group => group.value === value)?.value ?? 'stock');
    this.onChange();
  }

  isValid(): boolean {
    return this.mode() !== 'custom' || !!(this.startDate() && this.endDate() && this.startDate() <= this.endDate());
  }

  reset(): void {
    this.mode.set('previous-year');
    this.startDate.set('');
    this.endDate.set('');
    this.group.set('stock');
  }

  buildResult(rows: readonly YearSalesComparisonItemDto[], money: (value: unknown) => string,
    integer: (value: unknown) => string) {
    const totals = rows.reduce((sum,row) => ({
      current:sum.current+(row.currentAmount ?? 0), previous:sum.previous+(row.previousAmount ?? 0),
      difference:sum.difference+(row.amountDifference ?? 0)
    }),{current:0,previous:0,difference:0});
    return {rows,metrics:[
      {label:'1. Dönem',value:money(totals.current)}, {label:'2. Dönem',value:money(totals.previous)},
      {label:'Fark',value:money(totals.difference)}, {label:'Kırılım',value:integer(rows.length)}
    ]};
  }

  buildRequest(base: FilteredDateRangeReportHttpRequest, category: string, primary: string,
    filterType: string, search: string, model: string): PeriodComparisonHttpRequest {
    const filterValue = filterType === 'category' ? category || primary.trim() || null : primary.trim() || null;
    return {
      ...base, filterType: filterValue ? filterType : null, filterValue,
      search: search.trim() || null, modelCode: model.trim() || null,
      previousStartDate: this.mode() === 'custom' ? this.startDate() : null,
      previousEndDate: this.mode() === 'custom' ? this.endDate() : null,
      groupBy: this.group()
    };
  }
}
