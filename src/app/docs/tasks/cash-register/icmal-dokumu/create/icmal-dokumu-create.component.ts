import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { Router } from '@angular/router';
import type {
  ICashRegisterDetails,
  IFurpaBanknoteTypeItemApiDto,
  IFurpaCashRegistryItemApiDto,
  IFurpaCashierSearchItemApiDto,
  IFurpaCreateCashSummaryResponseApiDto,
  IFurpaGiftCheckTypeItemApiDto,
  IFurpaOnlineCashRegisterDetailApiDto,
  IFurpaPaymentTypeLookupItemApiDto,
  CreateCashSummaryHttpRequest
} from '@interfaces';
import { finalize } from 'rxjs';

import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { AppConfirmDialogService } from '../../../../../core/ui/app-confirm-dialog/app-confirm-dialog.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { resolveHttpErrorMessage, trimToMaxLength } from '../../../core/api-error.helpers';
import {
  buildAllWarehousesPermissionCode,
  currentUserCanUseAllWarehouses,
  currentUserHasPermission,
  formatCurrentWarehouseLabel,
  normalizePermissionCode
} from '../../../core/admin-warehouse.helpers';
import { BrowserCreateDraftBarComponent } from '../../../core/browser-create-draft/browser-create-draft-bar.component';
import { DocsTaskDialogBase } from '../../../core/task-dialog.base';
import { isPavCashRegister, resolveCashSummaryReportNo } from '../icmal-report-no.helpers';
import {
  buildGiftCheckMovementRequestLine,
  isFreeAmountGiftCheckType,
  normalizeGiftCheckFormGroup,
  syncGiftCheckFormGroupTotal,
  validateCreateFreeAmountGiftCheckLines
} from '../icmal-gift-check.helpers';
import {
  createBanknoteGroup,
  createGiftCheckGroup,
  createIcmalDraftPayload,
  createPaymentTypeGroup,
  createStoreExpenseGroup,
  getIcmalDraftLineCount,
  getIcmalDraftTitle,
  isIcmalDraftMeaningful,
  resetIcmalDraftForm,
  restoreIcmalDraftForm,
  type BanknoteLineFormGroup,
  type CashDrawerPaymentSource,
  type GiftCheckLineFormGroup,
  type IcmalCreateControls,
  type IcmalCreateDraftPayload,
  type PaymentTypeLineFormGroup,
  type StoreExpenseLineFormGroup
} from './icmal-dokumu-create-draft';

type CashDrawerPanelId =
  | 'banknotes'
  | 'cards'
  | 'foodChecks'
  | 'storeExpenses'
  | 'expenseVouchers'
  | 'giftChecks'
  | 'deferredSales';

type DrawerNoticeTone = 'warning' | 'error' | 'success';

interface DrawerNotice {
  title: string;
  message: string;
  tone: DrawerNoticeTone;
}

interface CashDrawerCard {
  id: CashDrawerPanelId;
  title: string;
  description: string;
  quantity: number;
  quantityLabel: string;
  total: number;
  tone: string;
}

const BACKEND_CASH_PAYMENT_TYPE_NO = 500;
const TASK_ID = 'icmal-kaydi-girisi';

