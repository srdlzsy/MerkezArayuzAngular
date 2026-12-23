import { Component, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Dialog } from '@angular/cdk/dialog';
import { of } from 'rxjs';
import { BehaviorSubject } from 'rxjs';
import { BreakpointObserver } from '@angular/cdk/layout';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { KasaPosTerminalleriListComponent } from '../settings/kasa-pos-terminalleri/list/kasa-pos-terminalleri-list.component';
import { VerilenFirmaSiparisleriOnayListComponent } from '../orders/verilen-firma-siparisleri-onay/list/verilen-firma-siparisleri-onay-list.component';
import { AyarIslemleriService } from '../../../core/api/module-services/ayar-islemleri.service';
import { AramaService } from '../../../core/api/module-services/arama.service';
import { SiparisIslemleriService } from '../../../core/api/module-services/siparis-islemleri.service';
import { BelgeAkisTakibiListComponent } from '../operation/belge-akis-takibi/list/belge-akis-takibi-list.component';
import { OperasyonIslemleriService } from '../../../core/api/module-services/operasyon-islemleri.service';
import { ManavRaporlariListComponent } from '../green-grocer/manav-raporlari/list/manav-raporlari-list.component';
import { GreenGrocerService } from '../../../core/api/module-services/green-grocer.service';
import type { InPlacePrintRequest } from './document-print/in-place-print.service';

import { ApiListTableComponent } from './api-list-table/api-list-table.component';
import { ApiListTableColumn } from './api-list-table/api-list-table.types';
import { InPlacePrintService } from './document-print/in-place-print.service';
import { InvoiceMobileListComponent } from '../edocuments/fatura-islemleri/list/invoice-mobile-list.component';
import type { InvoiceViewingListItemDto } from '../../../core/api/module-services/fatura-islemleri.service';
import type { IEtiketBasimProduct, IFurpaWarehouseShippingListItemApiDto } from '@interfaces';
import { buildWarehouseMovementListColumns } from './api-list-table/api-list-table-column-presets';
import { TrendyolGoListComponent } from '../integration/trendyol-go/list/trendyol-go-list.component';
import { AuthService } from '../../../core/auth/services/auth.service';
import { EntegrasyonIslemleriService } from '../../../core/api/module-services/entegrasyon-islemleri.service';
import { AppConfirmDialogService } from '../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { HksComponent } from '../integration/hks/hks.component';
import { DocumentPrintService } from './document-print/document-print.service';
import { EtiketBelgeleriListComponent } from '../cash-register/etiket-belgeleri/list/etiket-belgeleri-list.component';
import { KasaIslemleriService } from '../../../core/api/module-services/kasa-islemleri.service';

const QUERY_TEMPLATE = `<section class="lookup-page"><section class="query-panel no-warehouse-filter">
  <label class="field field-main"><span>Arama</span><input value="Urun veya cari adi" /></label>
  <label class="field"><span>Kayit</span><input type="number" value="25" /></label>
  <button class="primary-action">Ara</button><button class="ghost-action">Temizle</button>
</section></section>`;

const REPORT_TEMPLATE = `<section class="report-workspace"><app-api-list-table
  [rows]="rows" [columns]="columns" [fitToWidth]="true" /></section>`;

@Component({standalone: true, imports: [ApiListTableComponent], template: REPORT_TEMPLATE,
  styleUrl: '../reports/stok-raporlari/list/stok-raporlari-list.component.scss'})
class StockReportLayout { readonly rows = Array.from({length: 25}, () => ROW); readonly columns = COLUMNS; }

@Component({standalone: true, imports: [ApiListTableComponent], template: REPORT_TEMPLATE,
  styleUrl: '../reports/promosyon-raporlari/list/promosyon-raporlari-list.component.scss'})
class PromotionReportLayout { readonly rows = Array.from({length: 25}, () => ROW); readonly columns = COLUMNS; }

@Component({standalone: true, imports: [ApiListTableComponent], template: REPORT_TEMPLATE,
  styleUrl: '../reports/satis-analizleri/list/satis-analizleri-list.component.scss'})
class SalesReportLayout { readonly rows = Array.from({length: 25}, () => ROW); readonly columns = COLUMNS; }

@Component({standalone: true, imports: [ApiListTableComponent], template: REPORT_TEMPLATE,
  styleUrl: '../cash-register/yeni-kasa-analizleri/list/yeni-kasa-analizleri-list.component.scss'})
class CashAnalysisLayout { readonly rows = Array.from({length: 25}, () => ROW); readonly columns = COLUMNS; }

@Component({standalone: true, imports: [ApiListTableComponent], template: REPORT_TEMPLATE,
  styleUrl: '../cash-register/kasa-cirolari/list/kasa-cirolari-list.component.scss'})
class CashRevenueLayout { readonly rows = Array.from({length: 25}, () => ROW); readonly columns = COLUMNS; }

@Component({standalone: true,
  styleUrl: '../edocuments/fatura-islemleri/list/fatura-islemleri-list.component.scss',
  template: `<section class="invoice-console is-viewing-workspace"><div class="viewing-grid"><div class="workspace-stack">
    <article class="viewing-list-panel"><div class="viewing-table-shell"><div class="viewing-virtual-table-scroll">
    <div class="invoice-table viewing-table viewing-virtual-table" [class.is-compact-viewing-table]="compact()">
    <div class="viewing-table-row viewing-table-header-row">
      <div class="viewing-table-cell select-column">Sec</div><div class="viewing-table-cell invoice-id-cell">Fatura No</div>
      <div class="viewing-table-cell despatch-cell">Irsaliye</div><div class="viewing-table-cell customer-cell">Musteri</div>
      <div class="viewing-table-cell date-cell"><button class="sort-header">Fatura Tarihi</button></div><div class="viewing-table-cell type-cell">Tip</div>
      <div class="viewing-table-cell amount-column">Tutar</div><div class="viewing-table-cell action-column">Islem</div></div>
    <div class="viewing-virtual-viewport"><div class="viewing-table-row viewing-table-body-row">
      <div class="viewing-table-cell select-column"><input type="checkbox" /></div>
      <div class="viewing-table-cell invoice-id-cell"><button class="invoice-id-link">FEF2026000123456</button>
        <div class="viewing-id-badges"><span class="mini-state-badge">Mikro'da Var</span><span class="mini-state-badge">Yazildi</span></div>
        <small class="viewing-id-subline">Mikro: F110-12345</small></div>
      <div class="viewing-table-cell despatch-cell"><strong>FRM2026000123456</strong></div>
      <div class="viewing-table-cell customer-cell"><span class="table-main-text">UZUN FIRMA GIDA VE IHTIYAC MADDELERI TICARET ANONIM SIRKETI</span><small>1234567890</small></div>
      <div class="viewing-table-cell date-cell"><strong>21.12.2026</strong><small>Kayit: 21.12.2026 14:35</small></div>
      <div class="viewing-table-cell type-cell"><strong>SATIS</strong><small>1300 Basarili</small></div>
      <div class="viewing-table-cell amount-column"><strong>1.234.567,89 TL</strong><small>KDV 246.913,58</small></div>
      <div class="viewing-table-cell action-cell"><div class="table-actions"><button class="invoice-action-button">1</button>
      <button class="invoice-action-button">2</button><button class="invoice-action-button">3</button></div></div>
    </div></div></div></div></div></article></div></div></section>`})
class InvoiceDesktopLayout { readonly compact = input(false); }

@Component({ standalone: true, template: QUERY_TEMPLATE,
  styleUrl: '../arama-islemleri/fiyat-gor/list/fiyat-gor-list.component.scss' })
class PriceLookupLayout {}

@Component({ standalone: true, template: QUERY_TEMPLATE,
  styleUrl: '../arama-islemleri/var-yok/list/var-yok-list.component.scss' })
class StockLookupLayout {}

@Component({ standalone: true, template: QUERY_TEMPLATE,
  styleUrl: '../arama-islemleri/cari-bul/list/cari-bul-list.component.scss' })
class CustomerLookupLayout {}

@Component({ standalone: true,
  styleUrl: './api-detail-page/api-detail-page.shared.scss',
  template: `<div class="cdk-overlay-container"><div class="cdk-overlay-pane docs-task-dialog-panel docs-task-detail-dialog"
    style="width:var(--docs-task-dialog-mobile-width,min(1120px,96vw));max-width:var(--docs-task-dialog-mobile-width,96vw);height:var(--docs-task-dialog-mobile-height,var(--docs-task-dialog-height))">
    <div class="cdk-dialog-container"><section class="dialog-page">
      <header class="dialog-header"><div class="dialog-heading"><h2>Siparis Detayi</h2></div>
        <button class="close-button">Kapat</button></header>
      <div class="dialog-body"><div class="summary-grid"><div class="summary-card">Musteri bilgileri</div></div>
        <section class="task-block"><div class="table-wrap"><table><thead><tr>
          <th>Stok Kodu</th><th>Stok Ismi</th><th>Miktar</th><th>Tutar</th>
        </tr></thead><tbody><tr><td>123456</td><td>Uzun urun ismi</td><td>100</td><td>1250</td></tr></tbody>
        </table></div></section></div>
    </section></div></div></div>` })
class DetailLayout {}

@Component({ standalone: true,
  styleUrl: '../../../core/ui/app-confirm-dialog/app-confirm-dialog.component.scss',
  template: `<section class="app-confirm-backdrop"><article class="app-confirm-dialog">
    <header class="dialog-head"><h2>Islem Onayi</h2></header>
    <div class="dialog-body"><p class="dialog-details">${'Uzun aciklama satiri\n'.repeat(40)}</p></div>
    <footer class="dialog-actions"><button class="dialog-button">Vazgec</button><button class="dialog-button">Onayla</button></footer>
  </article></section>` })
