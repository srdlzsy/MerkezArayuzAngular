import { signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { EntegrasyonIslemleriService, TrendyolGoJsonDto } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import { exportRowsToExcel, type ExcelExportColumn } from '../../../core/excel-export/excel-export.utils';
import type { ITrendyolGoFailedExcelRow } from './trendyol-go-batch.helpers';

export interface TrendyolGoProductIdentity { stockCode: string; productName: string; }

export async function fetchTrendyolGoReportBatches(service: Pick<EntegrasyonIslemleriService, 'getTrendyolGoProductBatchRequest'>,
  ids: readonly string[], existing: Readonly<Record<string, TrendyolGoJsonDto>>) {
  const results: Record<string, TrendyolGoJsonDto> = { ...existing };
  const errors: Record<string, string> = {};
  const unique = [...new Set(ids)];
  for (let offset = 0; offset < unique.length; offset += 4) {
    await Promise.all(unique.slice(offset, offset + 4).map(async id => {
      try { results[id] = await firstValueFrom(service.getTrendyolGoProductBatchRequest(id)); }
      catch { errors[id] = 'Paket ayrıntısı alınamadı; güncel durum doğrulanamadı.'; }
    }));
  }
  return { results, errors };
}

export class TrendyolGoReportProducts {
  readonly values = signal<ReadonlyMap<string, TrendyolGoProductIdentity>>(new Map());
  readonly loading = signal(false);
  readonly error = signal('');
  private readonly attempted = new Set<string>();
  private request: Promise<void> | null = null;

  constructor(private readonly service: Pick<EntegrasyonIslemleriService, 'lookupTrendyolGoProductsByBarcodes'>) {}

  seed(items: readonly { barcode?: string | null; stockCode?: string | null; productName?: string | null }[]): void {
    const next = new Map(this.values());
    for (const item of items) {
      if (!item.barcode || item.barcode === '-') continue;
      const previous = next.get(item.barcode);
      next.set(item.barcode, {
        stockCode: (item.stockCode !== '-' ? item.stockCode : '') || previous?.stockCode || '',
        productName: item.productName || previous?.productName || ''
      });
    }
    this.values.set(next);
  }

  async load(barcodes: readonly string[], retryMissing = false): Promise<void> {
    while (this.request) await this.request;
    if (retryMissing) barcodes.forEach(code => this.attempted.delete(code));
    const missing = [...new Set(barcodes)].filter(code => code && code !== '-' && !this.attempted.has(code) && (!this.values().get(code)?.stockCode || !this.values().get(code)?.productName));
    if (!missing.length) {
      this.error.set(barcodes.some(code => code && code !== '-' && (!this.values().get(code)?.productName || !this.values().get(code)?.stockCode)) ? 'Bazı ürün bilgileri bulunamadı.' : '');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.request = this.fetch(missing);
    try { await this.request; }
    finally { this.request = null; this.loading.set(false); }
  }

  private async fetch(barcodes: string[]): Promise<void> {
    try {
      for (let offset = 0; offset < barcodes.length; offset += 2000) {
        const chunk = barcodes.slice(offset, offset + 2000);
        const found = await firstValueFrom(this.service.lookupTrendyolGoProductsByBarcodes(chunk));
        this.seed(found ?? []);
        chunk.forEach(code => this.attempted.add(code));
      }
      if (barcodes.some(code => !this.values().get(code)?.productName || !this.values().get(code)?.stockCode)) this.error.set('Bazı ürün bilgileri bulunamadı.');
    } catch {
      this.error.set('Ürün bilgileri alınamadı. Yenile ile tekrar deneyebilirsiniz.');
    }
  }
}

const columns: ExcelExportColumn<ITrendyolGoFailedExcelRow>[] = [
  { label: 'Depo No', value: 'warehouseNo', type: 'number' },
  { label: 'Şube', value: 'storeName' },
  { label: 'Hata Kaynağı', value: 'source' },
  { label: 'Barkod', value: 'barcode' },
  { label: 'Stok Kodu', value: 'stockCode' },
  { label: 'Ürün Adı', value: 'productName' },
  { label: 'İşlem', value: 'operation' },
  { label: 'Güncel Durum', value: 'currentStatus' },
  { label: 'Hata Kodu', value: 'code' },
  { label: 'Hata Başlığı', value: 'title' },
  { label: 'Önerilen İşlem', value: 'action' },
  { label: 'Hata Nedeni', value: 'reason' },
  { label: 'Ham Hata', value: 'rawMessage' },
  { label: 'Rapor Durumu', value: 'completeness' },
  { label: 'Paket (Batch ID)', value: 'batchRequestId' }
];

export async function exportTrendyolGoFailures(fileName: string, rows: ITrendyolGoFailedExcelRow[]): Promise<void> {
  await exportRowsToExcel({ fileName, sheetName: 'Hatali Satirlar', rows, columns });
}
