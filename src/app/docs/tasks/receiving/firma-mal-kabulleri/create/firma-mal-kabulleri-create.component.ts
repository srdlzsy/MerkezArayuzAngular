import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import type {
  CompanyReceivingEDespatchPreviewDto,
  EDespatchCustomerSuggestionDto,
  EDespatchPreviewLineDto,
  IFurpaCustomerSearchItemApiDto,
  IFurpaCompanyOrderDetailApiDto,
  IFurpaCompanyOrderItemApiDto,
  IFurpaCreateCompanyReceiptRequestApiDto,
  IFurpaCreateCompanyReceiptResponseApiDto,
  IFurpaProductSearchItemApiDto,
} from '@interfaces';
import { finalize } from 'rxjs';

import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AramaService } from '../../../../../core/api/module-services/arama.service';
import { formatDateOnly } from '../../../../../core/api/furpa-merkez-api.utils';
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
import { MalKabulIslemleriService, TaslakService } from '@core/api/module-services';
import {
  buildAllWarehousesPermissionCode,
  currentUserCanUseAllWarehouses,
  formatCurrentWarehouseLabel,
  getCurrentWarehouseNo,
  toPositiveWarehouseNo
} from '../../../core/admin-warehouse.helpers';
import { CreateWorkflowBarComponent } from '../../../core/create-form/create-workflow-bar.component';
import {
  companyReceivingProductSourceDetails,
  companyReceivingProductTypeLabel,
  hasCompanyReceivingOperationWarning
} from './company-receiving-product-view.helpers';

interface KalemFormValue {
  taslakGuid: string;
  siparisGuid: string;
  siparisReferansi: string;
  stokKodu: string;
  stokIsmi: string;
  barkodu: string;
  birim: string;
  birimKatsayisi: number | null;
  birimFiyati: number | null;
  brutBirimFiyati: number | null;
  fiyatKaynagi: string;
  siparisMiktari: number | null;
  irsaliyeMiktari: number | null;
  fiiliKabulMiktari: number | null;
  aciklama: string;
  skt: string;
  modelKodu: string;
  kabulKararKodu: string;
  kabulKarari: string;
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
  birimFiyati: FormControl<number | null>;
  brutBirimFiyati: FormControl<number | null>;
  fiyatKaynagi: FormControl<string>;
  siparisMiktari: FormControl<number | null>;
  irsaliyeMiktari: FormControl<number | null>;
  fiiliKabulMiktari: FormControl<number | null>;
  aciklama: FormControl<string>;
  skt: FormControl<string>;
  modelKodu: FormControl<string>;
  kabulKararKodu: FormControl<string>;
  kabulKarari: FormControl<string>;
}>;

const ZERO_ACCEPTANCE_REQUIRED_CODE = 'COMPANY_RECEIVING_ZERO_ACCEPTANCE_REQUIRED';

const acceptedQuantityValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const maximumQuantity = 100000;
  const group = control as KalemFormGroup;
  const dispatchQuantity = Number(group.controls.irsaliyeMiktari.value ?? 0);
  const acceptedQuantity = Number(group.controls.fiiliKabulMiktari.value ?? 0);

  if (dispatchQuantity > maximumQuantity || acceptedQuantity > maximumQuantity) {
    return { quantityExceedsMaximum: true };
  }

  if (
    group.controls.kabulKararKodu.value.trim().toUpperCase() === ZERO_ACCEPTANCE_REQUIRED_CODE &&
    acceptedQuantity !== 0
  ) {
    return { zeroAcceptanceRequired: true };
  }

  return acceptedQuantity > dispatchQuantity ? { acceptedGreaterThanDispatch: true } : null;
};

const documentDateValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const movementDate = control.get('movementDate')?.value;
  const documentDate = control.get('documentDate')?.value;

  return movementDate && documentDate && documentDate > movementDate
    ? { documentDateAfterMovementDate: true }
    : null;
};

const positiveIntegerValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = Number(control.value);
  return Number.isInteger(value) && value > 0 ? null : { positiveInteger: true };
};

type KalemDraftValue = ReturnType<KalemFormGroup['getRawValue']>;

interface FirmaMalKabulDraftPayload {
  form: {
    muhatapFirmaCariKod: string;
    muhatapFirmaUnvani: string;
    muhatapAdSoyad: string;
    movementDate: string;
    documentDate: string;
    documentSerie: string;
    documentOrderNo: number | null;
    deliverer: string;
    receiver: string;
    description: string;
    allowOrderOverReceiving: boolean;
    autoCreateReturnForPartialAcceptance: boolean;
    adminWarehouseNo: number | null;
    kalemler: KalemDraftValue[];
  };
  selectedCustomer: IFurpaCustomerSearchItemApiDto | null;
}

