import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, inject } from '@angular/core';
import { finalize } from 'rxjs';

import { IadeIslemleriService } from '../../../../../core/api/module-services/iade-islemleri.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import {
  ApiListTableActionEvent,
  ApiListTableRowAction
} from '../../../core/api-list-table/api-list-table.types';
import {
  FIRMA_STOK_HAREKETI_LIST_COLUMNS,
  sortDocumentsWithEmptyNumberFirst
} from '../../../core/api-list-table/api-list-table-column-presets';
import { EDespatchDialogData } from '../../../core/e-irsaliye-dialog/e-irsaliye-dialog.component';
import { createEDespatchListSync } from '../../../core/e-irsaliye-dialog/e-irsaliye-list-refresh.helpers';
import { ApiTaskListPageBase } from '../../../core/api-list-page/api-task-list-page.base';
import { FirmaIadeleriCreateComponent } from '../create/firma-iadeleri-create.component';
import { FirmaIadeleriDetailComponent } from '../detail/firma-iadeleri-detail.component';
import type { IFurpaCompanyMovementListItemApiDto } from '@interfaces';
import { joinTruthy } from '@core/api/furpa-merkez-api.utils';

const ROW_ACTIONS: readonly ApiListTableRowAction<IFurpaCompanyMovementListItemApiDto>[] = [
  {
    key: 'send-e-irsaliye',
    label: 'E-Irsaliyeye Donustur',
    tone: 'success',
    isVisible: (row) => !row.documentNo?.trim()
  },
  {
    key: 'show-pdf',
    label: 'PDF Goster',
    tone: 'neutral',
    isVisible: (row) => !!row.documentNo?.trim()
  },
  {
    key: 'print-pdf',
    label: 'Yazdir',
    tone: 'primary',
    isVisible: (row) => !!row.documentNo?.trim()
  }
];

@Component({
  selector: 'app-firma-iadeleri-list',
  standalone: true,
  imports: [CommonModule, ApiListTableComponent],
  templateUrl: '../../../core/api-list-page/api-list-page.template.html',
  styleUrl: './firma-iadeleri-list.component.scss'
})
export class FirmaIadeleriListComponent extends ApiTaskListPageBase<IFurpaCompanyMovementListItemApiDto> {
  protected readonly page: DocsContentPage = DOCS_PAGES['firma-iadeleri'];
  protected readonly tableColumns = FIRMA_STOK_HAREKETI_LIST_COLUMNS;
  protected override readonly fitTableToWidth = true;
  protected readonly detailComponent = FirmaIadeleriDetailComponent;
  protected readonly createComponent = FirmaIadeleriCreateComponent;
  protected override readonly unknownStatusLabel = 'Bilinmiyor';
  private readonly iadeIslemleriService = inject(IadeIslemleriService);
  private readonly eDespatchSync = createEDespatchListSync<IFurpaCompanyMovementListItemApiDto>({
    destroyRef: this.destroyRef,
    rows: this.rows,
    prepareRows: (rows) => this.prepareRows(rows),
    loadRows: () => this.loadRows(),
    getWarehouseNo: (row) => row.warehouseNo ?? 0
  });

  protected override supportsBulkDocumentPrint(): boolean {
    return true;
  }

  protected override getBulkDocumentPdf(row: IFurpaCompanyMovementListItemApiDto) {
    return this.iadeIslemleriService.getFirmaIadeEirsaliyePdf(
      row.documentSerie,
      row.documentOrderNo,
      row.warehouseNo
    );
  }

  protected override fetchRows(zamanlama: string, warehouseNo?: number) {
    return this.iadeIslemleriService.getFirmaIadeleri(zamanlama, warehouseNo);
  }

  protected override prepareRows(
    rows: IFurpaCompanyMovementListItemApiDto[]
  ): IFurpaCompanyMovementListItemApiDto[] {
    return sortDocumentsWithEmptyNumberFirst(this.eDespatchSync.applyConvertedRows(rows));
  }

  protected override getAdditionalRowActions(): readonly ApiListTableRowAction<IFurpaCompanyMovementListItemApiDto>[] {
    return this.getPdfLoadingRowActions(ROW_ACTIONS);
  }

  protected override handleAdditionalRowAction(
    event: ApiListTableActionEvent<IFurpaCompanyMovementListItemApiDto>
  ): void {
    const row = event.row;

    if (event.actionKey === 'show-pdf' || event.actionKey === 'print-pdf') {
      const shouldPrint = event.actionKey === 'print-pdf';
      const documentLabel = row.documentNo || `${row.documentSerie}/${row.documentOrderNo}`;
      this.errorMessage.set(null);
      this.activityMessage.set(
        shouldPrint ? `${documentLabel} yazdirma icin hazirlaniyor.` : `${documentLabel} PDF yukleniyor.`
      );
      this.iadeIslemleriService
        .getFirmaIadeEirsaliyePdf(row.documentSerie, row.documentOrderNo, row.warehouseNo)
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
              () => this.iadeIslemleriService.getFirmaIadeEirsaliyeHtml(row.documentSerie, row.documentOrderNo, row.warehouseNo));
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

  private buildEDespatchDialogData(row: IFurpaCompanyMovementListItemApiDto): EDespatchDialogData {
    return {
      kind: 'company-return',
      pageTitle: this.page.title,
      row: {
        seri: row.documentSerie,
        sira: row.documentOrderNo,
        warehouseNo: row.warehouseNo,
        belgeNo: row.documentNo,
        muhatap: row.customerDisplayName || joinTruthy([row.customerName, row.customerTitle]),
        tarih: row.documentDate || row.movementDate || '',
        durumu: row.documentNo?.trim() ? 'Gonderildi' : 'Taslak',
 
      }
    };
  }
}
