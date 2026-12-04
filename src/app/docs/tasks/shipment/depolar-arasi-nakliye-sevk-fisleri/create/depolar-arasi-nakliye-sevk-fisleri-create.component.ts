import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import type {
  IFurpaWarehouseSearchItemApiDto,
  IFurpaWarehouseOrderDetailApiDto,
  IFurpaWarehouseOrderItemApiDto,
  IFurpaProductSearchItemApiDto,
  IFurpaCreateWarehouseShippingRequestApiDto,
  GreenGrocerProductCaseCapabilitiesDto,
  WarehouseOrderLineGreenGrocerCaseDto,
  WarehouseOrderLineGreenGrocerRequestDto
} from '@interfaces';
import { finalize } from 'rxjs';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { formatDateOnly } from '../../../../../core/api/furpa-merkez-api.utils';
import { resolveEffectiveGreenGrocerWorkflow } from '../../../../../core/api/module-services/green-grocer-capabilities.helpers';
import { GreenGrocerService } from '../../../../../core/api/module-services/green-grocer.service';
import { SevkIslemleriService } from '../../../../../core/api/module-services/sevk-islemleri.service';
import { TaslakService } from '../../../../../core/api/module-services/taslak.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { DocsTaskDialogBase } from '../../../core/task-dialog.base';
import { BrowserCreateDraftBarComponent } from '../../../core/browser-create-draft/browser-create-draft-bar.component';
import {
  SafeCreateFailure,
  SafeCreateRetryDraft,
  classifySafeCreateFailure
} from '../../../core/safe-create-retry.helpers';
import {
  SafeCreatePendingStore,
  buildSafeCreatePendingScope
} from '../../../core/safe-create-pending.store';
import { resolveHttpErrorMessage, trimToMaxLength } from '../../../core/api-error.helpers';
import {
  buildAllWarehousesPermissionCode,
  currentUserCanUseAllWarehouses,
  formatCurrentWarehouseLabel,
  getCurrentWarehouseNo,
  toPositiveWarehouseNo
} from '../../../core/admin-warehouse.helpers';
import { CreateWorkflowBarComponent } from '../../../core/create-form/create-workflow-bar.component';

interface KalemFormValue {
  taslakGuid: string;
  siparisGuid: string;
  siparisReferansi: string;
  stokKodu: string;
  stokIsmi: string;
  barkodu: string;
  birim: string;
  birimKatsayisi: number | null;
  siparisMiktari: number | null;
  miktar: number | null;
  aciklama: string;
  skt: string;
  modelKodu: string;
  greenGrocerCase?: WarehouseOrderLineGreenGrocerCaseDto | null;
  greenGrocerRequest?: WarehouseOrderLineGreenGrocerRequestDto | null;
  greenGrocerActualCaseCount?: number | null;
  greenGrocerOverDeliveryConfirmed?: boolean;
}

interface DepolarArasiNakliyeSevkDraftPayload {
  form: {
    muhatapDepoNo: number | null;
    muhatapAdSoyad: string;
    transitWarehouseNo: number | null;
    movementDate: string;
    documentDate: string;
    adminWarehouseNo: number | null;
    documentNo: string;
    description: string;
    kalemler: KalemFormValue[];
  };
  selectedWarehouse: IFurpaWarehouseSearchItemApiDto | null;
}

type KalemFormGroup = FormGroup<{
  taslakGuid: FormControl<string>;
  siparisGuid: FormControl<string>;
  siparisReferansi: FormControl<string>;
  stokKodu: FormControl<string>;
  stokIsmi: FormControl<string>;
  barkodu: FormControl<string>;
  birim: FormControl<string>;
  birimKatsayisi: FormControl<number | null>;
  siparisMiktari: FormControl<number | null>;
  miktar: FormControl<number | null>;
  aciklama: FormControl<string>;
  skt: FormControl<string>;
  modelKodu: FormControl<string>;
  greenGrocerCase: FormControl<WarehouseOrderLineGreenGrocerCaseDto | null>;
  greenGrocerRequest: FormControl<WarehouseOrderLineGreenGrocerRequestDto | null>;
  greenGrocerActualCaseCount: FormControl<number | null>;
  greenGrocerOverDeliveryConfirmed: FormControl<boolean>;
}>;