@Component({
  selector: 'app-icmal-dokumu-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BrowserCreateDraftBarComponent],
  templateUrl: './icmal-dokumu-create.component.html',
  styleUrl: './icmal-dokumu-create.component.scss'
})
export class IcmalDokumuCreateComponent extends DocsTaskDialogBase implements OnInit {
  private readonly router = inject(Router);
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly listRoute = '/docs/api/kasa-sayimlari';
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);
  private readonly confirmDialog = inject(AppConfirmDialogService);
  private readonly today = this.formatAsInputDate(new Date());
  private readonly formRevision = signal(0);
  private cashRegisterRequestId = 0;

  protected readonly page: DocsContentPage = DOCS_PAGES['icmal-kaydi-girisi'];
  protected readonly endpointPath = '/api/kasa-islemleri/kasa-sayimlari';
  protected readonly payloadName = 'CreateCashSummaryHttpRequest';
  protected readonly isAdminUser = computed(() =>
    currentUserCanUseAllWarehouses(
      this.authService.currentUser(),
      buildAllWarehousesPermissionCode(this.page.id, this.page.baseRouteOrFile)
    )
  );
  protected readonly canCreate = computed(() => this.hasPermission('create'));
  protected readonly currentWarehouseNo = computed(
    () => this.authService.currentUser()?.depoNo ?? null
  );
  protected readonly currentWarehouseLabel = computed(() =>
    formatCurrentWarehouseLabel(this.authService.currentUser())
  );
  protected readonly generatedSeriePreview = computed(() => {
    this.formRevision();
    const warehouseNo = this.resolveCreateWarehouseNo();
    const cashNo = this.controls?.cashNo?.value ?? null;
    return this.buildCashSummaryDocumentSerie(warehouseNo, cashNo);
  });

  protected readonly lookupLoading = signal(false);
  protected readonly lookupError = signal('');
  protected readonly cashierLookupLoading = signal(false);
  protected readonly cashierLookupError = signal('');
  protected readonly cashRegisterLoading = signal(false);
  protected readonly cashRegisterMessage = signal('');
  protected readonly zReportLoading = signal(false);
  protected readonly zReportMessage = signal('');
  private readonly loadedZReportKey = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly confirmingSubmit = signal(false);
  protected readonly submitError = signal('');
  protected readonly submitSuccess = signal('');
  protected readonly createdResponse = signal<IFurpaCreateCashSummaryResponseApiDto | null>(null);
  protected readonly activePanel = signal<CashDrawerPanelId | null>(null);
  protected readonly drawerNotice = signal<DrawerNotice | null>(null);

  protected readonly cashierLookupQuery = new FormControl('', { nonNullable: true });
  protected readonly cashierLookupResults = signal<IFurpaCashierSearchItemApiDto[]>([]);
  protected readonly cashierSearchQuery = new FormControl('', { nonNullable: true });
  protected readonly managerSearchQuery = new FormControl('', { nonNullable: true });
  protected readonly cashierSearchLoading = signal(false);
  protected readonly managerSearchLoading = signal(false);
  protected readonly cashierSearchError = signal('');
  protected readonly managerSearchError = signal('');
  protected readonly cashierSearchResults = signal<IFurpaCashierSearchItemApiDto[]>([]);
  protected readonly managerSearchResults = signal<IFurpaCashierSearchItemApiDto[]>([]);
  protected readonly selectedCashier = signal<IFurpaCashierSearchItemApiDto | null>(null);
  protected readonly selectedManager = signal<IFurpaCashierSearchItemApiDto | null>(null);
  protected readonly cashRegisters = signal<IFurpaCashRegistryItemApiDto[]>([]);
  protected readonly banknoteTypes = signal<IFurpaBanknoteTypeItemApiDto[]>([]);
  protected readonly giftCheckTypes = signal<IFurpaGiftCheckTypeItemApiDto[]>([]);
  protected readonly bankPaymentTypes = signal<IFurpaPaymentTypeLookupItemApiDto[]>([]);
  protected readonly foodCheckPaymentTypes = signal<IFurpaPaymentTypeLookupItemApiDto[]>([]);
  protected readonly onlinePaymentTypes = signal<IFurpaPaymentTypeLookupItemApiDto[]>([]);
  protected readonly expenseVoucherPaymentTypes = signal<IFurpaPaymentTypeLookupItemApiDto[]>([]);
  protected readonly storeExpenseTemplates = signal<IFurpaPaymentTypeLookupItemApiDto[]>([]);
  protected readonly onlineCashRegisterDetails = signal<IFurpaOnlineCashRegisterDetailApiDto[]>([]);
  protected readonly cashRegisterDetail = signal<ICashRegisterDetails | null>(null);
  protected readonly isNewCashRegister = computed(() =>
    isPavCashRegister(this.cashRegisterDetail()?.cashRegisterNo)
  );
  protected readonly isLegacyCashRegister = computed(
    () => this.cashRegisterDetail() !== null && !this.isNewCashRegister()
  );
  protected readonly isZTotalReadOnly = computed(
    () => this.toSafeNumber(this.controls?.cashNo?.value) > 0 && !this.isNewCashRegister()
  );

  protected readonly controls: IcmalCreateControls = {
    cashNo: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(1)]
    }),
    cashRegisterFiscalNo: new FormControl<string>(
      { value: '', disabled: true },
      { nonNullable: true }
    ),
    zReportNo: new FormControl<string | number | null>(null, {
      validators: [(control) => resolveCashSummaryReportNo(control.value, this.isNewCashRegister())
        ? null : { reportNo: true }]
    }),
    cashierNo: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(1)]
    }),
    managerNo: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(1)]
    }),
    zTotalValue: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0)]
    }),
    total: new FormControl<number | null>(0, {
      validators: [Validators.min(0)]
    }),
    summaryDate: new FormControl(this.today, {
      nonNullable: true,
      validators: [Validators.required]
    }),
    warehouseNo: new FormControl<number | null>(this.currentWarehouseNo()),
    giftCheckMovements: new FormArray<GiftCheckLineFormGroup>([]),
    banknoteMovements: new FormArray<BanknoteLineFormGroup>([]),
    paymentTypes: new FormArray<PaymentTypeLineFormGroup>([]),
    storeExpenses: new FormArray<StoreExpenseLineFormGroup>([])
  };
  protected readonly form = new FormGroup(this.controls);
  protected readonly targetWarehouseLabel = computed(() => {
    this.formRevision();

    if (!this.isAdminUser()) {
      return this.currentWarehouseLabel();
    }

    const warehouseNo = this.resolveCreateWarehouseNo();
    return warehouseNo ? `Hedef Sube ${warehouseNo}` : 'Hedef sube secilmedi';
  });
  protected readonly canLoadLookupData = computed(() => {
    this.formRevision();
    return !this.lookupLoading() && !!this.resolveCreateWarehouseNo();
  });
  protected readonly canReadZReport = computed(() => {
    this.formRevision();
    return (
      !this.zReportLoading() &&
      this.isLegacyCashRegister() &&
      !!this.resolveCreateWarehouseNo() &&
      this.toSafeNumber(this.controls.cashNo.value) > 0 &&
      resolveCashSummaryReportNo(this.controls.zReportNo.value, false) !== null
    );
  });

  protected readonly paymentTypesZDifferenceTotal = computed(() => {
    this.formRevision();
    return this.roundCurrency(
      this.paymentTypes.controls
        .filter((group) => {
          const paymentTypeNo = this.toSafeNumber(group.controls.paymentTypeNo.value);

          return (
            paymentTypeNo > 0 &&
            paymentTypeNo < 100 &&
            !this.isBackendGeneratedCashPaymentGroup(group)
          );
        })
        .reduce(
          (total, group) => total + this.toNonNegativeNumber(group.controls.amountValue.value),
          0
        )
    );
  });
  protected readonly storeExpensesTotal = computed(() => {
    this.formRevision();
    return this.sumFormArray(this.storeExpenses, (group) => group.controls.amountValue.value);
  });
  protected readonly banknoteTotal = computed(() => {
    this.formRevision();
    return this.sumFormArray(this.banknoteMovements, (group) => group.controls.total.value);
  });
  protected readonly giftCheckTotal = computed(() => {
    this.formRevision();
    return this.sumFormArray(this.giftCheckMovements, (group) => group.controls.total.value);
  });
  protected readonly banknoteQuantityTotal = computed(() => {
    this.formRevision();
    return this.sumFormArray(this.banknoteMovements, (group) => group.controls.quantity.value);
  });
  protected readonly giftCheckQuantityTotal = computed(() => {
    this.formRevision();
    return this.sumFormArray(this.giftCheckMovements, (group) => group.controls.quantity.value);
  });
  protected readonly collectionTotal = computed(() =>
    this.roundCurrency(this.banknoteTotal() + this.paymentTypesZDifferenceTotal())
  );
  protected readonly zDifferenceBaseTotal = computed(() =>
    this.roundCurrency(this.collectionTotal() + this.storeExpensesTotal())
  );
  protected readonly suggestedSummaryTotal = computed(() => this.zDifferenceBaseTotal());
  protected readonly totalDifference = computed(() => {
    this.formRevision();
    const zTotal = this.toSafeNumber(this.controls.zTotalValue.value);

    return this.roundCurrency(this.zDifferenceBaseTotal() - zTotal);
  });
  protected readonly hasRequiredFinancialLines = computed(() => {
    this.formRevision();
    return (
      this.hasWritablePaymentTypeLines() ||
      this.hasWritableStoreExpenseLines() ||
      this.hasWritableBanknoteLines() ||
      this.hasWritableGiftCheckLines()
    );
  });
  protected readonly summaryCards = computed<CashDrawerCard[]>(() => {
    this.formRevision();

    return [
      {
        id: 'banknotes',
        title: 'Banknotlar',
        description: 'Nakit adetleri',
        quantity: this.banknoteQuantityTotal(),
        quantityLabel: 'Adet',
        total: this.banknoteTotal(),
        tone: 'cash'
      },
      {
        id: 'cards',
        title: 'Kredi Kartlari',
        description: 'POS slipleri',
        quantity: this.paymentSlipCountBySource('card'),
        quantityLabel: 'Slip',
        total: this.paymentTotalBySource('card'),
        tone: 'card'
      },
      {
        id: 'foodChecks',
        title: 'Yemek Cekleri',
        description: 'Yemek karti ve kupon',
        quantity: this.paymentSlipCountBySource('foodCheck'),
        quantityLabel: 'Adet',
        total: this.paymentTotalBySource('foodCheck'),
        tone: 'food'
      },
      {
        id: 'storeExpenses',
        title: 'Magaza Giderleri',
        description: 'Kasadan odenen gider',
        quantity: this.storeExpenseLineCount(),
        quantityLabel: 'Satir',
        total: this.storeExpensesTotal(),
        tone: 'expense'
      },
      {
        id: 'expenseVouchers',
        title: 'Gider Pusulasi',
        description: 'Pusula ve masraf',
        quantity: this.paymentLineCountBySource('expenseVoucher'),
        quantityLabel: 'Adet',
        total: this.paymentTotalBySource('expenseVoucher'),
        tone: 'voucher'
      },
      {
        id: 'giftChecks',
        title: 'Hediye Cekleri',
        description: 'Hediye ceki sayimi',
        quantity: this.giftCheckQuantityTotal(),
        quantityLabel: 'Adet',
        total: this.giftCheckTotal(),
        tone: 'gift'
      },
      {
        id: 'deferredSales',
        title: 'Vadeli Satislar',
        description: 'Online ve vadeli odeme',
        quantity: this.paymentSlipCountBySource('deferredSale'),
        quantityLabel: 'Adet',
        total: this.paymentTotalBySource('deferredSale'),
        tone: 'deferred'
      }
    ];
  });
  protected readonly completedSectionCount = computed(
    () => this.summaryCards().filter((card) => card.quantity > 0 || card.total > 0).length
  );

  ngOnInit(): void {
    this.configureWarehouseControl();
    this.setupBrowserDraft<IcmalCreateDraftPayload>({
      user: this.authService.currentUser(),
      moduleCode: 'cash-register',
      operationCode: 'cash-summary.create',
      changes$: this.form.valueChanges,
      capture: () =>
        createIcmalDraftPayload(this.form, this.selectedCashier(), this.selectedManager()),
      restore: (payload) => this.restoreBrowserDraft(payload),
      reset: () => this.resetBrowserDraft(),
      isMeaningful: isIcmalDraftMeaningful,
      title: getIcmalDraftTitle,
      lineCount: getIcmalDraftLineCount,
      warehouseNo: () => this.resolveCreateWarehouseNo()
    });
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.refreshComputedFormState());
    this.loadLookupData();
  }

  @HostListener('wheel', ['$event'])
  protected preventFocusedNumberWheel(event: WheelEvent): void {
    const target = event.target as HTMLInputElement | null;

    if (target?.tagName === 'INPUT' && target.type === 'number' && document.activeElement === target) {
      event.preventDefault();
      target.blur();
    }
  }

  protected get banknoteMovements(): FormArray<BanknoteLineFormGroup> {
    return this.controls.banknoteMovements;
  }

  protected get giftCheckMovements(): FormArray<GiftCheckLineFormGroup> {
    return this.controls.giftCheckMovements;
  }

  protected get paymentTypes(): FormArray<PaymentTypeLineFormGroup> {
    return this.controls.paymentTypes;
  }

  protected get storeExpenses(): FormArray<StoreExpenseLineFormGroup> {
    return this.controls.storeExpenses;
  }

  protected openPanel(panelId: CashDrawerPanelId): void {
    if (panelId === 'cards' && !this.toSafeNumber(this.controls.cashNo.value)) {
      this.drawerNotice.set({
        title: 'Kasa No gerekli',
        message: 'Kredi karti bilgileri icin once kasa numarasini secin.',
        tone: 'warning'
      });
      return;
    }

    this.prefillPanel(panelId);
    this.drawerNotice.set(null);
    this.activePanel.set(panelId);
  }

  protected closePanel(): void {
    this.activePanel.set(null);
  }

  protected dismissDrawerNotice(): void {
    this.drawerNotice.set(null);
  }

  protected getActivePanelTitle(): string {
    const panelId = this.activePanel();

    if (!panelId) {
      return '';
    }

    return this.getPanelTitle(panelId);
  }

  protected getActivePanelDescription(): string {
    const panelId = this.activePanel();

    switch (panelId) {
      case 'banknotes':
        return 'Banknot adetlerini gir, tutarlar otomatik hesaplansin.';
      case 'cards':
        return 'POS slip sayisi ve toplam tutarlari banka bazinda gir.';
      case 'foodChecks':
        return 'Yemek ceki satirlarinda adet ve tutar bilgisini tamamla.';
      case 'storeExpenses':
        return 'Magazadan yapilan giderleri aciklama ve tutar ile kaydet.';
      case 'expenseVouchers':
        return 'Gider pusulasi satirlarinda slip/adet ve tutari gir.';
      case 'giftChecks':
        return 'Hediye ceki adetlerini ve toplamlarini tamamla.';
      case 'deferredSales':
        return 'Vadeli veya online satis satirlarini tek yerden takip et.';
      default:
        return '';
    }
  }

  protected getActivePanelTotal(): number {
    const panelId = this.activePanel();

    switch (panelId) {
      case 'banknotes':
        return this.banknoteTotal();
      case 'cards':
        return this.paymentTotalBySource('card');
      case 'foodChecks':
        return this.paymentTotalBySource('foodCheck');
      case 'storeExpenses':
        return this.storeExpensesTotal();
      case 'expenseVouchers':
        return this.paymentTotalBySource('expenseVoucher');
      case 'giftChecks':
        return this.giftCheckTotal();
      case 'deferredSales':
        return this.paymentTotalBySource('deferredSale');
      default:
        return 0;
    }
  }

  protected isPaymentTypeSource(
    group: PaymentTypeLineFormGroup,
    source: CashDrawerPaymentSource
  ): boolean {
    return group.controls.source.value === source;
  }

  protected hasPaymentTypeSource(source: CashDrawerPaymentSource): boolean {
    this.formRevision();
    return this.paymentTypes.controls.some(
      (group) =>
        group.controls.source.value === source &&
        !this.isBackendGeneratedCashPaymentGroup(group)
    );
  }

  protected loadLookupData(): void {
    if (this.lookupLoading()) {
      return;
    }

    const warehouseNo = this.resolveCreateWarehouseNo();
    const issues: string[] = [];

    this.lookupLoading.set(true);
    this.lookupError.set('');

    let pendingRequests = warehouseNo ? 8 : 7;
    const finalizeRequest = () => {
      pendingRequests -= 1;

      if (pendingRequests > 0) {
        return;
      }

      if (!warehouseNo) {
        issues.push('Kullanici deposu okunamadigi icin kasa lookup listesi bos birakildi.');
      }

      this.lookupLoading.set(false);
      this.lookupError.set(issues.join(' '));
    };

    if (warehouseNo) {
      this.kasaIslemleriService
        .getKasalar(warehouseNo)
        .pipe(finalize(finalizeRequest))
        .subscribe({
          next: (items: IFurpaCashRegistryItemApiDto[]) => {
            this.cashRegisters.set(items ?? []);
          },
          error: () => {
            this.cashRegisters.set([]);
            issues.push('Kasa listesi getirilemedi.');
          }
        });
    } else {
      this.cashRegisters.set([]);
    }

    this.kasaIslemleriService
      .getBanknotTipleri()
      .pipe(finalize(finalizeRequest))
      .subscribe({
        next: (items: IFurpaBanknoteTypeItemApiDto[]) => {
          this.banknoteTypes.set(items ?? []);
        },
        error: () => {
          this.banknoteTypes.set([]);
          issues.push('Banknot tipleri getirilemedi.');
        }
      });

    this.kasaIslemleriService
      .getHediyeCekiTipleri()
      .pipe(finalize(finalizeRequest))
      .subscribe({
        next: (items: IFurpaGiftCheckTypeItemApiDto[]) => {
          this.giftCheckTypes.set(items ?? []);
        },
        error: () => {
          this.giftCheckTypes.set([]);
          issues.push('Hediye ceki tipleri getirilemedi.');
        }
      });

    this.kasaIslemleriService
      .getYemekCekiOdemeTipleri()
      .pipe(finalize(finalizeRequest))
      .subscribe({
        next: (items: IFurpaPaymentTypeLookupItemApiDto[]) => {
          this.foodCheckPaymentTypes.set(items ?? []);

          if (this.activePanel() === 'foodChecks') {
            this.syncPaymentTypePanelTemplates('foodCheck');
          }
        },
        error: () => {
          this.foodCheckPaymentTypes.set([]);
          issues.push('Yemek ceki odeme tipleri getirilemedi.');
        }
      });

    this.kasaIslemleriService
      .getOnlineOdemeTipleri()
      .pipe(finalize(finalizeRequest))
      .subscribe({
        next: (items: IFurpaPaymentTypeLookupItemApiDto[]) => {
          this.onlinePaymentTypes.set(items ?? []);

          if (this.activePanel() === 'deferredSales') {
            this.syncPaymentTypePanelTemplates('deferredSale');
          }
        },
        error: () => {
          this.onlinePaymentTypes.set([]);
          issues.push('Online odeme tipleri getirilemedi.');
        }
      });

    this.kasaIslemleriService
      .getMasrafPusulasiOdemeTipleri()
      .pipe(finalize(finalizeRequest))
      .subscribe({
        next: (items: IFurpaPaymentTypeLookupItemApiDto[]) => {
          this.expenseVoucherPaymentTypes.set(items ?? []);

          if (this.activePanel() === 'expenseVouchers') {
            this.syncPaymentTypePanelTemplates('expenseVoucher');
          }
        },
        error: () => {
          this.expenseVoucherPaymentTypes.set([]);
          issues.push('Masraf pusulasi odeme tipleri getirilemedi.');
        }
      });

    this.kasaIslemleriService
      .getMagazaMasrafiOdemeTipleri()
      .pipe(finalize(finalizeRequest))
      .subscribe({
        next: (items: IFurpaPaymentTypeLookupItemApiDto[]) => {
          const templates = items ?? [];

          this.storeExpenseTemplates.set(templates);

          if (this.activePanel() === 'storeExpenses') {
            this.syncStoreExpensePanelTemplates();
          } else {
            this.applyMissingStoreExpenseTypeDefaults(templates);
          }
        },
        error: () => {
          this.storeExpenseTemplates.set([]);
          issues.push('Magaza masrafi tipleri getirilemedi.');
        }
      });

    this.kasaIslemleriService
      .getOnlineKasaDetaylari()
      .pipe(finalize(finalizeRequest))
      .subscribe({
        next: (items: IFurpaOnlineCashRegisterDetailApiDto[]) => {
          this.onlineCashRegisterDetails.set(items ?? []);
        },
        error: () => {
          this.onlineCashRegisterDetails.set([]);
          issues.push('Online kasa detaylari getirilemedi.');
        }
      });
  }

  protected goBack(): void {
    this.saveBrowserDraftNow();
    void this.router.navigateByUrl(this.listRoute);
  }

  protected onWarehouseNoChanged(): void {
    this.controls.cashNo.setValue(null);
    this.onCashNoChanged();
    this.cashRegisters.set([]);
    this.cashRegisterMessage.set('');
    this.zReportMessage.set('');
    this.loadLookupData();
    this.refreshComputedFormState();
  }

  protected onCashNoChanged(): void {
    const cashNo = this.controls.cashNo.value;

    this.cashRegisterDetail.set(null);
    this.bankPaymentTypes.set([]);
    this.cashRegisterMessage.set('');
    this.zReportMessage.set('');
    this.loadedZReportKey.set(null);
    this.controls.zTotalValue.setValue(null);
    this.controls.cashRegisterFiscalNo.setValue('', { emitEvent: false });
    this.removePaymentTypesBySource('card');
    this.refreshComputedFormState();

    if (cashNo === null || cashNo === undefined || cashNo <= 0) {
      this.cashRegisterRequestId += 1;
      return;
    }

    this.loadCashRegisterDetail(cashNo);
  }

  private loadCashRegisterDetail(cashNo: number): void {
    const requestId = ++this.cashRegisterRequestId;
    const branchNo = this.resolveCreateWarehouseNo();
    if (!branchNo) {
      this.cashRegisterLoading.set(false);
      this.cashRegisterMessage.set('Sube bilgisi bulunamadi; kasa banka secenekleri yuklenmedi.');
      return;
    }

    this.cashRegisterLoading.set(true);

    this.kasaIslemleriService
      .getKasaKayitDetayi(cashNo, branchNo)
      .pipe(
        finalize(() => {
          if (requestId === this.cashRegisterRequestId) {
            this.cashRegisterLoading.set(false);
          }
        })
      )
      .subscribe({
        next: (detail: ICashRegisterDetails | null) => {
          if (requestId !== this.cashRegisterRequestId) {
            return;
          }

          this.cashRegisterDetail.set(detail);
          this.controls.zReportNo.updateValueAndValidity({ emitEvent: false });
          const fiscalMemoryNo = detail?.cashRegisterNo?.trim() ?? '';
          this.controls.cashRegisterFiscalNo.setValue(fiscalMemoryNo, { emitEvent: false });

          if (detail && !this.isNewCashRegister()) {
            this.controls.zTotalValue.setValue(null);
            this.loadedZReportKey.set(null);

            if (this.canReadZReport()) {
              this.loadZReportTotal();
            } else {
              this.zReportMessage.set(
                'Eski kasada Z toplami elle girilemez. Z No girildiginde toplam otomatik okunur.'
              );
            }
          }

          if (!detail) {
            this.bankPaymentTypes.set([]);
            this.cashRegisterMessage.set('Secili sube ve kasaya ait POS terminal eslesmesi bulunamadi.');
            return;
          }

          this.cashRegisterMessage.set(
            `Sube ${branchNo}, kasa ${cashNo} icin banka terminalleri yukleniyor.`
          );
          this.loadBankPaymentTypes(cashNo, branchNo, requestId);
        },
        error: (error: HttpErrorResponse) => {
          if (requestId !== this.cashRegisterRequestId) {
            return;
          }

          this.cashRegisterMessage.set(
            this.resolveErrorMessage(error, 'Kasa detayi getirilemedi.')
          );
        }
      });
  }

  protected onZReportNoChanged(): void {
    this.controls.zTotalValue.setValue(null);
    this.loadedZReportKey.set(null);
    this.zReportMessage.set('');

    if (this.isLegacyCashRegister() && this.canReadZReport()) {
      this.loadZReportTotal();
    }
  }

  protected searchCashiers(): void {
    if (this.cashierLookupLoading()) {
      return;
    }

    const query = this.cashierLookupQuery.value.trim();
    this.cashierLookupError.set('');
    this.cashierLookupResults.set([]);

    if (query.length < 2) {
      this.cashierLookupError.set('Kasiyer aramak icin en az 2 karakter gir.');
      return;
    }

    this.cashierLookupLoading.set(true);

    this.kasaIslemleriService
      .searchKasiyerler(query)
      .pipe(finalize(() => this.cashierLookupLoading.set(false)))
      .subscribe({
        next: (results: IFurpaCashierSearchItemApiDto[]) => {
          this.cashierLookupResults.set(results ?? []);

          if ((results ?? []).length === 0) {
            this.cashierLookupError.set('Aramana uygun kasiyer bulunamadi.');
          }
        },
        error: (error: HttpErrorResponse) => {
          this.cashierLookupError.set(
            this.resolveErrorMessage(error, 'Kasiyer aramasi yapilamadi.')
          );
        }
      });
  }

  protected searchCashiersFor(target: 'cashier' | 'manager', autoApplyBestMatch = false): void {
    const loading = target === 'cashier' ? this.cashierSearchLoading : this.managerSearchLoading;
    const error = target === 'cashier' ? this.cashierSearchError : this.managerSearchError;
    const results = target === 'cashier' ? this.cashierSearchResults : this.managerSearchResults;
    const queryControl = target === 'cashier' ? this.cashierSearchQuery : this.managerSearchQuery;
    const query = queryControl.value.trim();

    if (loading()) {
      return;
    }

    error.set('');
    results.set([]);

    if (query.length < 2) {
      error.set('Aramak icin en az 2 karakter gir.');
      return;
    }

    loading.set(true);

    this.kasaIslemleriService
      .searchKasiyerler(query)
      .pipe(finalize(() => loading.set(false)))
      .subscribe({
        next: (items: IFurpaCashierSearchItemApiDto[]) => {
          const normalizedItems = items ?? [];
          const bestMatch = autoApplyBestMatch
            ? this.findCashierBestMatch(normalizedItems, query)
            : null;

          if (bestMatch) {
            this.applyCashier(bestMatch, target);
            return;
          }

          results.set(normalizedItems);

          if (normalizedItems.length === 0) {
            error.set('Kayit bulunamadi.');
          }
        },
        error: (httpError: HttpErrorResponse) => {
          error.set(this.resolveErrorMessage(httpError, 'Arama yapilamadi.'));
        }
      });
  }

  private findCashierBestMatch(
    items: IFurpaCashierSearchItemApiDto[],
    query: string
  ): IFurpaCashierSearchItemApiDto | null {
    if (items.length === 0) {
      return null;
    }

    const normalizedQuery = query.trim().toLowerCase();
    const exactMatch = items.find((item) => {
      const code = `${item.cashierCode ?? ''}`.trim().toLowerCase();
      const name = `${item.cashierName ?? ''}`.trim().toLowerCase();

      return code === normalizedQuery || name === normalizedQuery;
    });

    return exactMatch ?? (items.length === 1 ? items[0] : null);
  }

  protected applyCashier(item: IFurpaCashierSearchItemApiDto, target: 'cashier' | 'manager'): void {
    const code = this.toSafeNumber(item.cashierCode);
    const label = this.getCashierLabel(item);

    if (target === 'cashier') {
      this.controls.cashierNo.setValue(code);
      this.controls.cashierNo.markAsDirty();
      this.controls.cashierNo.markAsTouched();
      this.cashierSearchQuery.setValue(label);
      this.selectedCashier.set(item);
      this.cashierSearchResults.set([]);
      this.cashierSearchError.set('');
      return;
    }

    this.controls.managerNo.setValue(code);
    this.controls.managerNo.markAsDirty();
    this.controls.managerNo.markAsTouched();
    this.managerSearchQuery.setValue(label);
    this.selectedManager.set(item);
    this.managerSearchResults.set([]);
    this.managerSearchError.set('');
  }

  protected onPersonQueryChanged(target: 'cashier' | 'manager'): void {
    const queryControl = target === 'cashier' ? this.cashierSearchQuery : this.managerSearchQuery;
    const selected = target === 'cashier' ? this.selectedCashier() : this.selectedManager();

    if (!selected || queryControl.value.trim() === this.getCashierLabel(selected)) {
      return;
    }

    this.clearPersonSelection(target, false);
  }

  protected clearPersonSelection(target: 'cashier' | 'manager', clearQuery = true): void {
    const personControl = target === 'cashier' ? this.controls.cashierNo : this.controls.managerNo;
    const queryControl = target === 'cashier' ? this.cashierSearchQuery : this.managerSearchQuery;
    const selected = target === 'cashier' ? this.selectedCashier : this.selectedManager;
    const results = target === 'cashier' ? this.cashierSearchResults : this.managerSearchResults;
    const error = target === 'cashier' ? this.cashierSearchError : this.managerSearchError;

    personControl.setValue(null);
    personControl.markAsDirty();
    selected.set(null);
    results.set([]);
    error.set('');

    if (clearQuery) {
      queryControl.setValue('');
    }
  }

  protected addPaymentTypeTemplate(
    template: IFurpaPaymentTypeLookupItemApiDto,
    source: CashDrawerPaymentSource = 'other'
  ): void {
    this.paymentTypes.push(createPaymentTypeGroup(template, source));
    this.refreshComputedFormState();
  }

  protected removePaymentType(index: number): void {
    this.paymentTypes.removeAt(index);
    this.refreshComputedFormState();
  }

  protected addStoreExpenseTemplate(template: IFurpaPaymentTypeLookupItemApiDto): void {
    this.storeExpenses.push(
      createStoreExpenseGroup({
        storeExpensesType: template.paymentTypeNo ?? null,
        description: '',
        amountValue: template.amountValue ?? 0
      })
    );
    this.refreshComputedFormState();
  }

  protected removeStoreExpense(index: number): void {
    this.storeExpenses.removeAt(index);
    this.refreshComputedFormState();
  }

  protected addBanknoteTemplate(template: IFurpaBanknoteTypeItemApiDto): void {
    this.banknoteMovements.push(createBanknoteGroup(template));
    this.refreshComputedFormState();
  }

  protected removeBanknote(index: number): void {
    this.banknoteMovements.removeAt(index);
    this.refreshComputedFormState();
  }

  protected recalculateBanknoteTotal(index: number): void {
    const group = this.banknoteMovements.at(index);
    const quantity = this.toNonNegativeNumber(group.controls.quantity.value);
    const value = this.toNonNegativeNumber(group.controls.value.value);

    group.controls.total.setValue(this.roundCurrency(quantity * value));
    group.controls.total.markAsDirty();
    this.refreshComputedFormState();
  }

  protected addGiftCheckTemplate(template: IFurpaGiftCheckTypeItemApiDto): void {
    this.giftCheckMovements.push(createGiftCheckGroup(template));
    this.refreshComputedFormState();
  }

  protected removeGiftCheck(index: number): void {
    this.giftCheckMovements.removeAt(index);
    this.refreshComputedFormState();
  }

  protected isFreeAmountGiftCheckGroup(group: GiftCheckLineFormGroup): boolean {
    return isFreeAmountGiftCheckType(group.controls.giftCheckType.value);
  }

  protected recalculateGiftCheckTotal(index: number): void {
    syncGiftCheckFormGroupTotal(this.giftCheckMovements.at(index).controls);
    this.refreshComputedFormState();
  }

  protected normalizeBanknoteLine(index: number): void {
    const group = this.banknoteMovements.at(index);
    this.normalizeIntegerControl(group.controls.banknoteType);
    this.normalizeIntegerControl(group.controls.quantity);
    this.normalizeCurrencyControl(group.controls.value);
    this.recalculateBanknoteTotal(index);
  }

  protected normalizeGiftCheckLine(index: number): void {
    normalizeGiftCheckFormGroup(this.giftCheckMovements.at(index).controls);
    this.refreshComputedFormState();
  }

  protected normalizePaymentLine(index: number): void {
    const group = this.paymentTypes.at(index);

    this.normalizeIntegerControl(group.controls.paymentTypeNo);
    this.normalizeIntegerControl(group.controls.slipNumber);
    this.normalizeCurrencyControl(group.controls.amountValue);
    this.refreshComputedFormState();
  }

  protected normalizeStoreExpenseLine(index: number): void {
    const group = this.storeExpenses.at(index);

    this.normalizeIntegerControl(group.controls.storeExpensesType);
    this.normalizeCurrencyControl(group.controls.amountValue);
    this.refreshComputedFormState();
  }

  protected normalizeCurrencyInput(control: FormControl<number | null>): void {
    this.normalizeCurrencyControl(control);
    this.refreshComputedFormState();
  }

  protected clearZeroOnFocus(control: FormControl<number | null>): void {
    if (this.toSafeNumber(control.value) !== 0) {
      return;
    }

    control.setValue(null);
    control.markAsTouched();
    this.refreshComputedFormState();
  }

  protected syncTotalWithSuggestion(): void {
    this.controls.total.setValue(this.suggestedSummaryTotal());
    this.controls.total.markAsDirty();
    this.controls.total.markAsTouched();
    this.refreshComputedFormState();
  }

  protected loadZReportTotal(): void {
    if (this.zReportLoading() || !this.isLegacyCashRegister()) {
      return;
    }

    const warehouseNo = this.resolveCreateWarehouseNo();
    const zReportNo = resolveCashSummaryReportNo(this.controls.zReportNo.value, false)?.zReportNo;
    const cashNo = this.controls.cashNo.value;
    const requestKey = this.buildZReportKey(warehouseNo, cashNo, zReportNo);

    this.zReportMessage.set('');

    if (!warehouseNo || !zReportNo || !cashNo) {
      this.zReportMessage.set(
        'Z raporu toplamini okumak icin once depo, kasa no ve Z no alanlarini doldur.'
      );
      return;
    }

    this.zReportLoading.set(true);

    this.kasaIslemleriService
      .getZRaporuToplamDeger(
        this.buildCashSummaryDocumentSerie(warehouseNo, cashNo),
        warehouseNo,
        zReportNo,
        cashNo
      )
      .pipe(
        finalize(() => {
          this.zReportLoading.set(false);

          if (
            this.isLegacyCashRegister() &&
            this.canReadZReport() &&
            this.buildCurrentZReportKey() !== requestKey
          ) {
            this.loadZReportTotal();
          }
        })
      )
      .subscribe({
        next: (value: number | null) => {
          if (requestKey !== this.buildCurrentZReportKey()) {
            return;
          }

          if (value === null) {
            this.loadedZReportKey.set(null);
            this.zReportMessage.set('Z raporu toplami okunamadi.');
            return;
          }

          this.controls.zTotalValue.setValue(value);
          this.controls.zTotalValue.markAsDirty();
          this.controls.zTotalValue.markAsTouched();
          this.loadedZReportKey.set(requestKey);
          this.zReportMessage.set('Z raporu toplami forma yazildi.');
        },
        error: (error: HttpErrorResponse) => {
          if (requestKey !== this.buildCurrentZReportKey()) {
            return;
          }

          this.loadedZReportKey.set(null);
          this.zReportMessage.set(
            this.resolveErrorMessage(error, 'Z raporu toplami getirilemedi.')
          );
        }
      });
  }

  protected async submit(): Promise<void> {
    if (this.submitting() || this.confirmingSubmit() || this.createdResponse()) {
      return;
    }

    this.submitError.set('');
    this.submitSuccess.set('');
    this.createdResponse.set(null);

    if (!this.canCreate()) {
      this.submitError.set('Bu icmal kaydini olusturmak icin kaydetme yetkin yok.');
      return;
    }

    if (this.toSafeNumber(this.controls.cashNo.value) > 0 && !this.cashRegisterDetail()) {
      this.submitError.set('Kasa detayi okunmadan icmal kaydi olusturulamaz. Kasayi yeniden secin.');
      return;
    }

    if (
      this.isLegacyCashRegister() &&
      this.loadedZReportKey() !== this.buildCurrentZReportKey()
    ) {
      this.submitError.set(
        'Eski kasada Z toplami elle girilemez. Gecerli Z No icin Z toplaminin okunmasini bekleyin.'
      );
      return;
    }

    const freeAmountGiftCheckError = validateCreateFreeAmountGiftCheckLines(
      this.giftCheckMovements.getRawValue()
    );
    if (freeAmountGiftCheckError) {
      this.submitError.set(freeAmountGiftCheckError);
      this.openPanel('giftChecks');
      return;
    }

    if (this.form.invalid || !this.hasRequiredFinancialLines()) {
      this.form.markAllAsTouched();
      this.submitError.set(this.buildFormValidationMessage());
      this.focusFirstInvalidField();
      return;
    }

    const request = this.buildRequest();
    this.confirmingSubmit.set(true);
    const confirmed = await this.confirmDialog.confirm({
      title: 'Icmal kaydi gonderilsin mi?',
      message: `Kasa ${request.cashNo}, Z / Rapor No ${request.reportNo ?? request.zReportNo} icmali gonderilecek.`,
      details: [
        this.targetWarehouseLabel(),
        `Tahsilat: ${this.formatCurrency(this.collectionTotal())}`,
        `Magaza gideri: ${this.formatCurrency(this.storeExpensesTotal())}`,
        `Fark bazi: ${this.formatCurrency(this.zDifferenceBaseTotal())}`,
        `Z toplami: ${this.formatCurrency(request.zTotalValue)}`,
        `Z farki: ${this.formatCurrency(this.totalDifference())}`
      ].join('\n'),
      confirmText: 'Icmali Gonder',
      cancelText: 'Kontrol Et',
      tone: 'warning'
    });
    this.confirmingSubmit.set(false);

    if (!confirmed || this.createdResponse()) {
      return;
    }

    this.submitting.set(true);

    this.kasaIslemleriService
      .createCashSummary(request)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (response: IFurpaCreateCashSummaryResponseApiDto) => {
          this.completeBrowserDraft();
          this.createdResponse.set(response);
          this.closePanel();
          this.submitSuccess.set(
            `${response.documentSerie}/${response.documentOrderNo} basariyla olusturuldu.`
          );
          void this.router.navigateByUrl(this.listRoute);
        },
        error: (error: HttpErrorResponse) => {
          this.submitError.set(
            this.resolveErrorMessage(error, 'Icmal kaydi olusturulurken bir hata olustu.')
          );
        }
      });
  }

  protected readonly trackByIndex = (index: number, _item: unknown): number => index;
  protected readonly trackByCardId = (_index: number, item: CashDrawerCard): CashDrawerPanelId =>
    item.id;

  protected getCashRegisterLabel(register: IFurpaCashRegistryItemApiDto): string {
    const typeName =
      register.cashRegisterTypeName?.trim() || `Tip ${register.cashRegisterType}`;
    const financeNo = register.cashFinanceNumber?.trim();

    return financeNo
      ? `Kasa ${register.cashRegisterNo} - ${typeName} - ${financeNo}`
      : `Kasa ${register.cashRegisterNo} - ${typeName}`;
  }

  protected getCashierLabel(item: IFurpaCashierSearchItemApiDto): string {
    const parts = [item.cashierCode, item.cashierName].filter(
      (value): value is string | number => value !== null && value !== undefined && `${value}`.trim() !== ''
    );

    return parts.join(' - ');
  }

  protected getStoreExpenseTypeLabel(item: IFurpaPaymentTypeLookupItemApiDto): string {
    const name = item.paymentName?.trim();
    const typeNo = this.toSafeNumber(item.paymentTypeNo);

    if (name && typeNo > 0) {
      return `${name} - Tip ${typeNo}`;
    }

    return name || `Tip ${typeNo}`;
  }

  protected getPaymentTypeTemplates(
    source: CashDrawerPaymentSource
  ): IFurpaPaymentTypeLookupItemApiDto[] {
    switch (source) {
      case 'card':
        return this.bankPaymentTypes();
      case 'foodCheck':
        return this.foodCheckPaymentTypes();
      case 'expenseVoucher':
        return this.expenseVoucherPaymentTypes();
      case 'deferredSale':
        return this.onlinePaymentTypes();
      default:
        return [];
    }
  }

  protected getPaymentTypeTemplateKey(template: IFurpaPaymentTypeLookupItemApiDto): string {
    return this.buildPaymentTypeTemplateKey(template);
  }

  protected getPaymentTypeNoSelection(group: PaymentTypeLineFormGroup): string {
    const paymentTypeNo = this.toSafeNumber(group.controls.paymentTypeNo.value);
    return paymentTypeNo > 0 ? `${paymentTypeNo}` : '';
  }

  protected getPaymentTypeGroupTemplateKey(
    source: CashDrawerPaymentSource,
    group: PaymentTypeLineFormGroup
  ): string {
    const template = this.resolvePaymentTypeTemplateForGroup(
      group,
      this.getPaymentTypeTemplates(source)
    );

    if (template) {
      return this.buildPaymentTypeTemplateKey(template);
    }

    const currentTemplate = this.buildPaymentTypeTemplateFromGroup(group);
    return currentTemplate ? this.buildPaymentTypeTemplateKey(currentTemplate) : '';
  }

  protected getPaymentTypeOptionsForGroup(
    source: CashDrawerPaymentSource,
    group: PaymentTypeLineFormGroup
  ): IFurpaPaymentTypeLookupItemApiDto[] {
    const templates = this.getPaymentTypeTemplates(source);
    const currentTemplate = this.buildPaymentTypeTemplateFromGroup(group);

    if (!currentTemplate) {
      return templates;
    }

    const currentKey = this.buildPaymentTypeTemplateKey(currentTemplate);
    const currentTypeNo = this.toSafeNumber(currentTemplate.paymentTypeNo);
    const hasCurrentTemplate = templates.some(
      (template) =>
        (currentTypeNo > 0 && this.toSafeNumber(template.paymentTypeNo) === currentTypeNo) ||
        this.buildPaymentTypeTemplateKey(template) === currentKey
    );

    return hasCurrentTemplate ? templates : [currentTemplate, ...templates];
  }

  protected getPaymentTypeTemplateLabel(template: IFurpaPaymentTypeLookupItemApiDto): string {
    const name = template.paymentName?.trim();
    const typeNo = this.toSafeNumber(template.paymentTypeNo);
    const parts = [
      typeNo > 0 ? `Tip ${typeNo}` : '',
      template.terminalId?.trim() ?? ''
    ].filter(Boolean);

    if (name && parts.length > 0) {
      return `${name} - ${parts.join(' / ')}`;
    }

    return name || parts.join(' / ') || 'Odeme tipi';
  }

  protected applyPaymentTypeNoSelection(index: number, rawPaymentTypeNo: string): void {
    const group = this.paymentTypes.at(index);
    const source = group.controls.source.value;
    const paymentTypeNo = this.toSafeNumber(rawPaymentTypeNo);

    const template = this.getPaymentTypeOptionsForGroup(source, group).find(
      (item) => this.toSafeNumber(item.paymentTypeNo) === paymentTypeNo
    );

    if (template) {
      this.applyPaymentTypeTemplateToGroup(group, template);
    } else {
      group.controls.paymentTypeNo.setValue(paymentTypeNo > 0 ? paymentTypeNo : null);
    }

    this.markPaymentTypeLookupControlsTouched(group);
    this.refreshComputedFormState();
  }

  protected applyPaymentTypeTemplateSelection(index: number, templateKey: string): void {
    const group = this.paymentTypes.at(index);
    const source = group.controls.source.value;

    const template = this.getPaymentTypeOptionsForGroup(source, group).find(
      (item) => this.buildPaymentTypeTemplateKey(item) === templateKey
    );

    if (!template) {
      return;
    }

    this.applyPaymentTypeTemplateToGroup(group, template);
    this.markPaymentTypeLookupControlsTouched(group);
    this.refreshComputedFormState();
  }

  private prefillPanel(panelId: CashDrawerPanelId): void {
    switch (panelId) {
      case 'banknotes': {
        if (this.banknoteMovements.length === 0 && this.banknoteTypes().length > 0) {
          [...this.banknoteTypes()]
            .sort((left, right) => right.value - left.value)
            .forEach((item) => this.addBanknoteTemplate(item));
        }
        return;
      }
      case 'cards': {
        this.syncPaymentTypePanelTemplates('card');
        return;
      }
      case 'foodChecks': {
        this.syncPaymentTypePanelTemplates('foodCheck');
        return;
      }
      case 'storeExpenses': {
        this.syncStoreExpensePanelTemplates();
        return;
      }
      case 'expenseVouchers': {
        this.syncPaymentTypePanelTemplates('expenseVoucher');
        return;
      }
      case 'giftChecks': {
        if (this.giftCheckMovements.length === 0 && this.giftCheckTypes().length > 0) {
          this.giftCheckTypes().forEach((item) => this.addGiftCheckTemplate(item));
        }
        return;
      }
      case 'deferredSales': {
        this.syncPaymentTypePanelTemplates('deferredSale');
        return;
      }
    }
  }

  private getPanelTitle(panelId: CashDrawerPanelId): string {
    switch (panelId) {
      case 'banknotes':
        return 'Banknotlar';
      case 'cards':
        return 'Kredi Kartlari';
      case 'foodChecks':
        return 'Yemek Cekleri';
      case 'storeExpenses':
        return 'Magaza Giderleri';
      case 'expenseVouchers':
        return 'Gider Pusulasi';
      case 'giftChecks':
        return 'Hediye Cekleri';
      case 'deferredSales':
        return 'Vadeli Satislar';
    }
  }

  private getDefaultPaymentName(source: CashDrawerPaymentSource): string {
    switch (source) {
      case 'card':
        return 'Kredi Karti';
      case 'foodCheck':
        return 'Yemek Ceki';
      case 'expenseVoucher':
        return 'Gider Pusulasi';
      case 'deferredSale':
        return 'Vadeli Satis';
      case 'other':
        return 'Odeme';
    }
  }

  private syncPaymentTypePanelTemplates(source: CashDrawerPaymentSource): void {
    const templates = this.getPaymentTypeTemplates(source);

    if (!templates.length) {
      return;
    }

    this.addMissingPaymentTypeTemplates(templates, source);
    this.applyMissingPaymentTypeTemplateSelections(source, templates);
  }

  private syncStoreExpensePanelTemplates(): void {
    const templates = this.storeExpenseTemplates();

    if (!templates.length) {
      return;
    }

    if (this.storeExpenses.length === 0) {
      templates.forEach((item) => this.addStoreExpenseTemplate(item));
      return;
    }

    this.applyMissingStoreExpenseTypeDefaults(templates);
  }

  private addMissingPaymentTypeTemplates(
    templates: IFurpaPaymentTypeLookupItemApiDto[],
    source: CashDrawerPaymentSource
  ): void {
    if (templates.length === 0) {
      return;
    }

    const existingKeys = new Set(
      this.paymentTypes.controls
        .filter(
          (group) =>
            group.controls.source.value === source &&
            !this.isBackendGeneratedCashPaymentGroup(group)
        )
        .map((group) =>
          this.buildPaymentTypeTemplateMatchKey({
            paymentName: group.controls.paymentName.value,
            paymentTypeNo: group.controls.paymentTypeNo.value,
            terminalId: group.controls.terminalId.value,
            accountCode: group.controls.accountCode.value
          })
        )
    );
    let hasNewTemplate = false;

    templates.forEach((template) => {
      const key = this.buildPaymentTypeTemplateMatchKey(template);

      if (existingKeys.has(key)) {
        return;
      }

      const reusableGroup = this.findReusablePaymentTypePlaceholder(source);

      if (reusableGroup) {
        this.applyPaymentTypeTemplateToGroup(reusableGroup, template);
      } else {
        this.paymentTypes.push(createPaymentTypeGroup(template, source));
      }

      existingKeys.add(key);
      hasNewTemplate = true;
    });

    if (hasNewTemplate) {
      this.refreshComputedFormState();
    }
  }

  private applyMissingPaymentTypeTemplateSelections(
    source: CashDrawerPaymentSource,
    templates: IFurpaPaymentTypeLookupItemApiDto[]
  ): void {
    let hasChanged = false;

    this.paymentTypes.controls.forEach((group) => {
      if (
        group.controls.source.value !== source ||
        this.isBackendGeneratedCashPaymentGroup(group)
      ) {
        return;
      }

      const template = this.resolvePaymentTypeTemplateForGroup(group, templates);

      if (!template) {
        return;
      }

      const currentKey = this.buildPaymentTypeTemplateKey({
        paymentName: group.controls.paymentName.value,
        paymentTypeNo: group.controls.paymentTypeNo.value,
        terminalId: group.controls.terminalId.value,
        accountCode: group.controls.accountCode.value
      });
      const templateKey = this.buildPaymentTypeTemplateKey(template);

      if (currentKey === templateKey) {
        return;
      }

      this.applyPaymentTypeTemplateToGroup(group, template);
      hasChanged = true;
    });

    if (hasChanged) {
      this.refreshComputedFormState();
    }
  }

  private removePaymentTypesBySource(source: CashDrawerPaymentSource): void {
    for (let index = this.paymentTypes.length - 1; index >= 0; index -= 1) {
      if (this.paymentTypes.at(index).controls.source.value === source) {
        this.paymentTypes.removeAt(index);
      }
    }
  }

  private applyMissingStoreExpenseTypeDefaults(
    templates: IFurpaPaymentTypeLookupItemApiDto[]
  ): void {
    const defaultTemplate = templates[0];

    if (!defaultTemplate) {
      return;
    }

    let hasChanged = false;

    this.storeExpenses.controls.forEach((group) => {
      if (this.toSafeNumber(group.controls.storeExpensesType.value) > 0) {
        return;
      }

      group.controls.storeExpensesType.setValue(defaultTemplate.paymentTypeNo ?? null);
      hasChanged = true;
    });

    if (hasChanged) {
      this.refreshComputedFormState();
    }
  }

  private findReusablePaymentTypePlaceholder(
    source: CashDrawerPaymentSource
  ): PaymentTypeLineFormGroup | null {
    const defaultPaymentName = this.normalizePaymentName(this.getDefaultPaymentName(source));

    return (
      this.paymentTypes.controls.find((group) => {
        const paymentName = this.normalizePaymentName(group.controls.paymentName.value);

        return (
          group.controls.source.value === source &&
          !this.isBackendGeneratedCashPaymentGroup(group) &&
          this.toSafeNumber(group.controls.paymentTypeNo.value) === 0 &&
          this.toSafeNumber(group.controls.slipNumber.value) === 0 &&
          this.toSafeNumber(group.controls.amountValue.value) === 0 &&
          !group.controls.terminalId.value.trim() &&
          !group.controls.accountCode.value.trim() &&
          (!paymentName || paymentName === defaultPaymentName)
        );
      }) ?? null
    );
  }

  private applyPaymentTypeTemplateToGroup(
    group: PaymentTypeLineFormGroup,
    template: IFurpaPaymentTypeLookupItemApiDto
  ): void {
    group.controls.paymentName.setValue(template.paymentName?.trim() ?? '');
    group.controls.paymentTypeNo.setValue(template.paymentTypeNo ?? null);
    group.controls.terminalId.setValue(template.terminalId?.trim() ?? '');
    group.controls.accountCode.setValue(template.accountCode?.trim() ?? '');
  }

  private buildPaymentTypeTemplateFromGroup(
    group: PaymentTypeLineFormGroup
  ): IFurpaPaymentTypeLookupItemApiDto | null {
    const paymentTypeNo = this.toSafeNumber(group.controls.paymentTypeNo.value);
    const paymentName = group.controls.paymentName.value.trim();
    const terminalId = group.controls.terminalId.value.trim();
    const accountCode = group.controls.accountCode.value.trim();

    if (paymentTypeNo <= 0 && !paymentName && !terminalId && !accountCode) {
      return null;
    }

    return {
      paymentName: paymentName || this.getDefaultPaymentName(group.controls.source.value),
      paymentTypeNo,
      terminalId,
      accountCode,
      slipNumber: this.toSafeNumber(group.controls.slipNumber.value),
      amountValue: this.toSafeNumber(group.controls.amountValue.value)
    };
  }

  private resolvePaymentTypeTemplateForGroup(
    group: PaymentTypeLineFormGroup,
    templates: IFurpaPaymentTypeLookupItemApiDto[]
  ): IFurpaPaymentTypeLookupItemApiDto | null {
    if (!templates.length) {
      return null;
    }

    const exactKey = this.buildPaymentTypeTemplateKey({
      paymentName: group.controls.paymentName.value,
      paymentTypeNo: group.controls.paymentTypeNo.value,
      terminalId: group.controls.terminalId.value,
      accountCode: group.controls.accountCode.value
    });
    const exactTemplate = templates.find(
      (template) => this.buildPaymentTypeTemplateKey(template) === exactKey
    );

    if (exactTemplate) {
      return exactTemplate;
    }

    const paymentTypeNo = this.toSafeNumber(group.controls.paymentTypeNo.value);
    const terminalId = this.normalizeLookupKeyText(group.controls.terminalId.value);
    const accountCode = this.normalizeLookupKeyText(group.controls.accountCode.value);
    const samePaymentTypeTemplates = templates.filter(
      (template) => this.toSafeNumber(template.paymentTypeNo) === paymentTypeNo
    );

    if (samePaymentTypeTemplates.length > 0) {
      const matchedTemplate = samePaymentTypeTemplates.find(
        (template) =>
          (!terminalId || this.normalizeLookupKeyText(template.terminalId) === terminalId) &&
          (!accountCode || this.normalizeLookupKeyText(template.accountCode) === accountCode)
      );

      if (matchedTemplate) {
        return matchedTemplate;
      }

      if (!terminalId && !accountCode && samePaymentTypeTemplates.length === 1) {
        return samePaymentTypeTemplates[0];
      }
    }

    const contextTemplates = templates.filter(
      (template) =>
        (!!terminalId && this.normalizeLookupKeyText(template.terminalId) === terminalId) ||
        (!!accountCode && this.normalizeLookupKeyText(template.accountCode) === accountCode)
    );

    return contextTemplates.length === 1 ? contextTemplates[0] : null;
  }

  private markPaymentTypeLookupControlsTouched(group: PaymentTypeLineFormGroup): void {
    group.controls.paymentName.markAsDirty();
    group.controls.paymentName.markAsTouched();
    group.controls.paymentTypeNo.markAsDirty();
    group.controls.paymentTypeNo.markAsTouched();
    group.controls.terminalId.markAsDirty();
    group.controls.terminalId.markAsTouched();
    group.controls.accountCode.markAsDirty();
    group.controls.accountCode.markAsTouched();
  }

  private buildPaymentTypeTemplateKey(
    template: Partial<{
      paymentName: string | null;
      paymentTypeNo: number | string | null;
      terminalId: string | null;
      accountCode: string | null;
    }>
  ): string {
    return [
      this.normalizePaymentName(template.paymentName),
      this.toSafeNumber(template.paymentTypeNo),
      this.normalizeLookupKeyText(template.terminalId),
      this.normalizeLookupKeyText(template.accountCode)
    ].join('|');
  }

  private buildPaymentTypeTemplateMatchKey(
    template: Partial<{
      paymentName: string | null;
      paymentTypeNo: number | string | null;
      terminalId: string | null;
      accountCode: string | null;
    }>
  ): string {
    return this.buildPaymentTypeTemplateKey(template);
  }

  private paymentTotalBySource(source: CashDrawerPaymentSource): number {
    this.formRevision();
    return this.roundCurrency(
      this.paymentTypes.controls
        .filter(
          (group) =>
            group.controls.source.value === source &&
            !this.isBackendGeneratedCashPaymentGroup(group)
        )
        .reduce(
          (total, group) => total + this.toSafeNumber(group.controls.amountValue.value),
          0
        )
    );
  }

  private paymentSlipCountBySource(source: CashDrawerPaymentSource): number {
    this.formRevision();
    const sourceControls = this.paymentTypes.controls.filter(
      (group) =>
        group.controls.source.value === source &&
        !this.isBackendGeneratedCashPaymentGroup(group)
    );
    const slipTotal = sourceControls.reduce(
      (total, group) => total + this.toSafeNumber(group.controls.slipNumber.value),
      0
    );

    if (slipTotal > 0) {
      return slipTotal;
    }

    return sourceControls.filter(
      (group) => this.toSafeNumber(group.controls.amountValue.value) > 0
    ).length;
  }

  private paymentLineCountBySource(source: CashDrawerPaymentSource): number {
    this.formRevision();
    return this.paymentTypes.controls.filter(
      (group) =>
        group.controls.source.value === source &&
        !this.isBackendGeneratedCashPaymentGroup(group)
    ).length;
  }

  private storeExpenseLineCount(): number {
    this.formRevision();
    return this.storeExpenses.controls.filter(
      (group) => this.toNonNegativeNumber(group.controls.amountValue.value) > 0
    ).length;
  }

  private hasWritablePaymentTypeLines(): boolean {
    return this.paymentTypes.controls.some(
      (group) => this.isWritablePaymentTypeLine(group.getRawValue())
    );
  }

  private hasWritableStoreExpenseLines(): boolean {
    return this.storeExpenses.controls.some((group) =>
      this.isWritableStoreExpenseLine(group.getRawValue())
    );
  }

  private hasWritableBanknoteLines(): boolean {
    return this.banknoteMovements.controls.some((group) =>
      this.isWritableBanknoteLine(group.getRawValue())
    );
  }

  private hasWritableGiftCheckLines(): boolean {
    return this.giftCheckMovements.controls.some((group) =>
      this.isWritableGiftCheckLine(group.getRawValue())
    );
  }

  private isWritablePaymentTypeLine(line: {
    paymentName?: string | null;
    paymentTypeNo?: number | string | null;
    amountValue?: number | string | null;
  }): boolean {
    return (
      !this.isBackendGeneratedCashPaymentLine(line) &&
      this.toNonNegativeNumber(line.paymentTypeNo) > 0 &&
      this.toNonNegativeNumber(line.amountValue) > 0
    );
  }

  private isWritableStoreExpenseLine(line: {
    storeExpensesType?: number | string | null;
    amountValue?: number | string | null;
  }): boolean {
    return (
      this.toNonNegativeNumber(line.storeExpensesType) > 0 &&
      this.toNonNegativeNumber(line.amountValue) > 0
    );
  }

  private isWritableBanknoteLine(line: {
    banknoteType?: number | string | null;
    quantity?: number | string | null;
    total?: number | string | null;
  }): boolean {
    return (
      this.toNonNegativeNumber(line.banknoteType) > 0 &&
      this.toNonNegativeNumber(line.quantity) > 0 &&
      this.toNonNegativeNumber(line.total) > 0
    );
  }

  private isWritableGiftCheckLine(line: {
    giftCheckType?: number | string | null;
    quantity?: number | string | null;
    total?: number | string | null;
  }): boolean {
    return (
      this.toNonNegativeNumber(line.giftCheckType) > 0 &&
      this.toNonNegativeNumber(line.quantity) > 0 &&
      this.toNonNegativeNumber(line.total) > 0
    );
  }

  private isBackendGeneratedCashPaymentGroup(group: PaymentTypeLineFormGroup): boolean {
    return this.isBackendGeneratedCashPaymentLine(group.getRawValue());
  }

  private isBackendGeneratedCashPaymentLine(line: {
    paymentName?: string | null;
    paymentTypeNo?: number | string | null;
  }): boolean {
    const paymentTypeNo = this.toSafeNumber(line.paymentTypeNo);
    const paymentName = this.normalizePaymentName(line.paymentName);

    return (
      paymentTypeNo === BACKEND_CASH_PAYMENT_TYPE_NO ||
      paymentName === 'nakit' ||
      paymentName === 'nakit-toplam'
    );
  }

  private normalizePaymentName(value: string | null | undefined): string {
    return (value ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private normalizeLookupKeyText(value: string | null | undefined): string {
    return (value ?? '').trim().toLowerCase();
  }

  private refreshComputedFormState(): void {
    this.controls.zReportNo.updateValueAndValidity({ emitEvent: false });
    this.formRevision.update((value) => value + 1);
  }

  private loadBankPaymentTypes(cashNo: number, branchNo: number, requestId: number): void {
    this.kasaIslemleriService.getBankaOdemeTipleri(cashNo, branchNo).subscribe({
      next: (items: IFurpaPaymentTypeLookupItemApiDto[]) => {
        if (requestId !== this.cashRegisterRequestId) {
          return;
        }

        const paymentTypes = items ?? [];

        this.bankPaymentTypes.set(paymentTypes);

        if (this.activePanel() === 'cards') {
          this.syncPaymentTypePanelTemplates('card');
        }

        this.cashRegisterMessage.set(
          paymentTypes.length
            ? `Kasa ${cashNo} icin ${paymentTypes.length} banka odeme tipi hazir.`
            : `Sube ${branchNo}, kasa ${cashNo} icin banka terminali bulunamadi.`
        );
      },
      error: (error: HttpErrorResponse) => {
        if (requestId !== this.cashRegisterRequestId) {
          return;
        }

        this.bankPaymentTypes.set([]);
        this.cashRegisterMessage.set(
          this.resolveErrorMessage(error, 'Banka odeme tipleri getirilemedi.')
        );
      }
    });
  }

  private buildRequest(): CreateCashSummaryHttpRequest {
    const rawValue = this.form.getRawValue();
    const reportNumbers = resolveCashSummaryReportNo(rawValue.zReportNo, this.isNewCashRegister());
    if (!reportNumbers) {
      throw new Error('Gecerli bir Z / Rapor No gerekli.');
    }

    return {
      cashNo: this.toSafeNumber(rawValue.cashNo),
      cashRegisterNo: this.cashRegisterDetail()?.cashRegisterNo?.trim() || undefined,
      ...reportNumbers,
      cashierNo: this.toSafeNumber(rawValue.cashierNo),
      managerNo: this.toSafeNumber(rawValue.managerNo),
      zTotalValue: this.toNonNegativeNumber(rawValue.zTotalValue),
      total: 0,
      summaryDate: rawValue.summaryDate,
      warehouseNo: this.isAdminUser() ? this.resolveCreateWarehouseNo() ?? undefined : undefined,
      giftCheckMovements: rawValue.giftCheckMovements
        .filter((line) => this.isWritableGiftCheckLine(line))
        .map((line) => buildGiftCheckMovementRequestLine(line)),
      banknoteMovements: rawValue.banknoteMovements
        .filter((line) => this.isWritableBanknoteLine(line))
        .map((line) => ({
          banknoteType: this.toNonNegativeNumber(line.banknoteType),
          quantity: this.toNonNegativeNumber(line.quantity),
          total: this.toNonNegativeNumber(line.total),
          value: this.toNonNegativeNumber(line.value)
        })),
      paymentTypes: rawValue.paymentTypes
        .filter((line) => this.isWritablePaymentTypeLine(line))
        .map((line) => ({
          paymentName: line.paymentName.trim(),
          paymentTypeNo: this.toNonNegativeNumber(line.paymentTypeNo),
          accountCode: line.accountCode.trim(),
          terminalId: line.terminalId.trim(),
          slipNumber: this.toNonNegativeNumber(line.slipNumber),
          amountValue: this.toNonNegativeNumber(line.amountValue)
        })),
      storeExpenses: rawValue.storeExpenses
        .filter((line) => this.isWritableStoreExpenseLine(line))
        .map((line) => ({
          storeExpensesType: this.toNonNegativeNumber(line.storeExpensesType),
          description: trimToMaxLength(line.description, 50),
          amountValue: this.toNonNegativeNumber(line.amountValue)
        }))
    };
  }

  private restoreBrowserDraft(payload: IcmalCreateDraftPayload): void {
    const previousWarehouseNo = this.resolveCreateWarehouseNo();
    this.cashRegisterRequestId += 1;
    this.cashRegisterDetail.set(null);
    const people = restoreIcmalDraftForm(this.form, payload);

    this.selectedCashier.set(people.cashier);
    this.selectedManager.set(people.manager);
    this.cashierSearchQuery.setValue(people.cashier ? this.getCashierLabel(people.cashier) : '');
    this.managerSearchQuery.setValue(people.manager ? this.getCashierLabel(people.manager) : '');
    this.clearDraftTransientState();
    this.refreshComputedFormState();

    const restoredCashNo = this.toSafeNumber(this.controls.cashNo.value);
    if (restoredCashNo > 0) {
      this.loadCashRegisterDetail(restoredCashNo);
    }

    if (previousWarehouseNo !== this.resolveCreateWarehouseNo()) {
      this.cashRegisters.set([]);
      this.loadLookupData();
    }
  }

  private resetBrowserDraft(): void {
    this.cashRegisterRequestId += 1;
    resetIcmalDraftForm(this.form, this.today, this.currentWarehouseNo());
    this.selectedCashier.set(null);
    this.selectedManager.set(null);
    this.cashierSearchQuery.setValue('');
    this.managerSearchQuery.setValue('');
    this.cashRegisterDetail.set(null);
    this.bankPaymentTypes.set([]);
    this.clearDraftTransientState();
    this.refreshComputedFormState();
  }

  private clearDraftTransientState(): void {
    this.cashierSearchResults.set([]);
    this.managerSearchResults.set([]);
    this.cashierSearchError.set('');
    this.managerSearchError.set('');
    this.cashRegisterMessage.set('');
    this.zReportMessage.set('');
    this.loadedZReportKey.set(null);
    this.submitError.set('');
    this.submitSuccess.set('');
    this.createdResponse.set(null);
    this.activePanel.set(null);
    this.drawerNotice.set(null);
  }

  private buildCashSummaryDocumentSerie(
    warehouseNo: number | null | undefined,
    cashNo: number | null | undefined
  ): string {
    const warehousePart = warehouseNo ? String(warehouseNo) : '{loginDepoNo}';
    const cashPart = cashNo ? String(cashNo) : '{kasaNo}';
    return `F${warehousePart}.${cashPart}`;
  }

  private buildCurrentZReportKey(): string | null {
    return this.buildZReportKey(
      this.resolveCreateWarehouseNo(),
      this.controls.cashNo.value,
      this.controls.zReportNo.value
    );
  }

  private buildZReportKey(
    warehouseNo: number | null | undefined,
    cashNo: number | null | undefined,
    zReportNo: string | number | null | undefined
  ): string | null {
    const resolvedWarehouseNo = this.toSafeNumber(warehouseNo);
    const resolvedCashNo = this.toSafeNumber(cashNo);
    const resolvedZReportNo = resolveCashSummaryReportNo(zReportNo, false)?.zReportNo ?? 0;

    return resolvedWarehouseNo > 0 && resolvedCashNo > 0 && resolvedZReportNo > 0
      ? `${resolvedWarehouseNo}:${resolvedCashNo}:${resolvedZReportNo}`
      : null;
  }

  private configureWarehouseControl(): void {
    if (this.isAdminUser()) {
      this.controls.warehouseNo.addValidators([Validators.required, Validators.min(1)]);
    } else {
      this.controls.warehouseNo.clearValidators();
      this.controls.warehouseNo.setValue(this.currentWarehouseNo(), { emitEvent: false });
    }

    this.controls.warehouseNo.updateValueAndValidity({ emitEvent: false });
  }

  private resolveCreateWarehouseNo(): number | null {
    if (this.isAdminUser()) {
      const warehouseNo = this.toSafeNumber(this.controls?.warehouseNo?.value ?? null);
      return warehouseNo > 0 ? warehouseNo : null;
    }

    const currentWarehouseNo = this.toSafeNumber(this.currentWarehouseNo());
    return currentWarehouseNo > 0 ? currentWarehouseNo : null;
  }

  private hasPermission(action: 'create'): boolean {
    const user = this.authService.currentUser();

    if (!user) {
      return false;
    }

    const permissionCode = `kasa-islemleri.icmal-kaydi-girisi.${action}`;
    const permissionKeys = [
      ...this.authService.getTaskPermissionCodes(TASK_ID),
      ...this.authService.getTaskPermissionKeys(TASK_ID)
    ].map((permission) => normalizePermissionCode(permission));
    const normalizedPermissionCode = normalizePermissionCode(permissionCode);
    const normalizedAction = normalizePermissionCode(action);

    return (
      currentUserHasPermission(user, permissionCode) ||
      permissionKeys.includes(normalizedPermissionCode) ||
      permissionKeys.includes(normalizedAction)
    );
  }

  private sumFormArray<T extends FormGroup>(
    formArray: FormArray<T>,
    selector: (group: T) => number | null
  ): number {
    return this.roundCurrency(
      formArray.controls.reduce<number>(
        (total, group) => total + this.toNonNegativeNumber(selector(group as T)),
        0
      )
    );
  }

  private roundCurrency(value: number): number {
    return Math.round(value * 100) / 100;
  }

  private formatCurrency(value: number): string {
    return `${new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value)} TL`;
  }

  private buildFormValidationMessage(): string {
    const issues: string[] = [];

    if (this.isAdminUser() && this.controls.warehouseNo.invalid) {
      issues.push('Hedef Sube');
    }

    const requiredControls: Array<[FormControl<unknown>, string]> = [
      [this.controls.summaryDate, 'Tarih'],
      [this.controls.cashNo, 'Kasa No'],
      [this.controls.zReportNo, 'Z / Rapor No'],
      [this.controls.cashierNo, 'Kasiyer'],
      [this.controls.managerNo, 'Duzenleyen'],
      [this.controls.zTotalValue, 'Z Toplami']
    ];

    requiredControls.forEach(([control, label]) => {
      if (control.invalid) {
        issues.push(label);
      }
    });

    if (this.paymentTypes.invalid) {
      issues.push('Odeme satirlari');
    }

    if (this.storeExpenses.invalid) {
      issues.push('Magaza gideri satirlari');
    }

    if (this.banknoteMovements.invalid) {
      issues.push('Banknot satirlari');
    }

    if (this.giftCheckMovements.invalid) {
      issues.push('Hediye ceki satirlari');
    }

    if (!this.hasRequiredFinancialLines()) {
      issues.push('En az bir kartta miktar veya tutar');
    }

    return `Kayit tamamlanamadi. Kontrol edilmesi gerekenler: ${issues.join(', ')}.`;
  }

  private focusFirstInvalidField(): void {
    setTimeout(() => {
      const target =
        this.hostElement.nativeElement.querySelector<HTMLElement>(
          '.field-invalid input:not([type="hidden"]), .field-invalid select'
        ) ??
        this.hostElement.nativeElement.querySelector<HTMLElement>('#icmal-count-board button');

      target?.focus();
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  private normalizeIntegerControl(control: FormControl<number | null>): void {
    const normalizedValue = Math.trunc(this.toNonNegativeNumber(control.value));

    if (control.value !== normalizedValue) {
      control.setValue(normalizedValue);
      control.markAsDirty();
    }
  }

  private normalizeCurrencyControl(control: FormControl<number | null>): void {
    const normalizedValue = this.roundCurrency(this.toNonNegativeNumber(control.value));

    if (control.value !== normalizedValue) {
      control.setValue(normalizedValue);
      control.markAsDirty();
    }
  }

  private toNonNegativeNumber(value: number | string | null | undefined): number {
    return Math.max(0, this.toSafeNumber(value));
  }

  private toSafeNumber(value: number | string | null | undefined): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === 'string' && value.trim()) {
      const parsedValue = Number(value);

      if (Number.isFinite(parsedValue)) {
        return parsedValue;
      }
    }

    return 0;
  }

  private formatAsInputDate(date: Date): string {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private resolveErrorMessage(error: HttpErrorResponse, fallback: string): string {
    return resolveHttpErrorMessage(error, fallback);
  }
}