class ConfirmLayout {}

@Component({ standalone: true, imports: [InvoiceMobileListComponent],
  styleUrl: '../edocuments/fatura-islemleri/list/fatura-islemleri-list.component.scss',
  template: `<section class="invoice-console is-sending-workspace"><article class="sending-list-panel">
    <div class="sending-mobile-tools"><label class="field"><span>Siralama</span><select><option>Tarih</option></select></label></div>
    <div class="invoice-table-shell"><table class="invoice-table sending-table">
      <thead><tr><th>Sec</th><th>Fatura</th><th>Tarih</th><th>Musteri</th><th>Profil</th><th>Aciklama</th><th>Tutar</th><th>Islem</th></tr></thead>
      <tbody><tr><td class="table-check-cell" data-label="Sec"><input type="checkbox" /></td>
        <td class="sending-invoice-cell" data-label="Fatura">FEF2026000123456</td>
        <td class="sending-date-cell" data-label="Tarih">18.12.2026</td>
        <td class="sending-customer-cell" data-label="Musteri"><div class="customer-title-text">Uzun musteri ve sube ismi</div></td>
        <td class="sending-scenario-cell" data-label="Senaryo">E-Fatura</td>
        <td class="sending-description-cell" data-label="Aciklama">Sevkiyat ve teslimat aciklamasi</td>
        <td class="amount-column" data-label="Tutar">1250 TL</td>
        <td class="sending-action-cell" data-label="Islem"><div class="table-actions">
          <button class="compact-button">1</button><button class="compact-button">2</button>
          <button class="compact-button">3</button><button class="compact-button">4</button>
        </div></td></tr></tbody></table></div></article></section>
    <section class="invoice-console is-viewing-workspace"><div class="viewing-grid"><div class="workspace-stack">
      <article class="viewing-list-panel">@if (mobile()) {
        <app-invoice-mobile-list [rows]="invoices" [canView]="true" [canPrint]="true" />
      } @else { <div class="viewing-table-shell"><div class="viewing-virtual-table-scroll">
        <div class="viewing-virtual-table is-compact-viewing-table is-tight-viewing-table">
          <div class="viewing-table-row viewing-table-header-row"><div class="select-column">Sec</div>
            <div class="invoice-id-cell">Fatura</div><div class="customer-cell">Musteri</div>
            <div class="despatch-cell">Irsaliye</div><div class="amount-column">Tutar</div><div class="action-column">Islem</div></div>
          <div class="viewing-virtual-viewport"><div class="viewing-table-row viewing-table-body-row">
            <div class="select-column">1</div><div class="invoice-id-cell">FEF2026000123456</div>
            <div class="customer-cell">Uzun musteri ismi</div><div class="despatch-cell">FRM2026000123456</div>
            <div class="amount-column">1250 TL</div><div class="action-column">PDF</div>
          </div></div></div></div></div> }</article></div></div></section>` })
class InvoiceLayouts {
  readonly mobile = input(false);
  readonly invoices = Array.from({length: 26}, (_, i) => ({ documentId: `id-${i}`, invoiceId: `FEF202600012345${i}`, invoiceDate: '2026-12-18',
    customerTitle: 'UZUN FIRMA ISMI GIDA VE IHTIYAC MADDELERI TICARET ANONIM SIRKETI',
    customerTcknVkn: '1234567890', invoiceTotal: 1234567.89, taxTotal: 246913.58,
    status: 'Islendi', createDate: '2026-12-18T09:24:50', despatchId: 'FRM2026000123456',
    mikroDocumentNo: 'F110-12345', mikroAmountDifference: 0, isPrinted: false
  } as InvoiceViewingListItemDto));
}

@Component({ standalone: true, imports: [ApiListTableComponent],
  styleUrls: ['./api-list-page/api-list-page.shared.scss', '../../../core/layouts/admin-layout.component.scss'],
  template: `<div class="admin-layout"><aside class="app-sidebar">Menu</aside><main class="main-content">
    <header class="topbar">Sevkler</header><header class="topbar-mobile"><div class="topbar-mobile-main">Furpa</div>
      <div class="topbar-mobile-meta">Sevkler</div></header><section class="content-wrapper operational-shell">
      <section class="task-page"><section class="task-block"><article class="query-card has-responsive-query">
        <div class="query-summary"><div class="query-summary-period"><strong>18.12.2026</strong>
          <small>Tum Depolar</small></div><button class="query-summary-button">1</button>
          <button class="query-summary-button">2</button><button class="query-summary-button">3</button></div>
        <div class="query-grid"><label class="field"><span>Baslangic</span><input type="date" value="2026-12-18" /></label>
          <label class="field"><span>Bitis</span><input type="date" value="2026-12-18" /></label>
          <label class="field"><span>Depo</span><input value="Tum" /></label><button class="task-action">Listele</button></div>
        <div class="query-meta-bar"><div class="query-presets"><button class="preset-chip">Bugun</button>
          <button class="preset-chip">7 Gun</button></div><span>25 kayit</span></div></article>
        <app-api-list-table [rows]="rows" [columns]="columns" [fitToWidth]="true" [showSelection]="true"
          [selectionKey]="selectionKey" [additionalActions]="actions" />
      </section></section></section></main></div>` })
class ShipmentDensityLayout {
  readonly columns = buildWarehouseMovementListColumns('target');
  readonly rows = Array.from({length: 25}, (_, i) => ({ documentSerie: 'F110', documentOrderNo: i + 12345,
    documentDate: '2026-12-18', documentNo: 'FRM2026000123456', sourceWarehouseNo: 50,
    sourceWarehouse: 'MERKEZ DEPO', targetWarehouseNo: 156, targetWarehouse: 'BAGLARBASI 2 KAPLANGAZI',
    shippingState: 1, lineCount: 25, totalQuantity: 2345.6, plaque: '16 ABC 123', driverNameSurname: 'AHMET MEHMET YILMAZ'
  } as IFurpaWarehouseShippingListItemApiDto));
  readonly selectionKey = (row: IFurpaWarehouseShippingListItemApiDto) => `${row.documentOrderNo}`;
  readonly actions = [{key: 'pdf', label: 'PDF'}, {key: 'print', label: 'Yazdir'}];
}

@Component({ standalone: true, imports: [ApiListTableComponent],
  styleUrl: '../../../core/layouts/admin-layout.component.scss',
  template: `<div class="admin-layout"><aside class="app-sidebar">Menu</aside>
    <main class="main-content"><header class="topbar"><strong class="page-title">Verilen Depo Siparisleri</strong></header>
      <header class="topbar-mobile"><div class="topbar-mobile-main">Furpa</div>
        <div class="topbar-mobile-meta"><strong class="page-title mobile-page-title">Verilen Depo Siparisleri</strong>
          <div class="mobile-user"><span class="mobile-branch">110 KESTEL DEPO</span></div></div></header>
      <section class="content-wrapper operational-shell"><h2>Siparisler</h2>
        <app-api-list-table [rows]="rows" [columns]="columns" [fitToWidth]="true" />
      </section>
    </main></div>` })
class AdminShellLayout {
  readonly rows = [ROW];
  readonly columns = COLUMNS;
}

@Component({ selector: 'app-etiket-belgeleri-list', standalone: true,
  styleUrl: '../cash-register/etiket-belgeleri/list/etiket-belgeleri-list.component.scss',
  template: `<section class="label-workspace"><section class="setup-card"><section class="promo-config-panel">
    <div class="promo-config-main"><div class="promo-fields-grid is-banner">
      <label class="promo-field promo-field-wide"><span>Afis Basligi</span><input value="Haftanin Firsati" /></label>
      <label class="promo-field"><span>Fiyat</span><input value="149,90" /></label>
    </div></div><aside class="promo-live-preview"><div class="promo-live-preview-frame">
      <div class="promo-live-preview-stage">Afis onizleme</div></div></aside>
  </section></section></section>` })
class LabelEditorLayout {}

@Component({ standalone: true, imports: [EtiketBelgeleriListComponent],
  styleUrl: '../../../core/layouts/admin-layout.component.scss',
  template: `<div class="admin-layout" [class.is-sidebar-collapsed]="collapsed()">
    <aside class="app-sidebar">Menu</aside><main class="main-content">
      <header class="topbar"><strong class="page-title">Etiket Belgeleri</strong></header>
      <section class="content-wrapper operational-shell"><app-etiket-belgeleri-list /></section>
    </main></div>` })
class LabelWorkspaceLayout { readonly collapsed = input(false); }

@Component({ standalone: true,
  styleUrl: '../cash-register/etiket-belgeleri/list/etiket-belgeleri-list.component.scss',
  template: `<section class="label-workspace"><div class="table-container"><table><tbody>
    <tr><td data-label="Urun">DOMATES SALKIM</td>
    <td class="status-cell" data-label="Durum"><div class="status-badges">
      <span class="table-badge">Standart</span><span class="table-badge">Fiyat artti</span>
    </div></td><td class="copy-count-cell" data-label="Adet">
      <div class="copy-count-stepper"><button class="copy-step-button">-</button>
      <input class="copy-count-input" type="number" value="1" /><button class="copy-step-button">+</button></div>
    </td></tr></tbody></table></div></section>` })
class LabelQuantityLayout {}

interface Viewport {
  root: HTMLElement;
  document: Document;
  window: Window;
}

