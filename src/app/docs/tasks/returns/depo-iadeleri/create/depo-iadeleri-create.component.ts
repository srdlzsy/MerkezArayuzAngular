import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ScrollingModule } from '@angular/cdk/scrolling';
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
  IFurpaCreateWarehouseReturnRequestApiDto,
  ProductLookupItemDto,
  WarehouseReturnableProductsResponseDto,
  WarehouseReturnableProductDto
} from '@interfaces';
import { finalize } from 'rxjs';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { formatDateOnly } from '../../../../../core/api/furpa-merkez-api.utils';
import { IadeIslemleriService } from '../../../../../core/api/module-services/iade-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { BrowserCreateDraftBarComponent } from '../../../core/browser-create-draft/browser-create-draft-bar.component';
import { productLineConflict } from '../../../core/product-line-merge';
import { DocsTaskDialogBase } from '../../../core/task-dialog.base';
import {
  SafeCreateFailure,
  SafeCreateRetryDraft,
  classifySafeCreateFailure
} from '../../../core/safe-create-retry.helpers';
import { SafeCreatePendingStore, buildSafeCreatePendingScope } from '../../../core/safe-create-pending.store';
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
  stokKodu: string;
  stokIsmi: string;
  barkodu: string;
  birim: string;
  birimKatsayisi: number | null;
  miktar: number | null;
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
  miktar: FormControl<number | null>;
  aciklama: FormControl<string>;
  skt: FormControl<string>;
  modelKodu: FormControl<string>;
}>;

interface DepoIadeleriCreateDialogData {
  pageId?: string;
}

interface ReturnLineProduct {
  stockCode: string;
  stockName: string;
  barcode: string;
  unitName: string;
  unitMultiplier: number | null;
}

type KalemDraftValue = ReturnType<KalemFormGroup['getRawValue']>;

interface DepoIadeDraftPayload {
  form: {
    muhatapDepoNo: number | null;
    muhatapAdSoyad: string;
    transitWarehouseNo: number | null;
    movementDate: string;
    documentDate: string;
    adminWarehouseNo: number | null;
    documentNo: string;
    description: string;
    kalemler: KalemDraftValue[];
  };
  selectedWarehouse: IFurpaWarehouseSearchItemApiDto | null;
}

