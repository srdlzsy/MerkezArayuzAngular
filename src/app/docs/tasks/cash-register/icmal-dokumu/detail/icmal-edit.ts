import { Observable, of, switchMap } from 'rxjs';
import { tap } from 'rxjs/operators';
import type {
  UpdateCashSummaryBanknoteLineHttpRequest,
  UpdateCashSummaryDetailLineHttpRequest,
  UpdateCashSummaryGiftCheckLineHttpRequest,
  UpdateCashSummaryHeaderResponse
} from '@interfaces';
import type { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import type { CashSummaryReportNo } from '../icmal-report-no.helpers';

export interface IcmalEdit {
  header: { report: CashSummaryReportNo | null; zTotalValue: number; summaryDate: string };
  details: UpdateCashSummaryDetailLineHttpRequest[];
  banknotes: UpdateCashSummaryBanknoteLineHttpRequest[];
  giftChecks: UpdateCashSummaryGiftCheckLineHttpRequest[];
}

export function validateIcmalEdit(saved: IcmalEdit, edit: IcmalEdit): string | null {
  if (!edit.header.report || edit.header.zTotalValue < 0 || !edit.header.summaryDate) {
    return 'İcmal tarihini, Z / Rapor No ve Z toplamını kontrol edin.';
  }
  const hasPayment = (row: UpdateCashSummaryDetailLineHttpRequest) => row.amount !== 0 || row.slipNumber !== 0;
  if (saved.details.length && (!edit.details.length || (saved.details.some(hasPayment) && !edit.details.some(hasPayment)))) {
    return 'Son ödeme satırı bu ekrandan silinemez. Ödeme bilgilerini kontrol edin.';
  }
  return null;
}

// Each endpoint commits independently. Advance only the sections acknowledged by the server.
export function saveIcmalChanges(
  api: KasaIslemleriService, serie: string, order: number, warehouseNo: number | undefined,
  saved: IcmalEdit, edit: IcmalEdit, onHeader: (response: UpdateCashSummaryHeaderResponse) => void
): Observable<unknown> {
  let writes: Observable<unknown> = of(null);
  function add<K extends keyof IcmalEdit>(key: K, send: () => Observable<unknown>): void {
    if (JSON.stringify(saved[key]) !== JSON.stringify(edit[key])) {
      writes = writes.pipe(switchMap(send), tap(() => { saved[key] = edit[key]; }));
    }
  }
  const { report, zTotalValue, summaryDate } = edit.header;
  if (report) {
    add('header', () => api.updateCashSummaryHeader(serie, order, {
      warehouseNo, ...report, zTotalValue, summaryDate
    }).pipe(tap(onHeader)));
  }
  if (edit.details.length) {
    add('details', () => api.updateCashSummaryDetails(serie, order, { warehouseNo, details: edit.details }));
  }
  add('banknotes', () => api.updateCashSummaryBanknotes(serie, order, {
    warehouseNo, banknoteMovements: edit.banknotes
  }));
  add('giftChecks', () => api.updateCashSummaryGiftChecks(serie, order, {
    warehouseNo, giftCheckMovements: edit.giftChecks
  }));
  return writes;
}