// An iframe gives media queries a real viewport independent of the Karma runner window.
async function atViewport(element: HTMLElement, width: number, height = 900, fontSize = 16): Promise<Viewport> {
  const frame = document.createElement('iframe');
  frame.className = 'responsive-test-viewport';
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:${height}px;border:0`;
  document.body.appendChild(frame);
  const target = frame.contentDocument!;
  target.open();
  target.write('<!doctype html><html><head></head><body></body></html>');
  target.close();
  target.documentElement.style.fontSize = `${fontSize}px`;
  const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'));
  const loaded = styles.map((style) => {
    const clone = style.cloneNode(true) as HTMLElement;
    const ready = clone.tagName === 'LINK'
      ? new Promise<void>((resolve, reject) => {
          clone.onload = () => resolve();
          clone.onerror = () => reject(new Error('Viewport stylesheet failed to load'));
        })
      : Promise.resolve();
    target.head.appendChild(clone);
    return ready;
  });
  const root = element.cloneNode(true) as HTMLElement;
  target.body.appendChild(root);
  await Promise.all(loaded);
  await new Promise<void>((resolve) => frame.contentWindow!.requestAnimationFrame(() => resolve()));
  return { root, document: target, window: frame.contentWindow! };
}

interface DocumentRow { date: string; reference: string; company: string; status: string; amount: string; note: string }
const COLUMNS: ApiListTableColumn<DocumentRow>[] = [
  { key: 'date', label: 'Belge Tarihi', type: 'date-only', mobilePriority: 'primary', tableWidth: '110px' },
  { key: 'reference', label: 'Evrak', mobilePriority: 'primary', tableWidth: '110px' },
  { key: 'company', label: 'Cari / Depo', mobilePriority: 'primary', allowWrap: true },
  { key: 'status', label: 'Durum', type: 'status', tableWidth: '110px' },
  { key: 'amount', label: 'Tutar', tableWidth: '120px' },
  { key: 'note', label: 'Aciklama', tableWidth: '180px' }
];
const ROW: DocumentRow = { date: '2026-12-18', reference: 'F110-12345',
  company: '110 - KESTEL DEPO / Uzun firma ve sube adi', status: 'Acik', amount: '1250', note: 'Ek belge bilgisi' };

describe('Responsive operational layouts', () => {
  afterEach(() => document.querySelectorAll('.responsive-test-viewport').forEach((frame) => frame.remove()));

  for (const collapsed of [false, true]) {
    for (const width of [2400, 1920, 1745, 1600, 1536, 1440, 1366, 1280, 1101, 1024, 820, 640, 390, 320]) {
      it(`keeps the complete label workspace reachable at ${width}px with collapsed menu ${collapsed}`, async () => {
        TestBed.configureTestingModule({ imports: [LabelWorkspaceLayout], providers: [
          { provide: AuthService, useValue: { currentUser: signal({depoNo: 156, depoIsmi: 'BAGLARBASI 2 KAPLANGAZI'}) } },
          { provide: KasaIslemleriService, useValue: { getEklenenSonOnEtiketBelgesi: () => of([]) } },
          { provide: InPlacePrintService, useValue: {} },
          { provide: Dialog, useValue: {} }
        ] });
        const fixture = TestBed.createComponent(LabelWorkspaceLayout);
        fixture.componentRef.setInput('collapsed', collapsed);
        const labels = fixture.debugElement.query(By.directive(EtiketBelgeleriListComponent))
          .componentInstance as EtiketBelgeleriListComponent;
        labels['products'].set(Array.from({length: 25}, (_, index) => ({
          productCode: `00${index}`, productName: 'UZUN ISIMLI URUN SUTLU CIKOLATA ANTEP FISTIKLI 250 GR',
          barcode: '8690123456789', price: 1234567.89, oldPrice: index % 2 ? 1500000 : 1000000,
          unitName: 'ADET', priceChangeDate: '2026-12-22T10:00:00'
        } as IEtiketBasimProduct)));
        fixture.detectChanges();
        const view = await atViewport(fixture.nativeElement, width, 768);
        expect(view.root.querySelectorAll('tbody tr').length).toBe(25);
        for (const element of Array.from(view.root.querySelectorAll<HTMLElement>(
          '.label-workspace, .page-header, .setup-section, .product-panel, .product-tools, .table-container, .product-footer'
        ))) {
          expect(element.scrollWidth).withContext(element.className).toBeLessThanOrEqual(element.clientWidth + 1);
        }
        // Root overflow can be hidden even when an action has escaped its panel.
        for (const element of Array.from(view.root.querySelectorAll<HTMLElement>('button, input, select'))) {
          if (!element.getClientRects().length) continue;
          const rect = element.getBoundingClientRect();
          if (!rect.width) continue;
          for (let parent = element.parentElement; parent; parent = parent.parentElement) {
            if (!['hidden', 'clip', 'auto', 'scroll'].includes(view.window.getComputedStyle(parent).overflowX)) continue;
            const bounds = parent.getBoundingClientRect();
            const label = element.getAttribute('aria-label') || element.textContent || element.tagName;
            expect(rect.left).withContext(`${label}: ${parent.className} left`).toBeGreaterThanOrEqual(bounds.left - 1);
            expect(rect.right).withContext(`${label}: ${parent.className} right`).toBeLessThanOrEqual(bounds.right + 1);
          }
        }
      });
    }
  }

  for (const width of [320, 390, 768, 1024, 1366, 1920]) {
    it(`fits nested HKS responses and disabled operation reasons at ${width}px`, async () => {
      TestBed.configureTestingModule({ imports: [HksComponent], providers: [
        { provide: EntegrasyonIslemleriService, useValue: { getHksOperations: () => of([{
          code: 'GenelServisUlkeler', service: 'genel', name: 'GenelServisUlkeler',
          isWrite: false, isEnabled: false, disabledReason: 'Uzun sunucu aciklamasi '.repeat(8),
          requestTemplate: { UlkeId: 0 }
        }]) } }
      ] });
      const fixture = TestBed.createComponent(HksComponent);
      fixture.componentInstance['result'].set({ Sonuc: [{ UzunAlanAdi: { AltAlan: '1234567890'.repeat(20) } }] });
      fixture.detectChanges();
      await fixture.whenStable();
      if (width > 1100) fixture.nativeElement.style.width = `${width - 240}px`;
      const view = await atViewport(fixture.nativeElement, width, 768);
      expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      for (const element of Array.from(view.root.querySelectorAll<HTMLElement>('.operation-panel, .operation-state, .response-fields > div'))) {
        expect(element.scrollWidth).withContext(element.className).toBeLessThanOrEqual(element.clientWidth + 1);
      }
      if (width <= 768) expect(view.root.querySelector('.execute-button')!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    });

    it(`keeps terminal rename fields and actions inside their panel at ${width}px`, async () => {
      const terminalNo = 'PAV' + '1234567890'.repeat(3) + '1234567';
      TestBed.configureTestingModule({ imports: [KasaPosTerminalleriListComponent], providers: [
        { provide: AuthService, useValue: {
          currentUser: signal({depoNo: 145, permissions: ['ayar-islemleri.kasa-pos-terminalleri.update']}),
          getTaskPermissionCodes: () => []
        } },
        { provide: AramaService, useValue: { listAllWarehouses: () => of([]) } },
        { provide: AppConfirmDialogService, useValue: {} },
        { provide: AyarIslemleriService, useValue: {
          getBranchSettings: () => of([{branchNo: 145}]),
          getBranchCashRegistries: () => of([{detailId: 1, branchNo: 145, cashNo: 130, cashType: 1, cashFinanceNumber: terminalNo}]),
          getCashRegisterSettingsLookups: () => of({cashTypes: [], terminalBanks: []}),
          getCashRegisterDefinitionIssues: () => of([]),
          getCashRegisterTerminalLocations: () => of([]),
          getCashRegisterTerminals: () => of([terminalNo, 'PAV210010584'].map((number, i) => ({
            id: i + 1, cashNo: 130, terminalNo: number, bank: 'Turkiye Is Bankasi',
            terminalId: 'PSB256810000000000000', merchantNo: '67052200000000000'
          })))
        } }
      ] });
      const fixture = TestBed.createComponent(KasaPosTerminalleriListComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      (fixture.nativeElement.querySelector('button[title="PAV / Finans Numarasını Toplu Düzelt veya Birleştir"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      await fixture.whenStable();
      if (width > 1100) fixture.nativeElement.style.width = `${width - 240}px`;
      const view = await atViewport(fixture.nativeElement, width, 768);
      const panel = view.root.querySelector('#rename-terminal-panel') as HTMLElement;
      const bounds = panel.getBoundingClientRect();
      expect(panel.scrollWidth).withContext('Rename panel clips its contents').toBeLessThanOrEqual(panel.clientWidth + 1);
      for (const control of Array.from(panel.querySelectorAll('input, button'))) {
        const rect = control.getBoundingClientRect();
        expect(rect.right).withContext(control.textContent ?? '').toBeLessThanOrEqual(bounds.right);
        expect(rect.left).toBeGreaterThanOrEqual(bounds.left);
      }
      if (width <= 640) {
        const actions = view.root.querySelectorAll('.terminal-table-container .btn-row-action');
        expect(actions.length).toBe(8);
        actions.forEach((action) => expect(action.getBoundingClientRect().height).toBeGreaterThanOrEqual(44));
        const table = view.root.querySelector('.terminal-table-container') as HTMLElement;
        expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth + 1);
        expect(view.window.getComputedStyle(table).maxHeight).toBe('none');
      }
    });

    it(`keeps approval filters compact and rows readable at ${width}px`, async () => {
      TestBed.configureTestingModule({imports: [VerilenFirmaSiparisleriOnayListComponent], providers: [
        provideRouter([]),
        { provide: AuthService, useValue: {currentUser: signal({permissions:
          ['list', 'update'].map(action => 'siparis-islemleri.verilen-firma-siparisleri.' + action)
        })} },
        { provide: SiparisIslemleriService, useValue: {getOnayBekleyenVerilenFirmaSiparisleri: () => of([{
          documentSerie: 'F145', documentOrderNo: 12345, orderDate: '2026-12-22', branchNo: 145,
          branchName: 'MURADIYE UZUN SUBE ISMI', customerCode: '32000391',
          customerName: 'UZUN TEDARIKCI GIDA TICARET ANONIM SIRKETI', lineCount: 34,
          totalAmount: 1234567.89, purchasingPersonName: 'AHMET MEHMET YILMAZ'
        }])} }
      ]});
      const fixture = TestBed.createComponent(VerilenFirmaSiparisleriOnayListComponent);
      fixture.detectChanges();
      if (width > 1100) fixture.nativeElement.style.width = `${width - 240}px`;
      const view = await atViewport(fixture.nativeElement, width, 768);
      expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      expect(view.root.querySelector('tbody tr')!.getBoundingClientRect().top).toBeLessThan(650);
      if (width <= 560) {
        expect(view.root.querySelector('.btn-approve')!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
        const field = view.root.querySelector('.filter-controls input')!;
        expect(field.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      }
    });
  }

  for (const width of [390, 1024, 1366, 1440, 1536, 1600, 1745, 1920]) {
    it(`keeps document flow filters and status readable at ${width}px`, async () => {
      const params = convertToParamMap({});
      TestBed.configureTestingModule({ imports: [BelgeAkisTakibiListComponent], providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap: of(params), snapshot: { queryParamMap: params } } },
        { provide: AuthService, useValue: {
          currentUser: signal({ depoNo: 145, depoIsmi: 'MURADIYE', permissions: ['operasyon-islemleri.belge-akis-takibi.list'] }),
          hasTaskAccess: () => true, getTaskPermissionCodes: () => [], getTaskPermissionKeys: () => []
        } },
        { provide: OperasyonIslemleriService, useValue: {
          getDocumentFlowWarehouses: () => of([{ warehouseNo: 144, warehouseName: 'ALACAHIRKA' }, { warehouseNo: 145, warehouseName: 'MURADIYE' }]),
          getDocumentFlows: () => of({trackingEnabled: true, totalCount: 1, items: [{
            id: 'test', documentType: 'InterWarehouseShipment', sourceWarehouseNo: 144, targetWarehouseNo: 145,
            documentSerie: 'F144', documentOrderNo: 3863, currentStep: 'DocumentCreated', status: 'Succeeded',
            lastChangedByUserName: 'ALACAHIRKA Sube (144.sube)', updatedAtUtc: '2026-12-21T09:00:00Z'
          }]})
        } },
        { provide: InPlacePrintService, useValue: {} }
      ] });
      const fixture = TestBed.createComponent(BelgeAkisTakibiListComponent);
      fixture.detectChanges();
      if (width > 1100) fixture.nativeElement.style.width = `${width - 240}px`;
      const view = await atViewport(fixture.nativeElement, width, 768);
      expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      const panel = view.root.querySelector('.filter-panel')!.getBoundingClientRect();
      for (const button of Array.from(view.root.querySelectorAll<HTMLElement>('.filter-actions button'))) {
        if (!button.getClientRects().length) continue;
        expect(button.getBoundingClientRect().left).toBeGreaterThanOrEqual(panel.left);
        expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(panel.right);
      }
      const status = view.root.querySelector('tbody .status-pill') as HTMLElement;
      expect(status.textContent).toContain('Tamam');
      expect(status.getBoundingClientRect().height).toBeLessThan(30);
      expect(view.root.querySelector('tbody tr')!.getBoundingClientRect().top).toBeLessThan(650);
      if (width < 720) {
        const filters = view.root.querySelector('.filter-panel')!;
        expect(view.window.getComputedStyle(filters).display).toBe('none');
        (fixture.nativeElement.querySelector('.mobile-filter-toggle') as HTMLButtonElement).click();
        fixture.detectChanges();
        const expanded = await atViewport(fixture.nativeElement, width, 768);
        expect(expanded.window.getComputedStyle(expanded.root.querySelector('.filter-panel')!).display).not.toBe('none');
        expect(expanded.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      }
    });

    it(`keeps label quantities inside their cells at ${width}px`, async () => {
      TestBed.configureTestingModule({imports: [LabelQuantityLayout]});
      const fixture = TestBed.createComponent(LabelQuantityLayout);
      fixture.detectChanges();
      const view = await atViewport(fixture.nativeElement, width, 768);
      const cell = view.root.querySelector('.copy-count-cell') as HTMLElement;
      expect(cell.scrollWidth).toBeLessThanOrEqual(cell.clientWidth + 1);
      const status = view.root.querySelector('.status-cell') as HTMLElement;
      expect(status.scrollWidth).toBeLessThanOrEqual(status.clientWidth + 1);
      expect(view.window.getComputedStyle(view.root.querySelector('.table-container')!).maxHeight).toBe('none');
      if (width < 640) expect(view.root.querySelector('.copy-step-button')!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    });
  }

  for (const width of [320, 390, 760, 1366, 1600, 1745, 1920]) {
    it(`does not clip the document flow warehouse dropdown at ${width}px`, async () => {
      const params = convertToParamMap({});
      TestBed.configureTestingModule({ imports: [BelgeAkisTakibiListComponent], providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap: of(params), snapshot: { queryParamMap: params } } },
        { provide: AuthService, useValue: {
          currentUser: signal({ depoNo: 145, depoIsmi: 'MURADIYE', permissions: [
            'operasyon-islemleri.belge-akis-takibi.list',
            'operasyon-islemleri.belge-akis-takibi.all-warehouses'
          ] }),
          hasTaskAccess: () => true, getTaskPermissionCodes: () => [], getTaskPermissionKeys: () => []
        } },
        { provide: OperasyonIslemleriService, useValue: {
          getDocumentFlowWarehouses: () => of(Array.from({ length: 78 }, (_, index) => ({
            warehouseNo: index + 101, warehouseName: `SUBE ${index + 101}`
          }))),
          getDocumentFlows: () => of({ trackingEnabled: true, totalCount: 0, items: [] })
        } },
        { provide: InPlacePrintService, useValue: {} }
      ] });
      const fixture = TestBed.createComponent(BelgeAkisTakibiListComponent);
      fixture.detectChanges();
      (fixture.nativeElement.querySelector('.mobile-filter-toggle') as HTMLButtonElement).click();
      const input = fixture.nativeElement.querySelector('.warehouse-input-wrap input') as HTMLInputElement;
      input.dispatchEvent(new Event('focus'));
      fixture.detectChanges();
      if (width > 1100) fixture.nativeElement.style.width = `${width - 240}px`;

      const view = await atViewport(fixture.nativeElement, width, 900);
      const panel = view.root.querySelector('.filter-panel') as HTMLElement;
      const dropdown = view.root.querySelector('.warehouse-dropdown') as HTMLElement;
      const bounds = dropdown.getBoundingClientRect();
      expect(view.window.getComputedStyle(panel).overflowY).toBe('visible');
      expect(dropdown.querySelectorAll('.warehouse-option').length).toBe(79);
      expect(dropdown.clientHeight).toBeGreaterThanOrEqual(250);
      expect(dropdown.scrollHeight).toBeGreaterThan(dropdown.clientHeight);
      expect(bounds.left).toBeGreaterThanOrEqual(0);
      expect(bounds.right).toBeLessThanOrEqual(width);
      expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      if (width >= 1366) {
        expect(bounds.bottom).toBeGreaterThan(panel.getBoundingClientRect().bottom);
        // The real admin shell keeps the page at least one viewport tall, even for empty lists.
        view.document.body.style.minHeight = '100vh';
        const frame = view.window.frameElement as HTMLElement;
        frame.style.left = '0';
        frame.style.zIndex = '10000';
        await new Promise<void>(resolve => view.window.requestAnimationFrame(() => resolve()));
        const hit = view.document.elementFromPoint(bounds.left + bounds.width / 2, bounds.bottom - 8);
        expect(hit && dropdown.contains(hit)).withContext('Dropdown bottom must remain visible outside the filter panel').toBeTrue();
      }
    });
  }

  function manavFixture(width: number, allWarehouses = true, separateGroups = false) {
    const viewportState = (size: number) => ({ matches: size <= 1180, breakpoints: {
      '(max-width: 760px)': size <= 760, '(max-width: 1180px)': size <= 1180
    } });
    const viewport = new BehaviorSubject(viewportState(width));
    const caseInfo = { inputQuantity: 3, inputMode: 'Case', estimatedQuantity: 37.5,
      microUnit: 'KG', averageKgPerCase: 12.5, averageSource: 'History', confidence: 'High' };
    const items = ['ARMUT DEVECI UZUN URUN ADI', 'DOMATES SALKIM UZUN URUN ADI'].map((name, index) => ({
      typeCode: separateGroups && index === 1 ? '12' : '11', productCode: `00${index + 1}`, productName: name, stockName: name,
      unitName: 'KG', totalQuantity: 1234.5, quantity: 1234.5, caseInfo,
      items: [{ typeCode: separateGroups && index === 1 ? '12' : '11', productCode: `00${index + 1}`, productName: name,
        unitName: 'KG', branchNo: separateGroups ? 145 + index : 145, branchName: 'MURADIYE UZUN SUBE ADI',
        documentSerie: separateGroups ? `F${145 + index}` : 'F145', documentOrderNo: 12345, quantity: 1234.5, caseInfo }]
    }));
    let printedText = '';
    const print = jasmine.createSpy('print').and.callFake(async (request: InPlacePrintRequest) => {
      await request.beforePrint?.();
      printedText = request.mount?.element.textContent ?? '';
      request.afterPrint?.();
      return true;
    });
    const getSummary = jasmine.createSpy('getSummary').and.returnValue(of(items));
    TestBed.configureTestingModule({ imports: [ManavRaporlariListComponent], providers: [
      { provide: BreakpointObserver, useValue: { observe: () => viewport } },
      { provide: AuthService, useValue: {
        currentUser: signal({ depoNo: '145', depoAdi: 'MURADIYE', permissions: allWarehouses ? ['green-grocer.reports.all-warehouses'] : [] }),
        hasTaskAccess: () => true, getTaskPermissionCodes: () => []
      } },
      { provide: GreenGrocerService, useValue: {
        getTypeOptions: () => of([]), getSummary,
        getByBranch: () => of({ items: items.flatMap(item => item.items), lazyBranches: [] }),
        getByProduct: () => of(items), getGreens: () => of(items.flatMap(item => item.items))
      } },
      { provide: AppConfirmDialogService, useValue: {} },
      { provide: InPlacePrintService, useValue: { print } }
    ] });
    const fixture = TestBed.createComponent(ManavRaporlariListComponent);
    fixture.detectChanges();
    const selectTab = (index: number) => {
      (fixture.nativeElement.querySelectorAll('.report-tab')[index] as HTMLButtonElement).click();
      fixture.detectChanges();
    };
    return { fixture, selectTab, print, getSummary, printedText: () => printedText,
      resize: (size: number) => { viewport.next(viewportState(size)); fixture.detectChanges(); } };
  }

  it('keeps document counters without a quantity total and shows all report choices as buttons', () => {
    const { fixture, selectTab, getSummary } = manavFixture(390);
    const counters = fixture.nativeElement.querySelectorAll('.report-metrics .info-card') as NodeListOf<HTMLElement>;
    expect(Array.from(counters, counter => counter.querySelector('h3')!.textContent!.trim()))
      .toEqual(['Evrak', 'Şube', 'Ürün', 'Eksik Şube']);
    expect(Array.from(counters, counter => counter.querySelector('p')!.textContent!.trim()))
      .toEqual(['1', '1', '2', '0']);
    expect(fixture.nativeElement.querySelector('.report-tab-select')).toBeNull();
    const buttons = fixture.nativeElement.querySelectorAll('.report-tab') as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(4);
    for (const index of [0, 1, 2, 3]) {
      selectTab(index);
      expect(buttons[index].getAttribute('aria-pressed')).toBe('true');
      expect(fixture.nativeElement.querySelectorAll('.report-tab[aria-pressed="true"]').length).toBe(1);
    }
    expect(getSummary).toHaveBeenCalledTimes(1);
  });

  it('keeps mobile filters directly available and only queries when submitted', () => {
    const { fixture, getSummary } = manavFixture(390);
    expect(fixture.nativeElement.querySelector('.mobile-filter-toggle')).toBeNull();
    const date = fixture.nativeElement.querySelector('input[formControlName="targetDate"]') as HTMLInputElement;
    const warehouse = fixture.nativeElement.querySelector('input[formControlName="warehouseNo"]') as HTMLInputElement;
    date.value = '2026-12-22';
    date.dispatchEvent(new Event('input'));
    warehouse.value = '56';
    warehouse.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(getSummary).toHaveBeenCalledTimes(1);
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
    expect(getSummary).toHaveBeenCalledTimes(2);
    expect(getSummary.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ date: '2026-12-22', warehouseNo: 56 }));
  });

  it('does not expose a warehouse field without all-warehouse permission', async () => {
    const { fixture } = manavFixture(320, false);
    expect(fixture.nativeElement.querySelector('input[formControlName="warehouseNo"]')).toBeNull();
    const view = await atViewport(fixture.nativeElement, 320, 768);
    const fields = view.root.querySelector('.green-query-grid') as HTMLElement;
    expect(fields.clientHeight).toBeGreaterThan(0);
    expect(fields.scrollWidth).toBeLessThanOrEqual(fields.clientWidth + 1);
  });

  it('reflows the visible mobile filters when text is enlarged', async () => {
    const { fixture } = manavFixture(320);
    const view = await atViewport(fixture.nativeElement, 320, 768, 20);
    const date = view.root.querySelector('.date-field input') as HTMLElement;
    const warehouse = view.root.querySelector('.warehouse-field input') as HTMLElement;
    expect(warehouse.getBoundingClientRect().top).toBeGreaterThanOrEqual(date.getBoundingClientRect().bottom);
    expect(date.clientWidth).toBeGreaterThan(180);
    for (const label of Array.from(view.root.querySelectorAll<HTMLElement>('.green-query-grid .field > span'))) {
      expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth + 1);
    }
  });

  it('prints the expanded mobile product and only renders its breakdown', async () => {
    const { fixture, selectTab, print, printedText, resize } = manavFixture(390);
    selectTab(2);
    expect(fixture.nativeElement.querySelector('.product-list')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.product-detail-content').length).toBe(0);
    const buttons = fixture.nativeElement.querySelectorAll('.mobile-product-head') as NodeListOf<HTMLButtonElement>;
    buttons[1].click();
    fixture.detectChanges();
    expect(buttons[1].getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelectorAll('.product-detail-content').length).toBe(1);
    (fixture.nativeElement.querySelector('.mobile-product-body .print-action') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(print).toHaveBeenCalledTimes(1);
    expect(printedText()).toContain('DOMATES SALKIM');
    expect(printedText()).not.toContain('ARMUT DEVECI');
    buttons[0].click();
    fixture.detectChanges();
    expect(buttons[1].getAttribute('aria-expanded')).toBe('false');
    buttons[0].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.mobile-product-body')).toBeNull();
    resize(1024);
    expect(fixture.nativeElement.querySelector('.mobile-product-list')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.inline-product-detail').length).toBe(1);
    expect(fixture.nativeElement.querySelector('article.product-detail')).toBeNull();
    resize(1920);
    expect(fixture.nativeElement.querySelector('.inline-product-detail')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('article.product-detail').length).toBe(1);
  });

  for (const nestedScroll of [false, true]) {
    it(`keeps the clicked mobile product in place with nested scroll ${nestedScroll}`, () => {
      const { fixture, selectTab, getSummary } = manavFixture(390);
      selectTab(2);
      const buttons = fixture.nativeElement.querySelectorAll('.mobile-product-head') as NodeListOf<HTMLButtonElement>;
      buttons[0].click();
      fixture.detectChanges();

      const windowScroll = spyOn(window, 'scrollBy');
      let targetScroll: jasmine.Spy = windowScroll;
      if (nestedScroll) {
        const list = fixture.nativeElement.querySelector('.mobile-product-list') as HTMLElement;
        const scroller = document.createElement('div');
        scroller.style.overflowY = 'auto';
        list.parentElement!.insertBefore(scroller, list);
        scroller.appendChild(list);
        Object.defineProperty(scroller, 'scrollHeight', { value: 2000 });
        Object.defineProperty(scroller, 'clientHeight', { value: 500 });
        targetScroll = spyOn(scroller, 'scrollBy');
      }

      spyOn(buttons[1], 'getBoundingClientRect').and.returnValues(
        DOMRect.fromRect({ y: 200, height: 68 }),
        DOMRect.fromRect({ y: -800, height: 68 })
      );
      buttons[1].click();
      fixture.detectChanges();

      expect(targetScroll).toHaveBeenCalledOnceWith({ top: -1000, behavior: 'instant' });
      if (nestedScroll) expect(windowScroll).not.toHaveBeenCalled();
      expect(buttons[0].getAttribute('aria-expanded')).toBe('false');
      expect(buttons[1].getAttribute('aria-expanded')).toBe('true');
      expect(getSummary).toHaveBeenCalledTimes(1);
    });
  }

  for (const tab of [0, 1, 3]) {
    it(`keeps only the clicked card open in report ${tab} without moving its heading`, () => {
      const { fixture, selectTab } = manavFixture(390, true, true);
      selectTab(tab);
      const cards = fixture.nativeElement.querySelectorAll('.accordion-card') as NodeListOf<HTMLDetailsElement>;
      expect(cards.length).toBe(2);
      expect(cards[0].open).toBeTrue();
      const second = cards[1].querySelector('summary')!;
      const scroll: jasmine.Spy = spyOn(window, 'scrollBy');
      spyOn(second, 'getBoundingClientRect').and.returnValues(
        DOMRect.fromRect({ y: 200, height: 68 }), DOMRect.fromRect({ y: -800, height: 68 })
      );
      second.click();
      fixture.detectChanges();
      expect(cards[0].open).toBeFalse();
      expect(cards[1].open).toBeTrue();
      expect(scroll).toHaveBeenCalledOnceWith({ top: -1000, behavior: 'instant' });
      cards[0].querySelector('summary')!.click();
      fixture.detectChanges();
      expect(cards[0].open).toBeTrue();
      expect(cards[1].open).toBeFalse();
      cards[0].querySelector('summary')!.click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.accordion-card[open]')).toBeNull();
    });

    it(`toggles report ${tab} in place without changing data or folding when printing`, async () => {
      const { fixture, selectTab, getSummary, print } = manavFixture(390);
      selectTab(tab);
      const card = fixture.nativeElement.querySelector('.accordion-card') as HTMLDetailsElement;
      const heading = card.querySelector('summary')!;
      expect(card.open).toBeTrue();
      heading.click();
      fixture.detectChanges();
      expect(card.open).toBeFalse();
      const scroll: jasmine.Spy = spyOn(window, 'scrollBy');
      spyOn(heading, 'getBoundingClientRect').and.returnValues(
        DOMRect.fromRect({ y: 200, height: 68 }),
        DOMRect.fromRect({ y: 160, height: 68 })
      );
      heading.click();
      fixture.detectChanges();
      expect(card.open).toBeTrue();
      expect(scroll).toHaveBeenCalledOnceWith({ top: -40, behavior: 'instant' });
      const button = heading.querySelector('button.print-action') as HTMLButtonElement | null;
      if (button) {
        button.click();
        await fixture.whenStable();
        expect(print).toHaveBeenCalledTimes(1);
        expect(card.open).toBeTrue();
      }
      expect(getSummary).toHaveBeenCalledTimes(1);
    });
  }

  for (const width of [320, 390, 760, 768, 1024, 1366, 1920]) {
    it(`keeps Manav lists readable and compact at ${width}px`, async () => {
      const { fixture, selectTab } = manavFixture(width);
      fixture.nativeElement.style.display = 'block';
      if (width > 1100) fixture.nativeElement.style.width = `${width - 240}px`;
      if (width <= 760) {
        expect(fixture.nativeElement.querySelector('.mobile-filter-toggle')).toBeNull();
        const view = await atViewport(fixture.nativeElement, width, 768);
        const fields = view.root.querySelector('.green-query-grid') as HTMLElement;
        expect(fields.clientHeight).toBeGreaterThan(0);
        expect(fields.scrollWidth).toBeLessThanOrEqual(fields.clientWidth + 1);
      }
      for (const tab of [0, 1, 2, 3]) {
        selectTab(tab);
        if (tab === 2 && width <= 760) {
          (fixture.nativeElement.querySelectorAll('.mobile-product-head')[1] as HTMLButtonElement).click();
          fixture.detectChanges();
        }
        const view = await atViewport(fixture.nativeElement, width, 768);
        expect(view.document.documentElement.scrollWidth).withContext(`tab ${tab}`).toBeLessThanOrEqual(width + 1);
        const first = view.root.querySelector('.mobile-product-head, .report-table tbody tr') as HTMLElement;
        const firstRowLimit = width <= 360 ? 660 : 600;
        expect(first.getBoundingClientRect().top).withContext(`first row, tab ${tab}`).toBeLessThan(firstRowLimit);
        if (tab !== 2) {
          const card = view.root.querySelector('.accordion-card[open]')!;
          const heading = card.querySelector('.accordion-head')!;
          expect(view.window.getComputedStyle(card).backgroundColor).toBe('rgb(216, 235, 226)');
          expect(view.window.getComputedStyle(heading).backgroundColor).toBe('rgb(22, 100, 84)');
          const title = heading.querySelector('.document-title, strong')!;
          expect(view.window.getComputedStyle(title).color).toBe('rgb(248, 250, 252)');
          const total = heading.querySelector('.panel-chip');
          if (total) {
            expect(view.window.getComputedStyle(total).color).toBe('rgb(146, 64, 14)');
            expect(view.window.getComputedStyle(total).backgroundColor).toBe('rgb(255, 251, 235)');
          }
          const table = card.querySelector('.table-wrap') as HTMLElement;
          expect(table.getBoundingClientRect().left).toBeGreaterThan(card.getBoundingClientRect().left);
          expect(table.getBoundingClientRect().right).toBeLessThan(card.getBoundingClientRect().right);
        }
        const amountText = view.root.querySelector('td.number-cell > span:first-child')!;
        expect(view.window.getComputedStyle(amountText).color).toBe('rgb(146, 64, 14)');
        expect(Number(view.window.getComputedStyle(amountText).fontWeight)).toBeGreaterThanOrEqual(700);
        for (const element of Array.from(view.root.querySelectorAll<HTMLElement>('.report-metrics, .report-tabs, .green-query-grid, .mobile-product-head'))) {
          expect(element.scrollWidth).withContext(element.className).toBeLessThanOrEqual(element.clientWidth + 1);
        }
        if (width <= 760) {
          const product = view.root.querySelector('.product-name')!;
          const productStyle = view.window.getComputedStyle(product);
          expect(parseFloat(productStyle.fontSize)).toBeGreaterThanOrEqual(16);
          expect(parseFloat(productStyle.lineHeight)).toBeGreaterThanOrEqual(22);
          expect(Number(productStyle.fontWeight)).toBeLessThanOrEqual(700);
          const quantity = view.root.querySelector('.mobile-product-quantity, td[data-label="Miktar"] > span')!;
          expect(parseFloat(view.window.getComputedStyle(quantity).fontSize)).toBeGreaterThanOrEqual(18);
          for (const detail of Array.from(view.root.querySelectorAll<HTMLElement>('.case-info, .mobile-product-head small, .document-head small'))) {
            expect(parseFloat(view.window.getComputedStyle(detail).fontSize)).toBeGreaterThanOrEqual(13);
          }
          if (tab === 2) {
            const expandedHead = view.root.querySelector('.mobile-product-head[aria-expanded="true"]')!;
            const closedHead = view.root.querySelector('.mobile-product-head[aria-expanded="false"]')!;
            const expandedBody = view.root.querySelector('.mobile-product-body')!;
            expect(view.window.getComputedStyle(expandedHead).backgroundColor).toBe('rgb(22, 100, 84)');
            expect(view.window.getComputedStyle(expandedBody).backgroundColor).toBe('rgb(216, 235, 226)');
            expect(view.window.getComputedStyle(expandedHead.querySelector('.product-name')!).color).toBe('rgb(248, 250, 252)');
            expect(view.window.getComputedStyle(expandedHead.querySelector('.mobile-product-quantity')!).color).toBe('rgb(253, 230, 138)');
            expect(view.window.getComputedStyle(expandedHead.querySelector('small')!).color).toBe('rgb(224, 242, 233)');
            expect(view.window.getComputedStyle(expandedBody.querySelector('tbody tr')!).backgroundColor).toBe('rgb(255, 255, 255)');
            expect(view.window.getComputedStyle(closedHead).backgroundColor).toBe('rgb(255, 255, 255)');
            const cards = view.root.querySelectorAll<HTMLElement>('.mobile-product-card');
            expect(parseFloat(view.window.getComputedStyle(cards[0]).borderLeftWidth)).toBeGreaterThanOrEqual(1);
            expect(cards[1].getBoundingClientRect().top - cards[0].getBoundingClientRect().bottom).toBeGreaterThanOrEqual(7);
            expect(view.window.getComputedStyle(expandedHead).boxShadow).toBe('none');
          } else {
            const amount = view.root.querySelector('td[data-label="Miktar"]')!;
            expect(view.window.getComputedStyle(amount).backgroundColor).toBe('rgba(0, 0, 0, 0)');
          }
          for (const element of Array.from(view.root.querySelectorAll<HTMLElement>('.table-wrap, .report-table, td, .mobile-product-body'))) {
            expect(element.scrollWidth).withContext(element.className || element.dataset['label'] || element.tagName)
              .toBeLessThanOrEqual(element.clientWidth + 1);
          }
          const reportButtons = view.root.querySelectorAll<HTMLElement>('.report-tab');
          expect(reportButtons.length).toBe(4);
          for (const button of Array.from(reportButtons)) {
            expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
            expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth + 1);
          }
          expect(view.root.querySelector('.report-tabs')!.getBoundingClientRect().height).toBeLessThan(110);
        }
      }
    });
  }

  function trendyolFixture() {
    TestBed.configureTestingModule({ imports: [TrendyolGoListComponent], providers: [
      { provide: AuthService, useValue: {
        currentUser: signal({ permissions: ['orders-view', 'store-products-view']
          .map(action => `entegrasyon-islemleri.trendyol-go.${action}`) }),
        getTaskPermissionCodes: () => [], getTaskPermissionKeys: () => []
      } },
      { provide: EntegrasyonIslemleriService, useValue: {
        getTrendyolGoStatus: () => of({ isConnected: true }),
        getTrendyolGoBulkDispatchStores: () => of([{ storeId: 1, warehouseNo: 110, storeName: 'KESTEL PREMIUM UZUN MAGAZA ADI' }]),
        getTrendyolGoOrders: () => of({ content: Array.from({length: 25}, (_, i) => ({
          id: `PACKAGE-123456789-${i}`, orderNumber: `ORDER-123456789-${i}`, storeId: 1,
          status: 'Created', customerFirstName: 'Uzun Musteri', customerLastName: 'Soyadi', totalPrice: 1234.5,
          lines: [{ id: 'line-1', barcode: '8690123456789', productName: 'Uzun urun ismi', quantity: 2, price: 49.9 }]
        })) }),
        getTrendyolGoProducts: () => of({ content: Array.from({length: 25}, () => ({
          barcode: '8690123456789', title: 'UZUN URUN ISMI GIDA IHTIYAC MADDELERI 500 GR',
          brandName: 'Uzun Marka Adi', categoryName: 'Gida ve Ihtiyac Maddeleri', stockCode: '001234',
          sellingPrice: 49.9, stock: 25, onSale: true
        })) })
      } },
      { provide: AppConfirmDialogService, useValue: {} },
      { provide: DocumentPrintService, useValue: {} }
    ] });
    const fixture = TestBed.createComponent(TrendyolGoListComponent);
    fixture.detectChanges();
    fixture.nativeElement.style.display = 'block';
    return fixture;
  }

  for (const [width, fontSize] of [[360, 16], [768, 16], [1024, 16], [1366, 16], [1920, 16], [1366, 20]]) {
    it(`fits Trendyol Go lists at ${width}px with ${fontSize}px root text`, async () => {
      const fixture = trendyolFixture();
      if (width > 1100) fixture.nativeElement.style.width = `${width - 256}px`;
      const view = await atViewport(fixture.nativeElement, width, 768, fontSize);
      expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      expect(view.root.querySelectorAll('.order-card').length).toBe(25);
      expect(view.root.querySelectorAll('.order-card.is-expanded').length).toBe(0);
      expect(view.root.querySelector('.order-card')!.getBoundingClientRect().top).toBeLessThan(688);
      const toggleDisplay = view.window.getComputedStyle(view.root.querySelector('.orders-filter-toggle')!).display;
      expect(toggleDisplay === 'none').toBe(view.root.querySelector('.trendyol-page')!.clientWidth > 700);
      for (const selector of ['.page-header', '.orders-filter-row', '.order-card-header']) {
        const element = view.root.querySelector(selector) as HTMLElement;
        expect(element.scrollWidth).withContext(selector).toBeLessThanOrEqual(element.clientWidth + 1);
        expect(element.getBoundingClientRect().right).withContext(selector).toBeLessThanOrEqual(width + 1);
      }
      (fixture.nativeElement.querySelector('.orders-filter-toggle') as HTMLButtonElement).click();
      fixture.detectChanges();
      const expanded = await atViewport(fixture.nativeElement, width, 768, fontSize);
      const filters = expanded.root.querySelector('.orders-filter-row') as HTMLElement;
      expect(filters.clientHeight).toBeGreaterThan(0);
      expect(filters.scrollWidth).toBeLessThanOrEqual(filters.clientWidth + 1);
      const select = fixture.nativeElement.querySelector('.navigation-mobile select') as HTMLSelectElement;
      select.value = 'store-products';
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      const productsView = await atViewport(fixture.nativeElement, width, 768, fontSize);
      const table = productsView.root.querySelector('.store-products-table') as HTMLElement;
      expect(table.querySelectorAll('tbody tr').length).toBe(25);
      expect(table.getBoundingClientRect().right).withContext(
        [table, table.parentElement!, productsView.root.querySelector('.trendyol-page')!].map(element => {
          const rect = element.getBoundingClientRect();
          const style = productsView.window.getComputedStyle(element);
          return `${element.className}: ${rect.left},${rect.width}; ${style.display}; min=${style.minWidth}; grid=${style.gridTemplateColumns}`;
        }).join(' / ')
      ).toBeLessThanOrEqual(width + 1);
      expect(productsView.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      const title = table.querySelector('.line-product-info strong') as HTMLElement;
      expect(Number.parseFloat(productsView.window.getComputedStyle(title).fontSize)).toBeGreaterThanOrEqual(14);
      if (productsView.window.getComputedStyle(table.querySelector('thead')!).display === 'none') {
        expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth + 1);
        const last = table.querySelector('tbody tr:last-child') as HTMLElement;
        expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(table.getBoundingClientRect().bottom + 1);
        for (const cell of Array.from(table.querySelectorAll<HTMLElement>('tbody tr:first-child td'))) {
          expect(cell.scrollWidth).withContext(cell.dataset['label'] || cell.className).toBeLessThanOrEqual(cell.clientWidth + 1);
        }
      }
    });
  }

  function tableFixture() {
    TestBed.configureTestingModule({ imports: [ApiListTableComponent],
      providers: [{ provide: InPlacePrintService, useValue: { print: jasmine.createSpy('print') } }] });
    const fixture = TestBed.createComponent(ApiListTableComponent<DocumentRow>);
    fixture.componentRef.setInput('rows', [ROW]);
    fixture.componentRef.setInput('columns', COLUMNS);
    fixture.componentRef.setInput('fitToWidth', true);
    fixture.componentRef.setInput('showSelection', true);
    fixture.componentRef.setInput('selectionKey', (row: DocumentRow) => row.reference);
    fixture.detectChanges();
    return fixture;
  }

  for (const width of [320, 600, 900, 901, 1100, 1101, 1280, 1440, 1536, 2560]) {
    it(`fits actual fields and expanded controls at the ${width}px breakpoint`, async () => {
      const fixture = tableFixture();
      (fixture.nativeElement.querySelector('.table-controls-toggle') as HTMLButtonElement).click();
      fixture.detectChanges();
      const view = await atViewport(fixture.nativeElement, width, 720, 20);
      const wrap = view.root.querySelector('.table-wrap') as HTMLElement;
      expect(wrap.scrollWidth).toBeLessThanOrEqual(wrap.clientWidth + 1);
      for (const cell of Array.from(wrap.querySelectorAll<HTMLElement>('td, th'))) {
        if (view.window.getComputedStyle(cell).display !== 'none') {
          expect(cell.scrollWidth).withContext(cell.dataset['key'] || cell.className).toBeLessThanOrEqual(cell.clientWidth + 1);
        }
      }
      const controls = view.root.querySelector('.table-controls') as HTMLElement;
      expect(controls.scrollWidth).toBeLessThanOrEqual(controls.clientWidth + 1);
    });
  }

  for (const component of [StockReportLayout, PromotionReportLayout, SalesReportLayout, CashAnalysisLayout, CashRevenueLayout]) {
    it(`keeps ${component.name} usable on a short landscape screen`, async () => {
      TestBed.configureTestingModule({imports: [component]});
      const fixture = TestBed.createComponent(component);
      fixture.detectChanges();
      const view = await atViewport(fixture.nativeElement, 667, 375);
      const wrap = view.root.querySelector('.table-wrap') as HTMLElement;
      expect(wrap.clientHeight).toBeGreaterThanOrEqual(160);
      expect(wrap.scrollWidth).toBeLessThanOrEqual(wrap.clientWidth + 1);
      expect(wrap.scrollHeight).toBeLessThanOrEqual(wrap.clientHeight + 1);
      expect(view.root.querySelector('.table-controls')!.getBoundingClientRect().height).toBeLessThanOrEqual(70);
      const cell = wrap.querySelector('td[data-key="company"]')!;
      expect(Number.parseFloat(view.window.getComputedStyle(cell).fontSize)).toBeGreaterThanOrEqual(13);
    });
  }

  for (const width of [1201, 1280, 1366, 1536, 1920, 2560]) {
    it(`shows invoice dates, status and actions without clipping at ${width}px`, async () => {
      TestBed.configureTestingModule({imports: [InvoiceDesktopLayout]});
      const fixture = TestBed.createComponent(InvoiceDesktopLayout);
      fixture.componentRef.setInput('compact', width <= 1320);
      fixture.detectChanges();
      if (width > 1100) fixture.nativeElement.style.width = `${width - 256}px`;
      const view = await atViewport(fixture.nativeElement, width, 768);
      const row = view.root.querySelector('.viewing-table-body-row') as HTMLElement;
      expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth + 1);
      const heading = view.root.querySelector('.date-cell .sort-header') as HTMLElement;
      expect(heading.scrollWidth).toBeLessThanOrEqual(heading.clientWidth + 1);
      expect(view.window.getComputedStyle(heading).whiteSpace).toBe('normal');
      for (const key of ['invoice-id-cell', 'customer-cell', 'date-cell', 'type-cell', 'amount-column', 'action-cell']) {
        const cell = row.querySelector(`.${key}`) as HTMLElement;
        expect(view.window.getComputedStyle(cell).display).withContext(key).not.toBe('none');
        expect(cell.scrollWidth).withContext(key).toBeLessThanOrEqual(cell.clientWidth + 1);
        expect(cell.scrollHeight).withContext(key).toBeLessThanOrEqual(cell.clientHeight + 1);
        for (const text of Array.from(cell.querySelectorAll<HTMLElement>('strong, small, .table-main-text, button'))) {
          expect(text.scrollWidth).withContext(`${key}: ${text.textContent}`).toBeLessThanOrEqual(text.clientWidth + 1);
          expect(text.scrollHeight).withContext(`${key}: ${text.textContent}`).toBeLessThanOrEqual(text.clientHeight + 1);
        }
      }
    });
  }

  for (const width of [320, 360, 390, 768, 820, 1024, 1101, 1200, 1366, 1920]) {
    it(`keeps the document table usable at ${width}px`, async () => {
      const fixture = tableFixture();
      const view = await atViewport(fixture.nativeElement, width);
      const table = view.root.querySelector('.data-table') as HTMLElement;
      const wrap = view.root.querySelector('.table-wrap') as HTMLElement;
      const header = table.querySelector('thead')!;
      expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      expect(wrap.scrollWidth).toBeLessThanOrEqual(wrap.clientWidth + 1);
      if (width <= 900) {
        expect(view.window.getComputedStyle(header).display).toBe('none');
        expect(view.window.getComputedStyle(table.querySelector('td[data-key="amount"]')!).display).toBe('flex');
        expect(view.window.getComputedStyle(view.root.querySelector('.mobile-table-tools')!).display).toBe('none');
        expect(view.window.getComputedStyle(table.querySelector('.action-cell')!).display).toBe('flex');
        expect((table.querySelector('.row-action') as HTMLElement).getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      } else {
        expect(view.window.getComputedStyle(header).display).toBe('table-header-group');
        expect(view.window.getComputedStyle(table.querySelector('td[data-key="amount"]')!).display).toBe('table-cell');
        expect(view.window.getComputedStyle(wrap).overflowX).toBe('auto');
      }
    });
  }

  it('keeps all fields visible with mobile sorting and document selection', async () => {
    const fixture = tableFixture();
    (fixture.nativeElement.querySelector('.table-controls-toggle') as HTMLButtonElement).click();
    fixture.componentInstance.selectionChanged.subscribe((keys) => fixture.componentRef.setInput('selectedRowKeys', keys));
    const select = fixture.nativeElement.querySelector('.mobile-sort-field select') as HTMLSelectElement;
    select.value = 'amount';
    select.dispatchEvent(new Event('change'));
    (fixture.nativeElement.querySelector('.mobile-select-all input') as HTMLInputElement).click();
    fixture.detectChanges();
    const view = await atViewport(fixture.nativeElement, 360);
    expect(view.window.getComputedStyle(view.root.querySelector('td[data-key="amount"]')!).display).toBe('flex');
    expect(view.window.getComputedStyle(view.root.querySelector('.mobile-table-tools')!).display).toBe('grid');
    expect((fixture.componentInstance as unknown as { sortKey(): string }).sortKey()).toBe('amount');
    expect((fixture.nativeElement.querySelector('td.selection-cell input') as HTMLInputElement).checked).toBeTrue();
  });

  for (const [name, component] of [['price', PriceLookupLayout], ['stock', StockLookupLayout], ['customer', CustomerLookupLayout]] as const) {
    for (const width of [360, 390, 768, 1024, 1366, 1920]) {
      it(`fits the ${name} search without warehouse permission at ${width}px`, async () => {
        TestBed.configureTestingModule({ imports: [component] });
        const fixture = TestBed.createComponent(component);
        fixture.detectChanges();
        const view = await atViewport(fixture.nativeElement, width);
        const form = view.root.querySelector('.query-panel')!;
        expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
        if (width <= 620) {
          expect(view.window.getComputedStyle(form).gridTemplateColumns.split(' ').length).toBe(1);
        }
      });
    }
  }

  for (const width of [320, 360, 390, 768, 820, 1024, 1101, 1200, 1366, 1920]) {
    it(`fits the label editor and live preview at ${width}px`, async () => {
      TestBed.configureTestingModule({ imports: [LabelEditorLayout] });
      const fixture = TestBed.createComponent(LabelEditorLayout);
      fixture.detectChanges();
      const view = await atViewport(fixture.nativeElement, width);
      const preview = view.root.querySelector('.promo-live-preview-frame')!;
      expect(preview.getBoundingClientRect().right).toBeLessThanOrEqual(width);
      expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      if (width <= 768) {
        const fields = view.root.querySelector('.promo-fields-grid')!;
        expect(view.window.getComputedStyle(fields).gridTemplateColumns.split(' ').length).toBe(1);
      }
    });

    it(`keeps the admin shell and invoice workspaces inside ${width}px`, async () => {
      TestBed.configureTestingModule({ imports: [AdminShellLayout, InvoiceLayouts] });
      const shell = TestBed.createComponent(AdminShellLayout);
      shell.detectChanges();
      const shellView = await atViewport(shell.nativeElement, width);
      expect(shellView.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      const documentTable = shellView.root.querySelector('.table-wrap') as HTMLElement;
      expect(documentTable.scrollWidth).toBeLessThanOrEqual(documentTable.clientWidth + 1);
      const desktopHeader = shellView.root.querySelector('.topbar')!;
      expect(shellView.window.getComputedStyle(desktopHeader).display === 'none').toBe(width <= 720);

      const fixture = TestBed.createComponent(InvoiceLayouts);
      fixture.componentRef.setInput('mobile', width <= 1200);
      fixture.detectChanges();
      const view = await atViewport(fixture.nativeElement, width);
      expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      const table = view.root.querySelector('.sending-table')!;
      const incoming = view.root.querySelector('.viewing-virtual-viewport') as HTMLElement;
      if (width < 768) {
        expect(view.window.getComputedStyle(table).display).toBe('block');
        expect((table.querySelector('.compact-button') as HTMLElement).getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      } else {
        expect(view.window.getComputedStyle(table).display).toBe('table');
      }
      if (width <= 1200) {
        expect(incoming).toBeNull();
        const mobileTable = view.root.querySelector('app-invoice-mobile-list .table-wrap') as HTMLElement;
        const panel = view.root.querySelector('.viewing-list-panel') as HTMLElement;
        const workspace = view.root.querySelector('.is-viewing-workspace') as HTMLElement;
        expect(workspace.scrollHeight).toBeLessThanOrEqual(workspace.clientHeight + 1);
        expect(panel.scrollHeight).toBeLessThanOrEqual(panel.clientHeight + 1);
        expect(mobileTable.querySelectorAll('tbody tr').length).toBe(25);
        expect(mobileTable.getBoundingClientRect().bottom).toBeLessThanOrEqual(panel.getBoundingClientRect().bottom);
        expect(mobileTable.scrollWidth).toBeLessThanOrEqual(mobileTable.clientWidth + 1);
        expect(mobileTable.querySelector('td[data-key="customerTitle"]')!.textContent).toContain('ANONIM SIRKETI');
        for (const cell of Array.from(mobileTable.querySelectorAll<HTMLElement>('td'))) {
          expect(cell.scrollWidth).withContext(cell.dataset['key'] || cell.className).toBeLessThanOrEqual(cell.clientWidth + 1);
        }
      }
    });

    it(`contains detail table scrolling at ${width}px`, async () => {
      TestBed.configureTestingModule({ imports: [DetailLayout] });
      const fixture = TestBed.createComponent(DetailLayout);
      fixture.detectChanges();
      const view = await atViewport(fixture.nativeElement, width);
      const body = view.root.querySelector('.dialog-body') as HTMLElement;
      const wrap = view.root.querySelector('.table-wrap') as HTMLElement;
      expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth + 1);
      expect(view.window.getComputedStyle(wrap).overflowX).toBe('auto');
      if (width <= 700) {
        expect(view.root.querySelector('.cdk-overlay-pane')!.getBoundingClientRect().width).toBe(width);
      }
    });
  }

  for (const [width, height] of [[320, 568], [390, 844], [667, 375], [768, 1024], [820, 1180], [1024, 768],
    [1101, 720], [1280, 720], [1366, 768], [1440, 900], [1536, 864], [1920, 1080], [2560, 1440]]) {
    it(`preserves weighted columns and list space at ${width}x${height}`, async () => {
      TestBed.configureTestingModule({ imports: [ShipmentDensityLayout] });
      const fixture = TestBed.createComponent(ShipmentDensityLayout);
      fixture.detectChanges();
      const view = await atViewport(fixture.nativeElement, width, height);
      const table = view.root.querySelector('.data-table') as HTMLElement;
      const rows = Array.from(table.querySelectorAll('tbody tr'));
      const firstRow = rows[0].getBoundingClientRect();
      expect(rows.length).toBe(25);
      if (height >= 700) expect(firstRow.bottom).toBeLessThan(height);
      else expect(firstRow.top).toBeLessThan(height - 100);
      expect(view.document.documentElement.scrollWidth).toBeLessThanOrEqual(width + 1);
      for (const cell of Array.from(rows[0].querySelectorAll<HTMLElement>('td'))) {
        expect(cell.scrollWidth).withContext(cell.dataset['key'] || cell.className).toBeLessThanOrEqual(cell.clientWidth + 1);
      }
      const isTable = view.window.getComputedStyle(table.querySelector('thead')!).display !== 'none';
      if (isTable) {
        const warehouse = table.querySelector('th[data-key="warehouseFlow"]')!.getBoundingClientRect().width;
        const date = table.querySelector('th[data-key="movementDate"]')!.getBoundingClientRect().width;
        expect(warehouse).toBeGreaterThan(date * 1.8);
        expect(firstRow.height).toBeLessThanOrEqual(80);
      } else {
        expect(firstRow.height).toBeLessThanOrEqual(width < 600 ? 360 : 240);
        const selection = rows[0].querySelector('.selection-cell')!.getBoundingClientRect();
        const actions = rows[0].querySelector('.action-cell')!.getBoundingClientRect();
        expect(Math.abs(selection.top - actions.top)).toBeLessThanOrEqual(1);
      }
    });
  }

  it('keeps confirmation buttons inside a short landscape viewport', async () => {
    TestBed.configureTestingModule({ imports: [ConfirmLayout] });
    const fixture = TestBed.createComponent(ConfirmLayout);
    fixture.detectChanges();
    const view = await atViewport(fixture.nativeElement, 640, 360);
    const body = view.root.querySelector('.dialog-body') as HTMLElement;
    const actions = view.root.querySelector('.dialog-actions')!;
    expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    expect(actions.getBoundingClientRect().bottom).toBeLessThanOrEqual(360);
    expect(view.root.querySelector('.app-confirm-dialog')!.getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
  });

  for (const [width, height] of [[640, 360], [1024, 600], [1366, 600]]) {
    it(`keeps detail controls and data reachable at ${width}x${height}`, async () => {
      TestBed.configureTestingModule({imports: [DetailLayout]});
      const fixture = TestBed.createComponent(DetailLayout);
      fixture.detectChanges();
      const view = await atViewport(fixture.nativeElement, width, height, 20);
      const panel = view.root.querySelector('.cdk-overlay-pane')!;
      const header = view.root.querySelector('.dialog-header')!;
      expect(panel.getBoundingClientRect().bottom).toBeLessThanOrEqual(height + 1);
      expect(header.getBoundingClientRect().bottom).toBeLessThan(height);
      const body = view.root.querySelector('.dialog-body') as HTMLElement;
      expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth + 1);
      expect(view.root.querySelector('tbody')!.textContent).toContain('Uzun urun ismi');
    });
  }
});
