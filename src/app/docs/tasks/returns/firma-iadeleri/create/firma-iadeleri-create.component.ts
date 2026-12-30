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
  IFurpaCustomerSearchItemApiDto,
  IFurpaProductSearchItemApiDto,
  IFurpaCreateCompanyShipmentRequestApiDto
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
  siparisMiktari: number | null;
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
  siparisMiktari: FormControl<number | null>;
  aciklama: FormControl<string>;
  skt: FormControl<string>;
  modelKodu: FormControl<string>;
}>;

type KalemDraftValue = ReturnType<KalemFormGroup['getRawValue']>;

interface FirmaIadeDraftPayload {
  form: {
    muhatapFirmaCariKod: string;
    muhatapFirmaUnvani: string;
    muhatapAdSoyad: string;
    deliverer: string;
    movementDate: string;
    documentDate: string;
    documentNo: string;
    description: string;
    adminWarehouseNo: number | null;
    kalemler: KalemDraftValue[];
  };
  selectedCustomer: IFurpaCustomerSearchItemApiDto | null;
}

@Component({
  selector: 'app-firma-iadeleri-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BrowserCreateDraftBarComponent, CreateWorkflowBarComponent],
  templateUrl: './firma-iadeleri-create.component.html',
  styleUrl: './firma-iadeleri-create.component.scss'
})
export class FirmaIadeleriCreateComponent extends DocsTaskDialogBase {
  private readonly aramaService = inject(AramaService);
  private readonly iadeIslemleriService = inject(IadeIslemleriService);
  private readonly authService = inject(AuthService);
  private readonly pendingStore = inject(SafeCreatePendingStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly today = formatDateOnly(new Date());
  private readonly safeCreateRetry = new SafeCreateRetryDraft<IFurpaCreateCompanyShipmentRequestApiDto>({
    store: this.pendingStore,
    resolveScope: (request) => buildSafeCreatePendingScope(
      this.authService.currentUser(),
      'company-return.create',
      request
    )
  });

  protected readonly page: DocsContentPage = DOCS_PAGES['firma-iadeleri'];
  protected readonly customerQuery = new FormControl('', { nonNullable: true });
  protected readonly stockQuery = new FormControl({ value: '', disabled: true }, { nonNullable: true });
  protected readonly customerResults = signal<IFurpaCustomerSearchItemApiDto[]>([]);
  protected readonly stockResults = signal<IFurpaProductSearchItemApiDto[]>([]);
  protected hideDelistedProducts = false;
  protected readonly selectedCustomer = signal<IFurpaCustomerSearchItemApiDto | null>(null);
  protected readonly customerLoading = signal(false);
  protected readonly stockLoading = signal(false);
  protected readonly customerError = signal('');
  protected readonly stockError = signal('');
  protected readonly submitError = signal('');
  protected readonly safeCreateFailure = signal<SafeCreateFailure | null>(null);
  protected readonly submitting = signal(false);
  protected readonly isAdminUser = computed(() =>
    currentUserCanUseAllWarehouses(
      this.authService.currentUser(),
      buildAllWarehousesPermissionCode(this.page.id, this.page.baseRouteOrFile)
    )
  );
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser())
  );
  private customerRequestId = 0;
  private stockRequestId = 0;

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
    deliverer: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(25)]
    }),
    movementDate: new FormControl(this.today, {
      nonNullable: true,
      validators: [Validators.required]
    }),
    documentDate: new FormControl(this.today, {
      nonNullable: true,
      validators: [Validators.required]
    }),
    documentNo: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(25)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
    adminWarehouseNo: new FormControl<number | null>(null),
    kalemler: new FormArray<KalemFormGroup>([])
  };
  protected readonly form = new FormGroup(this.controls);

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

    this.setupBrowserDraft<FirmaIadeDraftPayload>({
      user: this.authService.currentUser(),
      moduleCode: 'returns',
      operationCode: 'firma-iadeleri.create',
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
        !!payload.form.muhatapAdSoyad.trim() ||
        !!payload.form.description.trim(),
      title: (payload) =>
        payload.selectedCustomer
          ? this.getCustomerLabel(payload.selectedCustomer)
          : 'Yeni firma iadesi',
      lineCount: (payload) => payload.form.kalemler.length,
      warehouseNo: () => this.resolveRequestWarehouseNo()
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
    const previousCariKod = this.selectedCustomer()?.customerCode?.trim() ?? '';
    const nextCariKod = customer.customerCode?.trim() ?? '';
    const customerChanged = previousCariKod !== nextCariKod;

    this.selectedCustomer.set(customer);
    this.controls.muhatapFirmaCariKod.setValue(nextCariKod);
    this.controls.muhatapFirmaUnvani.setValue(customer.customerDisplayName?.trim() ?? '');
    this.controls.muhatapAdSoyad.setValue(trimToMaxLength(customer.customerDisplayName, 25));
    this.controls.muhatapFirmaCariKod.markAsDirty();
    this.controls.muhatapFirmaUnvani.markAsDirty();
    this.controls.muhatapAdSoyad.markAsDirty();

    this.customerQuery.setValue(this.getCustomerLabel(customer));
    this.customerResults.set([]);
    this.customerError.set('');

    if (customerChanged) {
      this.stockQuery.setValue('');
      this.stockResults.set([]);
      this.stockError.set('');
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
    this.kalemler.clear();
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
      .searchStockByCustomerCode(query, this.selectedCustomer()?.customerCode ?? '', 20, this.resolveIncludeDelisted(), 'return')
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

    if (!this.selectedCustomer()) {
      this.customerError.set('Muhatap firma secilmelidir.');
    }

    if (this.kalemler.length === 0) {
      this.stockError.set('Iade icin en az bir kalem eklemelisin.');
    }

    if (this.form.invalid || !this.selectedCustomer() || this.kalemler.length === 0) {
      return;
    }

    let request: IFurpaCreateCompanyShipmentRequestApiDto;
    try {
      request = this.buildRequest();
    } catch (error: unknown) {
      this.submitError.set(error instanceof Error ? error.message : 'Firma iadesi guvenli olarak hazirlanamadi.');
      return;
    }

    this.submitting.set(true);
    this.iadeIslemleriService
      .createFirmaIade(request)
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
          this.applySafeCreateFailure(error, 'Firma iade kaydedilirken hata olustu.');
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
      (total, control) => total + Number(control.controls.siparisMiktari.value ?? 0),
      0
    );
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
    control.controls.stokKodu.value.trim() || `${index}`;

  private createKalemFormGroup(stock: IFurpaProductSearchItemApiDto): KalemFormGroup {
    return new FormGroup({
      stokKodu: new FormControl(stock.stockCode?.trim() ?? '', {
        nonNullable: true,
        validators: [Validators.required]
      }),
      stokIsmi: new FormControl(stock.stockName?.trim() ?? '', { nonNullable: true }),
      barkodu: new FormControl(stock.barcode?.trim() ?? '', { nonNullable: true }),
      birim: new FormControl(stock.unitName?.trim() ?? '', { nonNullable: true }),
      birimKatsayisi: new FormControl(stock.unitMultiplier ?? null),
      siparisMiktari: new FormControl<number | null>(1, {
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
      siparisMiktari: new FormControl<number | null>(value.siparisMiktari ?? 1, {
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

  private restoreBrowserDraft(payload: FirmaIadeDraftPayload): void {
    if (!payload?.form || !Array.isArray(payload.form.kalemler)) {
      throw new Error('Gecersiz firma iade taslagi.');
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
        deliverer: '',
        movementDate: this.today,
        documentDate: this.today,
        documentNo: '',
        description: '',
        adminWarehouseNo: null
      },
      { emitEvent: false }
    );
    this.selectedCustomer.set(null);
    this.customerQuery.setValue('', { emitEvent: false });
    this.stockQuery.setValue('', { emitEvent: false });
    this.customerResults.set([]);
    this.stockResults.set([]);
    this.customerError.set('');
    this.stockError.set('');
    this.submitError.set('');
    this.safeCreateRetry.reset();
  }

  private buildRequest(): IFurpaCreateCompanyShipmentRequestApiDto {
    const rawValue = this.form.getRawValue();

    return this.safeCreateRetry.withClientRequestId({
      warehouseNo: this.resolveRequestWarehouseNo(),
      customerCode: rawValue.muhatapFirmaCariKod.trim(),
      movementDate: rawValue.movementDate,
      documentDate: rawValue.documentDate,
      documentNo: trimToMaxLength(rawValue.documentNo, 25),
      description: trimToMaxLength(rawValue.description, 50),
      deliverer: trimToMaxLength(rawValue.deliverer, 25),
      receiver: trimToMaxLength(rawValue.muhatapAdSoyad, 25),
      lines: rawValue.kalemler.map((kalem) => this.mapKalem(kalem))
    });
  }

  private mapKalem(kalem: KalemFormValue) {
    return {
      stockCode: kalem.stokKodu.trim(),
      quantity: Number(kalem.siparisMiktari ?? 0),
      unitPrice: 0,
      unitPointer: 1,
      description: trimToMaxLength(kalem.aciklama, 50),
      partyCode: '',
      lotNo: 0,
      projectCode: '',
      customerResponsibilityCenter: '',
      productResponsibilityCenter: ''
    };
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

      if (!key || uniqueStocks.has(key)) {
        continue;
      }

      uniqueStocks.set(key, stock);
    }

    return Array.from(uniqueStocks.values()).sort((left, right) =>
      (left.stockName ?? '').localeCompare(right.stockName ?? '', 'tr')
    );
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



