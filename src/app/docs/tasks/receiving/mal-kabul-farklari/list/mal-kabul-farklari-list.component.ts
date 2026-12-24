import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import type {
  IFurpaGoodsAcceptanceDifferenceApiDto,
  IFurpaGoodsAcceptanceDifferenceScopeApiDto,
  IFurpaWarehouseReceiptAcceptanceResponseApiDto
} from '@interfaces';

import { MalKabulIslemleriService } from '../../../../../core/api/module-services/mal-kabul-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import { MAL_KABUL_FARKLARI_LIST_COLUMNS } from '../../../core/api-list-table/api-list-table-column-presets';
import { ApiTaskListPageBase } from '../../../core/api-list-page/api-task-list-page.base';
import { MalKabulFarklariDetailComponent } from '../detail/mal-kabul-farklari-detail.component';
import type { ApiListTableActionEvent, ApiListTableColumn, ApiListTableRowAction } from '../../../core/api-list-table/api-list-table.types';
import { resolveHttpErrorMessage } from '../../../core/api-error.helpers';
import { canRetryWarehouseDifference, warehouseDifferenceReturnDocument, warehouseDifferenceStatus } from './warehouse-difference-return.helpers';

interface ScopeOption {
  value: IFurpaGoodsAcceptanceDifferenceScopeApiDto;
  label: string;
  description: string;
}

@Component({
  selector: 'app-mal-kabul-farklari-list',
  standalone: true,
  imports: [CommonModule, ApiListTableComponent],
  templateUrl: './mal-kabul-farklari-list.component.html',
  styleUrl: './mal-kabul-farklari-list.component.scss'
})
export class MalKabulFarklariListComponent extends ApiTaskListPageBase<
  IFurpaGoodsAcceptanceDifferenceApiDto,
  IFurpaGoodsAcceptanceDifferenceApiDto
> {
  protected readonly page: DocsContentPage = DOCS_PAGES['mal-kabul-farklari'];
  protected readonly tableColumns: readonly ApiListTableColumn<IFurpaGoodsAcceptanceDifferenceApiDto>[] = [
    { key: 'differenceResolutionStatus', label: 'Çözüm Durumu', type: 'status', mobilePriority: 'primary', allowWrap: true, tableWidth: '130px', resolveValue: warehouseDifferenceStatus },
    ...MAL_KABUL_FARKLARI_LIST_COLUMNS,
    { key: 'returnDocument', label: 'Fark İadesi', allowWrap: true, tableWidth: '120px', resolveValue: warehouseDifferenceReturnDocument }
  ];
  protected readonly detailComponent = MalKabulFarklariDetailComponent;
  protected readonly createComponent = MalKabulFarklariDetailComponent;
  protected override readonly canCreate = false;
  protected override readonly unknownStatusLabel = 'Farkli';
  protected readonly actionLabel = 'Satir';
  protected readonly scope = signal<IFurpaGoodsAcceptanceDifferenceScopeApiDto>('accepted');
  protected readonly scopeOptions: readonly ScopeOption[] = [
    {
      value: 'accepted',
      label: 'Kabul Ettigim',
      description: 'Kullanicinin deposunun kabul ettigi evraklardaki farklar'
    },
    {
      value: 'created',
      label: 'Olusturdugum',
      description: 'Kullanicinin deposunun olusturdugu veya gonderdigi evraklardaki farklar'
    }
  ];
  protected readonly selectedScopeDescription = computed(
    () =>
      this.scopeOptions.find((option) => option.value === this.scope())?.description ??
      'Mal kabul farklari'
  );
  protected readonly farkRequestPath = computed(() => {
    const startDate = this.startDate().trim() || 'YYYY-MM-DD';
    const endDate = this.endDate().trim() || 'YYYY-MM-DD';

    const warehouseNo = this.resolveListWarehouseNo();
    const warehouseQuery = warehouseNo ? `&WarehouseNo=${warehouseNo}` : '';

    return `${this.page.baseRouteOrFile}?StartDate=${startDate}&EndDate=${endDate}&scope=${this.scope()}${warehouseQuery}`;
  });

  private readonly malKabulIslemleriService = inject(MalKabulIslemleriService);
  private readonly differenceAuth = inject(AuthService);
  protected readonly returnFeedback = signal('');

  protected override getAdditionalRowActions(): readonly ApiListTableRowAction<IFurpaGoodsAcceptanceDifferenceApiDto>[] {
    return [{ key: 'retry-difference-return', label: 'İadeyi Yeniden Dene', tone: 'primary',
      isVisible: row => canRetryWarehouseDifference(this.differenceAuth.currentUser(), row),
      isDisabled: () => !!this.activityMessage() || this.isLoading() }];
  }

  protected override handleAdditionalRowAction(event: ApiListTableActionEvent<IFurpaGoodsAcceptanceDifferenceApiDto>): void {
    const row = event.row;
    if (event.actionKey !== 'retry-difference-return' || this.activityMessage() || this.isLoading() || !canRetryWarehouseDifference(this.differenceAuth.currentUser(), row)) return;
    this.returnFeedback.set('');
    this.errorMessage.set(null);
    this.activityMessage.set('Fark iadesi yeniden deneniyor.');
    this.malKabulIslemleriService.retryWarehouseReceivingDifferenceReturn(row.documentSerie, row.documentOrderNo, row.targetWarehouseNo)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.activityMessage.set(null)))
      .subscribe({
        next: (result: IFurpaWarehouseReceiptAcceptanceResponseApiDto) => {
          const sameDocument = result.documentSerie === row.documentSerie && result.documentOrderNo === row.documentOrderNo && result.warehouseNo === row.targetWarehouseNo;
          const completed = result.differenceReturn?.status !== 'pending' && result.differenceResolutionStatus !== 'return-pending' &&
            (result.differenceReturn?.status === 'completed' || result.differenceResolutionStatus === 'return-created');
          if (sameDocument && completed) {
            this.returnFeedback.set(result.differenceReturn?.message || 'Fark iadesi oluşturuldu.');
            this.loadRows();
          } else this.returnFeedback.set(result.differenceReturn?.message || 'Fark iadesi henüz tamamlanmadı. Yeniden denenebilir.');
        },
        error: (error: HttpErrorResponse) => this.errorMessage.set(resolveHttpErrorMessage(error, 'Fark iadesi yeniden denenemedi.'))
      });
  }

  protected override fetchRows(zamanlama: string, warehouseNo?: number) {
    return this.malKabulIslemleriService.getMalKabulFarklari(zamanlama, this.scope(), warehouseNo);
  }

  protected updateScope(value: IFurpaGoodsAcceptanceDifferenceScopeApiDto): void {
    this.scope.set(value);
  }

  protected override buildDetailData(
    row: IFurpaGoodsAcceptanceDifferenceApiDto
  ): IFurpaGoodsAcceptanceDifferenceApiDto {
    return row;
  }

  protected override getLoadingMessage(): string {
    return 'Secilen tarih araligi ve kapsama gore mal kabul farklari getiriliyor.';
  }

  protected override getEmptyMessage(): string {
    return 'Secilen tarih araliginda mal kabul farki bulunmuyor.';
  }

  protected override getTableFilterPlaceholder(): string {
    return 'Seri, sira, stok, depo veya fark tipi ara';
  }

  protected getMissingCount(): number {
    return this.rows().filter((row) => row.differenceType === 'missing').length;
  }

  protected getExcessCount(): number {
    return this.rows().filter((row) => row.differenceType === 'excess').length;
  }
}
