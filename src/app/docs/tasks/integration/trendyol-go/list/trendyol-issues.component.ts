import { CommonModule } from '@angular/common';
import { Component, DestroyRef, ElementRef, EventEmitter, Input, Output, ViewChild, computed, inject, signal } from '@angular/core';
import { firstValueFrom, Subject, takeUntil } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EntegrasyonIslemleriService, type TrendyolIssueRow as Row } from '../../../../../core/api/module-services/entegrasyon-islemleri.service';

const states: Record<string,string> = {
  Unchecked: 'Kontrol bekliyor', Missing: 'Katalogda yok', Ready: 'Gönderime hazır', Current: 'Güncel',
  Closed: 'Zaten kapalı', NotFound: 'Satış kaydı yok', Inspect: 'İnceleme gerekli', Rejected: 'Katalog reddi',
  Locked: 'Yarın kontrol et', Queued: 'Pakete alındı', Unknown: 'Sonucu kontrol et'
};
const reasons: Record<string,string> = {
  LISTING_MISSING: 'Mağazada satış kaydı yok', STOCK_CODE_EXISTS: 'Stok kodu mevcut',
  DAILY_STOCK_LOCK: 'Günlük stok kilidi', STOCK_CLOSED: 'Stok sorunu',
  CATALOG_PRODUCT_NOT_FOUND: 'Ürün bulunamadı', UNKNOWN: 'Eski kayıtta satır nedeni yok',
  UPSTREAM_REJECTED: 'Trendyol reddetti'
};

export function issueGroups(rows: readonly Row[]) {
  const groups = new Map<string, { first: Row; stores: Set<number>; items: Row[] }>();
  for (const row of rows) {
    const key = JSON.stringify([row.stockCode, row.barcode, row.state, row.cause, row.kind]);
    const group = groups.get(key) ?? { first: row, stores: new Set<number>(), items: [] as Row[] };
    group.stores.add(row.storeId);
    group.items.push(row);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a,b) => b.stores.size - a.stores.size);
}

export function storesToVerify(rows: readonly Row[]) {
  return [...new Set(rows.filter(r => !['Locked','Queued','Unknown'].includes(r.state)).map(r=>r.storeId))];
}

// A later verification of the same failure must not turn a submitted or uncertain item back into Ready.
export function mergeReview(previous: Row[], incoming: Row[]) {
  const key = (r: Row) => JSON.stringify([r.storeId,r.stockCode,r.barcode,r.kind]);
  const protectedRows = new Map(previous.filter(r=>['Queued','Unknown'].includes(r.state)).map(r=>[key(r),r]));
  const merged = incoming.map(r => {
    const id = key(r);
    const prior = protectedRows.get(id);
    protectedRows.delete(id);
    return prior ?? r;
  });
  return [...merged,...protectedRows.values()];
}

export function retryTargets(rows: readonly Row[]) {
  const targets = new Map<number,Set<string>>();
  for (const row of rows) {
    if (row.state !== 'Ready' || !row.targetBarcode || !['PriceStock','CatalogThenPriceStock'].includes(row.kind)) continue;
    const set = targets.get(row.storeId) ?? new Set<string>();
    set.add(row.targetBarcode);
    targets.set(row.storeId,set);
  }
  return targets;
}

