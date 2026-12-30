import { HttpErrorResponse } from '@angular/common/http';
import { PdfPrintService } from '../../tasks/core/document-print/pdf-print.service';
import { Dialog, DialogRef, DIALOG_DATA } from '@angular/cdk/dialog';
import { ComponentType } from '@angular/cdk/portal';
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Subscription } from 'rxjs';
import type { HomePriorityDocument, HomePriorityDocumentQuery, HomePriorityPage } from '@interfaces';
import { OperasyonIslemleriService } from '../../../core/api/module-services/operasyon-islemleri.service';
import { HomeService } from '../../../core/api/module-services/home.service';
import { MalKabulIslemleriService } from '../../../core/api/module-services/mal-kabul-islemleri.service';
import { AuthService } from '../../../core/auth/services/auth.service';
import { currentUserHasPermission } from '../../tasks/core/admin-warehouse.helpers';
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
  private readonly printer = inject(PdfPrintService);
  private readonly fallback = inject(DocumentHtmlPreviewService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly result = signal<HomePriorityPage | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly labels = labels;
  private request?: Subscription;
  protected changed = false;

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
