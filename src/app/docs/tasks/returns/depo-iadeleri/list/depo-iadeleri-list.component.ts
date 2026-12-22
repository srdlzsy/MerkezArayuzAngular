import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { IFurpaWarehouseReturnListItemApiDto } from '@interfaces';
import { finalize } from 'rxjs';

import {
  DepoIadeDirection,
  IadeIslemleriService
} from '../../../../../core/api/module-services/iade-islemleri.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import {
  ApiListTableActionEvent,
  ApiListTableRowAction
} from '../../../core/api-list-table/api-list-table.types';
import {
  buildWarehouseMovementListColumns,
  sortDocumentsWithEmptyNumberFirst
} from '../../../core/api-list-table/api-list-table-column-presets';
import { EDespatchDialogData } from '../../../core/e-irsaliye-dialog/e-irsaliye-dialog.component';
import { createEDespatchListSync } from '../../../core/e-irsaliye-dialog/e-irsaliye-list-refresh.helpers';
import { ApiTaskListPageBase } from '../../../core/api-list-page/api-task-list-page.base';
import { openDocsTaskDialog } from '../../../core/task-dialog.config';
import { injectDocsTaskContext } from '../../../core/task-permission-context';
import { DepoIadeleriCreateComponent } from '../create/depo-iadeleri-create.component';
import { DepoIadeleriDetailComponent } from '../detail/depo-iadeleri-detail.component';

interface DepoIadeleriDetailDialogData {
  seri: string;
  sira: number;
  warehouseNo?: number;
  direction: DepoIadeDirection;
  pageId: string;
}

const ROW_ACTIONS: readonly ApiListTableRowAction<IFurpaWarehouseReturnListItemApiDto>[] = [
  {
    key: 'send-e-irsaliye',
    label: 'E-Irsaliyeye Donustur',
    tone: 'success',
    isVisible: (row) => !row.descriptionEttn?.trim()
  },
  {
    key: 'show-pdf',
    label: 'PDF Goster',
    tone: 'neutral',
    isVisible: (row) => !!row.descriptionEttn?.trim()
  },
  {
    key: 'print-pdf',
    label: 'Yazdir',
    tone: 'primary',
    isVisible: (row) => !!row.descriptionEttn?.trim()
  }
];

@Component({
  selector: 'app-depo-iadeleri-list',
  standalone: true,
  imports: [CommonModule, ApiListTableComponent],
  templateUrl: '../../../core/api-list-page/api-list-page.template.html',
  styleUrl: './depo-iadeleri-list.component.scss'
})
export class DepoIadeleriListComponent extends ApiTaskListPageBase<
  IFurpaWarehouseReturnListItemApiDto,
  DepoIadeleriDetailDialogData
