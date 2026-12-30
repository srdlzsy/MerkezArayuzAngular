import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import type {
  CompanyOrderCustomerProductDto,
  IFurpaCustomerSearchItemApiDto,
  IFurpaCreateCompanyOrderRequestApiDto,
  IFurpaCreateCompanyOrderLineRequestApiDto,
  IFurpaProductSearchItemApiDto,
} from '@interfaces';
import { finalize } from 'rxjs';

import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { formatDateOnly } from '../../../../../core/api/furpa-merkez-api.utils';
import { SiparisIslemleriService } from '../../../../../core/api/module-services/siparis-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { BrowserCreateDraftBarComponent } from '../../../core/browser-create-draft/browser-create-draft-bar.component';
import { productLineConflict } from '../../../core/product-line-merge';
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

interface KalemFormValue {
  stokKodu: string;
  stokIsmi: string;
  barkodu: string;
  birim: string;
  birimKatsayisi: number | null;
  ikinciBirim: string;
  koliKatsayisi: number | null;
  koliBarkodu: string;
  siparisMiktari: number | null;
  onerilenMiktar: number | null;
  birimFiyati: number | null;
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
  siparisMiktari: FormControl<number | null>;
  onerilenMiktar: FormControl<number | null>;
  birimFiyati: FormControl<number | null>;
  aciklama: FormControl<string>;
  skt: FormControl<string>;
  modelKodu: FormControl<string>;
}>;

type KalemDraftValue = ReturnType<KalemFormGroup['getRawValue']>;

interface VerilenFirmaSiparisDraftPayload {
  form: {
    muhatapFirmaCariKod: string;
    muhatapFirmaUnvani: string;
    muhatapAdSoyad: string;
    orderDate: string;
    deliveryDate: string;
    description1: string;
    description2: string;
    deliverer: string;
    receiver: string;
    adminWarehouseNo: number | null;
    kalemler: KalemDraftValue[];
  };
  selectedCustomer: IFurpaCustomerSearchItemApiDto | null;
}

