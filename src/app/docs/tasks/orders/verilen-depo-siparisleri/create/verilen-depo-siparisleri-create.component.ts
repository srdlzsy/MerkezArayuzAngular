import { duplicateOrderLineMessage, orderSearchKey, orderStockKey } from './warehouse-order-lines';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChildren } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import type {
  GreenGrocerOrderLineSnapshotHttpRequest,
  GreenGrocerProductCaseCapabilitiesDto,
  GreenGrocerProductCaseResolutionDto,
  IFurpaSourceWarehouseSearchItemApiDto,
  IFurpaCreateWarehouseOrderRequestApiDto,
  IFurpaCreateWarehouseOrderLineRequestApiDto,
  IFurpaProductSearchItemApiDto,
  SuggestedWarehouseOrderCreateLineDto,
  SuggestedWarehouseSourceProductDto,
} from '@interfaces';
import { finalize } from 'rxjs';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { formatDateOnly } from '../../../../../core/api/furpa-merkez-api.utils';
import { GreenGrocerService } from '../../../../../core/api/module-services/green-grocer.service';
import { resolveEffectiveGreenGrocerWorkflow } from '../../../../../core/api/module-services/green-grocer-capabilities.helpers';
import { SiparisIslemleriService } from '../../../../../core/api/module-services/siparis-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { BrowserCreateDraftBarComponent } from '../../../core/browser-create-draft/browser-create-draft-bar.component';
import { DocsTaskDialogBase } from '../../../core/task-dialog.base';
import {
  SafeCreateFailure,
  SafeCreateRetryDraft,
  classifySafeCreateFailure,
} from '../../../core/safe-create-retry.helpers';
import {
  SafeCreatePendingStore,
  buildSafeCreatePendingScope,
} from '../../../core/safe-create-pending.store';
import { resolveHttpErrorMessage, trimToMaxLength } from '../../../core/api-error.helpers';
import {
  buildAllWarehousesPermissionCode,
  currentUserCanUseAllWarehouses,
  formatCurrentWarehouseLabel,
  getCurrentWarehouseNo,
  toPositiveWarehouseNo,
} from '../../../core/admin-warehouse.helpers';
import { CreateWorkflowBarComponent } from '../../../core/create-form/create-workflow-bar.component';
import {
  CENTRAL_WAREHOUSE_NO,
  buildPackageQuantityMessage,
  getPackageQuantityViolation,
  resolvePackageCount,
} from '../../warehouse-order-package.rules';

const MANUAL_SOURCE_PRODUCT_WAREHOUSE_NOS = new Set([53, 55, 56, 58]);
const STOCK_SEARCH_TAKE = 150;

interface StockSourceBadge {
  label: string;
  tone: 'warehouse' | 'company' | 'mixed' | 'muted';
}

interface KalemFormValue {
  stokKodu: string;
  stokIsmi: string;
  barkodu: string;
  birim: string;
  birimKatsayisi: number | null;
  ikinciBirim: string;
  koliKatsayisi: number | null;
  koliBarkodu: string;
  koliMiktari: number | null;
  siparisMiktari: number | null;
  cozumMiktari: number | null;
  cozumBirim: string;
  cozumMesaj: string;
  cozumDurum: string;
  cozumHata: string;
  greenGrocerCase: GreenGrocerOrderLineSnapshotHttpRequest | null;
  aciklama: string;
  skt: string;
  modelKodu: string;
}

type KalemFormGroup = FormGroup<{
  stokKodu: FormControl<string>;
  stokIsmi: FormControl<string>;
  barkodu: FormControl<string>;
  birim: FormControl<string>;
  birimKatsayisi: FormControl<number | null>;
  ikinciBirim: FormControl<string>;
  koliKatsayisi: FormControl<number | null>;
  koliBarkodu: FormControl<string>;
  koliMiktari: FormControl<number | null>;
  siparisMiktari: FormControl<number | null>;
  cozumMiktari: FormControl<number | null>;
  cozumBirim: FormControl<string>;
  cozumMesaj: FormControl<string>;
  cozumDurum: FormControl<string>;
  cozumHata: FormControl<string>;
  greenGrocerCase: FormControl<GreenGrocerOrderLineSnapshotHttpRequest | null>;
  aciklama: FormControl<string>;
  skt: FormControl<string>;
  modelKodu: FormControl<string>;
}>;

type KalemDraftValue = ReturnType<KalemFormGroup['getRawValue']>;

interface VerilenDepoSiparisDraftPayload {
  form: {
    muhatapDepoNo: number | null;
    muhatapAdSoyad: string;
    ekleyenAdSoyad: string;
    orderDate: string;
    deliveryDate: string;
    description: string;
    adminWarehouseNo: number | null;
    kalemler: KalemDraftValue[];
  };
  selectedWarehouse: IFurpaSourceWarehouseSearchItemApiDto | null;
}

@Component({
  selector: 'app-verilen-depo-siparisleri-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BrowserCreateDraftBarComponent, CreateWorkflowBarComponent],
  templateUrl: './verilen-depo-siparisleri-create.component.html',
  styleUrl: './verilen-depo-siparisleri-create.component.scss',
})
export class VerilenDepoSiparisleriCreateComponent extends DocsTaskDialogBase {
  private readonly destroyRef = inject(DestroyRef);
  private readonly aramaService = inject(AramaService);
  private readonly greenGrocerService = inject(GreenGrocerService);
  private readonly siparisIslemleriService = inject(SiparisIslemleriService);
  private readonly authService = inject(AuthService);
  private readonly pendingStore = inject(SafeCreatePendingStore);
  private readonly today = formatDateOnly(new Date());
  private readonly safeCreateRetry =
    new SafeCreateRetryDraft<IFurpaCreateWarehouseOrderRequestApiDto>({
      store: this.pendingStore,
      resolveScope: (request) =>
        buildSafeCreatePendingScope(
          this.authService.currentUser(),
          'siparis-islemleri.verilen-depo-siparisleri.create',
          request,
        ),
    });
  private readonly lineResolutionRequestIds = new WeakMap<KalemFormGroup, number>();
  private greenGrocerResolutionDisabled = false;
  private greenGrocerCapabilitiesLoaded = false;
  private greenGrocerFeatureEnabled = true;
  private greenGrocerSourceWarehouseNo = 56;
  private greenGrocerRequireOrderUserManualApproval = false;
  private greenGrocerCaseRequestReferenceMode = false;
  private greenGrocerModelCodes = new Set(['10', '11', '12', '23']);