> {
  private readonly docsTaskContext = injectDocsTaskContext();
  private readonly currentTaskId = this.docsTaskContext.taskId ?? 'giden-depo-iadeleri';
  private readonly direction = this.resolveDirection(this.currentTaskId);
  protected readonly page: DocsContentPage =
    DOCS_PAGES[this.currentTaskId] ?? DOCS_PAGES['giden-depo-iadeleri'];
  protected readonly tableColumns = buildWarehouseMovementListColumns(
    this.direction === 'gelen' ? 'source' : 'target'
  );
  protected override readonly fitTableToWidth = true;
  protected readonly detailComponent = DepoIadeleriDetailComponent;
  protected readonly createComponent = DepoIadeleriCreateComponent;
  protected override readonly canCreate = this.direction === 'giden';
  protected override readonly unknownStatusLabel = 'Bilinmiyor';
  protected override readonly requestPath = computed(() => {
    const startDate = this.startDate().trim();
    const endDate = this.endDate().trim();
    const baseRoute = this.page.baseRouteOrFile;

    if (!startDate || !endDate) {
      return `${baseRoute}?StartDate=YYYY-MM-DD&EndDate=YYYY-MM-DD`;
    }

    const warehouseNo = this.resolveListWarehouseNo();
    const warehouseQuery = warehouseNo ? `&WarehouseNo=${warehouseNo}` : '';
    return `${baseRoute}?StartDate=${startDate}&EndDate=${endDate}${warehouseQuery}`;
  });
  private readonly iadeIslemleriService = inject(IadeIslemleriService);
  private readonly eDespatchSync = createEDespatchListSync<IFurpaWarehouseReturnListItemApiDto>({
    destroyRef: this.destroyRef,
    rows: this.rows,
    prepareRows: (rows) => this.prepareRows(rows),
    loadRows: () => this.loadRows(),
    getWarehouseNo: (row) => row.sourceWarehouseNo ?? 0
  });

  protected override supportsBulkDocumentPrint(): boolean {
    return true;
  }

  protected override isBulkDocumentPrintable(row: IFurpaWarehouseReturnListItemApiDto): boolean {
    return !!row.descriptionEttn?.trim();
  }

  protected override getBulkDocumentPdf(row: IFurpaWarehouseReturnListItemApiDto) {
    return this.iadeIslemleriService.getDepoIadeEirsaliyePdf(
      row.documentSerie,
      row.documentOrderNo,
      row.sourceWarehouseNo
    );
  }

  protected override fetchRows(zamanlama: string, warehouseNo?: number) {
    return this.iadeIslemleriService.getDepoIadeleri(zamanlama, this.direction, warehouseNo);
  }

  protected override prepareRows(
    rows: IFurpaWarehouseReturnListItemApiDto[]
  ): IFurpaWarehouseReturnListItemApiDto[] {
    const syncedRows = this.eDespatchSync.applyConvertedRows(rows);
    return this.direction === 'giden'
      ? sortDocumentsWithEmptyNumberFirst(syncedRows, (row) => !!row.descriptionEttn?.trim())
      : syncedRows;
  }

  protected override buildDetailData(row: IFurpaWarehouseReturnListItemApiDto): DepoIadeleriDetailDialogData {
    const payload = super.buildDetailData(row);

    return {
      ...payload,
      direction: this.direction,
      pageId: this.page.id
    };
  }

  protected override resolveDetailWarehouseNo(
    row: IFurpaWarehouseReturnListItemApiDto
  ): number | undefined {
    const warehouseNo = this.direction === 'gelen' ? row.targetWarehouseNo : row.sourceWarehouseNo;

    return Number.isFinite(warehouseNo) && warehouseNo > 0
      ? warehouseNo
      : super.resolveDetailWarehouseNo(row);
  }

  protected override openCreate(): void {
    if (!this.canOpenCreate()) {
      this.errorMessage.set(this.getCreateButtonTitle());
      return;
    }

    if (this.handleSafeCreatePendingBeforeOpen()) {
      return;
    }

    openDocsTaskDialog(this.dialog, this.createComponent, {
      data: {
        direction: this.direction,
        pageId: this.page.id
      }
    })
      .closed.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result: unknown) => {
        if (!result) {
          return;
        }

        this.loadRows();
      });
  }

  protected override getAdditionalRowActions(): readonly ApiListTableRowAction<IFurpaWarehouseReturnListItemApiDto>[] {
    return this.direction === 'giden' ? this.getPdfLoadingRowActions(ROW_ACTIONS) : [];
  }

  protected override handleAdditionalRowAction(
    event: ApiListTableActionEvent<IFurpaWarehouseReturnListItemApiDto>
  ): void {
    if (this.direction !== 'giden') {
      return;
    }

    const row = event.row;

    if (event.actionKey === 'show-pdf' || event.actionKey === 'print-pdf') {
      const shouldPrint = event.actionKey === 'print-pdf';
      const documentLabel = row.documentNo || `${row.documentSerie}/${row.documentOrderNo}`;
      this.errorMessage.set(null);
      this.activityMessage.set(
        shouldPrint ? `${documentLabel} yazdirma icin hazirlaniyor.` : `${documentLabel} PDF yukleniyor.`
      );
      this.iadeIslemleriService
        .getDepoIadeEirsaliyePdf(row.documentSerie, row.documentOrderNo, row.sourceWarehouseNo)
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          finalize(() => this.activityMessage.set(null))
        )
        .subscribe({
          next: (blob: Blob) => {
            if (shouldPrint) {
              this.printPdfBlob(blob, documentLabel);
              return;
            }

            this.openBlobInDialog(blob, documentLabel);
          },
          error: (error: unknown) => {
            this.documentHtmlPreview.offer(error, row.documentNo || `${row.documentSerie}/${row.documentOrderNo}`,
              () => this.iadeIslemleriService.getDepoIadeEirsaliyeHtml(row.documentSerie, row.documentOrderNo, row.sourceWarehouseNo));
            this.errorMessage.set(
              this.resolveHttpErrorMessage(
                error,
                shouldPrint
                  ? 'E-irsaliye PDF dosyasi yazdirma icin alinamadi.'
                  : 'E-irsaliye PDF dosyasi acilamadi. Evrak daha once gonderilmemis olabilir.'
              )
            );
          }
        });
      return;
    }

    if (event.actionKey !== 'send-e-irsaliye') {
      return;
    }

    this.eDespatchSync.openDialog(this.dialog, row, this.buildEDespatchDialogData(row));
  }

  private buildEDespatchDialogData(row: IFurpaWarehouseReturnListItemApiDto): EDespatchDialogData {
    return {
      kind: 'warehouse-return',
      pageTitle: this.page.title,
      row: {
        seri: row.documentSerie,
        sira: row.documentOrderNo,
        warehouseNo: row.sourceWarehouseNo,
        belgeNo: row.documentNo,
        muhatap: this.direction === 'gelen' ? row.sourceWarehouse : row.targetWarehouse,
        tarih: row.documentDate || row.movementDate || '',
        durumu:
          row.shippingState === 1
            ? 'Tamamlandi'
            : row.documentNo?.trim() || row.descriptionEttn?.trim()
              ? 'Irsaliye Kesildi'
              : 'Bekliyor',
        ettn: row.descriptionEttn ?? null
      }
    };
  }

  private resolveDirection(taskId: string): DepoIadeDirection {
    return taskId === 'gelen-depo-iadeleri' ? 'gelen' : 'giden';
  }
}
