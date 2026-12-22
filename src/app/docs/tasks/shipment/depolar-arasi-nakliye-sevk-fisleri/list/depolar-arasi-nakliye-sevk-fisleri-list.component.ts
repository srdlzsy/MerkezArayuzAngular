import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, inject } from '@angular/core';
import type { IFurpaWarehouseShippingListItemApiDto } from '@interfaces';
import { finalize } from 'rxjs';

import { SevkIslemleriService } from '../../../../../core/api/module-services/sevk-islemleri.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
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
import { DepolarArasiNakliyeSevkFisleriCreateComponent } from '../create/depolar-arasi-nakliye-sevk-fisleri-create.component';
import { DepolarArasiNakliyeSevkFisleriDetailComponent } from '../detail/depolar-arasi-nakliye-sevk-fisleri-detail.component';

const ROW_ACTIONS: readonly ApiListTableRowAction<IFurpaWarehouseShippingListItemApiDto>[] = [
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
  selector: 'app-depolar-arasi-nakliye-sevk-fisleri-list',
  standalone: true,
  imports: [CommonModule, ApiListTableComponent],
  templateUrl: '../../../core/api-list-page/api-list-page.template.html',
  styleUrl: './depolar-arasi-nakliye-sevk-fisleri-list.component.scss'
})
export class DepolarArasiNakliyeSevkFisleriListComponent extends ApiTaskListPageBase<IFurpaWarehouseShippingListItemApiDto> {
  protected readonly page: DocsContentPage = DOCS_PAGES['giden-depolar-arasi-sevkler'];
  protected readonly tableColumns = buildWarehouseMovementListColumns('target');
  protected override readonly fitTableToWidth = true;
  protected readonly detailComponent = DepolarArasiNakliyeSevkFisleriDetailComponent;
  protected readonly createComponent = DepolarArasiNakliyeSevkFisleriCreateComponent;
  protected override readonly unknownStatusLabel = 'Bilinmiyor';
  private readonly sevkIslemleriService = inject(SevkIslemleriService);
  private readonly confirmDialog = inject(AppConfirmDialogService);
  private readonly eDespatchSync = createEDespatchListSync<IFurpaWarehouseShippingListItemApiDto>({
    destroyRef: this.destroyRef,
    rows: this.rows,
    prepareRows: (rows) => this.prepareRows(rows),
    loadRows: () => this.loadRows(),
    getWarehouseNo: (row) => row.sourceWarehouseNo ?? 0
  });

  protected override fetchRows(zamanlama: string, warehouseNo?: number) {
    return this.sevkIslemleriService.getDepolarArasiNakliyeSevkFisleri(zamanlama, warehouseNo);
  }

  protected override prepareRows(
    rows: IFurpaWarehouseShippingListItemApiDto[]
  ): IFurpaWarehouseShippingListItemApiDto[] {
    return sortDocumentsWithEmptyNumberFirst(this.eDespatchSync.applyConvertedRows(rows));
  }

  protected override supportsBulkDocumentPrint(): boolean {
    return true;
  }

  protected override getBulkDocumentPdf(row: IFurpaWarehouseShippingListItemApiDto) {
    return this.sevkIslemleriService.getGidenDepolarArasiSevkEirsaliyePdf(
      row.documentSerie,
      row.documentOrderNo,
      row.sourceWarehouseNo
    );
  }

  protected override getAdditionalRowActions(): readonly ApiListTableRowAction<IFurpaWarehouseShippingListItemApiDto>[] {
    return this.getPdfLoadingRowActions([
      ...ROW_ACTIONS,
      {
        key: 'delete-shipment',
        label: 'Sil',
        tone: 'danger',
        isVisible: (row) =>
          this.hasTaskActionPermission('delete') && !row.documentNo?.trim()
      }
    ]);
  }

  protected override handleAdditionalRowAction(
    event: ApiListTableActionEvent<IFurpaWarehouseShippingListItemApiDto>
  ): void {
    const row = event.row;

    if (event.actionKey === 'delete-shipment') {
      void this.deleteShipment(row);
      return;
    }

    if (event.actionKey === 'show-pdf' || event.actionKey === 'print-pdf') {
      const shouldPrint = event.actionKey === 'print-pdf';
      const documentLabel = row.documentNo || `${row.documentSerie}/${row.documentOrderNo}`;
      this.errorMessage.set(null);
      this.activityMessage.set(
        shouldPrint ? `${documentLabel} yazdirma icin hazirlaniyor.` : `${documentLabel} PDF yukleniyor.`
      );
      this.sevkIslemleriService
        .getGidenDepolarArasiSevkEirsaliyePdf(
          row.documentSerie,
          row.documentOrderNo,
          row.sourceWarehouseNo
        )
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
              () => this.sevkIslemleriService.getGidenDepolarArasiSevkEirsaliyeHtml(row.documentSerie, row.documentOrderNo, row.sourceWarehouseNo));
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

  private async deleteShipment(row: IFurpaWarehouseShippingListItemApiDto): Promise<void> {
    const documentLabel = row.documentNo?.trim() || `${row.documentSerie}/${row.documentOrderNo}`;
    const confirmed = await this.confirmDialog.confirm({
      title: 'Sevk fisi silinsin mi?',
      message: `${documentLabel} numarali sevk fisi ve ${row.lineCount} kalemi kalici olarak silinecek.`,
      confirmText: 'Sil',
      tone: 'danger'
    });

    if (!confirmed) {
      return;
    }

    this.errorMessage.set(null);
    this.activityMessage.set(`${documentLabel} siliniyor.`);

    this.sevkIslemleriService
      .deleteGidenDepolarArasiSevk(row.documentSerie, row.documentOrderNo, row.sourceWarehouseNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.activityMessage.set(null))
      )
      .subscribe({
        next: () => this.loadRows(),
        error: (error: unknown) => {
          this.errorMessage.set(
            this.resolveHttpErrorMessage(error, 'Sevk fisi silinemedi. Belge durumunu kontrol edip tekrar deneyin.')
          );
        }
      });
  }

  private buildEDespatchDialogData(row: IFurpaWarehouseShippingListItemApiDto): EDespatchDialogData {
    return {
      kind: 'warehouse-shipment',
      pageTitle: this.page.title,
      row: {
        seri: row.documentSerie,
        sira: row.documentOrderNo,
        warehouseNo: row.sourceWarehouseNo,
        belgeNo: row.documentNo,
        muhatap: row.targetWarehouse,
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
}
