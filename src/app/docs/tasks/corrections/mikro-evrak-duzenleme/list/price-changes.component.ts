import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import type { StockSalesPriceDto } from '@interfaces';
import {
  DuzeltmeIslemleriService, PriceChangeLine, PriceChangeRequest, PriceChangeResult,
  PriceHistoryItem, PriceInput, PriceOptions
} from '../../../../../core/api/module-services/duzeltme-islemleri.service';
import { EntegrasyonIslemleriService } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { getErrorMessage } from '../../../settings/settings-task.helpers';

export function parsePriceSheet(rows: unknown[][]): PriceInput[] {
  const [header, ...data] = rows;
  if (String(header?.[0]).trim().toLocaleLowerCase('tr') !== 'stok kodu' ||
      String(header?.[1]).trim().toLocaleLowerCase('tr') !== 'fiyat') {
    throw new Error('İlk iki sütun Stok Kodu ve Fiyat olmalı.');
  }
  if (!data.length || data.length > 500) throw new Error('1 ile 500 arasında ürün girin.');
  const seen = new Set<string>();
  return data.map(([raw, amount], index) => {
    const stockCode = typeof raw === 'string' ? raw.trim() : '';
    const text = String(amount).trim().replace(',', '.');
    if (!stockCode || stockCode.length > 25 || seen.has(stockCode.toUpperCase()) ||
        !/^\d+(\.\d{1,6})?$/.test(text) || !Number.isFinite(Number(text)) || Number(text) <= 0)
      throw new Error(`Excel satırı ${index + 2} geçersiz. Stok kodu metin ve benzersiz, fiyat pozitif olmalı.`);
    seen.add(stockCode.toUpperCase());
    return { stockCode, price: Number(text) };
  });
}

export function priceWarning(line: PriceChangeLine): boolean {
  if (line.previousCurrency != null && line.previousCurrency !== line.salesPrice.currencyType) return true;
  return !!line.previousPrice && Math.abs(line.salesPrice.price - line.previousPrice) >= line.previousPrice * 0.25;
}