  protected readonly page: DocsContentPage = DOCS_PAGES['verilen-depo-siparisleri'];
  protected readonly isAdminUser = computed(() =>
    currentUserCanUseAllWarehouses(
      this.authService.currentUser(),
      buildAllWarehousesPermissionCode(this.page.id, this.page.baseRouteOrFile),
    ),
  );
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser()),
  );
  protected readonly warehouseQuery = new FormControl('', { nonNullable: true });
  protected readonly warehouseSelect = new FormControl(
    { value: '', disabled: true },
    { nonNullable: true },
  );
  protected readonly stockQuery = new FormControl(
    { value: '', disabled: true },
    { nonNullable: true },
  );
  protected readonly warehouseResults = signal<IFurpaSourceWarehouseSearchItemApiDto[]>([]);
  protected readonly warehouseOptions = signal<IFurpaSourceWarehouseSearchItemApiDto[]>([]);
  private readonly quantityInputs = viewChildren<ElementRef<HTMLInputElement>>('orderQuantity');
  protected readonly duplicate = signal<{
    control: KalemFormGroup;
    current: number;
    step: number;
    total: number;
    unit: string;
  } | null>(null);
  protected readonly stockResults = signal<IFurpaProductSearchItemApiDto[]>([]);
  protected hideDelistedProducts = false;
  protected readonly selectedWarehouse = signal<IFurpaSourceWarehouseSearchItemApiDto | null>(null);
  protected readonly warehouseLoading = signal(false);
  protected readonly warehouseOptionsLoading = signal(false);
  protected readonly stockLoading = signal(false);
  protected readonly presetProductsLoading = signal(false);
  protected readonly presetProductsAction = signal<'recommended' | 'source' | null>(null);
  protected readonly warehouseError = signal('');
  protected readonly warehouseOptionsError = signal('');
  protected readonly stockError = signal('');
  protected readonly submitError = signal('');
  protected readonly safeCreateFailure = signal<SafeCreateFailure | null>(null);
  protected readonly submitting = signal(false);
  private warehouseRequestId = 0;
  private warehouseOptionsRequestId = 0;
  private stockRequestId = 0;
  private presetProductsRequestId = 0;

  protected readonly controls = {
    muhatapDepoNo: new FormControl<number | null>(null, { validators: [Validators.required] }),
    muhatapAdSoyad: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(25)],
    }),
    ekleyenAdSoyad: new FormControl(this.getCurrentDisplayName(), {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(25)],
    }),
    orderDate: new FormControl(this.today, {
      nonNullable: true,
      validators: [Validators.required],
    }),
    deliveryDate: new FormControl(this.today, {
      nonNullable: true,
      validators: [Validators.required],
    }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
    adminWarehouseNo: new FormControl<number | null>(null),
    kalemler: new FormArray<KalemFormGroup>([]),
  };
  protected readonly form = new FormGroup(this.controls);

  constructor() {
    super();
    this.loadWarehouseOptions();
    this.loadGreenGrocerCapabilities();

    effect(() => {
      const hasWarehouse = !!this.selectedWarehouse();
      if (hasWarehouse) {
        this.stockQuery.enable({ emitEvent: false });
      } else {
        this.stockQuery.disable({ emitEvent: false });
      }
    });

    this.setupBrowserDraft<VerilenDepoSiparisDraftPayload>({
      user: this.authService.currentUser(),
      moduleCode: 'orders',
      operationCode: 'verilen-depo-siparisleri.create',
      changes$: this.form.valueChanges,
      capture: () => ({
        form: this.form.getRawValue(),
        selectedWarehouse: this.selectedWarehouse(),
      }),
      restore: (payload) => this.restoreBrowserDraft(payload),
      reset: () => this.resetBrowserDraftForm(),
      isMeaningful: (payload) =>
        !!payload.selectedWarehouse ||
        payload.form.kalemler.length > 0 ||
        !!payload.form.muhatapAdSoyad.trim() ||
        !!payload.form.description.trim(),
      title: (payload) =>
        payload.selectedWarehouse
          ? this.getWarehouseLabel(payload.selectedWarehouse)
          : 'Yeni depo siparisi',
      lineCount: (payload) => payload.form.kalemler.length,
      warehouseNo: () => this.resolveRequestWarehouseNo(),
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
      .searchSourceWarehouses(query)
      .pipe(
        finalize(() => requestId === this.warehouseRequestId && this.warehouseLoading.set(false)),
      )
      .subscribe({
        next: (results: IFurpaSourceWarehouseSearchItemApiDto[]) => {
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
        },
      });
  }

  protected selectWarehouse(warehouse: IFurpaSourceWarehouseSearchItemApiDto): void {
    this.applyWarehouseSelection(warehouse);
  }

  protected selectWarehouseFromDropdown(): void {
    const selectedValue = this.warehouseSelect.value.trim();

    if (!selectedValue) {
      this.clearWarehouse();
      return;
    }

    const selectedDepotNo = Number(selectedValue);
    const warehouse = this.warehouseOptions().find(
      (item) => item.sourceWarehouseNo === selectedDepotNo,
    );

    if (!warehouse) {
      this.warehouseError.set('Secilen depo listede bulunamadi.');
      return;
    }

    this.applyWarehouseSelection(warehouse);
  }

  protected clearWarehouse(): void {
    this.presetProductsRequestId++;
    this.selectedWarehouse.set(null);
    this.controls.muhatapDepoNo.reset(null);
    this.controls.muhatapAdSoyad.setValue('');
    this.warehouseQuery.setValue('');
    this.warehouseSelect.setValue('', { emitEvent: false });
    this.warehouseResults.set([]);
    this.warehouseError.set('');
    this.stockQuery.setValue('');
    this.stockResults.set([]);
    this.stockError.set('');
    this.presetProductsLoading.set(false);
    this.presetProductsAction.set(null);
    this.kalemler.clear();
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
      .searchStock(
        query,
        STOCK_SEARCH_TAKE,
        this.resolveIncludeDelisted(),
        this.selectedWarehouse()?.sourceWarehouseNo,
        this.resolveRequestWarehouseNo(),
        'order',
      )
      .pipe(finalize(() => requestId === this.stockRequestId && this.stockLoading.set(false)))
      .subscribe({
        next: (results: IFurpaProductSearchItemApiDto[]) => {
          if (requestId !== this.stockRequestId) {
            return;
          }

          const normalizedResults = this.normalizeStocks(results ?? []);
          const visibleResults = this.hideDelistedProducts
            ? normalizedResults.filter((stock) => this.canSelectStock(stock))
            : normalizedResults;
          this.stockResults.set(visibleResults);

          if (visibleResults.length === 0) {
            this.stockError.set('Aramana uygun stok bulunamadi.');
          }
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.stockRequestId) {
            return;
          }

          this.stockError.set(this.resolveErrorMessage(error, 'Stok aramasi yapilamadi.'));
        },
      });
  }

  protected addKalem(stock: IFurpaProductSearchItemApiDto, dialog: HTMLDialogElement): void {
    if (this.duplicate() || this.submitting()) return;
    if (!this.canSelectStock(stock)) {
      this.stockError.set(
        stock.operationDecision?.trim() || 'Secilen stok depo siparisi icin kullanilamaz.',
      );
      return;
    }

    const normalizedStockCode = orderStockKey(stock.stockCode);
    const existingControl = this.kalemler.controls.find(
      (control) =>
        orderStockKey(control.controls.stokKodu.value) === normalizedStockCode,
    );

    if (existingControl) {
      const existingPackageFactor = this.normalizePositiveNumber(
        existingControl.controls.koliKatsayisi.value,
      );
      const isCentralWarehouseOrder =
        this.selectedWarehouse()?.sourceWarehouseNo === CENTRAL_WAREHOUSE_NO;
      const step =
        (isCentralWarehouseOrder ? existingPackageFactor : null) ??
        this.normalizePositiveNumber(stock.secondaryUnitMultiplier) ??
        this.normalizePositiveNumber(stock.unitMultiplier) ??
        this.normalizePositiveNumber(existingControl.controls.birimKatsayisi.value) ??
        1;
      const current = Number(existingControl.controls.siparisMiktari.value ?? 0);
      const unit = existingControl.controls.birim.value.trim();
      const incomingUnit = stock.unitName?.trim() || '';
      const incomingFactor = this.normalizePositiveNumber(stock.secondaryUnitMultiplier);
      if (
        (unit && incomingUnit && unit.toUpperCase() !== incomingUnit.toUpperCase()) ||
        (existingPackageFactor && incomingFactor && existingPackageFactor !== incomingFactor)
      ) {
        this.stockError.set(`${normalizedStockCode} listede var. Birim veya koli bilgisi uyuşmuyor. Mevcut satırı kontrol edin.`);
        return;
      }
      const total = this.roundQuantity(current + step);
      if (current > 0) {
        this.duplicate.set({
          control: existingControl,
          current,
          step,
          total,
          unit: this.isGreenGrocerCaseRequestLine(existingControl) ? 'kasa' : unit || incomingUnit,
        });
        dialog.showModal();
      } else {
        this.setOrderQuantity(existingControl, total);
      }
      return;
    }

    const control = this.createKalemFormGroup(stock);
    this.kalemler.push(control);
    this.resolveGreenGrocerLine(control);
    this.stockQuery.setValue('');
    this.stockResults.set([]);
    this.stockError.set('');
  }

  protected resolveDuplicate(dialog: HTMLDialogElement, action: 'edit' | 'add'): void {
    const pending = this.duplicate();
    dialog.close();
    if (!pending) return;
    const index = this.kalemler.controls.indexOf(pending.control);
    if (index < 0 || pending.control.controls.siparisMiktari.value !== pending.current) {
      this.stockError.set('Satır değişti. Ürünü tekrar seçin.');
      return;
    }
    if (action === 'edit') {
      this.stockResults.set([]);
      const field = this.quantityInputs()[index]?.nativeElement;
      field?.focus();
      field?.select();
      return;
    }
    this.setOrderQuantity(pending.control, pending.total);
  }

  private setOrderQuantity(control: KalemFormGroup, quantity: number): void {
    control.controls.siparisMiktari.setValue(quantity);
    control.controls.siparisMiktari.markAsDirty();
    this.syncPackageQuantity(control);
    this.resolveGreenGrocerLine(control);
    this.stockQuery.setValue('');
    this.stockResults.set([]);
    this.stockError.set('');
  }

  protected canSelectStock(stock: IFurpaProductSearchItemApiDto): boolean {
    return stock.isUsableInOperation !== false && !stock.isOrderBlocked;
  }

  protected getStockOperationReason(stock: IFurpaProductSearchItemApiDto): string | null {
    if (this.canSelectStock(stock)) {
      return null;
    }

    return stock.operationDecision?.trim() || 'Urun depo siparisi icin kullanilamaz.';
  }

  protected removeKalem(index: number): void {
    this.kalemler.removeAt(index);
  }

  protected removeEmptyKalemler(): void {
    for (let index = this.kalemler.length - 1; index >= 0; index--) {
      if (this.resolveLineOrderQuantity(this.kalemler.at(index).getRawValue()) <= 0) {
        this.kalemler.removeAt(index);
      }
    }
  }

  protected loadRecommendedKalemler(): void {
    const warehouse = this.selectedWarehouse();

    if (!warehouse || this.presetProductsLoading()) {
      return;
    }

    const requestId = ++this.presetProductsRequestId;
    this.presetProductsLoading.set(true);
    this.presetProductsAction.set('recommended');
    this.stockError.set('');

    this.siparisIslemleriService
      .getDepoIcinOnerilenSiparisKalemleri(
        warehouse.sourceWarehouseNo,
        this.resolveRequestWarehouseNo(),
      )
      .pipe(finalize(() => this.finishPresetProductsRequest(requestId)))
      .subscribe({
        next: (results: SuggestedWarehouseOrderCreateLineDto[]) => {
          if (
            requestId !== this.presetProductsRequestId ||
            this.selectedWarehouse()?.sourceWarehouseNo !== warehouse.sourceWarehouseNo
          ) {
            return;
          }

          const normalizedKalemler = this.normalizeRecommendedKalemler(results ?? []);

          if (normalizedKalemler.length === 0) {
            this.stockError.set('Secilen depo icin onerilen kalem bulunamadi.');
            return;
          }

          for (const kalem of normalizedKalemler) {
            const normalizedStockCode = (kalem.stockCode ?? '').trim().toLocaleUpperCase('tr-TR');

            if (!normalizedStockCode) {
              continue;
            }

            const existingControl = this.kalemler.controls.find(
              (control) =>
                control.controls.stokKodu.value.trim().toLocaleUpperCase('tr-TR') ===
                normalizedStockCode,
            );

            if (existingControl) {
              continue;
            }

            const control = this.createRecommendedKalemFormGroup(kalem);
            this.kalemler.push(control);
            this.resolveGreenGrocerLine(control);
          }

          this.stockQuery.setValue('');
          this.stockResults.set([]);
          this.stockError.set('');
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.presetProductsRequestId) {
            return;
          }

          this.stockError.set(
            this.resolveErrorMessage(error, 'Secilen deponun onerilen kalemleri getirilemedi.'),
          );
        },
      });
  }

  protected loadSourceProducts(): void {
    const warehouse = this.selectedWarehouse();

    if (!warehouse || this.presetProductsLoading()) {
      return;
    }

    const requestId = ++this.presetProductsRequestId;
    this.presetProductsLoading.set(true);
    this.presetProductsAction.set('source');
    this.stockError.set('');
    this.loadSourceWarehouseProducts(requestId, warehouse.sourceWarehouseNo);
  }

  private loadSourceWarehouseProducts(requestId: number, warehouseNo: number): void {
    this.siparisIslemleriService
      .listSuggestedWarehouseSourceProducts(warehouseNo, this.resolveRequestWarehouseNo())
      .pipe(finalize(() => this.finishPresetProductsRequest(requestId)))
      .subscribe({
        next: (results: SuggestedWarehouseSourceProductDto[]) => {
          if (
            requestId !== this.presetProductsRequestId ||
            this.selectedWarehouse()?.sourceWarehouseNo !== warehouseNo
          ) {
            return;
          }

          const normalizedKalemler = this.normalizeSourceWarehouseProducts(results ?? []);

          if (normalizedKalemler.length === 0) {
            this.stockError.set('Secilen kaynak depo icin siparise eklenebilir urun bulunamadi.');
            return;
          }

          let addedCount = 0;

          for (const kalem of normalizedKalemler) {
            const normalizedStockCode = kalem.stockCode.trim().toLocaleUpperCase('tr-TR');
            const existingControl = this.kalemler.controls.find(
              (control) =>
                control.controls.stokKodu.value.trim().toLocaleUpperCase('tr-TR') ===
                normalizedStockCode,
            );

            if (existingControl) {
              continue;
            }

            this.kalemler.push(this.createSourceWarehouseProductFormGroup(kalem));
            addedCount++;
          }

          this.stockQuery.setValue('');
          this.stockResults.set([]);
          this.stockError.set(
            addedCount ? '' : 'Kaynak depo urunleri zaten siparis satirlarinda bulunuyor.',
          );
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.presetProductsRequestId) {
            return;
          }

          this.stockError.set(
            this.resolveErrorMessage(error, 'Kaynak depo urun listesi getirilemedi.'),
          );
        },
      });
  }

  private finishPresetProductsRequest(requestId: number): void {
    if (requestId !== this.presetProductsRequestId) {
      return;
    }

    this.presetProductsLoading.set(false);
    this.presetProductsAction.set(null);
  }

  private duplicateMessage(): string {
    return duplicateOrderLineMessage(this.kalemler.getRawValue().map((line) => ({
      ...line,
      quantity: this.resolveLineOrderQuantity(line),
    })));
  }

  protected submit(): void {
    if (this.duplicate()) return;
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
      this.stockError.set('Siparis icin en az bir kalem eklemelisin.');
    }

    if (this.kalemler.length > 0 && this.getPositiveOrderLineCount() === 0) {
      this.stockError.set('Siparise cevrilecek en az bir kalemde miktar 0dan buyuk olmalidir.');
      return;
    }

    const duplicate = this.duplicateMessage();
    if (duplicate) {
      this.submitError.set(duplicate);
      return;
    }

    if (!this.validateCentralWarehousePackageQuantities()) {
      return;
    }

    if (!this.validateGreenGrocerLines()) {
      return;
    }

    if (this.form.invalid || !this.selectedWarehouse() || this.kalemler.length === 0) {
      return;
    }

    this.submitting.set(true);

    this.siparisIslemleriService
      .createVerilenDepoSiparis(this.buildRequest())
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.safeCreateRetry.reset();
          this.completeBrowserDraft();
          this.close({ created: true });
        },
        error: (error: HttpErrorResponse) => {
          this.applySafeCreateFailure(error, 'Verilen depo siparisi kaydedilirken hata olustu.');
        },
      });
  }

  protected startNewCreateAttempt(): void {
    this.safeCreateRetry.startNewAttempt();
    this.safeCreateFailure.set(null);
    this.submitError.set('');
    this.submit();
  }

  private applySafeCreateFailure(error: HttpErrorResponse, fallbackMessage: string): void {
    const failure = classifySafeCreateFailure(error, fallbackMessage);
    this.safeCreateRetry.recordFailure(failure, error.status);
    this.safeCreateFailure.set(failure);
    this.submitError.set(failure.message);
  }

  protected kalemCount(): number {
    return this.kalemler.length;
  }

  protected toplamSiparisMiktari(): number {
    return this.kalemler.controls.reduce(
      (total, control) => total + this.resolveLineOrderQuantity(control.getRawValue()),
      0,
    );
  }

  protected emptyKalemCount(): number {
    return this.kalemler.controls.filter(
      (control) => this.resolveLineOrderQuantity(control.getRawValue()) <= 0,
    ).length;
  }

  private getPositiveOrderLineCount(): number {
    return this.kalemler.controls.filter(
      (control) => this.resolveLineOrderQuantity(control.getRawValue()) > 0,
    ).length;
  }

  protected isGreenGrocerOrder(): boolean {
    const warehouseNo = this.selectedWarehouse()?.sourceWarehouseNo;
    if (this.greenGrocerCapabilitiesLoaded) {
      return (
        this.greenGrocerFeatureEnabled &&
        warehouseNo === this.greenGrocerSourceWarehouseNo &&
        !this.greenGrocerResolutionDisabled
      );
    }

    return (
      warehouseNo !== undefined &&
      this.usesManualSourceProductSelection(warehouseNo) &&
      !this.greenGrocerResolutionDisabled
    );
  }

  protected isGreenGrocerCaseRequestOrder(): boolean {
    return (
      this.greenGrocerCapabilitiesLoaded &&
      this.greenGrocerCaseRequestReferenceMode &&
      this.selectedWarehouse()?.sourceWarehouseNo === this.greenGrocerSourceWarehouseNo
    );
  }

  protected isGreenGrocerCaseRequestLine(control: KalemFormGroup): boolean {
    if (!this.isGreenGrocerCaseRequestOrder()) {
      return false;
    }

    const unitName = control.controls.birim.value.trim().toLocaleUpperCase('tr-TR');
    const modelCode = control.controls.modelKodu.value.trim().toLocaleUpperCase('tr-TR');
    return unitName === 'KG' && this.greenGrocerModelCodes.has(modelCode);
  }

  private loadGreenGrocerCapabilities(): void {
    this.greenGrocerService
      .getProductCaseCapabilities()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (capabilities: GreenGrocerProductCaseCapabilitiesDto) => {
          const workflow = resolveEffectiveGreenGrocerWorkflow(capabilities);
          this.greenGrocerCapabilitiesLoaded = true;
          this.greenGrocerFeatureEnabled = workflow.quantityConversionEnabled;
          this.greenGrocerCaseRequestReferenceMode = workflow.caseRequestReferenceMode;
          this.greenGrocerRequireOrderUserManualApproval =
            capabilities.requireOrderUserManualApproval;
          this.greenGrocerModelCodes = new Set(
            (capabilities.modelCodes ?? ['10', '11', '12', '23'])
              .map((code) => code.trim().toLocaleUpperCase('tr-TR'))
              .filter((code) => code.length > 0),
          );

          if (Number.isFinite(capabilities.sourceWarehouseNo) && capabilities.sourceWarehouseNo > 0) {
            this.greenGrocerSourceWarehouseNo = capabilities.sourceWarehouseNo;
          }

          for (const control of this.kalemler.controls) {
            if (this.isGreenGrocerOrder()) {
              this.resolveGreenGrocerLine(control);
            } else {
              this.clearLineResolution(control);
            }
          }
        },
        error: () => {
          // Eski API surumlerinde mevcut secim kuraliyla kesintisiz devam edilir.
        },
      });
  }

  private usesManualSourceProductSelection(warehouseNo: number | null | undefined): boolean {
    return typeof warehouseNo === 'number' && MANUAL_SOURCE_PRODUCT_WAREHOUSE_NOS.has(warehouseNo);
  }

  private getProcurementBadge(value: string | null | undefined): StockSourceBadge | null {
    switch ((value ?? '').trim().toLocaleLowerCase('tr-TR')) {
      case 'warehouse':
        return { label: 'Depo urunu', tone: 'warehouse' };
      case 'company':
        return { label: 'Firma urunu', tone: 'company' };
      case 'mixed':
        return { label: 'Karisik kaynak', tone: 'mixed' };
      case 'unassigned':
        return { label: 'Kaynak tanimsiz', tone: 'muted' };
      default:
        return null;
    }
  }

  protected resolveGreenGrocerLine(control: KalemFormGroup): void {
    if (!this.isGreenGrocerOrder()) {
      this.clearLineResolution(control);
      return;
    }

    const stockCode = control.controls.stokKodu.value.trim();
    const inputQuantity = Number(control.controls.siparisMiktari.value ?? 0);
    const sourceWarehouseNo = this.selectedWarehouse()?.sourceWarehouseNo ?? null;
    const targetWarehouseNo = this.resolveRequestWarehouseNo() ?? null;

    if (!stockCode || !Number.isFinite(inputQuantity) || inputQuantity <= 0 || !sourceWarehouseNo) {
      this.clearLineResolution(control);
      return;
    }

    const requestId = (this.lineResolutionRequestIds.get(control) ?? 0) + 1;
    this.lineResolutionRequestIds.set(control, requestId);
    control.controls.cozumDurum.setValue('loading', { emitEvent: false });
    control.controls.cozumMesaj.setValue('Cozumleniyor', { emitEvent: false });
    control.controls.cozumHata.setValue('', { emitEvent: false });

    this.greenGrocerService
      .previewProductCaseResolution({
        stockCode,
        inputQuantity,
        sourceWarehouseNo,
        targetWarehouseNo,
        orderDate: this.controls.orderDate.value,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resolution: GreenGrocerProductCaseResolutionDto) => {
          if (this.lineResolutionRequestIds.get(control) !== requestId) {
            return;
          }

          this.applyLineResolution(control, resolution);
        },
        error: (error: HttpErrorResponse) => {
          if (this.lineResolutionRequestIds.get(control) !== requestId) {
            return;
          }

          if (error.status === 409) {
            this.greenGrocerResolutionDisabled = true;
            this.kalemler.controls.forEach((line) => this.clearLineResolution(line));
            return;
          }

          control.controls.cozumDurum.setValue('warning', { emitEvent: false });
          control.controls.cozumMiktari.setValue(null, { emitEvent: false });
          control.controls.cozumBirim.setValue('', { emitEvent: false });
          control.controls.greenGrocerCase.setValue(null, { emitEvent: false });
          control.controls.cozumMesaj.setValue(
            'Kasa hesabi yapilamadi; girilen miktarla devam edilecek.',
            { emitEvent: false },
          );
          control.controls.cozumHata.setValue(
            this.resolveErrorMessage(error, 'Kaynak depo urunu cozumlemesi yapilamadi.'),
            { emitEvent: false },
          );
        },
      });
  }

  protected getLineResolutionLabel(control: KalemFormGroup): string {
    const status = control.controls.cozumDurum.value;

    if (status === 'loading') {
      return 'Cozumleniyor...';
    }

    if (status === 'error') {
      return control.controls.cozumHata.value || 'Cozumleme hatasi';
    }

    return control.controls.cozumMesaj.value;
  }

  protected getLineResolutionClass(control: KalemFormGroup): string {
    const status = control.controls.cozumDurum.value;

    if (status === 'ready') {
      return 'resolution-note-ready';
    }

    if (status === 'warning') {
      return 'resolution-note-warning';
    }

    if (status === 'error') {
      return 'resolution-note-error';
    }

    return 'resolution-note-loading';
  }

  protected hasPackageInput(control: KalemFormGroup): boolean {
    if (this.isGreenGrocerCaseRequestOrder()) {
      return false;
    }

    const packageFactor = Number(control.controls.koliKatsayisi.value ?? 0);
    return Number.isFinite(packageFactor) && packageFactor > 1;
  }

  protected getPackageHint(control: KalemFormGroup): string {
    const packageFactor = Number(control.controls.koliKatsayisi.value ?? 0);
    const unitName = control.controls.birim.value.trim() || 'birim';

    if (!Number.isFinite(packageFactor) || packageFactor <= 1) {
      return '';
    }

    return `Koli ici: ${this.formatQuantity(packageFactor)} ${unitName}`;
  }

  protected getPackageMultipleWarning(control: KalemFormGroup): string {
    if (this.isGreenGrocerCaseRequestOrder()) {
      return '';
    }

    const packageFactor = Number(control.controls.koliKatsayisi.value ?? 0);
    const quantity = Number(control.controls.siparisMiktari.value ?? 0);
    const unitName = control.controls.birim.value.trim() || 'birim';
    const violation = getPackageQuantityViolation(quantity, packageFactor);

    return violation ? buildPackageQuantityMessage(violation, unitName) : '';
  }

  protected applyPackageQuantity(control: KalemFormGroup): void {
    const packageQuantity = Number(control.controls.koliMiktari.value ?? 0);
    const packageFactor = Number(control.controls.koliKatsayisi.value ?? 0);

    if (
      !Number.isFinite(packageQuantity) ||
      packageQuantity < 0 ||
      !Number.isFinite(packageFactor) ||
      packageFactor <= 1
    ) {
      return;
    }

    control.controls.siparisMiktari.setValue(this.roundQuantity(packageQuantity * packageFactor), {
      emitEvent: false,
    });
    this.clearLineResolution(control);
  }

  protected syncPackageQuantity(control: KalemFormGroup): void {
    const quantity = Number(control.controls.siparisMiktari.value ?? 0);
    const packageFactor = Number(control.controls.koliKatsayisi.value ?? 0);
    const packageCount = resolvePackageCount(quantity, packageFactor);

    control.controls.koliMiktari.setValue(packageCount, { emitEvent: false });
  }

  protected getWarehouseLabel(warehouse: IFurpaSourceWarehouseSearchItemApiDto): string {
    return (
      warehouse.displayName?.trim() ||
      `${warehouse.sourceWarehouseNo} - ${warehouse.sourceWarehouseName?.trim() || 'Depo'}`
    );
  }

  protected readonly trackByWarehouse = (
    _index: number,
    warehouse: IFurpaSourceWarehouseSearchItemApiDto,
  ): string => `${warehouse.sourceWarehouseNo}-${warehouse.displayName?.trim() || _index}`;

  protected readonly trackByStock = (
    _index: number,
    stock: IFurpaProductSearchItemApiDto,
  ): string => orderSearchKey(stock.stockCode, stock.unitName);

  protected getStockSourceBadges(stock: IFurpaProductSearchItemApiDto): StockSourceBadge[] {
    const badges: StockSourceBadge[] = [];
    const modelCode = stock.modelCode?.trim();

    if (modelCode) {
      badges.push({ label: `Model ${modelCode}`, tone: 'muted' });
    }

    const procurementBadge = this.getProcurementBadge(stock.procurementType);

    if (procurementBadge) {
      badges.push(procurementBadge);
    }

    const allSourceWarehouses = stock.sourceWarehouses ?? [];
    const visibleSourceWarehouses = allSourceWarehouses
      .filter((warehouse) => Number.isFinite(warehouse.warehouseNo))
      .slice(0, 2);

    for (const warehouse of visibleSourceWarehouses) {
      const warehouseName = warehouse.warehouseName?.trim();
      badges.push({
        label: warehouseName
          ? `Kaynak ${warehouse.warehouseNo} - ${warehouseName}`
          : `Kaynak ${warehouse.warehouseNo}`,
        tone: 'warehouse',
      });
    }

    const hiddenWarehouseCount = Math.max(
      0,
      allSourceWarehouses.length - visibleSourceWarehouses.length,
    );

    if (hiddenWarehouseCount > 0) {
      badges.push({ label: `+${hiddenWarehouseCount} kaynak`, tone: 'muted' });
    }

    if (stock.hasPurchaseRequirement) {
      badges.push({ label: 'Firma sarti var', tone: 'company' });
    }

    return badges;
  }

  protected readonly trackByKalem = (_index: number, control: KalemFormGroup): KalemFormGroup => control;

  private applyWarehouseSelection(warehouse: IFurpaSourceWarehouseSearchItemApiDto): void {
    const previousWarehouseNo = this.selectedWarehouse()?.sourceWarehouseNo ?? null;
    const warehouseChanged = previousWarehouseNo !== warehouse.sourceWarehouseNo;

    this.presetProductsRequestId++;
    this.presetProductsLoading.set(false);
    this.presetProductsAction.set(null);

    this.selectedWarehouse.set(warehouse);
    this.controls.muhatapDepoNo.setValue(warehouse.sourceWarehouseNo);
    this.controls.muhatapDepoNo.markAsDirty();
    this.controls.muhatapDepoNo.markAsTouched();
    this.controls.muhatapAdSoyad.setValue(
      trimToMaxLength(this.resolveWarehouseContact(warehouse), 25),
    );
    this.controls.muhatapAdSoyad.markAsDirty();

    this.warehouseQuery.setValue(this.getWarehouseLabel(warehouse));
    this.warehouseSelect.setValue(String(warehouse.sourceWarehouseNo), { emitEvent: false });
    this.warehouseResults.set([]);
    this.warehouseError.set('');
    this.stockResults.set([]);

    if (warehouseChanged) {
      this.stockQuery.setValue('');
      this.stockError.set('');
      this.kalemler.clear();
    }
  }

  private createKalemFormGroup(stock: IFurpaProductSearchItemApiDto): KalemFormGroup {
    const packageFactor = this.normalizePositiveNumber(stock.secondaryUnitMultiplier ?? null);
    const isCentralWarehouseOrder =
      this.selectedWarehouse()?.sourceWarehouseNo === CENTRAL_WAREHOUSE_NO;
    const initialQuantity =
      isCentralWarehouseOrder && packageFactor && packageFactor > 1 ? packageFactor : 1;

    return new FormGroup({
      stokKodu: new FormControl(stock.stockCode?.trim() ?? '', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      stokIsmi: new FormControl(stock.stockName?.trim() ?? '', { nonNullable: true }),
      barkodu: new FormControl(stock.barcode?.trim() ?? '', { nonNullable: true }),
      birim: new FormControl(stock.unitName?.trim() ?? '', { nonNullable: true }),
      birimKatsayisi: new FormControl(stock.unitMultiplier ?? null),
      ikinciBirim: new FormControl(stock.secondaryUnitName?.trim() ?? '', { nonNullable: true }),
      koliKatsayisi: new FormControl<number | null>(packageFactor),
      koliBarkodu: new FormControl('', { nonNullable: true }),
      koliMiktari: new FormControl<number | null>(
        isCentralWarehouseOrder && packageFactor && packageFactor > 1 ? 1 : null,
        { validators: [Validators.min(0)] },
      ),
      siparisMiktari: new FormControl<number | null>(initialQuantity, {
        validators: [Validators.required, Validators.min(0.01)],
      }),
      cozumMiktari: new FormControl<number | null>(null),
      cozumBirim: new FormControl('', { nonNullable: true }),
      cozumMesaj: new FormControl('', { nonNullable: true }),
      cozumDurum: new FormControl('', { nonNullable: true }),
      cozumHata: new FormControl('', { nonNullable: true }),
      greenGrocerCase: new FormControl<GreenGrocerOrderLineSnapshotHttpRequest | null>(null),
      aciklama: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
      skt: new FormControl('', { nonNullable: true }),
      modelKodu: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] }),
    });
  }

  private createRecommendedKalemFormGroup(
    kalem: SuggestedWarehouseOrderCreateLineDto,
  ): KalemFormGroup {
    const siparisMiktari = this.resolveRecommendedQuantity(kalem);
    const unitMultiplier =
      this.normalizePositiveNumber(kalem.unitMultiplier ?? null) ?? kalem.unitPointer ?? 1;
    const modelCode = kalem.modelCode?.trim() || kalem.packageCode?.trim() || '';

    return new FormGroup({
      stokKodu: new FormControl(kalem.stockCode?.trim() ?? '', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      stokIsmi: new FormControl(kalem.stockName?.trim() ?? '', { nonNullable: true }),
      barkodu: new FormControl(kalem.barcode?.trim() ?? '', { nonNullable: true }),
      birim: new FormControl('', { nonNullable: true }),
      birimKatsayisi: new FormControl<number | null>(unitMultiplier),
      ikinciBirim: new FormControl('', { nonNullable: true }),
      koliKatsayisi: new FormControl<number | null>(
        this.normalizePositiveNumber(kalem.packageFactor ?? null),
      ),
      koliBarkodu: new FormControl('', { nonNullable: true }),
      koliMiktari: new FormControl<number | null>(null, { validators: [Validators.min(0)] }),
      siparisMiktari: new FormControl<number | null>(siparisMiktari, {
        validators: [Validators.required, Validators.min(0.01)],
      }),
      cozumMiktari: new FormControl<number | null>(null),
      cozumBirim: new FormControl('', { nonNullable: true }),
      cozumMesaj: new FormControl('', { nonNullable: true }),
      cozumDurum: new FormControl('', { nonNullable: true }),
      cozumHata: new FormControl('', { nonNullable: true }),
      greenGrocerCase: new FormControl<GreenGrocerOrderLineSnapshotHttpRequest | null>(null),
      aciklama: new FormControl(trimToMaxLength(kalem.description, 50), {
        nonNullable: true,
        validators: [Validators.maxLength(50)],
      }),
      skt: new FormControl('', { nonNullable: true }),
      modelKodu: new FormControl(trimToMaxLength(modelCode, 25), {
        nonNullable: true,
        validators: [Validators.maxLength(25)],
      }),
    });
  }

  private createSourceWarehouseProductFormGroup(
    kalem: SuggestedWarehouseSourceProductDto,
  ): KalemFormGroup {
    const packageFactor =
      this.normalizePositiveNumber(kalem.unitMultiplier ?? null) ??
      this.normalizePositiveNumber(kalem.packageFactor ?? null);

    return new FormGroup({
      stokKodu: new FormControl(kalem.stockCode.trim(), {
        nonNullable: true,
        validators: [Validators.required],
      }),
      stokIsmi: new FormControl(kalem.stockName.trim(), { nonNullable: true }),
      barkodu: new FormControl(kalem.barcode?.trim() ?? '', { nonNullable: true }),
      birim: new FormControl(kalem.unitName?.trim() ?? '', { nonNullable: true }),
      birimKatsayisi: new FormControl<number | null>(kalem.unitPointer ?? 1),
      ikinciBirim: new FormControl(kalem.secondaryUnitName?.trim() ?? '', { nonNullable: true }),
      koliKatsayisi: new FormControl<number | null>(packageFactor),
      koliBarkodu: new FormControl(kalem.caseBarcode?.trim() ?? '', { nonNullable: true }),
      koliMiktari: new FormControl<number | null>(null, { validators: [Validators.min(0)] }),
      siparisMiktari: new FormControl<number | null>(0, {
        validators: [Validators.required, Validators.min(0)],
      }),
      cozumMiktari: new FormControl<number | null>(null),
      cozumBirim: new FormControl('', { nonNullable: true }),
      cozumMesaj: new FormControl('', { nonNullable: true }),
      cozumDurum: new FormControl('', { nonNullable: true }),
      cozumHata: new FormControl('', { nonNullable: true }),
      greenGrocerCase: new FormControl<GreenGrocerOrderLineSnapshotHttpRequest | null>(null),
      aciklama: new FormControl(trimToMaxLength(kalem.stockName, 50), {
        nonNullable: true,
        validators: [Validators.maxLength(50)],
      }),
      skt: new FormControl('', { nonNullable: true }),
      modelKodu: new FormControl(trimToMaxLength(kalem.modelCode, 25), {
        nonNullable: true,
        validators: [Validators.maxLength(25)],
      }),
    });
  }

  private createKalemFormGroupFromValue(value: KalemDraftValue): KalemFormGroup {
    return new FormGroup({
      stokKodu: new FormControl(value.stokKodu ?? '', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      stokIsmi: new FormControl(value.stokIsmi ?? '', { nonNullable: true }),
      barkodu: new FormControl(value.barkodu ?? '', { nonNullable: true }),
      birim: new FormControl(value.birim ?? '', { nonNullable: true }),
      birimKatsayisi: new FormControl<number | null>(value.birimKatsayisi ?? null),
      ikinciBirim: new FormControl(value.ikinciBirim ?? '', { nonNullable: true }),
      koliKatsayisi: new FormControl<number | null>(value.koliKatsayisi ?? null),
      koliBarkodu: new FormControl(value.koliBarkodu ?? '', { nonNullable: true }),
      koliMiktari: new FormControl<number | null>(value.koliMiktari ?? null, {
        validators: [Validators.min(0)],
      }),
      siparisMiktari: new FormControl<number | null>(value.siparisMiktari ?? 1, {
        validators: [Validators.required, Validators.min(0.01)],
      }),
      cozumMiktari: new FormControl<number | null>(value.cozumMiktari ?? null),
      cozumBirim: new FormControl(value.cozumBirim ?? '', { nonNullable: true }),
      cozumMesaj: new FormControl(value.cozumMesaj ?? '', { nonNullable: true }),
      cozumDurum: new FormControl(value.cozumDurum ?? '', { nonNullable: true }),
      cozumHata: new FormControl(value.cozumHata ?? '', { nonNullable: true }),
      greenGrocerCase: new FormControl<GreenGrocerOrderLineSnapshotHttpRequest | null>(
        value.greenGrocerCase ?? null,
      ),
      aciklama: new FormControl(value.aciklama ?? '', {
        nonNullable: true,
        validators: [Validators.maxLength(50)],
      }),
      skt: new FormControl(value.skt ?? '', { nonNullable: true }),
      modelKodu: new FormControl(value.modelKodu ?? '', {
        nonNullable: true,
        validators: [Validators.maxLength(25)],
      }),
    });
  }

  private restoreBrowserDraft(payload: VerilenDepoSiparisDraftPayload): void {
    if (!payload?.form || !Array.isArray(payload.form.kalemler)) {
      throw new Error('Gecersiz depo siparis taslagi.');
    }

    const { kalemler, ...header } = payload.form;
    this.kalemler.clear({ emitEvent: false });
    this.form.patchValue(header, { emitEvent: false });
    kalemler.forEach((kalem) =>
      this.kalemler.push(this.createKalemFormGroupFromValue(kalem), { emitEvent: false }),
    );
    this.selectedWarehouse.set(payload.selectedWarehouse);
    this.warehouseQuery.setValue(
      payload.selectedWarehouse ? this.getWarehouseLabel(payload.selectedWarehouse) : '',
      { emitEvent: false },
    );
    this.warehouseSelect.setValue(
      payload.selectedWarehouse ? String(payload.selectedWarehouse.sourceWarehouseNo) : '',
      { emitEvent: false },
    );
    this.warehouseResults.set([]);
    this.stockResults.set([]);
    this.warehouseError.set('');
    this.stockError.set('');
    this.submitError.set(this.duplicateMessage());
    this.safeCreateRetry.reset();
  }

  private resetBrowserDraftForm(): void {
    this.kalemler.clear({ emitEvent: false });
    this.form.reset(
      {
        muhatapDepoNo: null,
        muhatapAdSoyad: '',
        ekleyenAdSoyad: this.getCurrentDisplayName(),
        orderDate: this.today,
        deliveryDate: this.today,
        description: '',
        adminWarehouseNo: null,
      },
      { emitEvent: false },
    );
    this.selectedWarehouse.set(null);
    this.warehouseQuery.setValue('', { emitEvent: false });
    this.warehouseSelect.setValue('', { emitEvent: false });
    this.stockQuery.setValue('', { emitEvent: false });
    this.warehouseResults.set([]);
    this.stockResults.set([]);
    this.warehouseError.set('');
    this.stockError.set('');
    this.submitError.set('');
    this.safeCreateRetry.reset();
  }

  private buildRequest(): IFurpaCreateWarehouseOrderRequestApiDto {
    const rawValue = this.form.getRawValue();
    const inWarehouseNo = this.resolveCreateInWarehouseNo();

    return this.safeCreateRetry.withClientRequestId({
      ...(inWarehouseNo ? { inWarehouseNo } : {}),
      outWarehouseNo: rawValue.muhatapDepoNo ?? 0,
      orderDate: rawValue.orderDate,
      deliveryDate: rawValue.deliveryDate,
      description: trimToMaxLength(rawValue.description, 50),
      lines: rawValue.kalemler
        .filter((kalem) => this.resolveLineOrderQuantity(kalem) > 0)
        .map((kalem) => this.mapKalem(kalem)),
    });
  }

  private mapKalem(kalem: KalemFormValue) {
    const quantity = this.resolveLineOrderQuantity(kalem);
    const greenGrocerCase = this.resolveLineGreenGrocerCase(kalem, quantity);

    return {
      stockCode: kalem.stokKodu.trim(),
      quantity,
      recommendedQuantity: 0,
      unitPrice: 0,
      unitPointer: 1,
      description: trimToMaxLength(kalem.aciklama, 50),
      packageCode: trimToMaxLength(kalem.modelKodu, 25),
      projectCode: '',
      responsibilityCenter: '',
      ...(greenGrocerCase ? { greenGrocerCase } : {}),
    };
  }

  private applyLineResolution(
    control: KalemFormGroup,
    resolution: GreenGrocerProductCaseResolutionDto,
  ): void {
    const estimatedQuantity = Number(resolution.estimatedQuantity ?? 0);
    const inputMode = this.getInputModeLabel(resolution.inputMode);
    const outputUnit = resolution.microUnit?.trim() || resolution.unit1?.trim() || '';
    const detailParts: string[] = [
      `${this.formatQuantity(resolution.inputQuantity)} ${inputMode} ~= ${this.formatQuantity(estimatedQuantity)} ${outputUnit}`.trim(),
    ];

    if (typeof resolution.averageKgPerCase === 'number' && resolution.averageKgPerCase > 0) {
      detailParts.push(`Ort: ${this.formatQuantity(resolution.averageKgPerCase)} KG/kasa`);
    }

    if (resolution.averageWindowDaysUsed && resolution.averageRecordCount) {
      detailParts.push(
        `Son ${resolution.averageWindowDaysUsed}g · ${resolution.averageRecordCount} etiket · ${resolution.averageCaseCount ?? 0} kasa`,
      );
    }

    if (resolution.driftDetected && typeof resolution.priorAverageKgPerCase === 'number') {
      detailParts.push(`Onceki: ${this.formatQuantity(resolution.priorAverageKgPerCase)} KG`);
    }

    const baseMessage = detailParts.join(' · ');

    control.controls.cozumBirim.setValue(outputUnit, { emitEvent: false });

    if (!resolution.isUsable || !Number.isFinite(estimatedQuantity) || estimatedQuantity <= 0) {
      control.controls.cozumDurum.setValue('error', { emitEvent: false });
      control.controls.cozumMiktari.setValue(null, { emitEvent: false });
      control.controls.greenGrocerCase.setValue(null, { emitEvent: false });
      control.controls.cozumMesaj.setValue('', { emitEvent: false });
      control.controls.cozumHata.setValue(
        resolution.errors?.[0] ?? 'Bu kaynak depo urunu icin kasa cozumlemesi kullanilamaz.',
        { emitEvent: false },
      );
      return;
    }

    control.controls.cozumMiktari.setValue(estimatedQuantity, { emitEvent: false });
    control.controls.greenGrocerCase.setValue(
      this.buildGreenGrocerCaseSnapshot(resolution, estimatedQuantity, outputUnit),
      { emitEvent: false },
    );
    control.controls.cozumMesaj.setValue(baseMessage, { emitEvent: false });
    control.controls.cozumHata.setValue(resolution.warnings?.[0] ?? '', { emitEvent: false });
    control.controls.cozumDurum.setValue(
      resolution.requiresManualApproval ||
        resolution.confidence === 'Low' ||
        resolution.confidence === 'Medium' ||
        resolution.warnings?.length
        ? 'warning'
        : 'ready',
      { emitEvent: false },
    );
  }

  private clearLineResolution(control: KalemFormGroup): void {
    this.lineResolutionRequestIds.set(
      control,
      (this.lineResolutionRequestIds.get(control) ?? 0) + 1,
    );
    control.controls.cozumMiktari.setValue(null, { emitEvent: false });
    control.controls.cozumBirim.setValue('', { emitEvent: false });
    control.controls.greenGrocerCase.setValue(null, { emitEvent: false });
    control.controls.cozumMesaj.setValue('', { emitEvent: false });
    control.controls.cozumDurum.setValue('', { emitEvent: false });
    control.controls.cozumHata.setValue('', { emitEvent: false });
  }

  private validateGreenGrocerLines(): boolean {
    if (!this.isGreenGrocerOrder()) {
      return true;
    }

    const pendingLine = this.kalemler.controls.find(
      (control) => control.controls.cozumDurum.value === 'loading',
    );

    if (pendingLine) {
      this.stockError.set('Kaynak depo urunu cozumlemesi devam eden kalem var.');
      return false;
    }

    const failedLine = this.kalemler.controls.find(
      (control) => control.controls.cozumDurum.value === 'error',
    );

    if (failedLine) {
      this.stockError.set(
        failedLine.controls.cozumHata.value || 'Kaynak depo urunu cozumlemesi hatali kalem var.',
      );
      return false;
    }

    return true;
  }

  private validateCentralWarehousePackageQuantities(): boolean {
    if (this.isGreenGrocerCaseRequestOrder()) {
      return true;
    }

    if (this.selectedWarehouse()?.sourceWarehouseNo !== CENTRAL_WAREHOUSE_NO) {
      return true;
    }

    for (const control of this.kalemler.controls) {
      const quantity = this.resolveLineOrderQuantity(control.getRawValue());
      const packageFactor = Number(control.controls.koliKatsayisi.value ?? 0);
      const violation = getPackageQuantityViolation(quantity, packageFactor);

      if (!violation) {
        continue;
      }

      const stockCode = control.controls.stokKodu.value.trim();
      const unitName = control.controls.birim.value.trim() || 'birim';
      this.stockError.set(`${stockCode}: ${buildPackageQuantityMessage(violation, unitName)}`);
      control.controls.siparisMiktari.markAsTouched();
      return false;
    }

    return true;
  }

  private resolveLineOrderQuantity(kalem: KalemFormValue): number {
    const resolvedQuantity = Number(kalem.cozumMiktari ?? 0);

    if (Number.isFinite(resolvedQuantity) && resolvedQuantity > 0) {
      return resolvedQuantity;
    }

    return Number(kalem.siparisMiktari ?? 0);
  }

  private resolveLineGreenGrocerCase(
    kalem: KalemFormValue,
    quantity: number,
  ): GreenGrocerOrderLineSnapshotHttpRequest | null {
    if (!this.isGreenGrocerOrder() || !kalem.greenGrocerCase) {
      return null;
    }

    const estimatedQuantity = Number(kalem.greenGrocerCase.estimatedQuantity ?? 0);

    if (!Number.isFinite(estimatedQuantity) || Math.abs(estimatedQuantity - quantity) > 0.0001) {
      return null;
    }

    return kalem.greenGrocerCase;
  }

  private buildGreenGrocerCaseSnapshot(
    resolution: GreenGrocerProductCaseResolutionDto,
    estimatedQuantity: number,
    outputUnit: string,
  ): GreenGrocerOrderLineSnapshotHttpRequest {
    return {
      inputQuantity: Number(resolution.inputQuantity ?? 0),
      inputMode: resolution.inputMode,
      conversionMode: resolution.conversionMode,
      microUnit: outputUnit,
      estimatedQuantity,
      averageKgPerCase: resolution.averageKgPerCase ?? null,
      unitsPerCase: resolution.unitsPerCase ?? null,
      averageSource: resolution.averageSource ?? null,
      averageRecordCount: resolution.averageRecordCount ?? null,
      averageCaseCount: resolution.averageCaseCount ?? null,
      coefficientOfVariation: resolution.coefficientOfVariation ?? null,
      confidence: resolution.confidence,
      requiresManualApproval:
        this.greenGrocerRequireOrderUserManualApproval && resolution.requiresManualApproval,
      allowOrderLinking: resolution.isOrderLinkable,
      overDeliveryTolerancePercent: resolution.overDeliveryTolerancePercent ?? 20,
      severeOverDeliveryMultiplier: resolution.severeOverDeliveryMultiplier ?? 1.5,
      calculationTier: resolution.calculationTier ?? null,
      averageWindowDaysUsed: resolution.averageWindowDaysUsed ?? null,
      labelAgeDays: resolution.labelAgeDays ?? null,
      priorAverageKgPerCase: resolution.priorAverageKgPerCase ?? null,
      driftPercent: resolution.driftPercent ?? null,
      manualApprovalConfirmed: false,
      approvedKgPerCase: null,
    };
  }

  private getInputModeLabel(value: string | null | undefined): string {
    switch (value) {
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
        return value?.trim().toLocaleLowerCase('tr-TR') || 'miktar';
    }
  }

  private formatQuantity(value: number | null | undefined): string {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return '-';
    }

    return new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
    }).format(value);
  }

  private loadWarehouseOptions(): void {
    const requestId = ++this.warehouseOptionsRequestId;
    this.warehouseOptionsLoading.set(true);
    this.warehouseOptionsError.set('');
    this.warehouseSelect.disable({ emitEvent: false });

    this.aramaService
      .searchSourceWarehouses(undefined, 100)
      .pipe(
        finalize(
          () =>
            requestId === this.warehouseOptionsRequestId && this.warehouseOptionsLoading.set(false),
        ),
      )
      .subscribe({
        next: (results: IFurpaSourceWarehouseSearchItemApiDto[]) => {
          if (requestId !== this.warehouseOptionsRequestId) {
            return;
          }

          const normalizedResults = this.normalizeWarehouses(results ?? []);
          this.warehouseOptions.set(normalizedResults);
          this.warehouseSelect.enable({ emitEvent: false });

          if (normalizedResults.length === 0) {
            this.warehouseOptionsError.set('Depo listesi getirilemedi.');
          }
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.warehouseOptionsRequestId) {
            return;
          }

          this.warehouseSelect.enable({ emitEvent: false });
          this.warehouseOptionsError.set(
            this.resolveErrorMessage(error, 'Depo listesi alinamadi.'),
          );
        },
      });
  }

  private normalizeWarehouses(
    results: IFurpaSourceWarehouseSearchItemApiDto[],
  ): IFurpaSourceWarehouseSearchItemApiDto[] {
    const uniqueWarehouses = new Map<number, IFurpaSourceWarehouseSearchItemApiDto>();

    for (const warehouse of results) {
      if (
        !Number.isFinite(warehouse.sourceWarehouseNo) ||
        uniqueWarehouses.has(warehouse.sourceWarehouseNo)
      ) {
        continue;
      }

      uniqueWarehouses.set(warehouse.sourceWarehouseNo, warehouse);
    }

    return Array.from(uniqueWarehouses.values()).sort(
      (left, right) => left.sourceWarehouseNo - right.sourceWarehouseNo,
    );
  }

  private normalizeStocks(
    results: IFurpaProductSearchItemApiDto[],
  ): IFurpaProductSearchItemApiDto[] {
    const uniqueStocks = new Map<string, IFurpaProductSearchItemApiDto>();

    for (const stock of results) {
      if (!stock.stockCode?.trim()) continue;
      const key = orderSearchKey(stock.stockCode, stock.unitName);

      if (!key || uniqueStocks.has(key)) {
        continue;
      }

      uniqueStocks.set(key, stock);
    }

    return Array.from(uniqueStocks.values()).sort((left, right) =>
      (left.stockName ?? '').localeCompare(right.stockName ?? '', 'tr'),
    );
  }

  private normalizeRecommendedKalemler(
    results: SuggestedWarehouseOrderCreateLineDto[],
  ): SuggestedWarehouseOrderCreateLineDto[] {
    const uniqueKalemler = new Map<string, SuggestedWarehouseOrderCreateLineDto>();

    for (const kalem of results) {
      const stokKodu = kalem.stockCode?.trim();
      const key = stokKodu?.toLocaleUpperCase('tr-TR');

      if (!stokKodu || !key || uniqueKalemler.has(key)) {
        continue;
      }

      uniqueKalemler.set(key, {
        ...kalem,
        stockCode: stokKodu,
        stockName: kalem.stockName?.trim() ?? '',
        barcode: kalem.barcode?.trim() ?? '',
        modelCode: kalem.modelCode?.trim() ?? '',
        unitMultiplier: this.normalizePositiveNumber(kalem.unitMultiplier ?? null) ?? 1,
        packageFactor: this.normalizePositiveNumber(kalem.packageFactor ?? null),
        description: kalem.description?.trim() ?? '',
        packageCode: kalem.packageCode?.trim() ?? '',
        projectCode: kalem.projectCode?.trim() ?? '',
        responsibilityCenter: kalem.responsibilityCenter?.trim() ?? '',
      });
    }

    return Array.from(uniqueKalemler.values()).sort((left, right) =>
      (left.stockName || left.stockCode).localeCompare(right.stockName || right.stockCode, 'tr'),
    );
  }

  private normalizeSourceWarehouseProducts(
    results: SuggestedWarehouseSourceProductDto[],
  ): SuggestedWarehouseSourceProductDto[] {
    const uniqueKalemler = new Map<string, SuggestedWarehouseSourceProductDto>();

    for (const kalem of results) {
      const stockCode = kalem.stockCode?.trim();
      const key = stockCode?.toLocaleUpperCase('tr-TR');

      if (!stockCode || !key || uniqueKalemler.has(key)) {
        continue;
      }

      uniqueKalemler.set(key, {
        ...kalem,
        stockCode,
        stockName: kalem.stockName?.trim() ?? '',
        modelCode: kalem.modelCode?.trim() ?? '',
        modelName: kalem.modelName?.trim() ?? '',
        unitName: kalem.unitName?.trim() ?? '',
        secondaryUnitName: kalem.secondaryUnitName?.trim() ?? '',
        unitMultiplier: this.normalizePositiveNumber(kalem.unitMultiplier ?? null),
        packageFactor: this.normalizePositiveNumber(kalem.packageFactor ?? null),
        sourceWarehouseName: kalem.sourceWarehouseName?.trim() ?? '',
        barcode: kalem.barcode?.trim() ?? '',
        caseBarcode: kalem.caseBarcode?.trim() ?? '',
        quantity: 0,
        recommendedQuantity: 0,
        unitPrice: kalem.unitPrice ?? 0,
        unitPointer: kalem.unitPointer ?? 1,
      });
    }

    return Array.from(uniqueKalemler.values()).sort((left, right) =>
      (left.stockName || left.stockCode).localeCompare(right.stockName || right.stockCode, 'tr'),
    );
  }

  private resolveRecommendedQuantity(kalem: IFurpaCreateWarehouseOrderLineRequestApiDto): number {
    return (
      this.normalizePositiveNumber(kalem.recommendedQuantity) ??
      this.normalizePositiveNumber(kalem.quantity) ??
      this.normalizePositiveNumber(kalem.unitPointer) ??
      1
    );
  }

  private normalizePositiveNumber(value: number | null | undefined): number | null {
    if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) {
      return null;
    }

    return value;
  }

  private roundQuantity(value: number): number {
    return Math.round(value * 1000) / 1000;
  }

  private resolveWarehouseContact(warehouse: IFurpaSourceWarehouseSearchItemApiDto): string {
    return warehouse.sourceWarehouseName?.trim() || '';
  }

  private getCurrentDisplayName(): string {
    return trimToMaxLength(this.authService.currentUser()?.displayName, 25) || 'Kullanici';
  }

  private resolveRequestWarehouseNo(): number | undefined {
    const adminWarehouseNo = this.isAdminUser()
      ? toPositiveWarehouseNo(this.controls.adminWarehouseNo.value)
      : null;

    return adminWarehouseNo ?? getCurrentWarehouseNo(this.authService.currentUser()) ?? undefined;
  }

  private resolveCreateInWarehouseNo(): number | undefined {
    return this.isAdminUser()
      ? (toPositiveWarehouseNo(this.controls.adminWarehouseNo.value) ?? undefined)
      : undefined;
  }

  private normalizeOptionalText(value: string): string | null {
    const normalizedValue = value.trim();
    return normalizedValue ? normalizedValue : null;
  }

  private resolveIncludeDelisted(): boolean | undefined {
    return this.hideDelistedProducts ? false : undefined;
  }

  private resolveErrorMessage(error: HttpErrorResponse, fallback: string): string {
    return resolveHttpErrorMessage(error, fallback);
  }
}