@Component({
  selector: 'app-depo-iadeleri-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ScrollingModule, BrowserCreateDraftBarComponent, CreateWorkflowBarComponent],
  templateUrl: './depo-iadeleri-create.component.html',
  styleUrl: './depo-iadeleri-create.component.scss'
})
export class DepoIadeleriCreateComponent extends DocsTaskDialogBase {
  private readonly authService = inject(AuthService);
  private readonly pendingStore = inject(SafeCreatePendingStore);
  private readonly aramaService = inject(AramaService);
  private readonly iadeIslemleriService = inject(IadeIslemleriService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly today = formatDateOnly(new Date());
  private readonly safeCreateRetry = new SafeCreateRetryDraft<IFurpaCreateWarehouseReturnRequestApiDto>({
    store: this.pendingStore,
    resolveScope: (request) => buildSafeCreatePendingScope(
      this.authService.currentUser(),
      'warehouse-return.create',
      request
    )
  });

  protected readonly page: DocsContentPage =
    DOCS_PAGES[((this.data as DepoIadeleriCreateDialogData | null)?.pageId ?? 'giden-depo-iadeleri')] ??
    DOCS_PAGES['giden-depo-iadeleri'];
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
  protected readonly stockResults = signal<ProductLookupItemDto[]>([]);
  protected readonly returnableProducts = signal<WarehouseReturnableProductDto[]>([]);
  protected readonly returnableProductsPanelOpen = signal(false);
  protected readonly selectedReturnableProductCodes = signal<ReadonlySet<string>>(new Set());
  protected readonly selectedReturnableProductCount = computed(
    () => this.selectedReturnableProductCodes().size
  );
  protected hideDelistedProducts = false;
  protected readonly selectedWarehouse = signal<IFurpaWarehouseSearchItemApiDto | null>(null);
  protected readonly warehouseLoading = signal(false);
  protected readonly stockLoading = signal(false);
  protected readonly returnableProductsLoading = signal(false);
  protected readonly warehouseError = signal('');
  protected readonly stockError = signal('');
  protected readonly returnableProductsError = signal('');
  protected readonly submitError = signal('');
  protected readonly safeCreateFailure = signal<SafeCreateFailure | null>(null);
  protected readonly submitting = signal(false);
  private warehouseRequestId = 0;
  private stockRequestId = 0;
  private returnableProductsRequestId = 0;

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
    effect(() => {
      const hasWarehouse = !!this.selectedWarehouse();
      if (hasWarehouse) {
        this.stockQuery.enable({ emitEvent: false });
      } else {
        this.stockQuery.disable({ emitEvent: false });
      }
    });

    this.setupBrowserDraft<DepoIadeDraftPayload>({
      user: this.authService.currentUser(),
      moduleCode: 'returns',
      operationCode: 'depo-iadeleri.create',
      changes$: this.form.valueChanges,
      capture: () => ({
        form: this.form.getRawValue(),
        selectedWarehouse: this.selectedWarehouse()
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
          : 'Yeni depo iadesi',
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
    this.returnableProducts.set([]);
    this.returnableProductsError.set('');
    this.returnableProductsPanelOpen.set(false);
    this.selectedReturnableProductCodes.set(new Set());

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
    this.returnableProducts.set([]);
    this.returnableProductsError.set('');
    this.returnableProductsPanelOpen.set(false);
    this.selectedReturnableProductCodes.set(new Set());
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
      .searchStock(query, 20, this.resolveIncludeDelisted())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => requestId === this.stockRequestId && this.stockLoading.set(false))
      )
      .subscribe({
        next: (results: ProductLookupItemDto[]) => {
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

  protected closeStockResults(): void {
    // An outstanding search must not reopen a list the user explicitly dismissed.
    this.stockRequestId++;
    this.stockLoading.set(false);
    this.stockResults.set([]);
    this.stockError.set('');
  }

  protected loadReturnableProducts(): void {
    const query = this.stockQuery.value.trim();

    if (this.returnableProductsLoading()) {
      return;
    }

    this.returnableProductsError.set('');
    this.returnableProducts.set([]);
    this.returnableProductsPanelOpen.set(true);
    this.selectedReturnableProductCodes.set(new Set());

    if (!this.selectedWarehouse()) {
      this.returnableProductsError.set('Once muhatap depo secmelisin.');
      return;
    }

    const requestId = ++this.returnableProductsRequestId;
    this.returnableProductsLoading.set(true);

    this.iadeIslemleriService
      .listReturnableWarehouseProducts({
        warehouseNo: this.resolveRequestWarehouseNo(),
        targetWarehouseNo: this.selectedWarehouse()?.warehouseNo,
        search: query || undefined
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() =>
          requestId === this.returnableProductsRequestId && this.returnableProductsLoading.set(false)
        )
      )
      .subscribe({
        next: (response: WarehouseReturnableProductsResponseDto) => {
          if (requestId !== this.returnableProductsRequestId) {
            return;
          }

          const products = this.normalizeReturnableProducts(response.items ?? []);
          this.returnableProducts.set(products);

          if (products.length === 0) {
            this.returnableProductsError.set('Bu kaynak ve iade deposu icin uygun urun bulunamadi.');
          }
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.returnableProductsRequestId) {
            return;
          }

          this.returnableProductsError.set(
            this.resolveErrorMessage(error, 'Iade edilebilir urunler alinamadi.')
          );
        }
      });
  }

  protected addKalem(stock: ProductLookupItemDto): void {
    this.addKalemInternal(stock);
  }

  protected addReturnableKalem(stock: WarehouseReturnableProductDto): void {
    const selectedWarehouse = this.selectedWarehouse();

    if (!selectedWarehouse || selectedWarehouse.warehouseNo !== stock.returnWarehouseNo) {
      this.stockError.set(
        'Bu urun farkli bir iade deposuna ait. Ayri iade evragi olusturmalisin.'
      );
      return;
    }

    this.controls.muhatapDepoNo.setValue(stock.returnWarehouseNo);
    this.controls.muhatapDepoNo.markAsDirty();
    this.addKalemInternal(stock, false);
    this.removeReturnableProductSelection(stock);
  }

  protected closeReturnableProducts(): void {
    this.returnableProductsPanelOpen.set(false);
    this.selectedReturnableProductCodes.set(new Set());
  }

  protected isReturnableProductSelected(stock: WarehouseReturnableProductDto): boolean {
    return this.selectedReturnableProductCodes().has(this.getReturnableProductKey(stock));
  }

  protected toggleReturnableProduct(stock: WarehouseReturnableProductDto): void {
    const key = this.getReturnableProductKey(stock);
    const selectedCodes = new Set(this.selectedReturnableProductCodes());

    if (selectedCodes.has(key)) {
      selectedCodes.delete(key);
    } else {
      selectedCodes.add(key);
    }

    this.selectedReturnableProductCodes.set(selectedCodes);
  }

  protected toggleAllReturnableProducts(): void {
    if (this.selectedReturnableProductCount() === this.returnableProducts().length) {
      this.selectedReturnableProductCodes.set(new Set());
      return;
    }

    this.selectedReturnableProductCodes.set(
      new Set(this.returnableProducts().map((stock) => this.getReturnableProductKey(stock)))
    );
  }

  protected addSelectedReturnableProducts(): void {
    const selectedCodes = this.selectedReturnableProductCodes();
    const selectedProducts = this.returnableProducts().filter((stock) =>
      selectedCodes.has(this.getReturnableProductKey(stock))
    );

    for (const stock of selectedProducts) {
      this.addReturnableKalem(stock);
    }

    this.selectedReturnableProductCodes.set(new Set());
  }

  private addKalemInternal(stock: ReturnLineProduct, clearProductPickers = true): void {
    const normalizedStockCode = stock.stockCode.trim().toUpperCase();
    const existingControl = this.kalemler.controls.find(
      (control) => control.controls.stokKodu.value.trim().toUpperCase() === normalizedStockCode
    );

    if (existingControl) {
      const conflict = productLineConflict(existingControl.getRawValue(), stock.unitName);
      if (conflict) {
        this.stockError.set(`${normalizedStockCode} listede var. ${conflict}`);
        return;
      }
      const step = stock.unitMultiplier ?? existingControl.controls.birimKatsayisi.value ?? 1;
      const current = Number(existingControl.controls.miktar.value ?? 0);
      existingControl.controls.miktar.setValue(current + step);
      existingControl.controls.miktar.markAsDirty();
      this.finishProductAddition(clearProductPickers);
      return;
    }

    this.kalemler.push(this.createKalemFormGroup(stock));
    this.finishProductAddition(clearProductPickers);
  }

  private finishProductAddition(clearProductPickers: boolean): void {
    this.stockError.set('');
    this.returnableProductsError.set('');

    if (!clearProductPickers) {
      return;
    }

    this.stockQuery.setValue('');
    this.stockResults.set([]);
    this.returnableProducts.set([]);
    this.returnableProductsPanelOpen.set(false);
    this.selectedReturnableProductCodes.set(new Set());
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
      this.stockError.set('Iade icin en az bir kalem eklemelisin.');
    }

    if (this.form.invalid || !this.selectedWarehouse() || this.kalemler.length === 0) {
      return;
    }

    let request: IFurpaCreateWarehouseReturnRequestApiDto;
    try {
      request = this.buildRequest();
    } catch (error: unknown) {
      this.submitError.set(error instanceof Error ? error.message : 'Depo iadesi guvenli olarak hazirlanamadi.');
      return;
    }

    this.submitting.set(true);
    this.iadeIslemleriService
      .createDepoIade(request)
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
          this.applySafeCreateFailure(error, 'Depo iade kaydedilirken hata olustu.');
        }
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

  protected readonly trackByStock = (_index: number, stock: ProductLookupItemDto): string =>
    stock.stockCode?.trim() || stock.barcode?.trim() || `${_index}`;

  protected readonly trackByReturnableProduct = (
    _index: number,
    stock: WarehouseReturnableProductDto
  ): string =>
    stock.stockCode?.trim() || stock.barcode?.trim() || `${_index}`;

  protected readonly trackByKalem = (index: number, control: KalemFormGroup): string =>
    control.controls.stokKodu.value.trim() || `${index}`;

  protected getPackageUnitHint(stock: ReturnLineProduct): string {
    const multiplier = Number(stock.unitMultiplier ?? 0);

    if (!Number.isFinite(multiplier) || multiplier <= 1) {
      return '';
    }

    return `${multiplier} ${stock.unitName?.trim() || 'birim'}`;
  }

  private createKalemFormGroup(stock: ReturnLineProduct): KalemFormGroup {
    return new FormGroup({
      stokKodu: new FormControl(stock.stockCode?.trim() ?? '', {
        nonNullable: true,
        validators: [Validators.required]
      }),
      stokIsmi: new FormControl(stock.stockName?.trim() ?? '', { nonNullable: true }),
      barkodu: new FormControl(stock.barcode?.trim() ?? '', { nonNullable: true }),
      birim: new FormControl(stock.unitName?.trim() ?? '', { nonNullable: true }),
      birimKatsayisi: new FormControl(stock.unitMultiplier ?? null),
      miktar: new FormControl<number | null>(1, {
        validators: [Validators.required, Validators.min(0.01)]
      }),
      aciklama: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
      skt: new FormControl('', { nonNullable: true }),
      modelKodu: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] })
    });
  }

  private createKalemFormGroupFromValue(value: KalemDraftValue): KalemFormGroup {
    return new FormGroup({
      stokKodu: new FormControl(value.stokKodu ?? '', {
        nonNullable: true,
        validators: [Validators.required]
      }),
      stokIsmi: new FormControl(value.stokIsmi ?? '', { nonNullable: true }),
      barkodu: new FormControl(value.barkodu ?? '', { nonNullable: true }),
      birim: new FormControl(value.birim ?? '', { nonNullable: true }),
      birimKatsayisi: new FormControl<number | null>(value.birimKatsayisi ?? null),
      miktar: new FormControl<number | null>(value.miktar ?? 1, {
        validators: [Validators.required, Validators.min(0.01)]
      }),
      aciklama: new FormControl(value.aciklama ?? '', {
        nonNullable: true,
        validators: [Validators.maxLength(50)]
      }),
      skt: new FormControl(value.skt ?? '', { nonNullable: true }),
      modelKodu: new FormControl(value.modelKodu ?? '', {
        nonNullable: true,
        validators: [Validators.maxLength(25)]
      })
    });
  }

  private restoreBrowserDraft(payload: DepoIadeDraftPayload): void {
    if (!payload?.form || !Array.isArray(payload.form.kalemler)) {
      throw new Error('Gecersiz depo iade taslagi.');
    }

    const { kalemler, ...header } = payload.form;
    this.kalemler.clear({ emitEvent: false });
    this.form.patchValue(header, { emitEvent: false });
    kalemler.forEach((kalem) =>
      this.kalemler.push(this.createKalemFormGroupFromValue(kalem), { emitEvent: false })
    );
    this.selectedWarehouse.set(payload.selectedWarehouse);
    this.warehouseQuery.setValue(
      payload.selectedWarehouse ? this.getWarehouseLabel(payload.selectedWarehouse) : '',
      { emitEvent: false }
    );
    this.returnableProductsPanelOpen.set(false);
    this.returnableProducts.set([]);
    this.selectedReturnableProductCodes.set(new Set());
    this.warehouseResults.set([]);
    this.stockResults.set([]);
    this.warehouseError.set('');
    this.stockError.set('');
    this.submitError.set('');
    this.safeCreateRetry.reset();
  }

  private resetBrowserDraftForm(): void {
    this.kalemler.clear({ emitEvent: false });
    this.form.reset(
      {
        muhatapDepoNo: null,
        muhatapAdSoyad: '',
        transitWarehouseNo: 60,
        movementDate: this.today,
        documentDate: this.today,
        adminWarehouseNo: null,
        documentNo: '',
        description: ''
      },
      { emitEvent: false }
    );
    this.selectedWarehouse.set(null);
    this.returnableProductsPanelOpen.set(false);
    this.returnableProducts.set([]);
    this.selectedReturnableProductCodes.set(new Set());
    this.warehouseQuery.setValue('', { emitEvent: false });
    this.stockQuery.setValue('', { emitEvent: false });
    this.warehouseResults.set([]);
    this.stockResults.set([]);
    this.warehouseError.set('');
    this.stockError.set('');
    this.submitError.set('');
    this.safeCreateRetry.reset();
  }

  private buildRequest(): IFurpaCreateWarehouseReturnRequestApiDto {
    const rawValue = this.form.getRawValue();

    return this.safeCreateRetry.withClientRequestId({
      sourceWarehouseNo: this.resolveRequestWarehouseNo(),
      targetWarehouseNo: rawValue.muhatapDepoNo ?? 0,
      transitWarehouseNo: rawValue.transitWarehouseNo ?? 60,
      movementDate: rawValue.movementDate,
      documentDate: rawValue.documentDate,
      documentNo: trimToMaxLength(rawValue.documentNo, 25),
      description: trimToMaxLength(rawValue.description, 50),
      lines: rawValue.kalemler.map((kalem) => this.mapKalem(kalem))
    });
  }

  private mapKalem(kalem: KalemFormValue) {
    return {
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

  private normalizeStocks(results: ProductLookupItemDto[]): ProductLookupItemDto[] {
    const uniqueStocks = new Map<string, ProductLookupItemDto>();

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

  private normalizeReturnableProducts(
    results: WarehouseReturnableProductDto[]
  ): WarehouseReturnableProductDto[] {
    const uniqueProducts = new Map<string, WarehouseReturnableProductDto>();

    for (const product of results) {
      const key = product.stockCode?.trim().toLocaleUpperCase('tr-TR');

      if (!key || uniqueProducts.has(key)) {
        continue;
      }

      uniqueProducts.set(key, product);
    }

    return Array.from(uniqueProducts.values()).sort((left, right) =>
      (left.stockName ?? '').localeCompare(right.stockName ?? '', 'tr')
    );
  }

  private getReturnableProductKey(stock: WarehouseReturnableProductDto): string {
    return stock.stockCode.trim().toLocaleUpperCase('tr-TR');
  }

  private removeReturnableProductSelection(stock: WarehouseReturnableProductDto): void {
    const key = this.getReturnableProductKey(stock);

    if (!this.selectedReturnableProductCodes().has(key)) {
      return;
    }

    const selectedCodes = new Set(this.selectedReturnableProductCodes());
    selectedCodes.delete(key);
    this.selectedReturnableProductCodes.set(selectedCodes);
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