@Component({
  selector: 'app-verilen-firma-siparisleri-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BrowserCreateDraftBarComponent, CreateWorkflowBarComponent],
  templateUrl: './verilen-firma-siparisleri-create.component.html',
  styleUrl: './verilen-firma-siparisleri-create.component.scss',
})
export class VerilenFirmaSiparisleriCreateComponent extends DocsTaskDialogBase {
  private readonly aramaService = inject(AramaService);
  private readonly siparisIslemleriService = inject(SiparisIslemleriService);
  private readonly authService = inject(AuthService);
  private readonly pendingStore = inject(SafeCreatePendingStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly today = formatDateOnly(new Date());
  private readonly safeCreateRetry =
    new SafeCreateRetryDraft<IFurpaCreateCompanyOrderRequestApiDto>({
      store: this.pendingStore,
      resolveScope: (request) =>
        buildSafeCreatePendingScope(
          this.authService.currentUser(),
          'siparis-islemleri.verilen-firma-siparisleri.create',
          request,
        ),
    });

  protected readonly page: DocsContentPage = DOCS_PAGES['verilen-firma-siparisleri'];
  protected readonly customerQuery = new FormControl('', { nonNullable: true });
  protected readonly stockQuery = new FormControl(
    { value: '', disabled: true },
    { nonNullable: true },
  );
  protected readonly customerProductsQuery = new FormControl(
    { value: '', disabled: true },
    { nonNullable: true },
  );
  protected readonly customerResults = signal<IFurpaCustomerSearchItemApiDto[]>([]);
  protected readonly stockResults = signal<IFurpaProductSearchItemApiDto[]>([]);
  protected readonly hideDelistedProducts = true;
  protected readonly customerProducts = signal<CompanyOrderCustomerProductDto[]>([]);
  protected readonly selectedCustomer = signal<IFurpaCustomerSearchItemApiDto | null>(null);
  protected readonly customerLoading = signal(false);
  protected readonly stockLoading = signal(false);
  protected readonly customerProductsLoading = signal(false);
  protected readonly recommendedKalemlerLoading = signal(false);
  protected readonly customerError = signal('');
  protected readonly stockError = signal('');
  protected readonly customerProductsError = signal('');
  protected readonly submitError = signal('');
  protected readonly safeCreateFailure = signal<SafeCreateFailure | null>(null);
  protected readonly submitting = signal(false);
  protected readonly isAdminUser = computed(() =>
    currentUserCanUseAllWarehouses(
      this.authService.currentUser(),
      buildAllWarehousesPermissionCode(this.page.id, this.page.baseRouteOrFile),
    ),
  );
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser()),
  );
  private customerRequestId = 0;
  private stockRequestId = 0;
  private customerProductsRequestId = 0;
  private recommendedKalemlerRequestId = 0;

  protected readonly controls = {
    muhatapFirmaCariKod: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    muhatapFirmaUnvani: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    muhatapAdSoyad: new FormControl('', {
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
    description1: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(50)],
    }),
    description2: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(50)],
    }),
    deliverer: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] }),
    receiver: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] }),
    adminWarehouseNo: new FormControl<number | null>(null),
    kalemler: new FormArray<KalemFormGroup>([]),
  };
  protected readonly form = new FormGroup(this.controls);

  constructor() {
    super();
    effect(() => {
      const hasCustomer = !!this.selectedCustomer();
      if (hasCustomer) {
        this.stockQuery.enable({ emitEvent: false });
        this.customerProductsQuery.enable({ emitEvent: false });
      } else {
        this.stockQuery.disable({ emitEvent: false });
        this.customerProductsQuery.disable({ emitEvent: false });
      }
    });

    this.setupBrowserDraft<VerilenFirmaSiparisDraftPayload>({
      user: this.authService.currentUser(),
      moduleCode: 'orders',
      operationCode: 'verilen-firma-siparisleri.create',
      changes$: this.form.valueChanges,
      capture: () => ({
        form: this.form.getRawValue(),
        selectedCustomer: this.selectedCustomer(),
      }),
      restore: (payload) => this.restoreBrowserDraft(payload),
      reset: () => this.resetBrowserDraftForm(),
      isMeaningful: (payload) =>
        !!payload.selectedCustomer ||
        payload.form.kalemler.length > 0 ||
        !!payload.form.muhatapAdSoyad.trim() ||
        !!payload.form.description1.trim(),
      title: (payload) =>
        payload.selectedCustomer
          ? this.getCustomerLabel(payload.selectedCustomer)
          : 'Yeni firma siparisi',
      lineCount: (payload) => payload.form.kalemler.length,
      warehouseNo: () => this.resolveRequestWarehouseNo(),
    });
  }

  protected get kalemler(): FormArray<KalemFormGroup> {
    return this.controls.kalemler;
  }

  protected searchCustomer(): void {
    const query = this.customerQuery.value.trim();

    if (this.customerLoading()) {
      return;
    }

    this.customerError.set('');
    this.customerResults.set([]);

    if (query.length < 2) {
      this.customerError.set('Firma aramak icin en az 2 karakter gir.');
      return;
    }

    const requestId = ++this.customerRequestId;
    this.customerLoading.set(true);

    this.aramaService
      .searchCustomerAccount(query)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => requestId === this.customerRequestId && this.customerLoading.set(false)),
      )
      .subscribe({
        next: (results: IFurpaCustomerSearchItemApiDto[]) => {
          if (requestId !== this.customerRequestId) {
            return;
          }

          const normalizedResults = this.normalizeCustomers(results ?? []);
          this.customerResults.set(normalizedResults);

          if (normalizedResults.length === 0) {
            this.customerError.set('Aramana uygun firma bulunamadi.');
          }
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.customerRequestId) {
            return;
          }

          this.customerError.set(this.resolveErrorMessage(error, 'Firma aramasi yapilamadi.'));
        },
      });
  }

  protected selectCustomer(customer: IFurpaCustomerSearchItemApiDto): void {
    const previousCariKod = this.selectedCustomer()?.customerCode?.trim() ?? '';
    const nextCariKod = customer.customerCode?.trim() ?? '';
    const customerChanged = previousCariKod !== nextCariKod;

    this.recommendedKalemlerRequestId++;
    this.recommendedKalemlerLoading.set(false);

    this.selectedCustomer.set(customer);
    this.controls.muhatapFirmaCariKod.setValue(nextCariKod);
    this.controls.muhatapFirmaUnvani.setValue(customer.customerDisplayName?.trim() ?? '');
    this.controls.muhatapAdSoyad.setValue(trimToMaxLength(customer.customerDisplayName, 25));
    this.controls.muhatapFirmaCariKod.markAsDirty();
    this.controls.muhatapFirmaUnvani.markAsDirty();
    this.controls.muhatapAdSoyad.markAsDirty();

    if (!this.controls.deliverer.value.trim()) {
      this.controls.deliverer.setValue(trimToMaxLength(customer.customerDisplayName, 25));
    }

    this.customerQuery.setValue(this.getCustomerLabel(customer));
    this.customerResults.set([]);
    this.customerError.set('');

    if (customerChanged) {
      this.stockQuery.setValue('');
      this.stockResults.set([]);
      this.stockError.set('');
      this.kalemler.clear();
      this.loadCustomerProducts();
    }
  }

  protected clearCustomer(): void {
    this.recommendedKalemlerRequestId++;
    this.selectedCustomer.set(null);
    this.controls.muhatapFirmaCariKod.setValue('');
    this.controls.muhatapFirmaUnvani.setValue('');
    this.controls.muhatapAdSoyad.setValue('');
    this.customerQuery.setValue('');
    this.customerResults.set([]);
    this.customerError.set('');
    this.stockQuery.setValue('');
    this.stockResults.set([]);
    this.stockError.set('');
    this.customerProductsQuery.setValue('');
    this.customerProducts.set([]);
    this.customerProductsError.set('');
    this.customerProductsLoading.set(false);
    this.recommendedKalemlerLoading.set(false);
    this.kalemler.clear();
  }

  protected loadCustomerProducts(): void {
    const customerCode = this.selectedCustomer()?.customerCode?.trim() ?? '';

    if (!customerCode || this.customerProductsLoading()) {
      return;
    }

    const requestId = ++this.customerProductsRequestId;
    this.customerProductsLoading.set(true);
    this.customerProductsError.set('');

    this.siparisIslemleriService
      .listIssuedCompanyOrderCustomerProducts({
        customerCode,
        warehouseNo: this.resolveRequestWarehouseNo(),
        search: this.customerProductsQuery.value,
        take: 500,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(
          () =>
            requestId === this.customerProductsRequestId && this.customerProductsLoading.set(false),
        ),
      )
      .subscribe({
        next: (products: CompanyOrderCustomerProductDto[]) => {
          if (requestId !== this.customerProductsRequestId) {
            return;
          }

          const normalizedProducts = this.normalizeCustomerProducts(products ?? []);
          this.customerProducts.set(normalizedProducts);

          if (!normalizedProducts.length) {
            this.customerProductsError.set('Secilen firma icin urun bulunamadi.');
          }
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.customerProductsRequestId) {
            return;
          }

          this.customerProductsError.set(
            this.resolveErrorMessage(error, 'Firma urunleri getirilemedi.'),
          );
        },
      });
  }

  protected searchStock(): void {
    const query = this.stockQuery.value.trim();

    if (this.stockLoading()) {
      return;
    }

    this.stockError.set('');
    this.stockResults.set([]);

    if (!this.selectedCustomer()) {
      this.stockError.set('Once muhatap firma secmelisin.');
      return;
    }

    if (query.length < 2) {
      this.stockError.set('Stok aramak icin en az 2 karakter gir.');
      return;
    }

    const requestId = ++this.stockRequestId;
    this.stockLoading.set(true);

    this.aramaService
      .searchStockByCustomerCode(
        query,
        this.selectedCustomer()?.customerCode ?? '',
        20,
        this.resolveIncludeDelisted(),
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => requestId === this.stockRequestId && this.stockLoading.set(false)),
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
        },
      });
  }

  protected addKalem(stock: IFurpaProductSearchItemApiDto): void {
    if (this.isUnavailableProduct(stock)) {
      this.stockError.set(
        `Bu urun pasif veya DLS durumunda oldugu icin firma siparisine eklenemez: ${stock.stockCode}`
      );
      return;
    }

    const normalizedStockCode = stock.stockCode.trim().toUpperCase();
    const existingControl = this.kalemler.controls.find(
      (control) =>
        control.controls.stokKodu.value.trim().toUpperCase() === normalizedStockCode,
    );

    if (existingControl) {
      const conflict = productLineConflict(existingControl.getRawValue(), stock.unitName);
      if (conflict) {
        this.stockError.set(`${normalizedStockCode} listede var. ${conflict}`);
        return;
      }
      const step = stock.unitMultiplier ?? existingControl.controls.birimKatsayisi.value ?? 1;
      const current = Number(existingControl.controls.siparisMiktari.value ?? 0);
      existingControl.controls.siparisMiktari.setValue(current + step);
      existingControl.controls.siparisMiktari.markAsDirty();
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

  protected addCustomerProductKalem(product: CompanyOrderCustomerProductDto): void {
    const normalizedStockCode = product.stockCode.trim().toUpperCase();
    const existingControl = this.kalemler.controls.find(
      (control) =>
        control.controls.stokKodu.value.trim().toUpperCase() === normalizedStockCode,
    );

    if (existingControl) {
      const conflict = productLineConflict(existingControl.getRawValue(), product.unitName, product.unitPrice);
      if (conflict) {
        this.customerProductsError.set(`${normalizedStockCode} listede var. ${conflict}`);
        return;
      }
      const step = this.resolveCustomerProductQuantity(product);
      const current = Number(existingControl.controls.siparisMiktari.value ?? 0);
      existingControl.controls.siparisMiktari.setValue(current + step);
      existingControl.controls.siparisMiktari.markAsDirty();
      return;
    }

    this.kalemler.push(this.createCustomerProductKalemFormGroup(product));
    this.customerProductsError.set('');
  }

  protected removeKalem(index: number): void {
    this.kalemler.removeAt(index);
  }

  protected loadRecommendedKalemler(): void {
    const customer = this.selectedCustomer();
    const cariKod = customer?.customerCode?.trim() ?? '';

    if (!cariKod || this.recommendedKalemlerLoading()) {
      return;
    }

    const requestId = ++this.recommendedKalemlerRequestId;
    this.recommendedKalemlerLoading.set(true);
    this.stockError.set('');

    this.siparisIslemleriService
      .getFirmaIcinOnerilenSiparisKalemleri(cariKod, this.resolveRequestWarehouseNo())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(
          () =>
            requestId === this.recommendedKalemlerRequestId &&
            this.recommendedKalemlerLoading.set(false),
        ),
      )
      .subscribe({
        next: (results: IFurpaCreateCompanyOrderLineRequestApiDto[]) => {
          if (
            requestId !== this.recommendedKalemlerRequestId ||
            (this.selectedCustomer()?.customerCode?.trim() ?? '') !== cariKod
          ) {
            return;
          }

          const normalizedKalemler = this.normalizeRecommendedKalemler(results ?? []);

          if (normalizedKalemler.length === 0) {
            this.stockError.set('Secilen firma icin onerilen kalem bulunamadi.');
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

            this.kalemler.push(this.createRecommendedKalemFormGroup(kalem));
          }

          this.stockQuery.setValue('');
          this.stockResults.set([]);
          this.stockError.set('');
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.recommendedKalemlerRequestId) {
            return;
          }

          this.stockError.set(
            this.resolveErrorMessage(error, 'Secilen firmanin onerilen kalemleri getirilemedi.'),
          );
        },
      });
  }

  protected submit(): void {
    if (this.submitting() || this.safeCreateFailure()?.blocksSubmit) {
      return;
    }

    this.submitError.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
    }

    if (!this.selectedCustomer()) {
      this.customerError.set('Muhatap firma secilmelidir.');
    }

    if (this.kalemler.length === 0) {
      this.stockError.set('Siparis icin en az bir kalem eklemelisin.');
    }

    const unavailableLine = this.kalemler.controls.find((control) =>
      this.startsWithDls(control.controls.stokIsmi.value),
    );
    if (unavailableLine) {
      this.submitError.set(
        `Pasif veya DLS urun firma siparisinde kullanilamaz: ${unavailableLine.controls.stokKodu.value}`,
      );
      return;
    }

    if (this.form.invalid || !this.selectedCustomer() || this.kalemler.length === 0) {
      return;
    }

    this.submitting.set(true);

    this.siparisIslemleriService
      .createVerilenSiparis(this.buildRequest())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: () => {
          this.safeCreateRetry.reset();
          this.completeBrowserDraft();
          this.close({ created: true });
        },
        error: (error: HttpErrorResponse) => {
          this.applySafeCreateFailure(error, 'Verilen siparis kaydedilirken hata olustu.');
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
      (total, control) => total + Number(control.controls.siparisMiktari.value ?? 0),
      0,
    );
  }

  protected getCustomerLabel(customer: IFurpaCustomerSearchItemApiDto): string {
    const selectionLabel = customer.selectionLabel?.trim();
    if (selectionLabel) {
      return selectionLabel;
    }

    const code = customer.customerCode?.trim() || '';
    const name =
      customer.customerDisplayName?.trim() ||
      customer.customerName?.trim() ||
      customer.customerTitle?.trim() ||
      'Firma';
    return code ? `${code} - ${name}` : name;
  }

  protected readonly trackByCustomer = (
    _index: number,
    customer: IFurpaCustomerSearchItemApiDto,
  ): string => customer.customerCode?.trim() || customer.customerDisplayName?.trim() || `${_index}`;

  protected readonly trackByStock = (
    _index: number,
    stock: IFurpaProductSearchItemApiDto,
  ): string => stock.stockCode?.trim() || stock.barcode?.trim() || `${_index}`;

  protected readonly trackByCustomerProduct = (
    _index: number,
    product: CompanyOrderCustomerProductDto,
  ): string => product.stockCode?.trim() || product.barcode?.trim() || `${_index}`;

  protected readonly trackByKalem = (index: number, control: KalemFormGroup): string =>
    control.controls.stokKodu.value.trim() || `${index}`;

  protected hasPackageInput(control: KalemFormGroup): boolean {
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
    const packageFactor = Number(control.controls.koliKatsayisi.value ?? 0);
    const quantity = Number(control.controls.siparisMiktari.value ?? 0);
    const unitName = control.controls.birim.value.trim() || 'birim';

    if (
      !Number.isFinite(packageFactor) ||
      packageFactor <= 1 ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      return '';
    }

    const ratio = quantity / packageFactor;

    if (Math.abs(ratio - Math.round(ratio)) < 0.0001) {
      return '';
    }

    return `Koli ici ${this.formatQuantity(packageFactor)} ${unitName}. Girilen miktar koli kati degil.`;
  }

  private createKalemFormGroup(stock: IFurpaProductSearchItemApiDto): KalemFormGroup {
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
      koliKatsayisi: new FormControl<number | null>(
        this.normalizePositiveNumber(stock.secondaryUnitMultiplier ?? null),
      ),
      koliBarkodu: new FormControl('', { nonNullable: true }),
      siparisMiktari: new FormControl<number | null>(1, {
        validators: [Validators.required, Validators.min(0.01)],
      }),
      onerilenMiktar: new FormControl<number | null>(0),
      birimFiyati: new FormControl<number | null>(0),
      aciklama: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
      skt: new FormControl('', { nonNullable: true }),
      modelKodu: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] }),
    });
  }

  private createRecommendedKalemFormGroup(
    kalem: IFurpaCreateCompanyOrderLineRequestApiDto,
  ): KalemFormGroup {
    const siparisMiktari = this.resolveRecommendedQuantity(kalem);

    return new FormGroup({
      stokKodu: new FormControl(kalem.stockCode?.trim() ?? '', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      stokIsmi: new FormControl('', { nonNullable: true }),
      barkodu: new FormControl('', { nonNullable: true }),
      birim: new FormControl('', { nonNullable: true }),
      birimKatsayisi: new FormControl<number | null>(kalem.unitPointer ?? 1),
      ikinciBirim: new FormControl('', { nonNullable: true }),
      koliKatsayisi: new FormControl<number | null>(null),
      koliBarkodu: new FormControl('', { nonNullable: true }),
      siparisMiktari: new FormControl<number | null>(siparisMiktari, {
        validators: [Validators.required, Validators.min(0.01)],
      }),
      onerilenMiktar: new FormControl<number | null>(kalem.recommendedQuantity ?? 0),
      birimFiyati: new FormControl<number | null>(kalem.unitPrice ?? 0),
      aciklama: new FormControl(kalem.description1?.trim() ?? '', { nonNullable: true }),
      skt: new FormControl('', { nonNullable: true }),
      modelKodu: new FormControl(trimToMaxLength(kalem.packageCode, 25), {
        nonNullable: true,
        validators: [Validators.maxLength(25)],
      }),
    });
  }

  private createCustomerProductKalemFormGroup(
    product: CompanyOrderCustomerProductDto,
  ): KalemFormGroup {
    const packageFactor = this.resolveProductUnitMultiplier(product);
    const quantity = this.resolveCustomerProductQuantity(product);

    return new FormGroup({
      stokKodu: new FormControl(product.stockCode?.trim() ?? '', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      stokIsmi: new FormControl(product.stockName?.trim() ?? '', { nonNullable: true }),
      barkodu: new FormControl(product.barcode?.trim() ?? '', { nonNullable: true }),
      birim: new FormControl(product.unitName?.trim() ?? '', { nonNullable: true }),
      birimKatsayisi: new FormControl<number | null>(product.unitPointer ?? 1),
      ikinciBirim: new FormControl(product.secondaryUnitName?.trim() ?? '', { nonNullable: true }),
      koliKatsayisi: new FormControl<number | null>(packageFactor),
      koliBarkodu: new FormControl(product.caseBarcode?.trim() ?? '', { nonNullable: true }),
      siparisMiktari: new FormControl<number | null>(quantity, {
        validators: [Validators.required, Validators.min(0.01)],
      }),
      onerilenMiktar: new FormControl<number | null>(product.recommendedQuantity ?? 0),
      birimFiyati: new FormControl<number | null>(product.unitPrice ?? 0),
      aciklama: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
      skt: new FormControl('', { nonNullable: true }),
      modelKodu: new FormControl(trimToMaxLength(product.modelCode, 25), {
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
      siparisMiktari: new FormControl<number | null>(value.siparisMiktari ?? 1, {
        validators: [Validators.required, Validators.min(0.01)],
      }),
      onerilenMiktar: new FormControl<number | null>(value.onerilenMiktar ?? 0),
      birimFiyati: new FormControl<number | null>(value.birimFiyati ?? 0),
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

  private restoreBrowserDraft(payload: VerilenFirmaSiparisDraftPayload): void {
    if (!payload?.form || !Array.isArray(payload.form.kalemler)) {
      throw new Error('Gecersiz firma siparis taslagi.');
    }

    const { kalemler, ...header } = payload.form;
    this.kalemler.clear({ emitEvent: false });
    this.form.patchValue(header, { emitEvent: false });
    kalemler.forEach((kalem) =>
      this.kalemler.push(this.createKalemFormGroupFromValue(kalem), { emitEvent: false }),
    );
    this.selectedCustomer.set(payload.selectedCustomer);
    this.customerQuery.setValue(
      payload.selectedCustomer ? this.getCustomerLabel(payload.selectedCustomer) : '',
      { emitEvent: false },
    );
    this.customerProducts.set([]);
    this.customerProductsQuery.setValue('', { emitEvent: false });
    this.customerResults.set([]);
    this.stockResults.set([]);
    this.customerError.set('');
    this.stockError.set('');
    this.submitError.set('');
    this.safeCreateRetry.reset();
  }

  private resetBrowserDraftForm(): void {
    this.kalemler.clear({ emitEvent: false });
    this.form.reset(
      {
        muhatapFirmaCariKod: '',
        muhatapFirmaUnvani: '',
        muhatapAdSoyad: '',
        orderDate: this.today,
        deliveryDate: this.today,
        description1: '',
        description2: '',
        deliverer: '',
        receiver: '',
        adminWarehouseNo: null,
      },
      { emitEvent: false },
    );
    this.selectedCustomer.set(null);
    this.customerProducts.set([]);
    this.customerQuery.setValue('', { emitEvent: false });
    this.stockQuery.setValue('', { emitEvent: false });
    this.customerProductsQuery.setValue('', { emitEvent: false });
    this.customerResults.set([]);
    this.stockResults.set([]);
    this.customerError.set('');
    this.stockError.set('');
    this.submitError.set('');
    this.safeCreateRetry.reset();
  }

  private buildRequest(): IFurpaCreateCompanyOrderRequestApiDto {
    const rawValue = this.form.getRawValue();

    return this.safeCreateRetry.withClientRequestId({
      warehouseNo: this.resolveRequestWarehouseNo(),
      customerCode: rawValue.muhatapFirmaCariKod.trim(),
      orderDate: rawValue.orderDate,
      deliveryDate: rawValue.deliveryDate,
      description1: trimToMaxLength(rawValue.description1, 50),
      description2: trimToMaxLength(rawValue.description2, 50),
      deliverer: trimToMaxLength(rawValue.deliverer, 25),
      receiver: trimToMaxLength(rawValue.receiver, 25),
      lines: rawValue.kalemler
        .filter((kalem) => Number(kalem.siparisMiktari ?? 0) > 0)
        .map((kalem) => this.mapKalem(kalem)),
    });
  }

  private mapKalem(kalem: KalemFormValue) {
    return {
      stockCode: kalem.stokKodu.trim(),
      quantity: Number(kalem.siparisMiktari ?? 0),
      recommendedQuantity: Number(kalem.onerilenMiktar ?? 0),
      unitPrice: Number(kalem.birimFiyati ?? 0),
      unitPointer: 1,
      description1: trimToMaxLength(kalem.aciklama, 50),
      description2: '',
      packageCode: trimToMaxLength(kalem.modelKodu, 25),
      projectCode: '',
      customerResponsibilityCenter: '',
      productResponsibilityCenter: '',
    };
  }

  private normalizeCustomers(
    results: IFurpaCustomerSearchItemApiDto[],
  ): IFurpaCustomerSearchItemApiDto[] {
    const uniqueCustomers = new Map<string, IFurpaCustomerSearchItemApiDto>();

    for (const customer of results) {
      const key = customer.customerCode?.trim();
      if (!key || uniqueCustomers.has(key)) {
        continue;
      }

      uniqueCustomers.set(key, customer);
    }

    return Array.from(uniqueCustomers.values()).sort((left, right) =>
      (left.customerDisplayName ?? '').localeCompare(right.customerDisplayName ?? '', 'tr'),
    );
  }

  private normalizeStocks(
    results: IFurpaProductSearchItemApiDto[],
  ): IFurpaProductSearchItemApiDto[] {
    const uniqueStocks = new Map<string, IFurpaProductSearchItemApiDto>();

    for (const stock of results) {
      const key = stock.stockCode?.trim().toLocaleUpperCase('tr-TR');

      if (!key || uniqueStocks.has(key) || this.isUnavailableProduct(stock)) {
        continue;
      }

      uniqueStocks.set(key, stock);
    }

    return Array.from(uniqueStocks.values()).sort((left, right) =>
      (left.stockName ?? '').localeCompare(right.stockName ?? '', 'tr'),
    );
  }

  private normalizeCustomerProducts(
    products: CompanyOrderCustomerProductDto[],
  ): CompanyOrderCustomerProductDto[] {
    const uniqueProducts = new Map<string, CompanyOrderCustomerProductDto>();

    for (const product of products) {
      const stockCode = product.stockCode?.trim();
      const key = stockCode?.toLocaleUpperCase('tr-TR');

      if (
        !stockCode ||
        !key ||
        uniqueProducts.has(key) ||
        this.startsWithDls(product.stockName)
      ) {
        continue;
      }

      uniqueProducts.set(key, {
        ...product,
        stockCode,
        stockName: product.stockName?.trim() ?? '',
        modelCode: product.modelCode?.trim() ?? '',
        modelName: product.modelName?.trim() ?? '',
        unitName: product.unitName?.trim() ?? '',
        secondaryUnitName: product.secondaryUnitName?.trim() ?? '',
        barcode: product.barcode?.trim() ?? '',
        caseBarcode: product.caseBarcode?.trim() ?? '',
      });
    }

    return Array.from(uniqueProducts.values()).sort((left, right) =>
      (left.stockName ?? '').localeCompare(right.stockName ?? '', 'tr'),
    );
  }

  private normalizeRecommendedKalemler(
    results: IFurpaCreateCompanyOrderLineRequestApiDto[],
  ): IFurpaCreateCompanyOrderLineRequestApiDto[] {
    const uniqueKalemler = new Map<string, IFurpaCreateCompanyOrderLineRequestApiDto>();

    for (const kalem of results) {
      const stokKodu = kalem.stockCode?.trim();
      const key = stokKodu?.toLocaleUpperCase('tr-TR');

      if (!stokKodu || !key || uniqueKalemler.has(key)) {
        continue;
      }

      uniqueKalemler.set(key, {
        ...kalem,
        stockCode: stokKodu,
        description1: kalem.description1?.trim() ?? '',
        description2: kalem.description2?.trim() ?? '',
        packageCode: kalem.packageCode?.trim() ?? '',
        projectCode: kalem.projectCode?.trim() ?? '',
        customerResponsibilityCenter: kalem.customerResponsibilityCenter?.trim() ?? '',
        productResponsibilityCenter: kalem.productResponsibilityCenter?.trim() ?? '',
      });
    }

    return Array.from(uniqueKalemler.values()).sort((left, right) =>
      (left.stockCode ?? '').localeCompare(right.stockCode ?? '', 'tr'),
    );
  }

  private resolveRecommendedQuantity(kalem: IFurpaCreateCompanyOrderLineRequestApiDto): number {
    return (
      this.normalizePositiveNumber(kalem.recommendedQuantity) ??
      this.normalizePositiveNumber(kalem.quantity) ??
      this.normalizePositiveNumber(kalem.unitPointer) ??
      1
    );
  }

  private resolveCustomerProductQuantity(product: CompanyOrderCustomerProductDto): number {
    return (
      this.normalizePositiveNumber(product.quantity) ??
      this.normalizePositiveNumber(product.recommendedQuantity) ??
      this.normalizePositiveNumber(product.minimumPurchaseQuantity) ??
      this.resolveProductUnitMultiplier(product) ??
      this.normalizePositiveNumber(product.unitPointer) ??
      1
    );
  }

  protected resolveProductUnitMultiplier(product: CompanyOrderCustomerProductDto): number | null {
    return (
      this.normalizePositiveNumber(product.unitMultiplier ?? null) ??
      this.normalizePositiveNumber(product.packageFactor ?? null) ??
      this.normalizePositiveNumber(product.secondaryUnitMultiplier ?? null)
    );
  }

  private normalizePositiveNumber(value: number | null): number | null {
    if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) {
      return null;
    }

    return value;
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

  private normalizeOptionalText(value: string): string | null {
    const normalizedValue = value.trim();
    return normalizedValue ? normalizedValue : null;
  }

  private resolveIncludeDelisted(): boolean {
    return false;
  }

  private isUnavailableProduct(stock: IFurpaProductSearchItemApiDto): boolean {
    return (
      stock.isPassive === true ||
      stock.isDelisted === true ||
      this.startsWithDls(stock.stockName)
    );
  }

  private startsWithDls(stockName: string | null | undefined): boolean {
    return stockName?.trimStart().toLocaleUpperCase('tr-TR').startsWith('DLS') === true;
  }

  private resolveRequestWarehouseNo(): number | undefined {
    const adminWarehouseNo = this.isAdminUser()
      ? toPositiveWarehouseNo(this.controls.adminWarehouseNo.value)
      : null;

    return adminWarehouseNo ?? getCurrentWarehouseNo(this.authService.currentUser()) ?? undefined;
  }

  private resolveErrorMessage(error: HttpErrorResponse, fallback: string): string {
    return resolveHttpErrorMessage(error, fallback);
  }
}