@Component({
  selector: 'app-trendyol-issues', standalone: true, imports: [CommonModule],
  templateUrl: './trendyol-issues.component.html', styleUrl: './trendyol-issues.component.scss'
})
export class TrendyolIssuesComponent {
  @Input() canSend = false;
  @Input() canMap = false;
  @Output() mapping = new EventEmitter<{store: number; barcodes: string[]}>();
  @Output() submitted = new EventEmitter<void>();
  @ViewChild('panel', {static: true}) private panel!: ElementRef<HTMLDialogElement>;
  private readonly service = inject(EntegrasyonIslemleriService);
  private readonly destroy = inject(DestroyRef);
  protected readonly rows = signal<Row[]>([]);
  protected readonly query = signal('');
  protected readonly state = signal('');
  protected readonly warehouse = signal(0);
  protected readonly page = signal(0);
  protected readonly date = signal('');
  protected readonly busy = signal('');
  protected readonly warning = signal('');
  protected readonly note = signal('');
  protected readonly confirming = signal(false);
  protected readonly states = states;
  protected readonly reasons = reasons;
  protected readonly kinds: Record<string,string> = { PriceStock:'Fiyat ve stok', StockOnly:'Stok', SaleStatus:'Satış kapatma',
    CatalogThenPriceStock:'Katalog', CatalogThenStockOnly:'Katalog ve stok' };
  protected readonly depots = computed(() => [...new Set(this.rows().map(r=>r.warehouseNo))].sort((a,b)=>a-b));
  protected readonly scope = computed(() => {
    const term = this.query().trim().toLocaleLowerCase('tr');
    return this.rows().filter(r => (!this.warehouse() || this.warehouse() === r.warehouseNo) &&
      (!term || [r.stockCode,r.barcode,r.targetBarcode,r.productName,r.detail,reasons[r.cause],r.warehouseNo].join(' ').toLocaleLowerCase('tr').includes(term)));
  });
  protected readonly totals = computed(() => {
    const groups = new Map<string,Set<string>>();
    for (const row of this.scope()) {
      for (const key of ['',row.state]) {
        const set = groups.get(key) ?? new Set<string>();
        set.add(row.barcode);
        groups.set(key,set);
      }
    }
    return [...groups].map(([state,values])=>({state,count:values.size}));
  });
  protected readonly visible = computed(() => this.scope().filter(r=>!this.state() || r.state===this.state()));
  protected readonly groups = computed(()=>issueGroups(this.visible()));
  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.groups().length / 40)));
  protected readonly targets = computed(()=>retryTargets(this.visible()));
  protected readonly sendCount = computed(()=>[...this.targets().values()].reduce((n,set)=>n+set.size,0));
  protected readonly missing = computed(()=>this.visible().filter(r=>r.state==='Missing'));
  private hashes = new Map<number,string>();
  protected ids?: string[];
  protected interrupted = false;
  protected readonly verifyStores = computed(() => storesToVerify(this.visible()));
  private readonly stopReview = new Subject<void>();
  protected stopVerification() {
    this.interrupted = true;
    this.stopReview.next();
  }
  open(date: string, ids?: string[]) {
    if (this.busy()) return;
    this.date.set(date);
    this.ids = ids;
    this.panel.nativeElement.showModal();
    void this.load();
  }
  protected reset() { this.page.set(0); this.confirming.set(false); }
  protected async load() {
    if (this.busy() || !this.date()) return;
    this.hashes.clear();
    this.rows.set([]); this.warning.set(''); this.note.set('');
    this.warehouse.set(0); this.state.set(''); this.query.set(''); this.reset();
    this.busy.set('Hata kayıtları okunuyor…');
    try {
      const value = await firstValueFrom(this.service.reviewTrendyolIssues({date:this.date(),batchIds:this.ids})
        .pipe(takeUntilDestroyed(this.destroy)));
      this.rows.set(value.items);
      if (value.unidentifiedBatches) this.warning.set(value.unidentifiedBatches + ' paketin hatalı satırları kesin değil. Paket detayını inceleyin.');
    } catch { this.warning.set('Kayıtlar alınamadı. Tarihi ve yetkilerinizi kontrol edin.'); }
    finally { this.busy.set(''); }
  }
  protected async verify() {
    const ids = this.verifyStores();
    if (this.busy() || !ids.length) return;
    this.reset(); this.interrupted=false;
    const failures: number[] = [];
    const records = new Map<number,Row[]>();
    for (const row of this.rows()) {
      if (!records.has(row.storeId)) records.set(row.storeId,[]);
      records.get(row.storeId)!.push(row);
    }
    let done=0;
    const pending = [...ids];
    const progress = () => this.busy.set('Mağazalar doğrulanıyor · '+done+' / '+ids.length+
      (failures.length ? ' · '+failures.length+' kontrol edilemedi' : ''));
    const step = async () => {
      while (pending.length && !this.interrupted && !this.destroy.destroyed) {
        const storeId=pending.shift()!;
        const previous = records.get(storeId)!;
        this.hashes.delete(storeId);
        try {
          const result=await firstValueFrom(this.service.reviewTrendyolIssues({
            date:this.date(),batchIds:this.ids,storeId,verify:true
          }).pipe(takeUntil(this.stopReview), takeUntilDestroyed(this.destroy)));
          records.set(storeId,mergeReview(previous,result.items));
          if(result.previewHash) this.hashes.set(storeId,result.previewHash);
        } catch {
          records.set(storeId,previous.map(r=>r.state==='Ready' ?
            {...r,state:'Unchecked',targetBarcode:null} : r));
          if (this.interrupted || this.destroy.destroyed) return;
          failures.push(previous[0].warehouseNo);
        }
        done++;
        progress();
      }
    };
    progress();
    await Promise.all([step(),step()]);
    if (this.destroy.destroyed) return;
    this.rows.set([...records.values()].flat());
    this.note.set((done-failures.length)+' / '+ids.length+' mağaza doğrulandı.'+
      (failures.length?' Kontrol edilemeyen depolar '+failures.join(', '):'')+
      (this.interrupted?' Kontrol durduruldu.':''));
    this.busy.set(''); this.state.set('');
  }
  protected mapMissing() {
    const rows = this.missing();
    if (!rows.length || this.busy() || !this.canMap) return;
    this.panel.nativeElement.close();
    this.mapping.emit({store:rows[0].storeId,barcodes:[...new Set(rows.map(r=>r.barcode))]});
  }
  protected async dispatch() {
    if (!this.canSend || this.busy() || !this.sendCount()) return;
    if (!this.confirming()) { this.confirming.set(true); return; }
    this.confirming.set(false);
    const targets = this.targets();
    let count = 0;
    const failed:number[]=[];
    this.busy.set('Seçili kapsamdaki ürünler paketleniyor…');
    for (const [storeId,barcodes] of targets) {
      if (this.destroy.destroyed) break;
      const previewHash = this.hashes.get(storeId);
      let state='Unknown';
      try {
        if (!previewHash) throw new Error();
        const result = await firstValueFrom(this.service.dispatchTrendyolGoPriceStock({
          storeId,previewHash,mode:'selected',sendAll:false,barcodes:[...barcodes]
        }));
        count+=result.sentCount;
        if (result.sentCount===barcodes.size) state='Queued';
        else failed.push(storeId);
      } catch { failed.push(storeId); }
      this.hashes.delete(storeId);
      this.rows.update(rows=>rows.map(r=>r.storeId===storeId && r.state==='Ready' ?
        {...r,state:r.targetBarcode && barcodes.has(r.targetBarcode)?state:'Unchecked'} : r));
    }
    this.busy.set(''); this.state.set(''); this.reset();
    this.note.set(count+' satır pakete alındı. Sonucu İşlem Takibi ekranından izleyin.'+
      (failed.length?' '+failed.length+' mağazada sonuç kesinleşmedi. Yeniden göndermeden önce kontrol edin.':''));
    this.submitted.emit();
  }
}
