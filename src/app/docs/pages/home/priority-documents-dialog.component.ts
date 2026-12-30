import { HttpErrorResponse } from '@angular/common/http';
import { PdfPrintService } from '../../tasks/core/document-print/pdf-print.service';
import { Dialog, DialogRef, DIALOG_DATA } from '@angular/cdk/dialog';
import { ComponentType } from '@angular/cdk/portal';
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, firstValueFrom, Observable, Subscription } from 'rxjs';
import type {
  HomePriorityDocument, HomePriorityDocumentQuery, HomePriorityPage,
  IFurpaCompanyMovementDetailApiDto, IFurpaWarehouseShippingDetailApiDto
} from '@interfaces';
import { OperasyonIslemleriService } from '../../../core/api/module-services/operasyon-islemleri.service';
import { HomeService } from '../../../core/api/module-services/home.service';
import { IadeIslemleriService } from '../../../core/api/module-services/iade-islemleri.service';
import { SevkIslemleriService } from '../../../core/api/module-services/sevk-islemleri.service';
import { MalKabulIslemleriService } from '../../../core/api/module-services/mal-kabul-islemleri.service';
import { AuthService } from '../../../core/auth/services/auth.service';
import { currentUserHasPermission } from '../../tasks/core/admin-warehouse.helpers';
import type { EDespatchDialogData, EDespatchDialogKind } from '../../tasks/core/e-irsaliye-dialog/e-irsaliye-dialog.component';
import { openDocsTaskDialog } from '../../tasks/core/task-dialog.config';
import { PdfPreviewDialogComponent } from '../../tasks/core/pdf-preview-dialog/pdf-preview-dialog.component';
import { DocumentHtmlPreviewService } from '../../tasks/core/document-html-preview/document-html-preview.service';

const details: Record<string, () => Promise<ComponentType<unknown>>> = {
  'depo-mal-kabulleri': () => import('../../tasks/receiving/depolar-arasi-nakliye-mal-kabul-fisleri/detail/depolar-arasi-nakliye-mal-kabul-fisleri-detail.component').then(m => m.DepolarArasiNakliyeMalKabulFisleriDetailComponent),
  'giden-depolar-arasi-sevkler': () => import('../../tasks/shipment/depolar-arasi-nakliye-sevk-fisleri/detail/depolar-arasi-nakliye-sevk-fisleri-detail.component').then(m => m.DepolarArasiNakliyeSevkFisleriDetailComponent),
  'gelen-depolar-arasi-sevkler': () => import('../../tasks/shipment/depo-dagitim-sevk-fisleri/detail/depo-dagitim-sevk-fisleri-detail.component').then(m => m.DepoDagitimSevkFisleriDetailComponent),
  'giden-firma-sevkleri': () => import('../../tasks/shipment/giden-firma-sevkleri/detail/giden-firma-sevkleri-detail.component').then(m => m.GidenFirmaSevkleriDetailComponent),
  'giden-depo-iadeleri': () => import('../../tasks/returns/depo-iadeleri/detail/depo-iadeleri-detail.component').then(m => m.DepoIadeleriDetailComponent),
  'gelen-depo-iadeleri': () => details['giden-depo-iadeleri'](),
  'firma-iadeleri': () => import('../../tasks/returns/firma-iadeleri/detail/firma-iadeleri-detail.component').then(m => m.FirmaIadeleriDetailComponent),
  'verilen-depo-siparisleri': () => import('../../tasks/orders/verilen-depo-siparisleri/detail/verilen-depo-siparisleri-detail.component').then(m => m.VerilenDepoSiparisleriDetailComponent),
  'verilen-firma-siparisleri': () => import('../../tasks/orders/verilen-firma-siparisleri/detail/verilen-firma-siparisleri-detail.component').then(m => m.VerilenFirmaSiparisleriDetailComponent)
};

const labels: Record<string, string> = {
  InterWarehouseShipment: 'Depo sevki', CompanyShipment: 'Firma sevki',
  WarehouseReturn: 'Depo iadesi', CompanyReturn: 'Firma iadesi',
  IssuedWarehouseOrder: 'Depo siparişi', IssuedCompanyOrder: 'Firma siparişi'
};