@Component({
  selector: 'app-price-changes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './price-changes.component.html',
  styleUrl: './price-changes.component.scss'
})
export class PriceChangesComponent {
  readonly initialCode = input('');
  readonly writing = output<boolean>();
  private readonly api = inject(DuzeltmeIslemleriService);
  private readonly integrations = inject(EntegrasyonIslemleriService);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(AppConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);
  readonly options = signal<PriceOptions>({ warehouses: [], lists: [] });
  readonly current = signal<StockSalesPriceDto[]>([]);
  readonly history = signal<PriceHistoryItem[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly uploaded = signal<PriceInput[]>([]);
  readonly selected = signal<number[]>([]);
  readonly regions = computed(() => Array.from(new Set(this.options().warehouses
    .map(w => w.region.trim()).filter(Boolean))).sort((a,b) => a.localeCompare(b, 'tr', { numeric: true })));
  readonly branchSearch = signal('');
  readonly filteredWarehouses = computed(() => {
    const term = this.branchSearch().trim().toLocaleLowerCase('tr');
    const list = this.options().warehouses;
    if (!term) return list;
    return list.filter(w => `${w.warehouseNo} ${w.name} ${w.region}`.toLocaleLowerCase('tr').includes(term));
  });
  readonly preview = signal<PriceChangeResult | null>(null);
  readonly totalPages = computed(() => Math.max(1, Math.ceil((this.preview()?.items.length ?? 0) / 100)));
  readonly warnings = computed(() => this.preview()?.items.filter(priceWarning).length ?? 0);
  readonly blocked = computed(() => this.preview()?.items.filter(i => i.blockedReason).length ?? 0);
  readonly warn = priceWarning;
  private pending?: PriceChangeRequest;
  code = '';
  list = 1;
  plan = 0;
  unit = 1;
  currency = 0;
  reasonCode = 4;
  reason = '';
  price: number | null = null;
  region = '';
  general = false;
  historyNo: number | undefined;
  loadedCode = '';
  page = 0;

  can(action: string): boolean {
    const code = 'duzeltme-islemleri.mikro-evrak-duzenleme.price-' + action;
    return !!this.auth.currentUser()?.permissions?.includes(code) ||
      this.auth.getTaskPermissionCodes('mikro-evrak-duzenleme').includes(code);
  }

  ngOnInit(): void {
    this.code = this.initialCode();
    void this.init();
  }

  async init(): Promise<void> {
    await this.run(async () => {
      const options: PriceOptions = await firstValueFrom(this.api.getPriceOptions());
      this.options.set(options);
      this.list = options.lists.find(l => l.priceListNo === 1)?.priceListNo ?? options.lists[0]?.priceListNo ?? 1;
      const own = this.auth.currentUser()?.depoNo;
      this.selected.set(options.warehouses.filter(w => w.warehouseNo === own).map(w => w.warehouseNo));
      if (this.code) await this.read();
    });
  }

  resetPreview(): void {
    this.preview.set(null);
    this.pending = undefined;
    this.page = 0;
    this.error.set('');
    this.success.set('');
  }

  resetProduct(): void {
    this.price = null;
    this.reason = '';
    this.resetRead();
  }

  toggleGeneral(value: boolean): void {
    if (value && !this.can('bulk-manage')) this.selected.set([]);
    this.general = value;
    this.resetPreview();
  }

  resetRead(): void {
    this.resetPreview();
    this.current.set([]);
    this.history.set([]);
    this.loadedCode = '';
  }

  private async run(work: () => Promise<void>, write = false): Promise<void> {
    if (this.busy()) return;
    this.error.set('');
    this.busy.set(true);
    if (write) this.writing.emit(true);
    try {
      await work();
    } catch (e) {
      if (write) this.resetRead();
      this.error.set(getErrorMessage(e, 'İşlem tamamlanamadı. Fiyatları ve geçmişi kontrol edin.'));
    } finally {
      this.busy.set(false);
      if (write && !this.destroyRef.destroyed) this.writing.emit(false);
    }
  }

  load(): void {
    this.resetRead();
    void this.run(() => this.read());
  }

  private async read(): Promise<void> {
    const code = this.code.trim();
    if (!code) return;
    const [all, history]: [StockSalesPriceDto[], PriceHistoryItem[]] = await Promise.all([
      firstValueFrom(this.api.getStockSalesPrices(code, this.historyNo)),
      this.can('history-view') ? firstValueFrom(this.api.getPriceHistory(code, this.list, this.historyNo)) : []
    ]);
    this.current.set(all.filter(r => r.priceListNo === this.list));
    this.history.set(history);
    this.loadedCode = code;
  }

  choose(row: StockSalesPriceDto): void {
    this.resetPreview();
    this.selected.set(row.warehouseNo ? [row.warehouseNo] : []);
    this.general = row.warehouseNo === 0;
    this.plan = row.paymentPlanNo;
    this.unit = row.unitPointer;
    this.currency = row.currencyType;
    this.price = row.price;
    this.region = '';
  }

  restore(item: PriceHistoryItem): void {
    this.resetPreview();
    this.selected.set(item.warehouseNo ? [item.warehouseNo] : []);
    this.general = item.warehouseNo === 0;
    this.plan = item.paymentPlanNo;
    this.unit = item.unitPointer;
    this.currency = item.oldCurrencyType ?? 0;
    this.price = item.oldPrice;
    this.region = '';
    this.reason = `${item.serie}/${item.orderNo} öncesindeki fiyata dönüş`;
  }

  select(nos: number[]): void {
    this.resetPreview();
    this.region = '';
    this.selected.set(nos);
  }

  selectAll(): void {
    this.select(this.options().warehouses.map(w => w.warehouseNo));
  }

  toggle(no: number): void {
    const previous = this.selected();
    this.select(previous.includes(no) ? previous.filter(n => n !== no) :
      this.can('bulk-manage') ? [...previous, no] : [no]);
    if (!this.can('bulk-manage')) this.general = false;
  }

  chooseRegion(region: string): void {
    this.select(this.options().warehouses.filter(w => region && w.region.trim() === region).map(w => w.warehouseNo));
    this.region = region;
  }

  trendyol(): void {
    this.select([]);
    this.general = false;
    void this.run(async () => {
      const stores: { warehouseNo: number }[] = await firstValueFrom(this.integrations.getTrendyolGoBulkDispatchStores());
      const ids = new Set(stores.map(s => s.warehouseNo));
      this.select(this.options().warehouses.filter(w => ids.has(w.warehouseNo)).map(w => w.warehouseNo));
      if (!this.selected().length) this.error.set('Aktarıma açık ve yetkili olduğunuz Trendyol şubesi yok.');
    });
  }

  async excel(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.resetRead();
    this.uploaded.set([]);
    this.busy.set(true);
    try {
      if (file.size > 2_000_000) throw new Error('En fazla 2 MB Excel dosyası seçin.');
      const { readSheet } = await import('read-excel-file/browser');
      this.uploaded.set(parsePriceSheet(await readSheet(file)));
      this.code = '';
      this.price = null;
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Excel dosyası okunamadı.');
    } finally {
      this.busy.set(false);
    }
  }

  prepare(): void {
    this.resetPreview();
    const products = this.uploaded().length ? this.uploaded() : [{ stockCode: this.code.trim(), price: this.price ?? 0 }];
    const warehouseNos = this.general ? [0, ...this.selected()] : this.selected();
    if (!warehouseNos.length || !products[0].stockCode || products[0].price <= 0) {
      this.error.set('Ürün kodu, pozitif fiyat ve en az bir depo seçin.');
      return;
    }
    const body = { products, warehouseNos, priceListNo: this.list, paymentPlanNo: this.plan, unitPointer: this.unit,
      currencyType: this.currency, changeReason: this.reasonCode, reason: this.reason.trim() };
    void this.run(async () => {
      const result: PriceChangeResult = await firstValueFrom(this.api.changePrices(body, true));
      this.pending = { ...body, previewVersion: result.previewVersion };
      this.preview.set(result);
    });
  }

  async save(): Promise<void> {
    const body = this.pending;
    const preview = this.preview();
    if (!body || !preview?.changedCount || this.blocked() || this.busy()) return;
    const ok = await this.confirm.confirm({
      title: 'Fiyat değişikliği evrakı oluşturulsun mu?',
      message: `Liste ${body.priceListNo} · ${body.products.length} ürün · ${body.warehouseNos.length} depo. ${preview.changedCount} fiyat değişecek. ` +
        (this.warnings() ? `${this.warnings()} satırda yüksek fark veya döviz değişimi var. ` : '') +
        (body.warehouseNos.includes(0) ? 'Genel fiyat da seçildi. ' : '') + 'Trendyol gönderimi ayrıca yapılır.',
      confirmText: 'Evrakı oluştur'
    });
    if (!ok || this.pending !== body || this.destroyRef.destroyed) return;
    await this.run(async () => {
      const result: PriceChangeResult = await firstValueFrom(this.api.changePrices(body, false));
      this.resetRead();
      this.success.set(result.orderNo ? `${result.serie}/${result.orderNo} kaydedildi. ${result.changedCount} fiyat değişti.` : 'Fiyatlar aynı. Evrak oluşmadı.');
      this.price = null;
      this.reason = '';
      this.uploaded.set([]);
      if (this.code) await this.read().catch(() => this.error.set('Kayıt tamamlandı. Güncel fiyatlar yeniden yüklenemedi.'));
    }, true);
  }

  async remove(row: StockSalesPriceDto): Promise<void> {
    const expectedUpdatedAt = row.lastUpdatedAt ?? row.createdAt;
    const expectedGuid = row.priceGuid;
    if (!expectedUpdatedAt || !expectedGuid || this.busy()) return;
    const ok = await this.confirm.confirm({ title: 'Fiyat pasifleştirilsin mi?',
      message: `${row.stockCode} · Depo ${row.warehouseNo} · Liste ${row.priceListNo} · ${row.price}. Bu işlem fiyat evrakı oluşturmaz.`,
      confirmText: 'Pasifleştir' });
    if (!ok || this.destroyRef.destroyed) return;
    await this.run(async () => {
      await firstValueFrom(this.api.deleteStockSalesPrice(row.stockCode, row.warehouseNo, {
        priceListNo: row.priceListNo, paymentPlanNo: row.paymentPlanNo, unitPointer: row.unitPointer,
        expectedGuid, expectedUpdatedAt
      }));
      this.resetRead();
      this.success.set('Fiyat pasifleştirildi.');
      await this.read().catch(() => this.error.set('Fiyat listesi yeniden yüklenemedi.'));
    }, true);
  }
}