@Component({
  selector: 'app-depolar-arasi-nakliye-sevk-fisleri-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BrowserCreateDraftBarComponent, CreateWorkflowBarComponent],
  templateUrl: './depolar-arasi-nakliye-sevk-fisleri-create.component.html',
  styleUrl: './depolar-arasi-nakliye-sevk-fisleri-create.component.scss'
})
export class DepolarArasiNakliyeSevkFisleriCreateComponent extends DocsTaskDialogBase {
  private readonly authService = inject(AuthService);
  private readonly aramaService = inject(AramaService);
  private readonly greenGrocerService = inject(GreenGrocerService);
  private readonly taslakService = inject(TaslakService);
  private readonly sevkIslemleriService = inject(SevkIslemleriService);
  private readonly pendingStore = inject(SafeCreatePendingStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly today = formatDateOnly(new Date());
  private greenGrocerWorkflowEnabled = false;
  private greenGrocerSourceWarehouseNo = 56;
  private greenGrocerModelCodes = new Set(['10', '11', '12', '23']);
  private readonly safeCreateRetry = new SafeCreateRetryDraft<IFurpaCreateWarehouseShippingRequestApiDto>({
    store: this.pendingStore,
    resolveScope: (request) => buildSafeCreatePendingScope(
      this.authService.currentUser(),
      'inter-warehouse-shipment.create',
      request
    )
  });

  protected readonly page: DocsContentPage = DOCS_PAGES['giden-depolar-arasi-sevkler'];
  protected readonly isAdminUser = computed(() =>
    currentUserCanUseAllWarehouses(
      this.authService.currentUser(),
      buildAllWarehousesPermissionCode(this.page.id, this.page.baseRouteOrFile)
    )
  );
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser())
  );
  protected readonly warehouseQuery = new FormControl('', { nonNullable: true });
  protected readonly stockQuery = new FormControl({ value: '', disabled: true }, { nonNullable: true });
  protected readonly warehouseResults = signal<IFurpaWarehouseSearchItemApiDto[]>([]);
  protected readonly stockResults = signal<IFurpaProductSearchItemApiDto[]>([]);
  protected hideDelistedProducts = false;
  protected readonly selectedWarehouse = signal<IFurpaWarehouseSearchItemApiDto | null>(null);
  protected readonly warehouseLoading = signal(false);
  protected readonly stockLoading = signal(false);
  protected readonly orderLoading = signal(false);
  protected readonly warehouseError = signal('');
  protected readonly stockError = signal('');
  protected readonly orderError = signal('');
  protected readonly submitError = signal('');
  protected readonly safeCreateFailure = signal<SafeCreateFailure | null>(null);
  protected readonly submitting = signal(false);
  protected readonly availableOrders = signal<IFurpaWarehouseOrderDetailApiDto[]>([]);
  protected readonly selectedOrderKeys = signal<string[]>([]);
  private warehouseRequestId = 0;
  private stockRequestId = 0;
  private orderRequestId = 0;

  protected readonly controls = {
    muhatapDepoNo: new FormControl<number | null>(null, { validators: [Validators.required] }),
    muhatapAdSoyad: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(25)]
    }),
    transitWarehouseNo: new FormControl<number | null>(60, {
      validators: [Validators.required, Validators.min(1)]
    }),
    movementDate: new FormControl(this.today, {
      nonNullable: true,
      validators: [Validators.required]
    }),
    documentDate: new FormControl(this.today, {
      nonNullable: true,
      validators: [Validators.required]
    }),
    adminWarehouseNo: new FormControl<number | null>(null),
    documentNo: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
    kalemler: new FormArray<KalemFormGroup>([])
  };
  protected readonly form = new FormGroup(this.controls);

  constructor() {
    super();
    this.loadGreenGrocerCapabilities();
    effect(() => {
      const hasWarehouse = !!this.selectedWarehouse();
      if (hasWarehouse) {
        this.stockQuery.enable({ emitEvent: false });
      } else {
        this.stockQuery.disable({ emitEvent: false });
      }
    });

    this.setupBrowserDraft<DepolarArasiNakliyeSevkDraftPayload>({
      user: this.authService.currentUser(),
      moduleCode: 'shipment',
      operationCode: 'inter-warehouse-transport-shipment.create',
      changes$: this.form.valueChanges,
      capture: () => ({
        form: this.form.getRawValue(),
        selectedWarehouse: this.selectedWarehouse()
      }),
      restore: (payload) => this.restoreBrowserDraft(payload),
      reset: () => this.resetBrowserDraftForm(),
      isMeaningful: (payload) => this.isBrowserDraftMeaningful(payload),
      title: (payload) => payload.selectedWarehouse
        ? this.getWarehouseLabel(payload.selectedWarehouse)
        : 'Yeni depolar arasi sevk',
      lineCount: (payload) => payload.form.kalemler.length,
      warehouseNo: () => this.resolveRequestWarehouseNo()
    });
  }

  protected get kalemler(): FormArray<KalemFormGroup> {
    return this.controls.kalemler;
  }

  protected searchWarehouse(): void {
    const query = this.warehouseQuery.value.trim();

    if (this.warehouseLoading()) {
      return;
    }

    this.warehouseError.set('');
    this.warehouseResults.set([]);

    if (query.length < 2) {
      this.warehouseError.set('Depo aramak icin en az 2 karakter gir.');
      return;
    }

    const requestId = ++this.warehouseRequestId;
    this.warehouseLoading.set(true);

    this.aramaService
      .searchWarehouse(query)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => requestId === this.warehouseRequestId && this.warehouseLoading.set(false))
      )
      .subscribe({
        next: (results: IFurpaWarehouseSearchItemApiDto[]) => {
          if (requestId !== this.warehouseRequestId) {
            return;
          }

          const normalizedResults = this.normalizeWarehouses(results ?? []);
          this.warehouseResults.set(normalizedResults);

          if (normalizedResults.length === 0) {
            this.warehouseError.set('Aramana uygun depo bulunamadi.');
          }
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.warehouseRequestId) {
            return;
          }

          this.warehouseError.set(this.resolveErrorMessage(error, 'Depo aramasi yapilamadi.'));
        }
      });
  }

  protected selectWarehouse(warehouse: IFurpaWarehouseSearchItemApiDto): void {
    const previousWarehouseNo = this.selectedWarehouse()?.warehouseNo ?? null;
    const warehouseChanged = previousWarehouseNo !== null && previousWarehouseNo !== warehouse.warehouseNo;

    this.selectedWarehouse.set(warehouse);
    this.controls.muhatapDepoNo.setValue(warehouse.warehouseNo);
    this.controls.muhatapDepoNo.markAsDirty();
    this.controls.muhatapDepoNo.markAsTouched();
    this.controls.muhatapAdSoyad.setValue(trimToMaxLength(this.resolveWarehouseContact(warehouse), 25));
    this.controls.muhatapAdSoyad.markAsDirty();

    this.warehouseQuery.setValue(this.getWarehouseLabel(warehouse));
    this.warehouseResults.set([]);
    this.warehouseError.set('');
    this.stockQuery.setValue('');
    this.stockResults.set([]);
    this.stockError.set('');
    this.availableOrders.set([]);
    this.selectedOrderKeys.set([]);
    this.orderError.set('');

    if (warehouseChanged) {
      this.kalemler.clear();
    }
  }

  protected clearWarehouse(): void {
    this.selectedWarehouse.set(null);
    this.controls.muhatapDepoNo.reset(null);
    this.controls.muhatapAdSoyad.setValue('');
    this.warehouseQuery.setValue('');
    this.warehouseResults.set([]);
    this.warehouseError.set('');
    this.stockQuery.setValue('');
    this.stockResults.set([]);
    this.stockError.set('');
    this.availableOrders.set([]);
    this.selectedOrderKeys.set([]);
    this.orderError.set('');
    this.kalemler.clear();
  }

  protected loadOrdersFromWarehouse(): void {
    if (this.orderLoading()) {
      return;
    }

    const selectedWarehouse = this.selectedWarehouse();
    if (!selectedWarehouse) {
      this.orderError.set('Siparis getirmek icin once muhatap depo secmelisin.');
      return;
    }

    const currentWarehouseNo = this.resolveRequestWarehouseNo();
    if (currentWarehouseNo === null || currentWarehouseNo === undefined) {
      this.orderError.set('Aktif depo bilgisi bulunamadi.');
      return;
    }

    const requestId = ++this.orderRequestId;
    this.orderLoading.set(true);
    this.orderError.set('');
    this.availableOrders.set([]);
    this.selectedOrderKeys.set([]);

    this.taslakService
      .getAlinanDepoSiparisleri(selectedWarehouse.warehouseNo, currentWarehouseNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => requestId === this.orderRequestId && this.orderLoading.set(false))
      )
      .subscribe({
        next: (orders: IFurpaWarehouseOrderDetailApiDto[]) => {
          if (requestId !== this.orderRequestId) {
            return;
          }

          const normalizedOrders = this.normalizeOrders(orders ?? []);
          this.availableOrders.set(normalizedOrders);

          if (normalizedOrders.length === 0) {
            this.orderError.set('Secilen depo icin sevk edilecek acik siparis kalemi bulunamadi.');
          }
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.orderRequestId) {
            return;
          }

          this.orderError.set(this.resolveErrorMessage(error, 'Siparisler yuklenirken hata olustu.'));
        }
      });
  }

  protected toggleOrderSelection(order: IFurpaWarehouseOrderDetailApiDto, checked: boolean): void {
    const key = this.getOrderKey(order);
    const currentSelection = this.selectedOrderKeys();

    if (checked) {
      if (!currentSelection.includes(key)) {
        this.selectedOrderKeys.set([...currentSelection, key]);
      }
      return;
    }

    this.selectedOrderKeys.set(currentSelection.filter((item) => item !== key));
  }

  protected isOrderSelected(order: IFurpaWarehouseOrderDetailApiDto): boolean {
    return this.selectedOrderKeys().includes(this.getOrderKey(order));
  }

  protected selectedOrderCount(): number {
    return this.selectedOrderKeys().length;
  }

  protected addSelectedOrdersToKalemler(): void {
    const selectedOrders = this.getSelectedOrders();

    if (selectedOrders.length === 0) {
      this.orderError.set('Kalemlere eklemek icin en az bir siparis secmelisin.');
      return;
    }

    let addedKalemCount = 0;

    for (const order of selectedOrders) {
      const siparisReferansi = this.getOrderReference(order);

      for (const kalem of order.items ?? []) {
        if (this.addOrMergeKalemFromSiparis(kalem, siparisReferansi || 'Siparis')) {
          addedKalemCount += 1;
        }
      }
    }

    if (addedKalemCount === 0) {
      this.orderError.set('Secilen siparislerde sevk edilecek acik/kalan kalem bulunamadi.');
      return;
    }

    this.orderError.set('');
    this.stockError.set('');
  }

  protected removeSelectedOrdersFromKalemler(): void {
    const selectedOrders = this.getSelectedOrders();

    if (selectedOrders.length === 0) {
      this.orderError.set('Kalemlerden kaldirmak icin en az bir siparis secmelisin.');
      return;
    }

    const selectedReferences = new Set(
      selectedOrders.map((order) => this.getOrderReference(order).toLocaleUpperCase('tr-TR')).filter(Boolean)
    );
    const selectedSiparisGuids = new Set(
      selectedOrders
        .flatMap((order) => order.items ?? [])
        .map((kalem) => kalem.lineGuid?.trim().toLocaleUpperCase('tr-TR') ?? '')
        .filter(Boolean)
    );

    let removedKalemCount = 0;

    for (let index = this.kalemler.length - 1; index >= 0; index -= 1) {
      const control = this.kalemler.at(index);
      const siparisGuid = control.controls.siparisGuid.value.trim().toLocaleUpperCase('tr-TR');
      const siparisReferansi = control.controls.siparisReferansi.value.trim().toLocaleUpperCase('tr-TR');

      if (
        selectedSiparisGuids.has(siparisGuid) ||
        (siparisReferansi && selectedReferences.has(siparisReferansi))
      ) {
        this.kalemler.removeAt(index);
        removedKalemCount += 1;
      }
    }

    if (removedKalemCount === 0) {
      this.orderError.set('Secilen siparislere ait ekli kalem bulunamadi.');
      return;
    }

    this.orderError.set('');
    this.stockError.set('');
  }

  protected getOrderDisplay(order: IFurpaWarehouseOrderDetailApiDto): string {
    const seri = order.header.documentSerie?.trim() || '-';
    const sira = order.header.documentOrderNo ?? '-';
    return `${seri}/${sira}`;
  }

  protected getOpenOrderItemCount(order: IFurpaWarehouseOrderDetailApiDto): number {
    return (order.items ?? []).filter((item) => this.canUseOrderLineForDispatch(item)).length;
  }

  protected searchStock(): void {
    const query = this.stockQuery.value.trim();

    if (this.stockLoading()) {
      return;
    }

    this.stockError.set('');
    this.stockResults.set([]);

    if (!this.selectedWarehouse()) {
      this.stockError.set('Once muhatap depo secmelisin.');
      return;
    }

    if (query.length < 2) {
      this.stockError.set('Stok aramak icin en az 2 karakter gir.');
      return;
    }

    const requestId = ++this.stockRequestId;
    this.stockLoading.set(true);

    this.aramaService
      .searchStock(query, 20, this.resolveIncludeDelisted())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => requestId === this.stockRequestId && this.stockLoading.set(false))
      )
      .subscribe({
        next: (results: IFurpaProductSearchItemApiDto[]) => {
          if (requestId !== this.stockRequestId) {
            return;
          }

          const normalizedResults = this.normalizeStocks(results ?? []);
          this.stockResults.set(normalizedResults);

          if (normalizedResults.length === 0) {
            this.stockError.set('Aramana uygun stok bulunamadi.');
          }
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.stockRequestId) {
            return;
          }

          this.stockError.set(this.resolveErrorMessage(error, 'Stok aramasi yapilamadi.'));
        }
      });
  }

  protected addKalem(stock: IFurpaProductSearchItemApiDto): void {
    const normalizedStockCode = stock.stockCode.trim().toLocaleUpperCase('tr-TR');
    const existingControl = this.kalemler.controls.find(
      (control) =>
        control.controls.stokKodu.value.trim().toLocaleUpperCase('tr-TR') === normalizedStockCode &&
        !control.controls.siparisGuid.value.trim()
    );

    if (existingControl) {
      const step = stock.unitMultiplier ?? existingControl.controls.birimKatsayisi.value ?? 1;
      const current = Number(existingControl.controls.miktar.value ?? 0);
      existingControl.controls.miktar.setValue(current + step);
      existingControl.controls.miktar.markAsDirty();
      this.stockQuery.setValue('');
      this.stockResults.set([]);
      this.stockError.set('');
      return;
    }

    this.kalemler.push(this.createKalemFormGroup(stock));
    this.stockQuery.setValue('');
    this.stockResults.set([]);
    this.stockError.set('');
  }

  protected removeKalem(index: number): void {
    this.kalemler.removeAt(index);
  }

  protected submit(): void {
    if (this.submitting() || this.safeCreateFailure()?.blocksSubmit) {
      return;
    }

    this.submitError.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
    }

    if (!this.selectedWarehouse()) {
      this.warehouseError.set('Muhatap depo secilmelidir.');
    }

    if (this.kalemler.length === 0) {
      this.stockError.set('Sevk icin en az bir kalem eklemelisin.');
    }

    if (this.form.invalid || !this.selectedWarehouse() || this.kalemler.length === 0) {
      return;
    }

    let request: IFurpaCreateWarehouseShippingRequestApiDto;
    try {
      request = this.buildRequest();
    } catch (error: unknown) {
      this.submitError.set(
        error instanceof Error ? error.message : 'Sevk guvenli bekleyen islemler alanina kaydedilemedi.'
      );
      return;
    }

    this.submitting.set(true);

    this.sevkIslemleriService
      .createDepolarArasiNakliyeSevkFisi(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false))
      )
      .subscribe({
        next: () => {
          this.safeCreateRetry.reset();
          this.completeBrowserDraft();
          this.close({ created: true });
        },
        error: (error: HttpErrorResponse) => {
          const failure = this.applySafeCreateFailure(
            error,
            'Depolar arasi nakliye sevk fisi kaydedilirken hata olustu.'
          );

          this.safeCreateRetry.recordFailure(failure, error.status);
        }
      });
  }

  protected startNewCreateAttempt(): void {
    this.safeCreateRetry.startNewAttempt();
    this.safeCreateFailure.set(null);
    this.submitError.set('');
    this.submit();
  }

  private applySafeCreateFailure(error: HttpErrorResponse, fallbackMessage: string): SafeCreateFailure {
    const failure = classifySafeCreateFailure(error, fallbackMessage);
    this.safeCreateFailure.set(failure);
    this.submitError.set(failure.message);
    return failure;
  }

  protected kalemCount(): number {
    return this.kalemler.length;
  }

  protected toplamMiktar(): number {
    return this.kalemler.controls.reduce(
      (total, control) => total + Number(control.controls.miktar.value ?? 0),
      0
    );
  }

  protected getWarehouseLabel(warehouse: IFurpaWarehouseSearchItemApiDto): string {
    return `${warehouse.warehouseNo} - ${this.getWarehouseName(warehouse)}`;
  }

  protected getWarehouseName(warehouse: IFurpaWarehouseSearchItemApiDto): string {
    return warehouse.warehouseName?.trim() || 'Depo';
  }

  protected readonly trackByWarehouse = (_index: number, warehouse: IFurpaWarehouseSearchItemApiDto): string =>
    `${warehouse.warehouseNo}-${warehouse.warehouseName?.trim() || _index}`;

  protected readonly trackByStock = (_index: number, stock: IFurpaProductSearchItemApiDto): string =>
    stock.stockCode?.trim() || stock.barcode?.trim() || `${_index}`;

  protected readonly trackByKalem = (index: number, control: KalemFormGroup): string =>
    `${control.controls.stokKodu.value.trim()}_${control.controls.siparisGuid.value.trim() || index}`;

  protected readonly trackByOrder = (_index: number, order: IFurpaWarehouseOrderDetailApiDto): string =>
    this.getOrderKey(order);

  private createKalemFormGroup(stock: IFurpaProductSearchItemApiDto): KalemFormGroup {
    return this.createKalemFormGroupFromValue({
      taslakGuid: '',
      siparisGuid: '',
      siparisReferansi: '',
      stokKodu: stock.stockCode?.trim() ?? '',
      stokIsmi: stock.stockName?.trim() ?? '',
      barkodu: stock.barcode?.trim() ?? '',
      birim: stock.unitName?.trim() ?? '',
      birimKatsayisi: stock.unitMultiplier ?? null,
      siparisMiktari: null,
      miktar: 1,
      aciklama: '',
      skt: '',
      modelKodu: ''
    });
  }

  protected allowsOrderOverDelivery(
    value: Pick<KalemFormValue, 'greenGrocerCase' | 'greenGrocerRequest' | 'modelKodu'>
  ): boolean {
    if (value.greenGrocerCase || value.greenGrocerRequest) {
      return true;
    }

    const sourceWarehouseNo = this.resolveRequestWarehouseNo();
    const modelCode = value.modelKodu?.trim() ?? '';
    return this.greenGrocerWorkflowEnabled &&
      sourceWarehouseNo === this.greenGrocerSourceWarehouseNo &&
      this.greenGrocerModelCodes.has(modelCode);
  }

  private loadGreenGrocerCapabilities(): void {
    this.greenGrocerService
      .getProductCaseCapabilities()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (capabilities: GreenGrocerProductCaseCapabilitiesDto) => {
          const workflow = resolveEffectiveGreenGrocerWorkflow(capabilities);
          this.greenGrocerWorkflowEnabled =
            workflow.caseRequestReferenceMode || workflow.quantityConversionEnabled;

          if (Number.isFinite(capabilities.sourceWarehouseNo) && capabilities.sourceWarehouseNo > 0) {
            this.greenGrocerSourceWarehouseNo = capabilities.sourceWarehouseNo;
          }

          this.greenGrocerModelCodes = new Set(
            (capabilities.modelCodes ?? ['10', '11', '12', '23'])
              .map((code) => code.trim())
              .filter((code) => code.length > 0)
          );
          this.refreshOrderQuantityValidators();
        },
        error: () => {
          // Capability karari alinamiyorsa normal siparis limiti korunur.
          this.greenGrocerWorkflowEnabled = false;
          this.refreshOrderQuantityValidators();
        }
      });
  }

  private refreshOrderQuantityValidators(): void {
    for (const control of this.kalemler.controls) {
      const validators = [Validators.required, Validators.min(0.01)];
      const remainingQuantity = Number(control.controls.siparisMiktari.value ?? 0);
      if (!this.allowsOrderOverDelivery(control.getRawValue()) && remainingQuantity > 0) {
        validators.push(Validators.max(remainingQuantity));
      }

      control.controls.miktar.setValidators(validators);
      control.controls.miktar.updateValueAndValidity({ emitEvent: false });
    }
  }

  protected isOrderOverDeliveryWarning(control: KalemFormGroup): boolean {
    if (control.controls.greenGrocerCase.value || control.controls.greenGrocerRequest.value) {
      return false;
    }

    const remaining = Number(control.controls.siparisMiktari.value ?? 0);
    const quantity = Number(control.controls.miktar.value ?? 0);
    return remaining > 0 &&
      Number.isFinite(quantity) &&
      quantity > remaining &&
      this.allowsOrderOverDelivery(control.getRawValue());
  }

  private createKalemFormGroupFromValue(value: KalemFormValue): KalemFormGroup {
    const allowsOverDelivery = this.allowsOrderOverDelivery(value);
    const quantityValidators = [Validators.required, Validators.min(0.01)];
    if (!allowsOverDelivery && Number(value.siparisMiktari ?? 0) > 0) {
      quantityValidators.push(Validators.max(Number(value.siparisMiktari)));
    }

    return new FormGroup({
      taslakGuid: new FormControl(value.taslakGuid, { nonNullable: true }),
      siparisGuid: new FormControl(value.siparisGuid, { nonNullable: true }),
      siparisReferansi: new FormControl(value.siparisReferansi, { nonNullable: true }),
      stokKodu: new FormControl(value.stokKodu, {
        nonNullable: true,
        validators: [Validators.required]
      }),
      stokIsmi: new FormControl(value.stokIsmi, { nonNullable: true }),
      barkodu: new FormControl(value.barkodu, { nonNullable: true }),
      birim: new FormControl(value.birim, { nonNullable: true }),
      birimKatsayisi: new FormControl(value.birimKatsayisi),
      siparisMiktari: new FormControl<number | null>(value.siparisMiktari),
      miktar: new FormControl<number | null>(value.miktar, { validators: quantityValidators }),
      aciklama: new FormControl(value.aciklama, { nonNullable: true, validators: [Validators.maxLength(50)] }),
      skt: new FormControl(value.skt, { nonNullable: true }),
      modelKodu: new FormControl(value.modelKodu, { nonNullable: true, validators: [Validators.maxLength(25)] }),
      greenGrocerCase: new FormControl<WarehouseOrderLineGreenGrocerCaseDto | null>(value.greenGrocerCase ?? null),
      greenGrocerRequest: new FormControl<WarehouseOrderLineGreenGrocerRequestDto | null>(value.greenGrocerRequest ?? null),
      greenGrocerActualCaseCount: new FormControl<number | null>(value.greenGrocerActualCaseCount ?? null, {
        validators: [Validators.min(0.01)]
      }),
      greenGrocerOverDeliveryConfirmed: new FormControl<boolean>(!!value.greenGrocerOverDeliveryConfirmed, {
        nonNullable: true
      })
    });
  }

  private restoreBrowserDraft(payload: DepolarArasiNakliyeSevkDraftPayload): void {
    if (!payload?.form || !Array.isArray(payload.form.kalemler)) {
      throw new Error('Gecersiz depolar arasi sevk taslagi.');
    }

    const { kalemler, ...header } = payload.form;
    this.kalemler.clear({ emitEvent: false });
    this.form.patchValue(header, { emitEvent: false });
    kalemler.forEach((kalem) => this.kalemler.push(this.createKalemFormGroupFromValue(kalem), { emitEvent: false }));
    this.selectedWarehouse.set(payload.selectedWarehouse);
    this.warehouseQuery.setValue(
      payload.selectedWarehouse ? this.getWarehouseLabel(payload.selectedWarehouse) : '',
      { emitEvent: false }
    );
    this.warehouseResults.set([]);
    this.stockResults.set([]);
    this.availableOrders.set([]);
    this.selectedOrderKeys.set([]);
    this.warehouseError.set('');
    this.stockError.set('');
    this.orderError.set('');
  }

  private resetBrowserDraftForm(): void {
    this.kalemler.clear({ emitEvent: false });
    this.form.reset({
      muhatapDepoNo: null,
      muhatapAdSoyad: '',
      transitWarehouseNo: 60,
      movementDate: this.today,
      documentDate: this.today,
      adminWarehouseNo: null,
      documentNo: '',
      description: ''
    }, { emitEvent: false });
    this.selectedWarehouse.set(null);
    this.warehouseQuery.setValue('', { emitEvent: false });
    this.stockQuery.setValue('', { emitEvent: false });
    this.warehouseResults.set([]);
    this.stockResults.set([]);
    this.availableOrders.set([]);
    this.selectedOrderKeys.set([]);
    this.warehouseError.set('');
    this.stockError.set('');
    this.orderError.set('');
    this.submitError.set('');
  }

  private isBrowserDraftMeaningful(payload: DepolarArasiNakliyeSevkDraftPayload): boolean {
    const form = payload.form;
    return !!payload.selectedWarehouse
      || form.kalemler.length > 0
      || !!form.documentNo.trim()
      || !!form.description.trim()
      || !!form.muhatapAdSoyad.trim();
  }

  private addOrMergeKalemFromSiparis(kalem: IFurpaWarehouseOrderItemApiDto, siparisReferansi: string): boolean {
    if (!this.canUseOrderLineForDispatch(kalem)) {
      return false;
    }

    const stokKodu = kalem.stockCode?.trim() ?? '';
    if (!stokKodu) {
      return false;
    }

    const siparisGuid = kalem.lineGuid?.trim() ?? '';
    const normalizedStockCode = stokKodu.toLocaleUpperCase('tr-TR');
    const normalizedSiparisGuid = siparisGuid.toLocaleUpperCase('tr-TR');

    const existingControl = this.kalemler.controls.find((control) => {
      const controlStockCode = control.controls.stokKodu.value.trim().toLocaleUpperCase('tr-TR');
      const controlSiparisGuid = control.controls.siparisGuid.value.trim().toLocaleUpperCase('tr-TR');
      return controlStockCode === normalizedStockCode && controlSiparisGuid === normalizedSiparisGuid;
    });

    const incomingQuantity = this.getOrderLineRemainingQuantity(kalem);
    const greenGrocerCase = kalem.greenGrocerCase ?? null;
    const greenGrocerRequest = kalem.greenGrocerRequest ?? null;
    const isGreenGrocer = !!greenGrocerCase || !!greenGrocerRequest;
    const allowsOverDelivery = this.allowsOrderOverDelivery({
      greenGrocerCase,
      greenGrocerRequest,
      modelKodu: kalem.modelCode?.trim() ?? ''
    });

    if (existingControl) {
      const currentSevk = Number(existingControl.controls.miktar.value ?? 0);
      existingControl.controls.siparisMiktari.setValue(incomingQuantity);
      existingControl.controls.greenGrocerCase.setValue(greenGrocerCase);
      existingControl.controls.greenGrocerRequest.setValue(greenGrocerRequest);
      const validators = [Validators.required, Validators.min(0.01)];
      if (!allowsOverDelivery) {
        validators.push(Validators.max(incomingQuantity));
      }
      existingControl.controls.miktar.setValidators(validators);

      if (!isGreenGrocer &&
          (!Number.isFinite(currentSevk) || currentSevk <= 0 || (!allowsOverDelivery && currentSevk > incomingQuantity))) {
        existingControl.controls.miktar.setValue(incomingQuantity);
      }

      existingControl.controls.siparisMiktari.markAsDirty();
      existingControl.controls.miktar.markAsDirty();
      existingControl.controls.miktar.updateValueAndValidity();
      return true;
    }

    this.kalemler.push(
      this.createKalemFormGroupFromValue({
        taslakGuid: '',
        siparisGuid,
        siparisReferansi,
        stokKodu,
        stokIsmi: kalem.stockName?.trim() ?? '',
        barkodu: kalem.barcode?.trim() ?? '',
        birim: kalem.unitName?.trim() ?? '',
        birimKatsayisi: kalem.unitPointer ?? 1,
        siparisMiktari: incomingQuantity,
        miktar: isGreenGrocer ? 0 : incomingQuantity,
        aciklama: trimToMaxLength(kalem.description, 50),
        skt: '',
        modelKodu: kalem.modelCode?.trim() ?? '',
        greenGrocerCase,
        greenGrocerRequest,
        greenGrocerActualCaseCount: null,
        greenGrocerOverDeliveryConfirmed: false
      })
    );

    return true;
  }

  protected getGreenGrocerShipmentMetrics(control: KalemFormGroup): {
    inputQuantity: number;
    inputModeLabel: string;
    microUnit: string;
    expected: number;
    previousShipped: number;
    currentShipped: number;
    totalShipped: number;
    remaining: number;
    completionPercent: number;
    averageKgPerCase: number | null;
    priorAverageKgPerCase: number | null;
    knownShippedCases: number | null;
    expectedCaseCount: number;
    caseCountExceeded: boolean;
    severity: 'normal' | 'warning' | 'critical';
    warningLimit: number;
    criticalLimit: number;
    requiresApproval: boolean;
  } | null {
    const snapshot = control.controls.greenGrocerCase.value;
    if (!snapshot) {
      return null;
    }

    const expected = Number(snapshot.estimatedQuantity ?? 0);
    const previousShipped = Number(snapshot.actualShippedQuantity ?? 0);
    const currentShipped = Math.max(0, Number(control.controls.miktar.value ?? 0) || 0);
    const totalShipped = this.roundMetric(previousShipped + currentShipped);
    const remaining = Math.max(0, this.roundMetric(expected - totalShipped));
    const completionPercent = expected > 0 ? Math.round((totalShipped / expected) * 1000) / 10 : 0;
    const tolerancePercent = Number(snapshot.overDeliveryTolerancePercent ?? 20);
    const severeMultiplier = Number(snapshot.severeOverDeliveryMultiplier ?? 1.5);
    const warningLimit = this.roundMetric(expected * (1 + tolerancePercent / 100));
    const criticalLimit = this.roundMetric(expected * severeMultiplier);

    let severity: 'normal' | 'warning' | 'critical' = 'normal';
    if (expected > 0 && totalShipped >= criticalLimit) {
      severity = 'critical';
    } else if (expected > 0 && totalShipped > warningLimit) {
      severity = 'warning';
    }

    const prevCases = snapshot.actualShippedCaseCount;
    const enteredCases = control.controls.greenGrocerActualCaseCount.value;
    const calculatedCurrentCases =
      typeof enteredCases === 'number' && enteredCases > 0
        ? enteredCases
        : snapshot.averageKgPerCase && snapshot.averageKgPerCase > 0 && currentShipped > 0
          ? currentShipped / snapshot.averageKgPerCase
          : null;
    const hasKnownCases =
      (typeof prevCases === 'number' && prevCases > 0) ||
      (typeof calculatedCurrentCases === 'number' && calculatedCurrentCases > 0);
    const knownShippedCases = hasKnownCases
      ? this.roundMetric((prevCases ?? 0) + (calculatedCurrentCases ?? 0))
      : null;
    const expectedCaseCount = Number(snapshot.inputQuantity ?? 0);
    const caseCountExceeded =
      expectedCaseCount > 0 && knownShippedCases !== null && knownShippedCases > expectedCaseCount;

    if (severity !== 'critical' && (totalShipped > expected || caseCountExceeded || snapshot.requiresManualApproval)) {
      severity = 'warning';
    }

    return {
      inputQuantity: Number(snapshot.inputQuantity ?? 0),
      inputModeLabel: this.getGreenGrocerInputModeLabel(snapshot.inputMode),
      microUnit: snapshot.microUnit || control.controls.birim.value || 'KG',
      expected,
      previousShipped,
      currentShipped,
      totalShipped,
      remaining,
      completionPercent,
      averageKgPerCase: snapshot.averageKgPerCase ?? null,
      priorAverageKgPerCase: snapshot.priorAverageKgPerCase ?? null,
      knownShippedCases,
      expectedCaseCount,
      caseCountExceeded,
      severity,
      warningLimit,
      criticalLimit,
      requiresApproval: severity === 'warning' || !!snapshot.requiresManualApproval
    };
  }

  private getGreenGrocerInputModeLabel(mode: string | null | undefined): string {
    switch (mode) {
      case 'Case':
        return 'kasa';
      case 'Pack':
        return 'koli';
      case 'Piece':
        return 'adet';
      case 'KgDirect':
        return 'kg';
      case 'Sarf':
        return 'sarf';
      default:
        return 'kasa';
    }
  }

  private roundMetric(value: number): number {
    return Math.round(value * 1000) / 1000;
  }

  private canUseOrderLineForDispatch(kalem: IFurpaWarehouseOrderItemApiDto): boolean {
    return !kalem.isClosed && this.getOrderLineRemainingQuantity(kalem) > 0;
  }

  private getOrderLineRemainingQuantity(kalem: IFurpaWarehouseOrderItemApiDto): number {
    const remainingQuantity = Number(kalem.remainingQuantity ?? 0);
    return Number.isFinite(remainingQuantity) ? remainingQuantity : 0;
  }

  private buildRequest(): IFurpaCreateWarehouseShippingRequestApiDto {
    const rawValue = this.form.getRawValue();
    const sourceWarehouseNo = this.resolveRequestWarehouseNo();

    return this.safeCreateRetry.withClientRequestId({
      sourceWarehouseNo,
      targetWarehouseNo: rawValue.muhatapDepoNo ?? 0,
      transitWarehouseNo: rawValue.transitWarehouseNo ?? 60,
      movementDate: rawValue.movementDate,
      documentDate: rawValue.documentDate,
      documentNo: trimToMaxLength(rawValue.documentNo, 25),
      description: trimToMaxLength(rawValue.description, 50),
      lines: rawValue.kalemler.map((kalem) => this.mapKalem(kalem, sourceWarehouseNo))
    });
  }

  private mapKalem(kalem: KalemFormValue, sourceWarehouseNo: number | undefined) {
    const orderGuid = this.normalizeOptionalText(kalem.siparisGuid);
    const isCaseRequestReference = !!kalem.greenGrocerRequest;
    const isGreenGrocer = !!kalem.greenGrocerCase || isCaseRequestReference;
    const isKgLine = kalem.birim.trim().toLocaleUpperCase('tr-TR') === 'KG';
    const canLinkGreenGrocerOrder =
      !isCaseRequestReference &&
      !!kalem.greenGrocerCase &&
      (!isKgLine || kalem.greenGrocerCase.allowOrderLinking === true);
    const warehouseOrderLineGuid =
      !isGreenGrocer || canLinkGreenGrocerOrder ? orderGuid : null;
    const greenGrocerReferenceOrderLineGuid =
      isGreenGrocer && orderGuid ? orderGuid : null;
    const enteredActualCaseCount =
      typeof kalem.greenGrocerActualCaseCount === 'number' && kalem.greenGrocerActualCaseCount > 0
        ? this.roundMetric(kalem.greenGrocerActualCaseCount)
        : null;
    const averageKgPerCase = Number(kalem.greenGrocerCase?.averageKgPerCase ?? 0);
    const calculatedActualCaseCount =
      enteredActualCaseCount ??
      (averageKgPerCase > 0 && Number(kalem.miktar ?? 0) > 0
        ? this.roundMetric(Number(kalem.miktar ?? 0) / averageKgPerCase)
        : null);

    return {
      ...(warehouseOrderLineGuid ? { warehouseOrderLineGuid } : {}),
      ...(greenGrocerReferenceOrderLineGuid ? { greenGrocerReferenceOrderLineGuid } : {}),
      ...(calculatedActualCaseCount !== null ? { greenGrocerActualCaseCount: calculatedActualCaseCount } : {}),
      stockCode: kalem.stokKodu.trim(),
      quantity: Number(kalem.miktar ?? 0),
      unitPrice: 0,
      unitPointer: 1,
      description: trimToMaxLength(kalem.aciklama, 50),
      partyCode: '',
      lotNo: 0,
      projectCode: ''
    };
  }

  private getSelectedOrders(): IFurpaWarehouseOrderDetailApiDto[] {
    return this.availableOrders().filter((order) =>
      this.selectedOrderKeys().includes(this.getOrderKey(order))
    );
  }

  private getOrderKey(order: IFurpaWarehouseOrderDetailApiDto): string {
    return `${order.header.documentSerie ?? ''}__${order.header.documentOrderNo ?? ''}`.trim();
  }

  private getOrderReference(order: IFurpaWarehouseOrderDetailApiDto): string {
    return `${order.header.documentSerie ?? ''}/${order.header.documentOrderNo ?? ''}`.replace(/^\/+|\/+$/g, '');
  }

  private normalizeOrders(orders: IFurpaWarehouseOrderDetailApiDto[]): IFurpaWarehouseOrderDetailApiDto[] {
    const uniqueOrders = new Map<string, IFurpaWarehouseOrderDetailApiDto>();

    for (const order of orders) {
      const openItems = (order.items ?? []).filter((item) => this.canUseOrderLineForDispatch(item));
      if (openItems.length === 0) {
        continue;
      }

      const key = this.getOrderKey(order);
      if (!key || uniqueOrders.has(key)) {
        continue;
      }

      uniqueOrders.set(key, {
        ...order,
        items: openItems
      });
    }

    return Array.from(uniqueOrders.values()).sort((left, right) => {
      const leftDate = new Date(left.header.documentDate ?? '').getTime();
      const rightDate = new Date(right.header.documentDate ?? '').getTime();

      if (Number.isNaN(leftDate) || Number.isNaN(rightDate)) {
        return this.getOrderDisplay(left).localeCompare(this.getOrderDisplay(right), 'tr');
      }

      return rightDate - leftDate;
    });
  }

  private normalizeWarehouses(results: IFurpaWarehouseSearchItemApiDto[]): IFurpaWarehouseSearchItemApiDto[] {
    const uniqueWarehouses = new Map<number, IFurpaWarehouseSearchItemApiDto>();

    for (const warehouse of results) {
      if (!Number.isFinite(warehouse.warehouseNo) || uniqueWarehouses.has(warehouse.warehouseNo)) {
        continue;
      }

      uniqueWarehouses.set(warehouse.warehouseNo, warehouse);
    }

    return Array.from(uniqueWarehouses.values()).sort((left, right) => left.warehouseNo - right.warehouseNo);
  }

  private normalizeStocks(results: IFurpaProductSearchItemApiDto[]): IFurpaProductSearchItemApiDto[] {
    const uniqueStocks = new Map<string, IFurpaProductSearchItemApiDto>();

    for (const stock of results) {
      const key = stock.stockCode?.trim().toLocaleUpperCase('tr-TR');

      if (!key || uniqueStocks.has(key)) {
        continue;
      }

      uniqueStocks.set(key, stock);
    }

    return Array.from(uniqueStocks.values()).sort((left, right) =>
      (left.stockName ?? '').localeCompare(right.stockName ?? '', 'tr')
    );
  }

  private resolveWarehouseContact(warehouse: IFurpaWarehouseSearchItemApiDto): string {
    return warehouse.warehouseName?.trim()
      || [warehouse.address, warehouse.district, warehouse.province].filter(Boolean).join(' ').trim()
      || '';
  }

  private normalizeOptionalText(value: string): string | null {
    const normalizedValue = value.trim();
    return normalizedValue ? normalizedValue : null;
  }

  private resolveIncludeDelisted(): boolean | undefined {
    return this.hideDelistedProducts ? false : undefined;
  }

  private resolveRequestWarehouseNo(): number | undefined {
    const adminWarehouseNo = this.isAdminUser()
      ? toPositiveWarehouseNo(this.controls.adminWarehouseNo.value)
      : null;

    return adminWarehouseNo
      ?? getCurrentWarehouseNo(this.authService.currentUser())
      ?? undefined;
  }

  private resolveErrorMessage(error: HttpErrorResponse, fallback: string): string {
    return resolveHttpErrorMessage(error, fallback);
  }
}