const outgoing: Record<string, { module: string; kind: EDespatchDialogKind }> = {
  InterWarehouseShipment: { module: 'sevk-islemleri.giden-depolar-arasi-sevkler', kind: 'warehouse-shipment' },
  WarehouseReturn: { module: 'iade-islemleri.giden-depo-iadeleri', kind: 'warehouse-return' },
  CompanyShipment: { module: 'sevk-islemleri.giden-firma-sevkleri', kind: 'company-shipment' },
  CompanyReturn: { module: 'iade-islemleri.firma-iadeleri', kind: 'company-return' }
};

@Component({
  standalone: true,
  imports: [CommonModule],
  templateUrl: './priority-documents-dialog.component.html',
  styleUrl: './priority-documents-dialog.component.scss'
})
export class PriorityDocumentsDialogComponent {
  readonly data = inject<{label: string; count: number; query: HomePriorityDocumentQuery}>(DIALOG_DATA);
  readonly ref = inject(DialogRef);
  private readonly operations = inject(OperasyonIslemleriService);
  protected readonly flowInfo = signal<{id: string; message: string} | null>(null);
  private readonly api = inject(HomeService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(Dialog);
  private readonly receiving = inject(MalKabulIslemleriService);
  private readonly shipments = inject(SevkIslemleriService);
  private readonly returns = inject(IadeIslemleriService);
  private readonly sendResults = new Map<string, string>();
  protected readonly checking = signal<HomePriorityDocument | null>(null);
  private readonly printer = inject(PdfPrintService);
  private readonly fallback = inject(DocumentHtmlPreviewService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly result = signal<HomePriorityPage | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly labels = labels;
  private request?: Subscription;
  changed = false;

  constructor() {
    this.load(1);
  }

  protected load(page: number, refresh = false): void {
    this.request?.unsubscribe();
    this.flowInfo.set(null);
    this.loading.set(true);
    this.error.set('');
    this.request = this.api.getPriorityDocuments({ ...this.data.query, page, refresh })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false)))
      .subscribe({
        next: (value: HomePriorityPage) => {
          this.changed ||= refresh || (this.data.count >= 0 && value.totalCount !== this.data.count);
          this.result.set(value);
        },
        error: (err: HttpErrorResponse) => {
          this.result.set(null);
          this.error.set(err?.error?.detail || 'Evraklar alınamadı. Yeniden deneyin.');
        }
      });
  }

  protected module(row: HomePriorityDocument): string {
    if (this.data.query.priorityCode !== 'todayReceiving') return row.module;
    return row.documentType === 'WarehouseReturn'
      ? 'iade-islemleri.gelen-depo-iadeleri' : 'sevk-islemleri.gelen-depolar-arasi-sevkler';
  }

  protected totalPages(page: HomePriorityPage): number {
    return Math.max(1, Math.ceil(page.totalCount / Math.max(1, page.pageSize)));
  }

  protected canRead(row: HomePriorityDocument): boolean {
    const module = this.module(row);
    return (!!row.flowId || !!details[module.split('.')[1]]) && currentUserHasPermission(this.auth.currentUser(), module + '.detail');
  }

  protected canAccept(row: HomePriorityDocument): boolean {
    if (this.data.query.priorityCode !== 'pendingReceiving' ||
        row.module !== 'mal-kabul-islemleri.depo-mal-kabulleri' || row.flowId ||
        (row.documentType !== 'InterWarehouseShipment' && row.documentType !== 'WarehouseReturn') ||
        !row.documentSerie?.trim() || !(row.documentOrderNo > 0) || !(Number(row.targetWarehouseNo) > 0)) {
      return false;
    }
    const user = this.auth.currentUser();
    return this.canRead(row) && currentUserHasPermission(user, row.module + '.all-warehouses') &&
      currentUserHasPermission(user, row.module + '.update');
  }

  protected async accept(row: HomePriorityDocument): Promise<void> {
    const page = this.result();
    if (!page || this.loading() || this.busy() || !this.canAccept(row)) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const { DepolarArasiNakliyeMalKabulFisleriCreateComponent } =
        await import('../../tasks/receiving/depolar-arasi-nakliye-mal-kabul-fisleri/create/depolar-arasi-nakliye-mal-kabul-fisleri-create.component');
      if (this.destroyRef.destroyed || !this.canAccept(row)) return;
      const dialog = openDocsTaskDialog(this.dialog, DepolarArasiNakliyeMalKabulFisleriCreateComponent, {
        ariaLabel: 'Depo mal kabulü · ' + row.documentSerie + ' / ' + row.documentOrderNo,
        data: {
          seri: row.documentSerie, sira: row.documentOrderNo,
          warehouseNo: row.targetWarehouseNo, autoLoad: true
        }
      });
      const result = await firstValueFrom(dialog.closed.pipe(takeUntilDestroyed(this.destroyRef)));
      if (result && !this.destroyRef.destroyed) {
        this.changed = true;
        this.load(page.items.length === 1 && page.page > 1 ? page.page - 1 : page.page, true);
      }
    } catch {
      if (!this.destroyRef.destroyed) this.error.set('Mal kabul formu açılamadı. Listeyi yenileyip tekrar deneyin.');
    } finally {
      this.busy.set(false);
    }
  }

  private documentKey(row: HomePriorityDocument): string {
    return [row.module, row.sourceWarehouseNo, row.documentSerie?.trim().toUpperCase(), row.documentOrderNo].join('|');
  }

  protected sendResult(row: HomePriorityDocument): string | undefined {
    return this.sendResults.get(this.documentKey(row));
  }

  protected canSend(row: HomePriorityDocument): boolean {
    // Older APIs only distinguish unsent documents on the dedicated list.
    const eligible = row.despatchAction === 'send' || row.despatchAction === 'retry' ||
      (row.despatchAction === undefined && this.data.query.priorityCode === 'despatchMissing');
    return eligible && !row.flowId &&
      outgoing[row.documentType]?.module === row.module && row.sourceWarehouseNo > 0 &&
      !!row.documentSerie?.trim() && row.documentOrderNo > 0 && !this.sendResult(row) && this.canRead(row);
  }

  private outgoingDetail(kind: EDespatchDialogKind, row: HomePriorityDocument):
    Observable<IFurpaCompanyMovementDetailApiDto | IFurpaWarehouseShippingDetailApiDto> {
    const args = [row.documentSerie, row.documentOrderNo, row.sourceWarehouseNo] as const;
    switch (kind) {
      case 'warehouse-return': return this.returns.getWarehouseReturnDetail('giden', ...args);
      case 'warehouse-shipment': return this.shipments.getGidenDepolarArasiSevkDetay(...args);
      case 'company-return': return this.returns.getCompanyReturnDetail(...args);
      case 'company-shipment': return this.shipments.getGidenFirmaSevkDetay(...args);
    }
  }

  protected async send(row: HomePriorityDocument): Promise<void> {
    const page = this.result();
    if (!page || this.loading() || this.busy() || !this.canSend(row)) return;
    const { kind } = outgoing[row.documentType];
    this.busy.set(true);
    this.checking.set(row);
    this.error.set('');
    try {
      const [detail, { EDespatchDialogComponent }] = await Promise.all([
        firstValueFrom(this.outgoingDetail(kind, row).pipe(takeUntilDestroyed(this.destroyRef))),
        import('../../tasks/core/e-irsaliye-dialog/e-irsaliye-dialog.component')
      ]);
      if (this.destroyRef.destroyed || !this.canSend(row)) return;
      const header = detail.header;
      const warehouse = 'sourceWarehouseNo' in header ? header.sourceWarehouseNo : header.warehouseNo;
      if (warehouse !== row.sourceWarehouseNo || header.documentOrderNo !== row.documentOrderNo ||
          ('targetWarehouseNo' in header && row.targetWarehouseNo != null && header.targetWarehouseNo !== row.targetWarehouseNo) ||
          header.documentSerie.trim().toUpperCase() !== row.documentSerie.trim().toUpperCase()) {
        this.error.set('Evrak bilgileri eşleşmedi. Listeyi yenileyin.');
        return;
      }
      const ettn = 'descriptionEttn' in header ? header.descriptionEttn?.trim() : null;
      const refresh = (message?: string) => {
        if (this.destroyRef.destroyed) return;
        if (message) this.sendResults.set(this.documentKey(row), message);
        this.changed = true;
        this.load(message && page.items.length === 1 && page.page > 1 ? page.page - 1 : page.page, true);
      };
      if (ettn || (kind !== 'warehouse-return' && header.documentNo?.trim())) {
        refresh('Evrakta belge numarası veya ETTN var. Gönderim durumu için evrakı kontrol edin.');
        return;
      }
      const data: EDespatchDialogData = {
        kind, pageTitle: labels[row.documentType],
        row: {
          seri: row.documentSerie, sira: row.documentOrderNo, warehouseNo: row.sourceWarehouseNo,
          belgeNo: header.documentNo, tarih: header.documentDate || header.movementDate || row.documentDate,
          muhatap: 'targetWarehouse' in header ? header.targetWarehouse || 'Depo ' + header.targetWarehouseNo
            : header.customerDisplayName || header.customerName || header.customerTitle || header.customerCode,
          durumu: row.status, ettn
        },
        onSuccess: () => refresh('E-irsaliye oluşturuldu'),
        onRefreshRequired: refresh
      };
      this.checking.set(null);
      const dialog = openDocsTaskDialog(this.dialog, EDespatchDialogComponent, {
        width: 'min(920px, 96vw)', maxWidth: '96vw', data
      });
      await firstValueFrom(dialog.closed.pipe(takeUntilDestroyed(this.destroyRef)));
    } catch {
      if (!this.destroyRef.destroyed) this.error.set('E-irsaliye formu açılamadı. Evrakı kontrol edip yeniden deneyin.');
    } finally {
      this.checking.set(null);
      this.busy.set(false);
    }
  }

  protected async inspect(row: HomePriorityDocument): Promise<void> {
    if (!this.canRead(row) || this.busy()) return;
    if (row.flowId) {
      const id = row.flowId;
      this.busy.set(true);
      this.error.set('');
      this.operations.getDocumentFlowDetail(id)
        .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false)))
        .subscribe({
          next: (flow: {lastError: string | null; currentStep: string}) => {
            this.flowInfo.set({id, message: flow.lastError || 'Güncel işlem adımı · ' + flow.currentStep});
          },
          error: () => this.error.set('Belge akışı detayı alınamadı.')
        });
      return;
    }
    const pageId = this.module(row).split('.')[1];
    const incoming = pageId.startsWith('gelen-') || pageId === 'depo-mal-kabulleri';
    this.busy.set(true);
    this.error.set('');
    try {
      const component = await details[pageId]();
      if (this.destroyRef.destroyed) return;
      openDocsTaskDialog(this.dialog, component, {
        width: 'min(1120px, 96vw)', panelClass: 'docs-task-detail-dialog',
        data: {
          seri: row.documentSerie, sira: row.documentOrderNo, pageId,
          direction: incoming ? 'gelen' : 'giden',
          warehouseNo: incoming ? row.targetWarehouseNo : row.sourceWarehouseNo
        }
      }).closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((changed: unknown) => {
        if (changed) this.load(1, true);
      });
    } catch {
      this.error.set('Evrak detayı açılamadı.');
    } finally {
      this.busy.set(false);
    }
  }

  protected pdf(row: HomePriorityDocument, print = false): void {
    if (this.busy() || !row.targetWarehouseNo || !this.canRead(row)) return;
    const args = [row.documentSerie, row.documentOrderNo, row.targetWarehouseNo] as const;
    const title = row.documentSerie + ' / ' + row.documentOrderNo;
    this.busy.set(true);
    this.error.set('');
    this.receiving.getWarehouseReceiptEDespatchPdf(...args)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false)))
      .subscribe({
        next: (blob: Blob) => {
          if (print) {
            void this.printer.print({blob, title}).catch(() => this.error.set('Yazdırma penceresi açılamadı.'));
          } else {
            openDocsTaskDialog(this.dialog, PdfPreviewDialogComponent, {data: {blob, title}});
          }
        },
        error: (err: HttpErrorResponse) => {
          this.error.set('PDF alınamadı.');
          this.fallback.offer(err, title, () => this.receiving.getWarehouseReceiptEDespatchHtml(...args));
        }
      });
  }
}