@Component({
  selector: 'app-firma-mal-kabulleri-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BrowserCreateDraftBarComponent, CreateWorkflowBarComponent],
  templateUrl: './firma-mal-kabulleri-create.component.html',
  styleUrl: './firma-mal-kabulleri-create.component.scss'
})
export class FirmaMalKabulleriCreateComponent extends DocsTaskDialogBase {
  private readonly authService = inject(AuthService);
  private readonly pendingStore = inject(SafeCreatePendingStore);
  private readonly aramaService = inject(AramaService);
  private readonly taslakService = inject(TaslakService);
  private readonly malKabulIslemleriService = inject(MalKabulIslemleriService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly today = formatDateOnly(new Date());
  private readonly safeCreateRetry = new SafeCreateRetryDraft<IFurpaCreateCompanyReceiptRequestApiDto>({
    store: this.pendingStore,
    resolveScope: (request) => buildSafeCreatePendingScope(
      this.authService.currentUser(),
      'company-receiving.create',
      request
    )
  });

  protected readonly page: DocsContentPage = DOCS_PAGES['firma-mal-kabulleri'];
  protected readonly isAdminUser = computed(() =>
    currentUserCanUseAllWarehouses(
      this.authService.currentUser(),
      buildAllWarehousesPermissionCode(this.page.id, this.page.baseRouteOrFile)
    )
  );
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser())
  );
  protected readonly customerQuery = new FormControl('', { nonNullable: true });
  protected readonly stockQuery = new FormControl({ value: '', disabled: true }, { nonNullable: true });
  protected readonly officialDocumentQuery = new FormControl('', { nonNullable: true });
  protected readonly customerResults = signal<IFurpaCustomerSearchItemApiDto[]>([]);
  protected readonly stockResults = signal<IFurpaProductSearchItemApiDto[]>([]);
  protected readonly hideDelistedProducts = true;
  protected readonly selectedCustomer = signal<IFurpaCustomerSearchItemApiDto | null>(null);
  protected readonly officialDocumentPreview = signal<CompanyReceivingEDespatchPreviewDto | null>(null);
  protected readonly customerLoading = signal(false);
  protected readonly stockLoading = signal(false);
  protected readonly orderLoading = signal(false);
  protected readonly officialDocumentLoading = signal(false);
  protected readonly customerError = signal('');
  protected readonly stockError = signal('');
  protected readonly orderError = signal('');
  protected readonly officialDocumentError = signal('');
  protected readonly submitError = signal('');
  protected readonly safeCreateFailure = signal<SafeCreateFailure | null>(null);
  protected readonly submitting = signal(false);
  protected readonly createdReceiptResult = signal<IFurpaCreateCompanyReceiptResponseApiDto | null>(null);
  protected readonly availableOrders = signal<IFurpaCompanyOrderDetailApiDto[]>([]);
  protected readonly orderResultsOpen = signal(false);
  protected readonly selectedOrderKeys = signal<string[]>([]);
  private customerRequestId = 0;
  private stockRequestId = 0;
  private orderRequestId = 0;
  private officialDocumentRequestId = 0;

  protected readonly controls = {
    muhatapFirmaCariKod: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    muhatapFirmaUnvani: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    muhatapAdSoyad: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(25)]
    }),
    movementDate: new FormControl(this.today, {
      nonNullable: true,
      validators: [Validators.required]
    }),
    documentDate: new FormControl(this.today, {
      nonNullable: true,
      validators: [Validators.required]
    }),
    documentSerie: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(20), Validators.pattern(/^[A-Za-z0-9]+$/)]
    }),
    documentOrderNo: new FormControl<number | null>(null, {
      validators: [Validators.required, positiveIntegerValidator]
    }),
    deliverer: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] }),
    receiver: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
    allowOrderOverReceiving: new FormControl(false, { nonNullable: true }),
    autoCreateReturnForPartialAcceptance: new FormControl(true, { nonNullable: true }),
    adminWarehouseNo: new FormControl<number | null>(null),
    kalemler: new FormArray<KalemFormGroup>([])
  };
  protected readonly form = new FormGroup(this.controls, { validators: [documentDateValidator] });

  constructor() {
    super();
    effect(() => {
      const hasCustomer = !!this.selectedCustomer();
      if (hasCustomer) {
        this.stockQuery.enable({ emitEvent: false });
      } else {
        this.stockQuery.disable({ emitEvent: false });
      }
    });

    this.setupBrowserDraft<FirmaMalKabulDraftPayload>({
      user: this.authService.currentUser(),
      moduleCode: 'receiving',
      operationCode: 'firma-mal-kabulleri.create',
      changes$: this.form.valueChanges,
      capture: () => ({
        form: this.form.getRawValue(),
        selectedCustomer: this.selectedCustomer()
      }),
      restore: (payload) => this.restoreBrowserDraft(payload),
      reset: () => this.resetBrowserDraftForm(),
      isMeaningful: (payload) =>
        !!payload.selectedCustomer ||
        payload.form.kalemler.length > 0 ||
        !!payload.form.documentSerie.trim() ||
        payload.form.documentOrderNo !== null ||
        !!payload.form.muhatapAdSoyad.trim(),
      title: (payload) =>
        payload.selectedCustomer
          ? this.getCustomerLabel(payload.selectedCustomer)
          : 'Yeni firma mal kabulu',
      lineCount: (payload) => payload.form.kalemler.length,
      warehouseNo: () => this.resolveRequestWarehouseNo()
    });
  }

  protected get kalemler(): FormArray<KalemFormGroup> {
    return this.controls.kalemler;
  }

  protected isDocumentSerieInvalid(): boolean {
    const control = this.controls.documentSerie;
    return control.invalid && (control.touched || control.dirty);
  }

  protected isDocumentOrderNoInvalid(): boolean {
    const control = this.controls.documentOrderNo;
    return control.invalid && (control.touched || control.dirty);
  }

  protected isDocumentDateInvalid(): boolean {
    return (
      this.form.hasError('documentDateAfterMovementDate') &&
      (this.controls.documentDate.touched || this.controls.documentDate.dirty)
    );
  }

  protected closeDialog(): void {
    this.close(this.createdReceiptResult() ? { created: true } : undefined);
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
        finalize(() => requestId === this.customerRequestId && this.customerLoading.set(false))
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
        }
      });
  }

  protected selectCustomer(customer: IFurpaCustomerSearchItemApiDto): void {
    const previousCustomerCode = this.selectedCustomer()?.customerCode?.trim() ?? '';
    const nextCustomerCode = customer.customerCode?.trim() ?? '';
    const customerChanged = !!previousCustomerCode && previousCustomerCode !== nextCustomerCode;

    this.selectedCustomer.set(customer);
    this.controls.muhatapFirmaCariKod.setValue(customer.customerCode?.trim() ?? '');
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
    this.stockQuery.setValue('');
    this.stockResults.set([]);
    this.stockError.set('');
    this.availableOrders.set([]);
    this.orderResultsOpen.set(false);
    this.selectedOrderKeys.set([]);
    this.orderError.set('');
    this.officialDocumentPreview.set(null);
    this.officialDocumentError.set('');

    if (customerChanged) {
      this.kalemler.clear();
    }
  }

  protected clearCustomer(): void {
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
    this.availableOrders.set([]);
    this.orderResultsOpen.set(false);
    this.selectedOrderKeys.set([]);
    this.orderError.set('');
    this.officialDocumentPreview.set(null);
    this.officialDocumentError.set('');
    this.kalemler.clear();
  }

  protected loadOrdersFromCustomer(): void {
    if (this.orderLoading()) {
      return;
    }

    const selectedCustomer = this.selectedCustomer();
    if (!selectedCustomer?.customerCode?.trim()) {
      this.orderError.set('Siparis getirmek icin once firma secmelisin.');
      return;
    }

    const depoNo = this.resolveRequestWarehouseNo();
    if (depoNo === null || depoNo === undefined) {
      this.orderError.set('Aktif depo bilgisi bulunamadi.');
      return;
    }

    const requestId = ++this.orderRequestId;
    this.orderLoading.set(true);
    this.orderError.set('');
    this.availableOrders.set([]);
    this.orderResultsOpen.set(false);
    this.selectedOrderKeys.set([]);

    this.taslakService
      .getVerilenFirmaSiparisleri(selectedCustomer.customerCode.trim(), depoNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => requestId === this.orderRequestId && this.orderLoading.set(false))
      )
      .subscribe({
        next: (orders: IFurpaCompanyOrderDetailApiDto[]) => {
          if (requestId !== this.orderRequestId) {
            return;
          }

          const normalizedOrders = this.normalizeOrders(orders ?? []);
          this.availableOrders.set(normalizedOrders);
          this.orderResultsOpen.set(normalizedOrders.length > 0);

          if (normalizedOrders.length === 0) {
            this.orderError.set('Secilen firma icin verilen siparis bulunamadi.');
          }
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.orderRequestId) {
            return;
          }

          this.orderError.set(
            this.resolveErrorMessage(error, 'Siparisler yuklenirken hata olustu.')
          );
        }
      });
  }

  protected toggleOrderSelection(order: IFurpaCompanyOrderDetailApiDto, checked: boolean): void {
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

  protected isOrderSelected(order: IFurpaCompanyOrderDetailApiDto): boolean {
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
        this.addOrMergeKalemFromSiparis(kalem, siparisReferansi || 'Siparis');
        addedKalemCount += 1;
      }
    }

    if (addedKalemCount === 0) {
      this.orderError.set('Secilen siparislerde kalem bulunamadi.');
      return;
    }

    this.orderError.set('');
    this.stockError.set('');
    this.closeOrderResults();
  }

  protected loadOfficialDocumentFromEttn(): void {
    if (this.officialDocumentLoading()) {
      return;
    }

    const ettn = this.officialDocumentQuery.value.trim();
    if (!ettn) {
      this.officialDocumentError.set('ETTN / UUID girilmelidir.');
      return;
    }

    const requestId = ++this.officialDocumentRequestId;
    this.officialDocumentLoading.set(true);
    this.officialDocumentError.set('');
    this.officialDocumentPreview.set(null);

    this.malKabulIslemleriService
      .getCompanyReceiptByEttn(ettn, this.isAdminUser() ? this.resolveRequestWarehouseNo() : undefined, 'auto')
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => requestId === this.officialDocumentRequestId && this.officialDocumentLoading.set(false))
      )
      .subscribe({
        next: (preview: CompanyReceivingEDespatchPreviewDto) => {
          if (requestId !== this.officialDocumentRequestId) {
            return;
          }

          this.officialDocumentPreview.set(preview);

          if (!preview?.isFound) {
            this.officialDocumentError.set(
              preview?.warnings?.[0] ?? 'E-irsaliye veya e-fatura bulunamadi.'
            );
            return;
          }

          this.applyOfficialDocumentHeader(preview);
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.officialDocumentRequestId) {
            return;
          }

          this.officialDocumentError.set(
            this.resolveErrorMessage(error, 'E-belge bilgisi alinamadi.')
          );
        }
      });
  }

  protected addMatchedOfficialDocumentLines(): void {
    const preview = this.officialDocumentPreview();

    if (!preview?.isFound) {
      this.officialDocumentError.set('Once ETTN / UUID ile e-belge okunmalidir.');
      return;
    }

    const usableLines = (preview.lines ?? []).filter((line) =>
      line.canUseForGoodsAcceptance && !!line.internalStockCode?.trim()
    );

    if (usableLines.length === 0) {
      this.officialDocumentError.set('Kaleme aktarilabilecek stok eslesmesi bulunamadi.');
      return;
    }

    usableLines.forEach((line) => this.addOrMergeKalemFromOfficialDocument(line, preview));
    this.officialDocumentError.set('');
    this.stockError.set('');
  }

  protected getOfficialDocumentLabel(preview: CompanyReceivingEDespatchPreviewDto): string {
    return preview.sourceDocumentLabel?.trim()
      || (preview.sourceDocumentKind === 'e-invoice' ? 'E-Fatura' : 'E-Irsaliye');
  }

  protected getMatchedOfficialDocumentLineCount(preview: CompanyReceivingEDespatchPreviewDto): number {
    return (preview.lines ?? []).filter((line) =>
      line.canUseForGoodsAcceptance && !!line.internalStockCode?.trim()
    ).length;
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
        .map((kalem) => kalem.orderGuid?.trim().toLocaleUpperCase('tr-TR') ?? '')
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
    this.closeOrderResults();
  }

  protected getOrderDisplay(order: IFurpaCompanyOrderDetailApiDto): string {
    const seri = order.header.documentSerie?.trim() || '-';
    const sira = order.header.documentOrderNo ?? '-';
    return `${seri}/${sira}`;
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
        'firma-mal-kabulleri',
        this.resolveRequestWarehouseNo()
      )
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
    if (this.isOperationBlocked(stock)) {
      this.stockError.set(
        stock.operationDecision?.trim() ||
        `Bu urun secili depoda firma mal kabul isleminde kullanilamaz: ${stock.stockCode}`
      );
      return;
    }

    if (this.isUnavailableProduct(stock)) {
      this.stockError.set(
        `Bu urun pasif veya DLS durumunda oldugu icin mal kabule eklenemez: ${stock.stockCode}`
      );
      return;
    }

    const normalizedStockCode = stock.stockCode.trim().toUpperCase();
    const existingControl = this.kalemler.controls.find(
      (control) =>
        control.controls.stokKodu.value.trim().toUpperCase() === normalizedStockCode &&
        !control.controls.siparisGuid.value.trim()
    );

    if (existingControl) {
      const conflict = productLineConflict(existingControl.getRawValue(), stock.unitName, this.resolvePurchaseUnitPrice(stock));
      if (conflict) {
        this.stockError.set(`${normalizedStockCode} listede var. ${conflict}`);
        return;
      }
      if (this.stockRequiresZeroAcceptance(stock) && !this.requiresZeroAcceptance(existingControl)) {
        this.stockError.set(`${normalizedStockCode} için tam iade gerekiyor. Miktar artırılmadı. Mevcut satırı kontrol edin.`);
        return;
      }
      const step = stock.unitMultiplier ?? existingControl.controls.birimKatsayisi.value ?? 1;
      const currentDispatch = Number(existingControl.controls.irsaliyeMiktari.value ?? 0);
      const currentAccepted = Number(existingControl.controls.fiiliKabulMiktari.value ?? 0);
      existingControl.controls.irsaliyeMiktari.setValue(currentDispatch + step);
      existingControl.controls.fiiliKabulMiktari.setValue(
        this.requiresZeroAcceptance(existingControl) ? 0 : currentAccepted + step
      );
      this.patchLineUnitPriceIfEmpty(existingControl, this.resolvePurchaseUnitPrice(stock));
      existingControl.controls.irsaliyeMiktari.markAsDirty();
      existingControl.controls.fiiliKabulMiktari.markAsDirty();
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
    if (
      this.submitting() ||
      this.createdReceiptResult() ||
      this.safeCreateFailure()?.blocksSubmit
    ) {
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
      this.stockError.set('Irsaliye icin en az bir kalem eklemelisin.');
    }

    const unavailableLine = this.kalemler.controls.find((control) =>
      this.startsWithDls(control.controls.stokIsmi.value)
    );
    if (unavailableLine) {
      this.submitError.set(
        `Pasif veya DLS urun mal kabulde kullanilamaz: ${unavailableLine.controls.stokKodu.value}`
      );
      return;
    }

    if (this.form.invalid || !this.selectedCustomer() || this.kalemler.length === 0) {
      return;
    }

    let request: IFurpaCreateCompanyReceiptRequestApiDto;
    try {
      request = this.buildRequest();
    } catch (error: unknown) {
      this.submitError.set(error instanceof Error ? error.message : 'Mal kabul guvenli olarak hazirlanamadi.');
      return;
    }

    this.submitting.set(true);
    this.malKabulIslemleriService
      .createToptanGirisIrsaliyesi(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false))
      )
      .subscribe({
        next: (result: IFurpaCreateCompanyReceiptResponseApiDto) => {
          this.safeCreateRetry.reset();
          this.completeBrowserDraft();
          this.createdReceiptResult.set(result);
        },
        error: (error: HttpErrorResponse) => {
          this.applySafeCreateFailure(
            error,
            'Toptan giris irsaliyesi kaydedilirken hata olustu.'
          );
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

  protected toplamSiparisMiktari(): number {
    return this.kalemler.controls.reduce(
      (total, control) => total + Number(control.controls.siparisMiktari.value ?? 0),
      0
    );
  }

  protected toplamIrsaliyeMiktari(): number {
    return this.kalemler.controls.reduce(
      (total, control) => total + Number(control.controls.irsaliyeMiktari.value ?? 0),
      0
    );
  }

  protected toplamFiiliKabulMiktari(): number {
    return this.kalemler.controls.reduce(
      (total, control) => total + Number(control.controls.fiiliKabulMiktari.value ?? 0),
      0
    );
  }

  protected toplamIadeMiktari(): number {
    return this.kalemler.controls.reduce((total, control) => total + this.getKalemFark(control), 0);
  }

  protected getKalemFark(control: KalemFormGroup): number {
    const difference =
      Number(control.controls.irsaliyeMiktari.value ?? 0) -
      Number(control.controls.fiiliKabulMiktari.value ?? 0);

    return difference > 0 ? difference : 0;
  }

  protected isAcceptedQuantityInvalid(control: KalemFormGroup): boolean {
    return (
      (
        control.controls.fiiliKabulMiktari.invalid ||
        control.hasError('acceptedGreaterThanDispatch') ||
        control.hasError('zeroAcceptanceRequired')
      ) &&
      (control.controls.fiiliKabulMiktari.touched || control.controls.fiiliKabulMiktari.dirty)
    );
  }

  protected getDispatchQuantityError(control: KalemFormGroup): string {
    return control.controls.irsaliyeMiktari.hasError('max')
      ? 'En fazla 100000 olabilir'
      : 'Sifirdan buyuk olmali';
  }

  protected getAcceptedQuantityError(control: KalemFormGroup): string {
    if (control.hasError('zeroAcceptanceRequired')) {
      return 'Depo urununde fiili kabul 0 olmalidir';
    }

    if (control.controls.fiiliKabulMiktari.hasError('max') || control.hasError('quantityExceedsMaximum')) {
      return 'En fazla 100000 olabilir';
    }

    return control.hasError('acceptedGreaterThanDispatch')
      ? 'Irsaliyeyi asamaz'
      : 'Sifirdan kucuk olamaz';
  }

  protected getCustomerLabel(customer: IFurpaCustomerSearchItemApiDto): string {
    const selectionLabel = customer.selectionLabel?.trim();
    if (selectionLabel) {
      return selectionLabel;
    }

    const code = customer.customerCode?.trim() || '';
    const name = customer.customerDisplayName?.trim() || customer.customerName?.trim() || customer.customerTitle?.trim() || 'Firma';
    return code ? `${code} - ${name}` : name;
  }

  protected readonly trackByCustomer = (_index: number, customer: IFurpaCustomerSearchItemApiDto): string =>
    customer.customerCode?.trim() || customer.customerDisplayName?.trim() || `${_index}`;

  protected readonly trackByStock = (_index: number, stock: IFurpaProductSearchItemApiDto): string =>
    stock.stockCode?.trim() || stock.barcode?.trim() || `${_index}`;

  protected readonly trackByKalem = (index: number, control: KalemFormGroup): string =>
    `${control.controls.stokKodu.value.trim()}_${control.controls.siparisGuid.value.trim() || index}`;

  protected readonly trackByOrder = (_index: number, order: IFurpaCompanyOrderDetailApiDto): string =>
    this.getOrderKey(order);

  private createKalemFormGroup(stock: IFurpaProductSearchItemApiDto): KalemFormGroup {
    const requiresZeroAcceptance = this.stockRequiresZeroAcceptance(stock);
    if (requiresZeroAcceptance) {
      this.controls.autoCreateReturnForPartialAcceptance.setValue(true);
    }

    return new FormGroup({
      taslakGuid: new FormControl('', { nonNullable: true }),
      siparisGuid: new FormControl('', { nonNullable: true }),
      siparisReferansi: new FormControl('', { nonNullable: true }),
      stokKodu: new FormControl(stock.stockCode?.trim() ?? '', {
        nonNullable: true,
        validators: [Validators.required]
      }),
      stokIsmi: new FormControl(stock.stockName?.trim() ?? '', { nonNullable: true }),
      barkodu: new FormControl(stock.barcode?.trim() ?? '', { nonNullable: true }),
      birim: new FormControl(stock.unitName?.trim() ?? '', { nonNullable: true }),
      birimKatsayisi: new FormControl(stock.unitMultiplier ?? null),
      birimFiyati: new FormControl(this.resolvePurchaseUnitPrice(stock)),
      brutBirimFiyati: new FormControl(this.toPositiveNumberOrNull(stock.purchaseGrossPrice)),
      fiyatKaynagi: new FormControl(stock.purchasePriceSource?.trim() ?? '', { nonNullable: true }),
      siparisMiktari: new FormControl<number | null>(0, {
        validators: [Validators.required, Validators.min(0)]
      }),
      irsaliyeMiktari: new FormControl<number | null>(1, {
        validators: [Validators.required, Validators.min(0.01), Validators.max(100000)]
      }),
      fiiliKabulMiktari: new FormControl<number | null>(requiresZeroAcceptance ? 0 : 1, {
        validators: [Validators.required, Validators.min(0), Validators.max(100000)]
      }),
      aciklama: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
      skt: new FormControl('', { nonNullable: true }),
      modelKodu: new FormControl(stock.modelCode?.trim() ?? '', {
        nonNullable: true,
        validators: [Validators.maxLength(25)]
      }),
      kabulKararKodu: new FormControl(stock.operationDecisionCode?.trim() ?? '', { nonNullable: true }),
      kabulKarari: new FormControl(stock.operationDecision?.trim() ?? '', { nonNullable: true })
    }, { validators: [acceptedQuantityValidator] });
  }

  private addOrMergeKalemFromSiparis(kalem: IFurpaCompanyOrderItemApiDto, siparisReferansi: string): void {
    const stokKodu = kalem.stockCode?.trim() ?? '';
    if (!stokKodu) {
      return;
    }

    const siparisGuid = kalem.orderGuid?.trim() ?? '';
    const normalizedStockCode = stokKodu.toLocaleUpperCase('tr-TR');
    const normalizedSiparisGuid = siparisGuid.toLocaleUpperCase('tr-TR');

    const existingControl = this.kalemler.controls.find((control) => {
      const controlStockCode = control.controls.stokKodu.value.trim().toLocaleUpperCase('tr-TR');
      const controlSiparisGuid = control.controls.siparisGuid.value.trim().toLocaleUpperCase('tr-TR');
      return controlStockCode === normalizedStockCode && controlSiparisGuid === normalizedSiparisGuid;
    });

    const remainingQuantity = Number(kalem.remainingQuantity ?? 0);
    const quantity = Number(kalem.quantity ?? 0);
    const incomingQuantity = remainingQuantity > 0 ? remainingQuantity : quantity > 0 ? quantity : 1;

    if (existingControl) {
      const currentSiparis = Number(existingControl.controls.siparisMiktari.value ?? 0);
      const currentDispatch = Number(existingControl.controls.irsaliyeMiktari.value ?? 0);
      const currentAccepted = Number(existingControl.controls.fiiliKabulMiktari.value ?? 0);
      existingControl.controls.siparisMiktari.setValue(currentSiparis + incomingQuantity);
      existingControl.controls.irsaliyeMiktari.setValue(currentDispatch + incomingQuantity);
      existingControl.controls.fiiliKabulMiktari.setValue(currentAccepted + incomingQuantity);
      this.patchLineUnitPriceIfEmpty(existingControl, kalem.unitPrice);
      existingControl.controls.siparisMiktari.markAsDirty();
      existingControl.controls.irsaliyeMiktari.markAsDirty();
      existingControl.controls.fiiliKabulMiktari.markAsDirty();
      return;
    }

    this.kalemler.push(
      new FormGroup({
        taslakGuid: new FormControl('', { nonNullable: true }),
        siparisGuid: new FormControl(siparisGuid, { nonNullable: true }),
        siparisReferansi: new FormControl(siparisReferansi, { nonNullable: true }),
        stokKodu: new FormControl(stokKodu, {
          nonNullable: true,
          validators: [Validators.required]
        }),
        stokIsmi: new FormControl(kalem.stockName?.trim() ?? '', { nonNullable: true }),
        barkodu: new FormControl('', { nonNullable: true }),
        birim: new FormControl(kalem.unitName?.trim() ?? '', { nonNullable: true }),
        birimKatsayisi: new FormControl(kalem.unitPointer ?? 1),
        birimFiyati: new FormControl(this.toPositiveNumberOrNull(kalem.unitPrice)),
        brutBirimFiyati: new FormControl(this.toPositiveNumberOrNull(kalem.unitPrice)),
        fiyatKaynagi: new FormControl('siparis', { nonNullable: true }),
        siparisMiktari: new FormControl<number | null>(incomingQuantity, {
          validators: [Validators.required, Validators.min(0.01)]
        }),
        irsaliyeMiktari: new FormControl<number | null>(incomingQuantity, {
          validators: [Validators.required, Validators.min(0.01), Validators.max(100000)]
        }),
        fiiliKabulMiktari: new FormControl<number | null>(incomingQuantity, {
          validators: [Validators.required, Validators.min(0), Validators.max(100000)]
        }),
        aciklama: new FormControl(trimToMaxLength(kalem.description, 50), { nonNullable: true, validators: [Validators.maxLength(50)] }),
        skt: new FormControl('', { nonNullable: true }),
        modelKodu: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] }),
        kabulKararKodu: new FormControl('', { nonNullable: true }),
        kabulKarari: new FormControl('', { nonNullable: true })
      }, { validators: [acceptedQuantityValidator] })
    );
  }

  private applyOfficialDocumentHeader(preview: CompanyReceivingEDespatchPreviewDto): void {
    const primaryCustomer = preview.primaryCustomerSuggestion;
    if (primaryCustomer?.customerCode?.trim()) {
      this.selectCustomer(this.mapSuggestedCustomer(primaryCustomer));
      this.officialDocumentPreview.set(preview);
    }

    const documentNo =
      preview.sourceDocumentNumber?.trim()
      || preview.despatchNumber?.trim()
      || preview.invoiceNumber?.trim()
      || '';
    const documentDate =
      this.toDateInputValue(preview.sourceDocumentDate)
      || this.toDateInputValue(preview.issueDate ?? preview.invoiceDate);

    this.controls.documentSerie.setValue(preview.documentSerie?.trim() ?? '');
    this.controls.documentOrderNo.setValue(this.toPositiveIntegerOrNull(preview.documentOrderNo));
    this.controls.documentSerie.markAsDirty();
    this.controls.documentOrderNo.markAsDirty();

    if (documentDate) {
      this.controls.documentDate.setValue(documentDate);
      this.controls.documentDate.markAsDirty();
      this.controls.documentDate.updateValueAndValidity();
      this.form.updateValueAndValidity();
    }

    if (preview.sender?.title && !this.controls.deliverer.value.trim()) {
      this.controls.deliverer.setValue(trimToMaxLength(preview.sender.title, 25));
    }

    const label = this.getOfficialDocumentLabel(preview);
    const descriptionParts = [
      `${label}: ${documentNo || preview.ettn}`,
      ...(preview.warnings ?? [])
    ].filter(Boolean);

    if (descriptionParts.length) {
      this.controls.description.setValue(descriptionParts.join(' | '));
    }
  }

  private addOrMergeKalemFromOfficialDocument(
    line: EDespatchPreviewLineDto,
    preview: CompanyReceivingEDespatchPreviewDto
  ): void {
    const stockCode = line.internalStockCode?.trim() ?? '';
    if (!stockCode) {
      return;
    }

    const normalizedStockCode = stockCode.toLocaleUpperCase('tr-TR');
    const incomingQuantity = Number(line.quantity ?? 0) > 0 ? Number(line.quantity) : 1;
    const unitPrice = this.resolveOfficialDocumentNetUnitPrice(line);
    const existingControl = this.kalemler.controls.find((control) =>
      control.controls.stokKodu.value.trim().toLocaleUpperCase('tr-TR') === normalizedStockCode &&
      !control.controls.siparisGuid.value.trim()
    );

    if (existingControl) {
      const currentDispatch = Number(existingControl.controls.irsaliyeMiktari.value ?? 0);
      const currentAccepted = Number(existingControl.controls.fiiliKabulMiktari.value ?? 0);
      existingControl.controls.irsaliyeMiktari.setValue(currentDispatch + incomingQuantity);
      existingControl.controls.fiiliKabulMiktari.setValue(currentAccepted + incomingQuantity);
      this.patchLineUnitPriceIfEmpty(existingControl, unitPrice);
      existingControl.controls.irsaliyeMiktari.markAsDirty();
      existingControl.controls.fiiliKabulMiktari.markAsDirty();
      return;
    }

    this.kalemler.push(
      new FormGroup({
        taslakGuid: new FormControl('', { nonNullable: true }),
        siparisGuid: new FormControl('', { nonNullable: true }),
        siparisReferansi: new FormControl(this.getOfficialDocumentLabel(preview), { nonNullable: true }),
        stokKodu: new FormControl(stockCode, {
          nonNullable: true,
          validators: [Validators.required]
        }),
        stokIsmi: new FormControl(line.internalStockName?.trim() || line.productName?.trim() || stockCode, {
          nonNullable: true
        }),
        barkodu: new FormControl(line.barcode?.trim() ?? '', { nonNullable: true }),
        birim: new FormControl(line.unitCode?.trim() ?? '', { nonNullable: true }),
        birimKatsayisi: new FormControl(1),
        birimFiyati: new FormControl(unitPrice),
        brutBirimFiyati: new FormControl(unitPrice),
        fiyatKaynagi: new FormControl('e-belge', { nonNullable: true }),
        siparisMiktari: new FormControl<number | null>(0, {
          validators: [Validators.required, Validators.min(0)]
        }),
        irsaliyeMiktari: new FormControl<number | null>(incomingQuantity, {
          validators: [Validators.required, Validators.min(0.01), Validators.max(100000)]
        }),
        fiiliKabulMiktari: new FormControl<number | null>(incomingQuantity, {
          validators: [Validators.required, Validators.min(0), Validators.max(100000)]
        }),
        aciklama: new FormControl(this.buildOfficialDocumentLineDescription(line, preview), { nonNullable: true }),
        skt: new FormControl('', { nonNullable: true }),
        modelKodu: new FormControl(line.sellerItemCode?.trim() ?? '', { nonNullable: true }),
        kabulKararKodu: new FormControl('', { nonNullable: true }),
        kabulKarari: new FormControl('', { nonNullable: true })
      }, { validators: [acceptedQuantityValidator] })
    );
  }

  private buildOfficialDocumentLineDescription(
    line: EDespatchPreviewLineDto,
    preview: CompanyReceivingEDespatchPreviewDto
  ): string {
    const parts = [
      this.getOfficialDocumentLabel(preview),
      line.quantitySource === 'invoice' ? 'Fatura miktari' : 'Irsaliye miktari',
      line.description?.trim() || line.productName?.trim() || ''
    ].filter(Boolean);

    return parts.join(' - ');
  }

  private mapSuggestedCustomer(suggestion: EDespatchCustomerSuggestionDto): IFurpaCustomerSearchItemApiDto {
    return {
      customerCode: suggestion.customerCode,
      customerName: suggestion.customerName,
      customerTitle: suggestion.customerName,
      customerDisplayName: suggestion.customerName,
      taxNumber: suggestion.taxNoOrTckn ?? '',
      representativeCode: '',
      representativeName: '',
      invoiceAddressNo: null,
      shippingAddressNo: null,
      isLocked: false,
      isClosed: false
    };
  }

  private toDateInputValue(value: string | null | undefined): string {
    if (!value) {
      return '';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return formatDateOnly(date);
  }

  private createKalemFormGroupFromValue(value: KalemDraftValue): KalemFormGroup {
    const requiresZeroAcceptance =
      (value.kabulKararKodu ?? '').trim().toUpperCase() === ZERO_ACCEPTANCE_REQUIRED_CODE;
    if (requiresZeroAcceptance) {
      this.controls.autoCreateReturnForPartialAcceptance.setValue(true, { emitEvent: false });
    }

    return new FormGroup({
      taslakGuid: new FormControl(value.taslakGuid ?? '', { nonNullable: true }),
      siparisGuid: new FormControl(value.siparisGuid ?? '', { nonNullable: true }),
      siparisReferansi: new FormControl(value.siparisReferansi ?? '', { nonNullable: true }),
      stokKodu: new FormControl(value.stokKodu ?? '', {
        nonNullable: true,
        validators: [Validators.required]
      }),
      stokIsmi: new FormControl(value.stokIsmi ?? '', { nonNullable: true }),
      barkodu: new FormControl(value.barkodu ?? '', { nonNullable: true }),
      birim: new FormControl(value.birim ?? '', { nonNullable: true }),
      birimKatsayisi: new FormControl<number | null>(value.birimKatsayisi ?? null),
      birimFiyati: new FormControl<number | null>(value.birimFiyati ?? null),
      brutBirimFiyati: new FormControl<number | null>(value.brutBirimFiyati ?? null),
      fiyatKaynagi: new FormControl(value.fiyatKaynagi ?? '', { nonNullable: true }),
      siparisMiktari: new FormControl<number | null>(value.siparisMiktari ?? 0, {
        validators: [Validators.required, Validators.min(0)]
      }),
      irsaliyeMiktari: new FormControl<number | null>(value.irsaliyeMiktari ?? 1, {
        validators: [Validators.required, Validators.min(0.01), Validators.max(100000)]
      }),
      fiiliKabulMiktari: new FormControl<number | null>(
        requiresZeroAcceptance ? 0 : value.fiiliKabulMiktari ?? 1,
        {
        validators: [Validators.required, Validators.min(0), Validators.max(100000)]
        }
      ),
      aciklama: new FormControl(value.aciklama ?? '', {
        nonNullable: true,
        validators: [Validators.maxLength(50)]
      }),
      skt: new FormControl(value.skt ?? '', { nonNullable: true }),
      modelKodu: new FormControl(value.modelKodu ?? '', {
        nonNullable: true,
        validators: [Validators.maxLength(25)]
      }),
      kabulKararKodu: new FormControl(value.kabulKararKodu ?? '', { nonNullable: true }),
      kabulKarari: new FormControl(value.kabulKarari ?? '', { nonNullable: true })
    }, { validators: [acceptedQuantityValidator] });
  }

  private restoreBrowserDraft(payload: FirmaMalKabulDraftPayload): void {
    if (!payload?.form || !Array.isArray(payload.form.kalemler)) {
      throw new Error('Gecersiz mal kabul taslagi.');
    }

    const { kalemler, ...header } = payload.form;
    this.kalemler.clear({ emitEvent: false });
    this.form.patchValue(header, { emitEvent: false });
    kalemler.forEach((kalem) =>
      this.kalemler.push(this.createKalemFormGroupFromValue(kalem), { emitEvent: false })
    );
    this.selectedCustomer.set(payload.selectedCustomer);
    this.customerQuery.setValue(
      payload.selectedCustomer ? this.getCustomerLabel(payload.selectedCustomer) : '',
      { emitEvent: false }
    );
    this.officialDocumentPreview.set(null);
    this.availableOrders.set([]);
    this.selectedOrderKeys.set([]);
    this.officialDocumentQuery.setValue('', { emitEvent: false });
    this.createdReceiptResult.set(null);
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
        movementDate: this.today,
        documentDate: this.today,
        documentSerie: '',
        documentOrderNo: null,
        deliverer: '',
        receiver: '',
        description: '',
        allowOrderOverReceiving: false,
        autoCreateReturnForPartialAcceptance: true,
        adminWarehouseNo: null
      },
      { emitEvent: false }
    );
    this.selectedCustomer.set(null);
    this.officialDocumentPreview.set(null);
    this.availableOrders.set([]);
    this.selectedOrderKeys.set([]);
    this.createdReceiptResult.set(null);
    this.customerQuery.setValue('', { emitEvent: false });
    this.stockQuery.setValue('', { emitEvent: false });
    this.officialDocumentQuery.setValue('', { emitEvent: false });
    this.customerResults.set([]);
    this.stockResults.set([]);
    this.customerError.set('');
    this.stockError.set('');
    this.submitError.set('');
    this.safeCreateRetry.reset();
  }

  private buildRequest(): IFurpaCreateCompanyReceiptRequestApiDto {
    const rawValue = this.form.getRawValue();
    const officialDocumentTrace = this.buildOfficialDocumentTrace();

    return this.safeCreateRetry.withClientRequestId({
      warehouseNo: this.resolveRequestWarehouseNo(),
      customerCode: rawValue.muhatapFirmaCariKod.trim(),
      movementDate: rawValue.movementDate,
      documentDate: rawValue.documentDate,
      documentSerie: rawValue.documentSerie.trim().toLocaleUpperCase('en-US'),
      documentOrderNo: Number(rawValue.documentOrderNo),
      ...officialDocumentTrace,
      deliverer: trimToMaxLength(rawValue.deliverer, 25),
      receiver: trimToMaxLength(rawValue.receiver, 25),
      description: trimToMaxLength(rawValue.description, 50),
      allowOrderOverReceiving: rawValue.allowOrderOverReceiving,
      autoCreateReturnForPartialAcceptance:
        rawValue.autoCreateReturnForPartialAcceptance || this.hasZeroAcceptanceRequiredLine(),
      lines: rawValue.kalemler.map((kalem) => this.mapKalem(kalem))
    });
  }

  private buildOfficialDocumentTrace(): Partial<IFurpaCreateCompanyReceiptRequestApiDto> {
    const preview = this.officialDocumentPreview();
    if (!preview?.isFound) {
      return {};
    }

    const sourceKind = this.resolveOfficialDocumentKind(preview);
    const ettn = this.normalizeOptionalText(preview.ettn);
    const documentNo =
      this.normalizeOptionalText(preview.sourceDocumentNumber)
      ?? this.normalizeOptionalText(preview.despatchNumber)
      ?? this.normalizeOptionalText(preview.invoiceNumber);
    const documentDate =
      this.toDateInputValue(preview.sourceDocumentDate)
      || this.toDateInputValue(sourceKind === 'e-invoice' ? preview.invoiceDate : preview.issueDate)
      || this.toDateInputValue(preview.issueDate)
      || this.toDateInputValue(preview.invoiceDate);

    if (!documentNo && !documentDate && !ettn) {
      return {};
    }

    return {
      officialDocumentKind: sourceKind,
      officialDocumentNo: documentNo ?? undefined,
      officialDocumentDate: documentDate || undefined,
      officialDocumentEttn: ettn ?? undefined
    };
  }

  private resolveOfficialDocumentKind(preview: CompanyReceivingEDespatchPreviewDto): string {
    const sourceKind = preview.sourceDocumentKind?.trim();
    if (sourceKind && sourceKind !== 'auto') {
      return sourceKind;
    }

    return preview.invoiceNumber?.trim() ? 'e-invoice' : 'e-despatch';
  }

  private toPositiveIntegerOrNull(value: unknown): number | null {
    const numberValue = Number(value);
    return Number.isInteger(numberValue) && numberValue > 0 ? numberValue : null;
  }

  private mapKalem(kalem: KalemFormValue) {
    return {
      stockCode: kalem.stokKodu.trim(),
      dispatchQuantity: Number(kalem.irsaliyeMiktari ?? 0),
      acceptedQuantity: Number(kalem.fiiliKabulMiktari ?? 0),
      unitPrice: Number(kalem.birimFiyati ?? 0),
      unitPointer: 1,
      lastConsumingDate: this.normalizeOptionalText(kalem.skt) ?? undefined,
      orderGuid: this.normalizeOptionalText(kalem.siparisGuid),
      description: trimToMaxLength(kalem.aciklama, 50),
      partyCode: '',
      lotNo: 0,
      projectCode: '',
      customerResponsibilityCenter: '',
      productResponsibilityCenter: ''
    };
  }

  private getSelectedOrders(): IFurpaCompanyOrderDetailApiDto[] {
    return this.availableOrders().filter((order) =>
      this.selectedOrderKeys().includes(this.getOrderKey(order))
    );
  }

  private resolvePurchaseUnitPrice(stock: IFurpaProductSearchItemApiDto): number | null {
    return this.toPositiveNumberOrNull(stock.purchasePrice);
  }

  private resolveOfficialDocumentNetUnitPrice(line: EDespatchPreviewLineDto): number | null {
    return this.toPositiveNumberOrNull(line.netUnitPrice);
  }

  private patchLineUnitPriceIfEmpty(control: KalemFormGroup, value: number | null | undefined): void {
    const nextValue = this.toPositiveNumberOrNull(value);
    if (!nextValue || this.toPositiveNumberOrNull(control.controls.birimFiyati.value)) {
      return;
    }

    control.controls.birimFiyati.setValue(nextValue);
    control.controls.birimFiyati.markAsDirty();
  }

  private toPositiveNumberOrNull(value: unknown): number | null {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : null;
  }

  private closeOrderResults(): void {
    this.orderResultsOpen.set(false);
    this.selectedOrderKeys.set([]);
  }

  private getOrderKey(order: IFurpaCompanyOrderDetailApiDto): string {
    return `${order.header.documentSerie ?? ''}__${order.header.documentOrderNo ?? ''}`.trim();
  }

  private getOrderReference(order: IFurpaCompanyOrderDetailApiDto): string {
    return `${order.header.documentSerie ?? ''}/${order.header.documentOrderNo ?? ''}`.replace(/^\/+|\/+$/g, '');
  }

  private normalizeOrders(orders: IFurpaCompanyOrderDetailApiDto[]): IFurpaCompanyOrderDetailApiDto[] {
    const uniqueOrders = new Map<string, IFurpaCompanyOrderDetailApiDto>();

    for (const order of orders) {
      const key = this.getOrderKey(order);
      if (!key || uniqueOrders.has(key)) {
        continue;
      }

      uniqueOrders.set(key, order);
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

  private normalizeCustomers(results: IFurpaCustomerSearchItemApiDto[]): IFurpaCustomerSearchItemApiDto[] {
    const uniqueCustomers = new Map<string, IFurpaCustomerSearchItemApiDto>();

    for (const customer of results) {
      const key = customer.customerCode?.trim();
      if (!key || uniqueCustomers.has(key)) {
        continue;
      }

      uniqueCustomers.set(key, customer);
    }

    return Array.from(uniqueCustomers.values()).sort((left, right) =>
      (left.customerDisplayName ?? '').localeCompare(right.customerDisplayName ?? '', 'tr')
    );
  }

  private normalizeStocks(results: IFurpaProductSearchItemApiDto[]): IFurpaProductSearchItemApiDto[] {
    const uniqueStocks = new Map<string, IFurpaProductSearchItemApiDto>();

    for (const stock of results) {
      const key = stock.stockCode?.trim().toLocaleUpperCase('tr-TR');

      if (!key || uniqueStocks.has(key) || this.isUnavailableProduct(stock)) {
        continue;
      }

      uniqueStocks.set(key, stock);
    }

    return Array.from(uniqueStocks.values()).sort((left, right) =>
      (left.stockName ?? '').localeCompare(right.stockName ?? '', 'tr')
    );
  }

  private normalizeOptionalText(value: string | null | undefined): string | null {
    const normalizedValue = value?.trim() ?? '';
    return normalizedValue ? normalizedValue : null;
  }

  private resolveIncludeDelisted(): boolean {
    return false;
  }

  private isUnavailableProduct(stock: IFurpaProductSearchItemApiDto): boolean {
    return stock.isPassive === true || stock.isDelisted === true || this.startsWithDls(stock.stockName);
  }

  protected isOperationBlocked(stock: IFurpaProductSearchItemApiDto): boolean {
    return stock.isUsableInOperation === false;
  }

  protected stockRequiresZeroAcceptance(stock: IFurpaProductSearchItemApiDto): boolean {
    return stock.operationDecisionCode?.trim().toUpperCase() === ZERO_ACCEPTANCE_REQUIRED_CODE;
  }

  protected productTypeLabel(stock: IFurpaProductSearchItemApiDto): string {
    return companyReceivingProductTypeLabel(stock);
  }

  protected productSourceDetails(stock: IFurpaProductSearchItemApiDto): string[] {
    return companyReceivingProductSourceDetails(stock);
  }

  protected hasOperationWarning(stock: IFurpaProductSearchItemApiDto): boolean {
    return hasCompanyReceivingOperationWarning(stock);
  }

  protected requiresZeroAcceptance(control: KalemFormGroup): boolean {
    return control.controls.kabulKararKodu.value.trim().toUpperCase() === ZERO_ACCEPTANCE_REQUIRED_CODE;
  }

  protected hasZeroAcceptanceRequiredLine(): boolean {
    return this.kalemler.controls.some((control) => this.requiresZeroAcceptance(control));
  }

  private startsWithDls(stockName: string | null | undefined): boolean {
    return stockName?.trimStart().toLocaleUpperCase('tr-TR').startsWith('DLS') === true;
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

