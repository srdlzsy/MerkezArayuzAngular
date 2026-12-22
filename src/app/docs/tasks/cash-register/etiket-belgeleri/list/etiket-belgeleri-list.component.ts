import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  TemplateRef,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { outputToObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { finalize, takeUntil } from 'rxjs';
import type {
  IEtiketBasimProduct,
  ILabelDocument
} from '@interfaces';

import { KasaIslemleriService } from '../../../../../core/api/module-services/kasa-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { InPlacePrintService } from '../../../core/document-print/in-place-print.service';
import { A5GrupKampanyaEtiketiComponent } from '../a5-grup-kampanya-etiketi/a5-grup-kampanya-etiketi.component';
import { A5PromosyonEtiketiComponent } from '../a5-promosyon-etiketi/a5-promosyon-etiketi.component';
import { AddLabel } from '../add-label/add-label';
import { renderBarcodeSvg, type BarcodeRenderOptions } from '../etiket-barcode.util';
import { ETIKET_TIPLERI, IEtiketTipiConfig } from '../etiket-belgeleri.config';
import { resolveEtiketPrintCalibration } from '../etiket-print-calibration';
import {
  ANNOUNCEMENT_POSTER_PRESETS,
  type AnnouncementPosterPreset,
  BRAND_DISCOUNT_RATE_PRESETS,
  BRAND_DISCOUNT_SUBTEXT_PRESETS,
  BRAND_TITLE_SUFFIXES,
  DEFAULT_BRAND_DISCOUNT_SUBTEXT,
  DEFAULT_PROMO_TOP_FOLD_MM,
  MAX_A4_DUAL_BRAND_TOP_FOLD_MM,
  POSTER_UNIT_OPTIONS,
  PRICE_POSTER_RIBBON_PRESETS,
  PROMO_HEADLINE_PRESETS,
  PROMO_TEXT_LIMITS,
  PROMO_TOP_FOLD_OPTIONS,
  type PromoCardStyle,
  applyBrandTitleSuffix,
  createPromoSampleProduct,
  normalizePromoTopFoldMm,
  validatePromoPosterPrice
} from '../etiket-promo.util';
import {
  MarkaIndirimKartiComponent,
  type MarkaIndirimPageMode
} from '../marka-indirim-karti/marka-indirim-karti.component';
import {
  type LabelPriceChangeStatus,
  resolveLabelPriceChangeStatus
} from '../price-change-status';
import { PrintChangePrice } from '../print-change-price/print-change-price';
import { createLabelFiltersForm } from './etiket-belgeleri-list.form';
import {
  SerbestAfisEtiketiComponent,
  type SerbestAfisVariant
} from '../serbest-afis-etiketi/serbest-afis-etiketi.component';
import {
  ActionFeedback,
  EtiketListProduct,
  PRICE_DISCOUNT_RATE_OPTIONS,
  PreviewMode,
  ProductLetterOption,
  ProductListFilter,
  ProductSortKey,
  ProductSortOption,
  SortDirection,
  buildProductLetterOptions,
  compareProductLeadingLetters,
  getProductLeadingLetter
} from './etiket-belgeleri-list.models';

const SAMPLE_PROMO_PREVIEW_PRODUCT: IEtiketBasimProduct = createPromoSampleProduct();

@Component({
  selector: 'app-etiket-belgeleri-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    PrintChangePrice,
    A5PromosyonEtiketiComponent,
    A5GrupKampanyaEtiketiComponent,
    SerbestAfisEtiketiComponent,
    MarkaIndirimKartiComponent
  ],
  templateUrl: './etiket-belgeleri-list.component.html',
  styleUrl: './etiket-belgeleri-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EtiketBelgeleriListComponent {
  protected readonly page: DocsContentPage = DOCS_PAGES['etiket-belgeleri'];
  protected readonly etiketTipleri = ETIKET_TIPLERI;
  protected readonly filtersForm = createLabelFiltersForm(
    ETIKET_TIPLERI[0]?.etiketTipi ?? ''
  );

  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(Dialog);
  private readonly authService = inject(AuthService);
  private readonly kasaIslemleriService = inject(KasaIslemleriService);
  private readonly inPlacePrintService = inject(InPlacePrintService);

  private activeLoadId = 0;
  private productRowSequence = 0;
  private productSearchDebounceId: number | undefined;
  private lastProductSearchQuery = '';
  private recentDocumentsWarehouseNo: number | null = null;
  private readonly productSearchTerm = signal('');
  private readonly currentPage = signal(1);
  protected readonly pageSize = signal(25);
  protected readonly readonlyPageSizeOptions = [25, 50, 100] as const;
  protected readonly productSortOptions: readonly ProductSortOption[] = [
    { value: 'productName:asc', label: 'Ürün adı: A-Z' },
    { value: 'productName:desc', label: 'Ürün adı: Z-A' },
    { value: 'barcode:asc', label: 'Barkod: 0-9' },
    { value: 'barcode:desc', label: 'Barkod: 9-0' },
    { value: 'price:asc', label: 'Fiyat: düşükten yükseğe' },
    { value: 'price:desc', label: 'Fiyat: yüksekten düşüğe' },
    { value: 'status:asc', label: 'Durum: A-Z' },
    { value: 'status:desc', label: 'Durum: Z-A' },
    { value: 'unit:asc', label: 'Birim / koli: A-Z' },
    { value: 'unit:desc', label: 'Birim / koli: Z-A' },
    { value: 'priceChangeDate:desc', label: 'Değişim tarihi: yeniden eskiye' },
    { value: 'priceChangeDate:asc', label: 'Değişim tarihi: eskiden yeniye' }
  ];
  private readonly selectedLabelType = signal<string>(
    ETIKET_TIPLERI[0]?.etiketTipi ?? ''
  );
  protected readonly productTableFilter = signal<ProductListFilter>('all');
  protected readonly minimumPriceDiscountRate = signal<number | null>(null);
  protected readonly selectedProductLetters = signal<readonly string[]>([]);
  protected readonly selectedProductLettersSet = computed(
    () => new Set(this.selectedProductLetters())
  );
  protected readonly priceDiscountRateOptions = PRICE_DISCOUNT_RATE_OPTIONS;
  protected readonly productSortKey = signal<ProductSortKey | null>(null);
  protected readonly productSortDirection = signal<SortDirection>('asc');
  protected readonly productSortSelection = computed(() => {
    const key = this.productSortKey();
    return key ? `${key}:${this.productSortDirection()}` : '';
  });

  protected readonly minLabelCopyCount = 1;
  protected readonly maxLabelCopyCount = 50;
  protected readonly products = signal<IEtiketBasimProduct[]>([]);
  private readonly hiddenProductKeysState = signal<readonly string[]>([]);
  private readonly productCopyCountsState = signal<Record<string, number>>({});
  protected readonly recentDocuments = signal<ILabelDocument[]>([]);
  protected readonly feedback = signal<ActionFeedback | null>(null);
  protected readonly isLoadingProducts = signal(false);
  protected readonly isLoadingDocuments = signal(false);
  protected readonly lastLoadedSource = signal('Henuz veri yuklenmedi');
  protected readonly printState = signal<'idle' | 'preparing'>('idle');
  protected readonly isPrintPreviewMounted = signal(false);
  protected readonly printPreviewMode = signal<PreviewMode>('labels');
  protected readonly printPreviewProducts = signal<readonly IEtiketBasimProduct[]>([]);
  protected readonly printPreviewLabelConfig = signal<IEtiketTipiConfig | null>(null);

  protected readonly currentWarehouseNo = computed(
    () => this.authService.currentUser()?.depoNo ?? null
  );
  protected readonly branchLabel = computed(() => {
    const user = this.authService.currentUser();

    if (!user) {
      return 'Depo secilmedi';
    }

    if (user.depoIsmi && user.depoNo !== null) {
      return `${user.depoIsmi} ${user.depoNo}`;
    }

    return user.depoIsmi || (user.depoNo !== null ? `Depo ${user.depoNo}` : 'Depo secilmedi');
  });
  protected readonly selectedEtiket = computed<IEtiketTipiConfig | null>(() => {
    const labelType = this.selectedLabelType();
    return this.etiketTipleri.find((item) => item.etiketTipi === labelType) ?? null;
  });
  protected readonly hiddenProductKeys = computed(() => new Set(this.hiddenProductKeysState()));
  protected readonly activeProducts = computed(() =>
    this.products().filter((product) => !this.hiddenProductKeys().has(this.getProductRowKey(product)))
  );
  protected readonly hiddenProducts = computed(() =>
    this.products().filter((product) => this.hiddenProductKeys().has(this.getProductRowKey(product)))
  );
  protected readonly hiddenProductCount = computed(() => this.hiddenProducts().length);
  protected readonly promotionProducts = computed(() =>
    this.activeProducts().filter((product) => this.hasActivePromotion(product))
  );
  protected readonly priceChangeProducts = computed(() =>
    this.activeProducts().filter((product) => this.hasPriceChanged(product))
  );
  protected readonly initialPriceProducts = computed(() =>
    this.activeProducts().filter((product) => this.hasInitialPrice(product))
  );
  protected readonly priceIncreasedProducts = computed(() =>
    this.activeProducts().filter((product) => this.hasPriceIncreased(product))
  );
  protected readonly priceDecreasedProducts = computed(() =>
    this.activeProducts().filter((product) => this.hasPriceDecreased(product))
  );
  protected readonly priceUnchangedProducts = computed(() =>
    this.activeProducts().filter((product) => this.hasPriceUnchanged(product))
  );
  protected readonly missingBarcodeProducts = computed(() =>
    this.activeProducts().filter((product) => !product.barcode.trim())
  );
  protected readonly packageFactorProducts = computed(() =>
    this.activeProducts().filter((product) => !!product.packageFactor)
  );
  protected readonly previewProducts = computed(() => {
    const selectedEtiket = this.selectedEtiket();

    if (!selectedEtiket) {
      return [];
    }

    return selectedEtiket.veriKumesi === 'promosyonlu-urunler'
      ? this.promotionProducts()
      : this.activeProducts();
  });
  protected readonly hasCustomCopyCounts = computed(
    () => Object.keys(this.productCopyCountsState()).length > 0
  );
  protected readonly labelPrintProducts = computed(() =>
    this.expandProductsByCopyCount(this.applyProductTools(this.previewProducts()))
  );
  protected readonly priceChangePrintProducts = computed(() =>
    this.applyProductTools(this.activeProducts())
  );
  protected readonly priceChangeReportScope = computed(() => {
    const filterLabels: Record<ProductListFilter, string> = {
      all: 'Listedeki tüm ürünler',
      promotions: 'Promosyonlu ürünler',
      'price-changes': 'Fiyatı değişen ürünler',
      'price-initial': 'Yeni fiyat tanımlanan ürünler',
      'price-increased': 'Yalnızca fiyatı artan ürünler',
      'price-decreased': 'Yalnızca fiyatı azalan ürünler',
      'price-unchanged': 'Yalnızca fiyatı aynı kalan ürünler',
      'missing-barcode': 'Barkodu eksik ürünler'
    };
    const parts = [filterLabels[this.productTableFilter()]];
    const minimumDiscountRate = this.minimumPriceDiscountRate();
    const selectedLetters = this.selectedProductLetters();
    const searchTerm = this.productSearchTerm();

    if (minimumDiscountRate !== null) {
      parts.push(`En az %${minimumDiscountRate} indirim`);
    }

    if (selectedLetters.length) {
      parts.push(`Baş harf: ${selectedLetters.join(', ')}`);
    }

    if (searchTerm) {
      parts.push(`Arama: ${searchTerm}`);
    }

    return parts.join(' · ');
  });
  protected readonly availableProductLetters = computed<readonly ProductLetterOption[]>(() => {
    return buildProductLetterOptions(
      this.applyBaseProductFilters(this.activeProducts()),
      this.selectedProductLetters()
    );
  });
  protected readonly promoHeadlinePresets = PROMO_HEADLINE_PRESETS;
  protected readonly announcementPresets = ANNOUNCEMENT_POSTER_PRESETS;
  protected readonly pricePosterRibbons = PRICE_POSTER_RIBBON_PRESETS;
  protected readonly brandDiscountRatePresets = BRAND_DISCOUNT_RATE_PRESETS;
  protected readonly brandTitleSuffixes = BRAND_TITLE_SUFFIXES;
  protected readonly brandDiscountSubtextPresets = BRAND_DISCOUNT_SUBTEXT_PRESETS;
  protected readonly posterUnitOptions = POSTER_UNIT_OPTIONS;
  protected readonly promoTextLimits = PROMO_TEXT_LIMITS;
  protected readonly promoTopFoldOptions = computed(() => this.isA4DualBrandCardSelected() ? PROMO_TOP_FOLD_OPTIONS.filter((mm) => mm <= MAX_A4_DUAL_BRAND_TOP_FOLD_MM) : PROMO_TOP_FOLD_OPTIONS);
  protected readonly promoEyebrow = signal('');
  protected readonly promoHeadline = signal('');
  protected readonly promoBody = signal('');
  protected readonly promoSubtext = signal('');
  protected readonly promoSubtextCleared = signal(false);
  protected readonly promoDateRange = signal('');
  protected readonly promoBannerTitle = signal('');
  protected readonly promoPrice = signal('');
  protected readonly promoOldPrice = signal('');
  protected readonly promoUnit = signal('ADET');
  protected readonly promoBannerCopies = signal(1);
  protected readonly promoCardStyle = signal<PromoCardStyle>('framed');
  protected readonly promoTopFoldMm = signal<number>(DEFAULT_PROMO_TOP_FOLD_MM);
  protected readonly promoShowBrandLogo = signal(true);
  protected readonly brandCardShowLogo = signal(false);
  protected readonly isPromoPreviewVisible = signal(true);
  protected readonly isPromoPriceLabelSelected = computed(
    () => this.selectedEtiket()?.etiketTipi === 'a5_promo_pricelabel'
  );
  protected readonly isPromoBannerSelected = computed(() => {
    const labelType = this.selectedEtiket()?.etiketTipi;
    return labelType === 'a5_promo_banner' || labelType === 'a4_promo_banner';
  });
  protected readonly isA4PromoBannerSelected = computed(
    () => this.selectedEtiket()?.etiketTipi === 'a4_promo_banner'
  );
  protected readonly isVerticalCampaignPosterSelected = computed(
    () => this.selectedEtiket()?.etiketTipi === 'a4_poster_vertical'
  );
  protected readonly isAnnouncementPosterSelected = computed(
    () => this.selectedEtiket()?.etiketTipi === 'a4_announcement_poster'
  );
  protected readonly isManualPricePosterSelected = computed(
    () => this.selectedEtiket()?.etiketTipi === 'a5_manual_price_poster'
  );
  protected readonly isBrandDiscountCardSelected = computed(() => {
    const labelType = this.selectedEtiket()?.etiketTipi;
    return labelType === 'a5_brand_discount_card' || labelType === 'a4_dual_brand_discount_card';
  });
  protected readonly isA4DualBrandCardSelected = computed(
    () => this.selectedEtiket()?.etiketTipi === 'a4_dual_brand_discount_card'
  );
  protected readonly brandCardPageMode = computed<MarkaIndirimPageMode>(() =>
    this.isA4DualBrandCardSelected() ? 'a4-dual' : 'a5-single'
  );
  protected readonly isSerbestAfisSelected = computed(
    () =>
      this.isVerticalCampaignPosterSelected() ||
      this.isAnnouncementPosterSelected() ||
      this.isManualPricePosterSelected()
  );
  protected readonly isPortraitPosterSelected = computed(
    () =>
      this.isVerticalCampaignPosterSelected() ||
      this.isAnnouncementPosterSelected() ||
      this.isA4DualBrandCardSelected()
  );
  protected readonly serbestAfisVariant = computed<SerbestAfisVariant>(() => {
    if (this.isAnnouncementPosterSelected()) {
      return 'a4-announcement';
    }
    if (this.isManualPricePosterSelected()) {
      return 'a5-price';
    }
    return 'a4-campaign';
  });
  protected readonly isProductFreePosterSelected = computed(
    () => !!this.selectedEtiket()?.urunSartsiz
  );
  protected readonly isAnyPromoLabelSelected = computed(
    () =>
      this.isPromoPriceLabelSelected() ||
      this.isPromoBannerSelected() ||
      this.isSerbestAfisSelected() ||
      this.isBrandDiscountCardSelected()
  );
  protected readonly isStandalonePromoBannerReady = computed(() => {
    if (this.isManualPricePosterSelected()) {
      return (
        this.promoPrice().trim().length > 0 ||
        this.promoBannerTitle().trim().length > 0 ||
        this.labelPrintProducts().length === 0
      );
    }

    if (this.isSerbestAfisSelected() || this.isBrandDiscountCardSelected()) {
      return true;
    }

    if (this.isPromoBannerSelected()) {
      return this.promoBannerTitle().trim().length > 0 || this.labelPrintProducts().length === 0;
    }

    return false;
  });
  protected readonly promoPreviewProducts = computed<readonly IEtiketBasimProduct[]>(() => {
    const firstProduct = this.labelPrintProducts()[0];
    return firstProduct ? [firstProduct] : [SAMPLE_PROMO_PREVIEW_PRODUCT];
  });
  protected readonly isUsingPromoPreviewSample = computed(
    () => this.labelPrintProducts().length === 0
  );
  protected readonly posterPriceValidationMessage = computed(() => {
    if (!this.isManualPricePosterSelected() && !this.isVerticalCampaignPosterSelected()) {
      return '';
    }

    if (this.isManualPricePosterSelected() && !this.isStandalonePromoBannerReady()) {
      return '';
    }

    return validatePromoPosterPrice(this.promoPrice(), this.promoOldPrice(), this.isManualPricePosterSelected());
  });
  protected readonly printLabelCount = computed(() => {
    if (!this.isStandalonePromoBannerReady()) {
      return this.labelPrintProducts().length;
    }

    const labelsPerPage = this.isA4DualBrandCardSelected() ? 2 : 1;
    return this.promoBannerCopies() * labelsPerPage;
  });
  protected readonly printPageCount = computed(() => {
    if (this.isStandalonePromoBannerReady()) {
      return this.promoBannerCopies();
    }

    const capacity = Math.max(1, this.selectedEtiket()?.sayfaKapasitesi ?? 1);
    return Math.ceil(this.labelPrintProducts().length / capacity);
  });
  protected readonly printMissingBarcodeCount = computed(
    () => this.applyProductTools(this.previewProducts()).filter((product) => !product.barcode.trim()).length
  );
  protected readonly labelPreviewInputs = computed<Record<string, unknown>>(() => {
    const previewEtiketType = this.printPreviewLabelConfig()?.etiketTipi;
    const baseInputs: Record<string, unknown> = {
      productsToPrint: this.printPreviewProducts()
    };

    if (previewEtiketType === 'a5_six_pricelabel' || previewEtiketType === 'a4_eight_pricelabel') {
      return {
        ...baseInputs,
        layout: previewEtiketType === 'a4_eight_pricelabel' ? 'a4-eight' : 'a5-six'
      };
    }

    if (previewEtiketType === 'a5_promo_pricelabel') {
      return {
        ...baseInputs,
        promoHeadline: this.promoHeadline(),
        promoSubtext: this.promoSubtext(),
        promoDateRange: this.promoDateRange(),
        promoCardStyle: this.promoCardStyle(),
        promoTopFoldMm: this.promoTopFoldMm()
      };
    }

    if (previewEtiketType === 'a5_promo_banner' || previewEtiketType === 'a4_promo_banner') {
      return {
        ...baseInputs,
        promoBannerTitle: this.promoBannerTitle(),
        promoHeadline: this.promoHeadline(),
        promoSubtext: this.promoSubtext(),
        promoDateRange: this.promoDateRange(),
        promoCardStyle: this.promoCardStyle(),
        promoBannerCopies: this.promoBannerCopies(),
        promoTopFoldMm: this.promoTopFoldMm(),
        pageFormat: previewEtiketType === 'a4_promo_banner' ? 'a4' : 'a5',
        showBrandLogo: this.promoShowBrandLogo()
      };
    }

    if (
      previewEtiketType === 'a4_poster_vertical' ||
      previewEtiketType === 'a4_announcement_poster' ||
      previewEtiketType === 'a5_manual_price_poster'
    ) {
      const variant: SerbestAfisVariant =
        previewEtiketType === 'a4_announcement_poster'
          ? 'a4-announcement'
          : previewEtiketType === 'a5_manual_price_poster'
            ? 'a5-price'
            : 'a4-campaign';

      return {
        ...baseInputs,
        variant,
        promoEyebrow: this.promoEyebrow(),
        promoBannerTitle: this.promoBannerTitle(),
        promoHeadline: this.promoHeadline(),
        promoBody: this.promoBody(),
        promoSubtext: this.promoSubtext(),
        promoDateRange: this.promoDateRange(),
        promoPrice: this.promoPrice(),
        promoOldPrice: this.promoOldPrice(),
        promoUnit: this.promoUnit(),
        promoCardStyle: this.promoCardStyle(),
        promoBannerCopies: this.promoBannerCopies(),
        promoTopFoldMm: this.promoTopFoldMm(),
        showBrandLogo: this.promoShowBrandLogo()
      };
    }

    if (
      previewEtiketType === 'a5_brand_discount_card' ||
      previewEtiketType === 'a4_dual_brand_discount_card'
    ) {
      return {
        pageMode: previewEtiketType === 'a4_dual_brand_discount_card' ? 'a4-dual' : 'a5-single',
        promoBannerTitle: this.promoBannerTitle(),
        promoHeadline: this.promoHeadline(),
        promoSubtext: this.promoSubtext(),
        promoSubtextCleared: this.promoSubtextCleared(),
        promoDateRange: this.promoDateRange(),
        promoCardStyle: this.promoCardStyle(),
        promoBannerCopies: this.promoBannerCopies(),
        promoTopFoldMm: this.promoTopFoldMm(),
        showBrandLogo: this.brandCardShowLogo()
      };
    }

    return baseInputs;
  });
  protected readonly visibleProducts = computed(() => {
    return this.applyProductTools(this.activeProducts());
  });
  protected readonly hasActiveTableTools = computed(
    () =>
      this.productTableFilter() !== 'all' ||
      this.minimumPriceDiscountRate() !== null ||
      this.selectedProductLetters().length > 0 ||
      !!this.productSearchTerm() ||
      this.productSortKey() !== null
  );
  protected readonly isBusy = computed(
    () =>
      this.isLoadingProducts() ||
      this.isLoadingDocuments() ||
      this.printState() === 'preparing'
  );
  protected readonly busyLabel = computed(() => {
    if (this.printState() === 'preparing') {
      return 'Baski hazirlaniyor';
    }

    if (this.isLoadingProducts()) {
      return 'Urunler yukleniyor';
    }

    if (this.isLoadingDocuments()) {
      return 'Belgeler yenileniyor';
    }

    return 'Hazir';
  });
  protected readonly canLoadDocuments = computed(
    () => this.currentWarehouseNo() !== null && this.currentWarehouseNo() !== undefined
  );
  protected readonly canLoadByDate = computed(
    () => !this.isBusy() && this.filtersForm.controls.startDate.valid
  );
  protected readonly canSearchDocument = computed(
    () => !this.isBusy() && !!this.filtersForm.controls.documentSearch.value.trim()
  );
  protected readonly canPrintLabels = computed(() => {
    const selectedEtiket = this.selectedEtiket();

    if (!selectedEtiket?.kullanimaHazir) {
      return false;
    }

    if (this.posterPriceValidationMessage()) {
      return false;
    }

    if (this.isStandalonePromoBannerReady()) {
      return true;
    }

    return this.labelPrintProducts().length > 0;
  });
  protected readonly canPrintPriceChanges = computed(
    () => this.priceChangePrintProducts().length > 0
  );
  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.visibleProducts().length / this.pageSize()))
  );
  protected readonly currentPageSafe = computed(() =>
    Math.min(this.currentPage(), this.totalPages())
  );
  protected readonly paginatedProducts = computed(() => {
    const page = this.currentPageSafe();
    const pageSize = this.pageSize();
    const startIndex = (page - 1) * pageSize;

    return this.visibleProducts().slice(startIndex, startIndex + pageSize);
  });
  protected readonly pageStartIndex = computed(() => {
    if (!this.visibleProducts().length) {
      return 0;
    }

    return (this.currentPageSafe() - 1) * this.pageSize() + 1;
  });
  protected readonly pageEndIndex = computed(() => {
    if (!this.visibleProducts().length) {
      return 0;
    }

    return Math.min(this.currentPageSafe() * this.pageSize(), this.visibleProducts().length);
  });
  protected readonly canGoToPreviousPage = computed(() => this.currentPageSafe() > 1);
  protected readonly canGoToNextPage = computed(
    () => this.currentPageSafe() < this.totalPages()
  );

  constructor() {
    effect(() => {
      const warehouseNo = this.currentWarehouseNo();

      if (warehouseNo === null || warehouseNo === undefined) {
        this.recentDocuments.set([]);
        this.recentDocumentsWarehouseNo = null;
        this.syncRecentDocumentControl([]);
        return;
      }

      if (this.recentDocumentsWarehouseNo === warehouseNo) {
        return;
      }

      this.loadRecentDocumentsInternal(warehouseNo);
    });

    this.filtersForm.controls.labelType.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((labelType: string | null) => {
        const nextLabelType = labelType?.trim() || ETIKET_TIPLERI[0]?.etiketTipi || '';

        this.selectedLabelType.set(nextLabelType);
        if (nextLabelType === 'a4_promo_banner') {
          this.promoShowBrandLogo.set(false);
        } else if (nextLabelType === 'a5_promo_banner') {
          this.promoShowBrandLogo.set(true);
        }
        if (nextLabelType === 'a4_dual_brand_discount_card' && this.promoTopFoldMm() > MAX_A4_DUAL_BRAND_TOP_FOLD_MM) this.promoTopFoldMm.set(MAX_A4_DUAL_BRAND_TOP_FOLD_MM);
        if (
          (nextLabelType === 'a5_manual_price_poster' ||
            nextLabelType === 'a4_poster_vertical' ||
            nextLabelType === 'a4_announcement_poster') &&
          this.promoSubtext().trim().toLocaleUpperCase('tr-TR') === DEFAULT_BRAND_DISCOUNT_SUBTEXT
        ) {
          this.promoSubtext.set('');
          this.promoSubtextCleared.set(false);
        }
        this.currentPage.set(1);
      });

    this.filtersForm.controls.documentId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((documentId: number | null) => {
        if (!documentId || Number.isNaN(Number(documentId))) {
          return;
        }

        this.loadSelectedDocument();
      });

    this.filtersForm.controls.productSearch.valueChanges
      .pipe(
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((query: string | null) => this.queueProductSearch(query));

    this.destroyRef.onDestroy(() => {
      if (this.productSearchDebounceId !== undefined) {
        window.clearTimeout(this.productSearchDebounceId);
      }
    });
  }

  protected loadByDate(): void {
    const rawStartDate = this.filtersForm.controls.startDate.value.trim();

    if (!rawStartDate) {
      this.setFeedback('error', 'Tarih gerekli', 'Lutfen gecerli bir baslangic tarihi secin.');
      return;
    }

    const startDate = new Date(rawStartDate);
    const endDate = new Date();

    if (Number.isNaN(startDate.getTime())) {
      this.setFeedback('error', 'Gecersiz tarih', 'Secilen tarih okunamadi.');
      return;
    }

    if (startDate > endDate) {
      this.setFeedback(
        'error',
        'Tarih araligi gecersiz',
        'Baslangic tarihi su andan ileri olamaz.'
      );
      return;
    }

    const zamanlama = `aralik-${this.formatZamanlamaDate(startDate)}-${this.formatZamanlamaDate(endDate)}`;
    const sourceLabel = `Tarih araligi: ${this.formatReadableDate(startDate)} - ${this.formatReadableDate(endDate)}`;

    this.replaceProducts(
      () => this.kasaIslemleriService.getUrunEtiketleri(zamanlama, this.currentWarehouseNo()),
      sourceLabel
    );
  }

  protected loadActivePromotions(): void {
    this.replaceProducts(
      () => this.kasaIslemleriService.getAktifPromosyonluUrunler(this.currentWarehouseNo()),
      'Aktif promosyonlar'
    );
  }

  protected openRecentProductsDialog(template: TemplateRef<unknown>): void {
    if (this.isBusy()) return;
    this.dialog.open(template, {
      width: '360px', maxWidth: 'calc(100vw - 24px)',
      ariaLabelledBy: 'recent-products-title', backdropClass: 'docs-task-dialog-backdrop'
    });
  }

  protected confirmRecentProducts(dialogRef: DialogRef): void {
    if (this.isBusy() || this.filtersForm.controls.recentProductCount.invalid) return;
    dialogRef.close();
    this.loadRecentProducts();
  }

  protected loadRecentProducts(): void {
    if (this.isBusy()) return;
    const countControl = this.filtersForm.controls.recentProductCount;
    if (countControl.invalid) {
      countControl.markAsTouched();
      this.setFeedback('error', 'Gecersiz urun sayisi', 'Urun sayisi 1 ile 1000 arasinda tam sayi olmalidir.');
      return;
    }
    const take = countControl.value;

    this.replaceProducts(
      () => this.kasaIslemleriService.getSonGelenEtiketUrunleri(this.currentWarehouseNo(), take),
      `Son mal kabullerden ${take} urun`
    );
  }

  protected getCampaignText(product: IEtiketBasimProduct): string {
    if (!this.hasActivePromotion(product)) {
      return '';
    }

    return product.promotion?.campaignText?.trim() || product.promotion?.promotionName?.trim() || '';
  }

  protected hasActivePromotion(product: IEtiketBasimProduct): boolean {
    return product.promotion?.isActive === true ||
      (!product.promotion && !!product.promotionPrice && product.promotionPrice > 0);
  }

  protected loadSelectedDocument(): void {
    const documentId = Number(this.filtersForm.controls.documentId.value);

    if (!documentId || Number.isNaN(documentId)) {
      this.setFeedback(
        'error',
        'Belge secilmedi',
        'Lutfen son belgeler listesinden bir belge secin.'
      );
      return;
    }

    this.replaceProducts(
      () => this.kasaIslemleriService.getEtiketBelgesi(documentId),
      `Belge yuklendi: #${documentId}`
    );
  }

  protected searchDocument(): void {
    const rawDocumentId = this.filtersForm.controls.documentSearch.value.trim();
    const documentId = Number(rawDocumentId);

    if (!rawDocumentId || !documentId || Number.isNaN(documentId)) {
      this.setFeedback(
        'error',
        'Belge no gerekli',
        'Lutfen aranacak belge numarasini girin.'
      );
      return;
    }

    this.replaceProducts(
      () => this.kasaIslemleriService.getEtiketBelgesi(documentId),
      `Belge arandi: #${documentId}`
    );
  }

  protected refreshRecentDocuments(): void {
    const warehouseNo = this.currentWarehouseNo();

    if (warehouseNo === null || warehouseNo === undefined) {
      this.setFeedback(
        'error',
        'Depo bilgisi eksik',
        'Kullaniciya ait depo numarasi bulunamadi.'
      );
      return;
    }

    this.loadRecentDocumentsInternal(warehouseNo, true);
  }

  protected clearList(): void {
    this.products.set([]);
    this.hiddenProductKeysState.set([]);
    this.productCopyCountsState.set({});
    this.resetPrintPreview();
    this.clearProductTableTools();
    this.currentPage.set(1);
    this.lastLoadedSource.set('Liste temizlendi');
    this.feedback.set({
      tone: 'info',
      title: 'Liste temizlendi',
      message: 'Yuklenen urunler ve aktif onizleme sifirlandi.'
    });
  }

  protected openAddProductDialog(): void {
    const dialogRef = this.dialog.open(AddLabel, {
      width: '560px',
      maxWidth: '94vw',
      autoFocus: false,
      restoreFocus: false,
      panelClass: 'etiket-add-dialog',
      backdropClass: 'docs-task-dialog-backdrop'
    });

    if (!dialogRef.componentInstance) {
      return;
    }

    outputToObservable(dialogRef.componentInstance.productAdded)
      .pipe(takeUntil(dialogRef.closed), takeUntilDestroyed(this.destroyRef))
      .subscribe((product: IEtiketBasimProduct) => {
        const productWithRowKey = this.withProductRowKey(this.withApiPromotion(product));

        this.products.update((items) => [...items, productWithRowKey]);
        this.setProductHidden(this.getProductRowKey(productWithRowKey), false);
        this.clearProductTableTools();
        this.currentPage.set(this.totalPages());
        this.lastLoadedSource.set('Manuel urun ekleme');
        this.setFeedback(
          'success',
          'Urun eklendi',
          `${this.getProductDisplayName(product)} etiket listesine yeni satir olarak eklendi.`
        );
      });
  }

  protected removeProduct(product: IEtiketBasimProduct): void {
    const key = this.getProductRowKey(product);

    this.setProductHidden(key, true);
    this.currentPage.set(Math.min(this.currentPageSafe(), this.totalPages()));

    this.setFeedback(
      'info',
      'Urun yazdirmadan cikarildi',
      `${this.getProductDisplayName(product)} tum etiket tiplerinin yazdirma listesinden cikarildi.`
    );
  }

  protected restoreHiddenProducts(): void {
    if (!this.hiddenProductCount()) {
      return;
    }

    const count = this.hiddenProductCount();

    this.clearHiddenProducts();
    this.currentPage.set(1);
    this.setFeedback(
      'success',
      'Urunler geri alindi',
      `${count} urun tum etiket tiplerinin yazdirma listesine geri eklendi.`
    );
  }

  protected restoreHiddenProduct(product: IEtiketBasimProduct): void {
    const key = this.getProductRowKey(product);

    this.setProductHidden(key, false);
    this.setFeedback(
      'success',
      'Urun geri alindi',
      `${this.getProductDisplayName(product)} yeniden yazdirma listesine eklendi.`
    );
  }

  protected getProductCopyCount(product: IEtiketBasimProduct): number {
    const key = this.getProductRowKey(product);
    return this.normalizeCopyCount(this.productCopyCountsState()[key]);
  }

  protected setProductCopyCount(product: IEtiketBasimProduct, rawValue: string | number): void {
    const key = this.getProductRowKey(product);
    if (!key) {
      return;
    }

    const parsed = typeof rawValue === 'number' ? rawValue : Number.parseInt(rawValue, 10);
    const nextCount = this.normalizeCopyCount(parsed);

    this.productCopyCountsState.update((current) => {
      if (nextCount === this.minLabelCopyCount) {
        if (!(key in current)) {
          return current;
        }
        const { [key]: _removed, ...rest } = current;
        return rest;
      }

      if (current[key] === nextCount) {
        return current;
      }

      return { ...current, [key]: nextCount };
    });
  }

  protected incrementProductCopyCount(product: IEtiketBasimProduct): void {
    this.setProductCopyCount(product, this.getProductCopyCount(product) + 1);
  }

  protected decrementProductCopyCount(product: IEtiketBasimProduct): void {
    this.setProductCopyCount(product, this.getProductCopyCount(product) - 1);
  }

  protected resetAllCopyCounts(): void {
    if (!this.hasCustomCopyCounts()) {
      return;
    }

    this.productCopyCountsState.set({});
  }

  protected getPriceTrendLabel(product: IEtiketBasimProduct): string {
    const labels: Record<LabelPriceChangeStatus, string> = {
      initial: 'Yeni fiyat tanımı',
      increased: 'Fiyat arttı',
      decreased: 'Fiyat düştü',
      unchanged: 'Fiyat aynı',
      unavailable: 'Fiyat bilgisi yok'
    };

    return labels[this.getPriceTrend(product)];
  }

  protected getPriceTrendClass(product: IEtiketBasimProduct): string {
    const trend = this.getPriceTrend(product);

    if (trend === 'initial') {
      return 'table-badge-price-initial';
    }

    if (trend === 'increased') {
      return 'table-badge-price-up';
    }

    if (trend === 'decreased') {
      return 'table-badge-price-down';
    }

    return 'table-badge-neutral';
  }

  protected shouldShowOldPrice(product: IEtiketBasimProduct): boolean {
    return this.hasPriceChanged(product);
  }

  protected setProductTableFilter(filter: ProductListFilter): void {
    this.productTableFilter.set(filter);
    this.currentPage.set(1);
  }

  protected setMinimumPriceDiscountRate(rawValue: string | number): void {
    const parsed = typeof rawValue === 'number' ? rawValue : Number.parseInt(rawValue, 10);
    const rate = PRICE_DISCOUNT_RATE_OPTIONS.find((option) => option === parsed) ?? null;

    this.minimumPriceDiscountRate.set(rate);
    if (rate !== null) {
      this.productTableFilter.set('price-decreased');
    }
    this.currentPage.set(1);
  }

  protected getPriceDiscountRate(product: IEtiketBasimProduct): number | null {
    const oldPrice = Number(product.oldPrice ?? 0);
    const currentPrice = Number(product.price ?? 0);

    if (
      !Number.isFinite(oldPrice) ||
      !Number.isFinite(currentPrice) ||
      oldPrice <= 0 ||
      currentPrice < 0 ||
      currentPrice >= oldPrice
    ) {
      return null;
    }

    return ((oldPrice - currentPrice) / oldPrice) * 100;
  }

  protected toggleProductLetter(letter: string): void {
    const normalized = letter.trim();
    if (!normalized) {
      return;
    }

    this.selectedProductLetters.update((current) => {
      if (current.includes(normalized)) {
        return current.filter((item) => item !== normalized);
      }

      return [...current, normalized].sort(compareProductLeadingLetters);
    });
    this.currentPage.set(1);
  }

  protected clearProductLetters(): void {
    if (!this.selectedProductLetters().length) {
      return;
    }

    this.selectedProductLetters.set([]);
    this.currentPage.set(1);
  }

  protected isProductLetterSelected(letter: string): boolean {
    return this.selectedProductLettersSet().has(letter);
  }

  protected dismissFeedback(): void {
    this.feedback.set(null);
  }

  protected clearProductTableTools(): void {
    this.productTableFilter.set('all');
    this.minimumPriceDiscountRate.set(null);
    this.selectedProductLetters.set([]);
    this.productSortKey.set(null);
    this.productSortDirection.set('asc');
    this.lastProductSearchQuery = '';
    if (this.productSearchDebounceId !== undefined) {
      window.clearTimeout(this.productSearchDebounceId);
      this.productSearchDebounceId = undefined;
    }
    this.filtersForm.controls.productSearch.setValue('', { emitEvent: false });
    this.productSearchTerm.set('');
    this.currentPage.set(1);
  }

  protected setPageSize(size: number): void {
    if (!this.readonlyPageSizeOptions.includes(size as 25 | 50 | 100)) {
      return;
    }

    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  protected goToPreviousPage(): void {
    this.currentPage.set(Math.max(1, this.currentPageSafe() - 1));
  }

  protected goToNextPage(): void {
    this.currentPage.set(Math.min(this.totalPages(), this.currentPageSafe() + 1));
  }

  protected setProductSort(key: ProductSortKey): void {
    if (this.productSortKey() !== key) {
      this.productSortKey.set(key);
      this.productSortDirection.set('asc');
    } else if (this.productSortDirection() === 'asc') {
      this.productSortDirection.set('desc');
    } else {
      this.productSortKey.set(null);
      this.productSortDirection.set('asc');
    }

    this.currentPage.set(1);
  }

  protected setProductSortSelection(value: string): void {
    const option = this.productSortOptions.find((item) => item.value === value);

    if (!option) {
      this.productSortKey.set(null);
      this.productSortDirection.set('asc');
    } else {
      const [key, direction] = option.value.split(':') as [ProductSortKey, SortDirection];
      this.productSortKey.set(key);
      this.productSortDirection.set(direction);
    }

    this.currentPage.set(1);
  }

  protected getProductSortIcon(key: ProductSortKey): string {
    if (this.productSortKey() !== key) {
      return '↕';
    }

    return this.productSortDirection() === 'asc' ? '↑' : '↓';
  }

  protected getProductSortStateLabel(key: ProductSortKey): string {
    if (this.productSortKey() !== key) {
      return 'Sırala';
    }

    const isAscending = this.productSortDirection() === 'asc';

    switch (key) {
      case 'productName':
      case 'status':
      case 'unit':
        return isAscending ? 'A-Z' : 'Z-A';
      case 'barcode':
        return isAscending ? '0-9' : '9-0';
      case 'price':
        return isAscending ? 'Düşük-Yüksek' : 'Yüksek-Düşük';
      case 'priceChangeDate':
        return isAscending ? 'Eski-Yeni' : 'Yeni-Eski';
    }
  }

  protected getProductSortAriaState(
    key: ProductSortKey
  ): 'none' | 'ascending' | 'descending' {
    if (this.productSortKey() !== key) {
      return 'none';
    }

    return this.productSortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  protected getProductSortAriaLabel(key: ProductSortKey, columnLabel: string): string {
    if (this.productSortKey() !== key) {
      return `${columnLabel}: artan sıralamak için tıklayın.`;
    }

    if (this.productSortDirection() === 'asc') {
      return `${columnLabel}: artan sıralı. Azalan sıralamak için tıklayın.`;
    }

    return `${columnLabel}: azalan sıralı. Sıralamayı kaldırmak için tıklayın.`;
  }

  protected setPromoEyebrow(value: string): void {
    this.promoEyebrow.set(value.slice(0, PROMO_TEXT_LIMITS.eyebrow));
  }

  protected setPromoHeadline(value: string): void {
    this.promoHeadline.set(value.slice(0, PROMO_TEXT_LIMITS.headline));
  }

  protected setPromoBody(value: string): void {
    this.promoBody.set(value.slice(0, PROMO_TEXT_LIMITS.body));
  }

  protected setPromoSubtext(value: string): void {
    const trimmed = value.slice(0, PROMO_TEXT_LIMITS.subtext);
    this.promoSubtext.set(trimmed);
    this.promoSubtextCleared.set(trimmed.trim().length === 0);
  }

  protected clearPromoSubtext(): void {
    this.promoSubtext.set('');
    this.promoSubtextCleared.set(true);
  }

  protected applyBrandTitleSuffixPreset(suffix: string): void {
    const next = applyBrandTitleSuffix(this.promoBannerTitle(), suffix).slice(
      0,
      PROMO_TEXT_LIMITS.bannerTitle
    );
    this.promoBannerTitle.set(next);
  }

  protected isActiveBrandLogoVisible(): boolean {
    return this.isBrandDiscountCardSelected()
      ? this.brandCardShowLogo()
      : this.promoShowBrandLogo();
  }

  protected setActiveBrandLogoVisible(visible: boolean): void {
    if (this.isBrandDiscountCardSelected()) {
      this.brandCardShowLogo.set(visible);
      return;
    }

    this.promoShowBrandLogo.set(visible);
  }

  protected setPromoDateRange(value: string): void {
    this.promoDateRange.set(value.slice(0, PROMO_TEXT_LIMITS.dateRange));
  }

  protected setPromoBannerTitle(value: string): void {
    this.promoBannerTitle.set(value.slice(0, PROMO_TEXT_LIMITS.bannerTitle));
  }

  protected setPromoPrice(value: string): void {
    this.promoPrice.set(value.slice(0, PROMO_TEXT_LIMITS.price));
  }

  protected setPromoOldPrice(value: string): void {
    this.promoOldPrice.set(value.slice(0, PROMO_TEXT_LIMITS.price));
  }

  protected setPromoUnit(value: string): void {
    this.promoUnit.set(value.slice(0, PROMO_TEXT_LIMITS.unit));
  }

  protected applyAnnouncementPreset(preset: AnnouncementPosterPreset): void {
    this.promoEyebrow.set(preset.eyebrow);
    this.promoBannerTitle.set(preset.title);
    this.promoBody.set(preset.body);
    this.promoSubtext.set(preset.subtext);
  }

  protected setPromoBannerCopies(rawValue: string | number): void {
    const parsed = typeof rawValue === 'number' ? rawValue : Number.parseInt(rawValue, 10);
    const normalized = Number.isFinite(parsed) ? Math.min(20, Math.max(1, Math.floor(parsed))) : 1;
    this.promoBannerCopies.set(normalized);
  }

  protected setPromoCardStyle(style: PromoCardStyle): void {
    this.promoCardStyle.set(style);
  }

  protected setPromoTopFoldMm(rawValue: string | number): void {
    this.promoTopFoldMm.set(normalizePromoTopFoldMm(rawValue));
  }

  protected setPromoShowBrandLogo(visible: boolean): void {
    this.promoShowBrandLogo.set(visible);
  }

  protected togglePromoPreview(): void {
    this.isPromoPreviewVisible.update((visible) => !visible);
  }

  protected printLabels(): void {
    if (this.printState() === 'preparing') {
      return;
    }

    const selectedEtiket = this.selectedEtiket();

    if (!selectedEtiket?.kullanimaHazir) {
      this.setFeedback(
        'error',
        'Sablon hazir degil',
        'Secilen etiket tipi icin ozel component henuz eklenmedi.'
      );
      return;
    }

    const priceValidationMessage = this.posterPriceValidationMessage();
    if (priceValidationMessage) {
      this.setFeedback(
        'error',
        'Fiyat bilgisi geçersiz',
        priceValidationMessage
      );
      return;
    }

    const isStandalonePoster = this.isStandalonePromoBannerReady();

    if (!isStandalonePoster && !this.labelPrintProducts().length) {
      this.setFeedback(
        'error',
        'Yazdirilacak urun yok',
        'Once etiket verisi yukleyin veya manuel urun ekleyin.'
      );
      return;
    }

    const productsToPrint = isStandalonePoster
      ? (this.labelPrintProducts()[0] ? [this.labelPrintProducts()[0]] : [])
      : this.labelPrintProducts();

    this.printPreviewMode.set('labels');
    this.printPreviewLabelConfig.set(selectedEtiket);
    this.printPreviewProducts.set(productsToPrint);
    this.isPrintPreviewMounted.set(true);
    void this.printWithStylesheet(selectedEtiket.ozelCss);
  }

  protected printPriceChanges(): void {
    if (this.printState() === 'preparing') {
      return;
    }

    if (!this.priceChangePrintProducts().length) {
      this.setFeedback(
        'error',
        'Dokum listesi bos',
        'Secili filtreye uygun yazdirilacak urun bulunamadi.'
      );
      return;
    }

    const productsToPrint = this.priceChangePrintProducts();

    this.printPreviewMode.set('price-changes');
    this.printPreviewLabelConfig.set(null);
    this.printPreviewProducts.set(productsToPrint);
    this.isPrintPreviewMounted.set(true);
    void this.printWithStylesheet('/assets/price-change-list-print.css');
  }

  protected readonly trackByProduct = (
    index: number,
    product: IEtiketBasimProduct
  ): string => this.getProductRowKey(product) || `row-${index}`;

  protected formatDocumentDate(value: string | null | undefined): string {
    if (!value?.trim()) {
      return '-';
    }

    const parsedDate = new Date(value);

    if (Number.isNaN(parsedDate.getTime())) {
      return value;
    }

    return this.formatReadableDate(parsedDate);
  }

  protected formatPriceChangeDate(value: string | null | undefined): string {
    const normalized = value?.trim();

    if (!normalized) {
      return '-';
    }

    const dateTimeMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::\d{2})?)?$/.exec(normalized);
    if (dateTimeMatch) {
      const datePart = `${dateTimeMatch[3]}.${dateTimeMatch[2]}.${dateTimeMatch[1]}`;
      return dateTimeMatch[4] ? `${datePart} ${dateTimeMatch[4]}:${dateTimeMatch[5]}` : datePart;
    }

    return this.formatDocumentDate(normalized);
  }

  private replaceProducts(
    requestFactory: () => ReturnType<KasaIslemleriService['getUrunEtiketleri']>,
    sourceLabel: string
  ): void {
    this.fetchProducts(requestFactory(), sourceLabel);
  }

  private fetchProducts(
    request$: ReturnType<KasaIslemleriService['getUrunEtiketleri']>,
    sourceLabel: string
  ): void {
    const loadId = ++this.activeLoadId;

    this.feedback.set(null);
    this.isLoadingProducts.set(true);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (loadId === this.activeLoadId) {
            this.isLoadingProducts.set(false);
          }
        })
      )
      .subscribe({
        next: (products: IEtiketBasimProduct[]) => {
          if (loadId !== this.activeLoadId) {
            return;
          }

          const productRows = this.withProductRowKeys(products ?? []);

          this.products.set(productRows);
          this.hiddenProductKeysState.set([]);
          this.productCopyCountsState.set({});
          this.clearProductTableTools();
          this.currentPage.set(1);
          this.lastLoadedSource.set(sourceLabel);
          this.setFeedback(
            productRows.length ? 'success' : 'info',
            productRows.length ? 'Urunler yuklendi' : 'Kayit bulunamadi',
            productRows.length
              ? `${productRows.length} urun etiket listesine alindi.`
              : 'Secilen kaynaktan yazdirilabilir urun kaydi donmedi.'
          );
        },
        error: () => {
          if (loadId !== this.activeLoadId) {
            return;
          }

          this.products.set([]);
          this.hiddenProductKeysState.set([]);
          this.productCopyCountsState.set({});
          this.setFeedback(
            'error',
            'Veri getirilemedi',
            'Etiket verisi alinirken bir hata olustu. Lutfen tekrar deneyin.'
          );
        }
      });
  }

  private loadRecentDocumentsInternal(
    warehouseNo: number,
    forceReload = false
  ): void {
    if (!forceReload && this.recentDocumentsWarehouseNo === warehouseNo) {
      return;
    }

    this.recentDocumentsWarehouseNo = warehouseNo;
    this.isLoadingDocuments.set(true);

    this.kasaIslemleriService
      .getEklenenSonOnEtiketBelgesi(warehouseNo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isLoadingDocuments.set(false);
        })
      )
      .subscribe({
        next: (documents: ILabelDocument[]) => {
        

          this.recentDocuments.set(documents);
          this.syncRecentDocumentControl(documents);
        },
        error: () => {
          this.recentDocuments.set([]);
          this.syncRecentDocumentControl([]);
          this.setFeedback(
            'error',
            'Belgeler yuklenemedi',
            'Son etiket belgeleri su anda getirilemedi.'
          );
        }
      });
  }

  private getProductIdentityKey(product: IEtiketBasimProduct): string {
    return [
      product.productCode,
      product.barcode,
      product.pluNo,
      product.productName,
      product.unitName,
      product.alternativeUnitName,
      product.unitPriceFactor,
      product.packageFactor
    ].map((value) => `${value ?? ''}`.trim()).join('|');
  }

  private getProductRowKey(product: IEtiketBasimProduct): string {
    return (product as EtiketListProduct).__etiketRowKey || this.getProductIdentityKey(product);
  }

  private withProductRowKeys(products: readonly IEtiketBasimProduct[]): IEtiketBasimProduct[] {
    return products.map((product) => this.withProductRowKey(this.withApiPromotion(product)));
  }

  private withApiPromotion(product: IEtiketBasimProduct): IEtiketBasimProduct {
    const promotion = product.promotion;

    if (!promotion?.isActive) {
      return product;
    }

    return {
      ...product,
      promotionPrice: promotion.effectiveUnitPrice === null
        ? product.price
        : promotion.effectiveUnitPrice !== undefined &&
            Number.isFinite(promotion.effectiveUnitPrice) &&
            promotion.effectiveUnitPrice > 0
          ? promotion.effectiveUnitPrice
          : promotion.promotionPrice > 0
            ? promotion.promotionPrice
            : product.price,
      expirationDate:
        this.formatPromotionDate(promotion.expirationDate) || product.expirationDate
    };
  }

  private formatPromotionDate(value: string | null | undefined): string {
    const normalizedValue = value?.trim();

    if (!normalizedValue) {
      return '';
    }

    const datePart = normalizedValue.slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
    return match ? `${match[3]}.${match[2]}.${match[1]}` : normalizedValue;
  }

  private withProductRowKey(product: IEtiketBasimProduct): IEtiketBasimProduct {
    return {
      ...product,
      __etiketRowKey: `etiket-row-${++this.productRowSequence}`
    } as EtiketListProduct;
  }

  private getProductDisplayName(product: IEtiketBasimProduct): string {
    return product.productName?.trim() || product.productCode?.trim() || product.barcode?.trim() || 'Urun';
  }

  protected getProductUnitLabel(product: IEtiketBasimProduct): string {
    const baseUnit = product.unitName?.trim() || '-';
    const alternativeUnit = product.alternativeUnitName?.trim();
    const unitPriceFactor = Number(product.unitPriceFactor);
    const factorLabel = Number.isFinite(unitPriceFactor) && unitPriceFactor > 0
      ? `${unitPriceFactor.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} TL/${alternativeUnit || baseUnit}`
      : '';
    const packageFactor = product.packageFactor?.trim();

    return [
      baseUnit,
      alternativeUnit && alternativeUnit !== baseUnit ? alternativeUnit : '',
      factorLabel,
      packageFactor ? `Koli ${packageFactor}` : ''
    ].filter(Boolean).join(' / ') || '-';
  }

  protected getAlternativeBarcodeLabel(product: IEtiketBasimProduct): string {
    const primaryBarcode = product.barcode?.trim();
    const barcodes = (product.barcodes ?? [])
      .map((barcode) => barcode.trim())
      .filter((barcode) => barcode && barcode !== primaryBarcode);

    return barcodes.length ? `Diger: ${barcodes.join(', ')}` : '';
  }

  private setProductHidden(key: string, hidden: boolean): void {
    if (!key) {
      return;
    }

    this.hiddenProductKeysState.update((keys) => {
      const nextKeys = new Set(keys);

      if (hidden) {
        nextKeys.add(key);
      } else {
        nextKeys.delete(key);
      }

      return [...nextKeys];
    });
  }

  private clearHiddenProducts(): void {
    this.hiddenProductKeysState.set([]);
  }

  private normalizeCopyCount(value: number | undefined): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return this.minLabelCopyCount;
    }

    return Math.min(
      this.maxLabelCopyCount,
      Math.max(this.minLabelCopyCount, Math.trunc(value))
    );
  }

  private expandProductsByCopyCount(
    products: readonly IEtiketBasimProduct[]
  ): IEtiketBasimProduct[] {
    const copyCounts = this.productCopyCountsState();
    const expanded: IEtiketBasimProduct[] = [];

    for (const product of products) {
      const count = this.normalizeCopyCount(copyCounts[this.getProductRowKey(product)]);
      for (let copyIndex = 0; copyIndex < count; copyIndex++) {
        expanded.push(product);
      }
    }

    return expanded;
  }

  private applyProductTools(products: readonly IEtiketBasimProduct[]): IEtiketBasimProduct[] {
    return this.applyProductSort(this.applyProductFilters(products));
  }

  private applyProductFilters(products: readonly IEtiketBasimProduct[]): IEtiketBasimProduct[] {
    let items = this.applyBaseProductFilters(products);
    const selectedLetters = this.selectedProductLettersSet?.() ?? new Set<string>();

    if (selectedLetters.size > 0) {
      items = items.filter((product) => selectedLetters.has(getProductLeadingLetter(product)));
    }

    return items;
  }

  private applyBaseProductFilters(products: readonly IEtiketBasimProduct[]): IEtiketBasimProduct[] {
    const filter = this.productTableFilter();
    const query = this.productSearchTerm();
    let items = [...products];

    if (filter === 'promotions') {
      items = items.filter((product) => this.hasActivePromotion(product));
    } else if (filter === 'price-changes') {
      items = items.filter((product) => this.hasPriceChanged(product));
    } else if (filter === 'price-initial') {
      items = items.filter((product) => this.hasInitialPrice(product));
    } else if (filter === 'price-increased') {
      items = items.filter((product) => this.hasPriceIncreased(product));
    } else if (filter === 'price-decreased') {
      items = items.filter((product) => this.hasPriceDecreased(product));
    } else if (filter === 'price-unchanged') {
      items = items.filter((product) => this.hasPriceUnchanged(product));
    } else if (filter === 'missing-barcode') {
      items = items.filter((product) => !product.barcode.trim());
    }

    const minimumDiscountRate = this.minimumPriceDiscountRate();
    if (minimumDiscountRate !== null) {
      items = items.filter((product) => {
        const discountRate = this.getPriceDiscountRate(product);
        return discountRate !== null && discountRate + 0.0001 >= minimumDiscountRate;
      });
    }

    if (query) {
      items = items.filter((product) =>
        [
          product.productCode,
          product.productName,
          product.barcode,
          ...(product.barcodes ?? []),
          product.origin,
          product.priceChangeDate,
          product.packageFactor,
          product.unitName,
          product.alternativeUnitName,
          product.promotion?.campaignText,
          product.promotion?.promotionName
        ].some((value) => `${value ?? ''}`.toLocaleLowerCase('tr-TR').includes(query))
      );
    }

    return items;
  }

  private applyProductSort(products: readonly IEtiketBasimProduct[]): IEtiketBasimProduct[] {
    const key = this.productSortKey();

    if (!key) {
      return [...products];
    }

    const direction = this.productSortDirection() === 'asc' ? 1 : -1;

    return [...products].sort((left, right) => {
      const result = this.compareProductSortValue(left, right, key);

      if (result !== 0) {
        return result * direction;
      }

      return this.getProductRowKey(left).localeCompare(this.getProductRowKey(right), 'tr-TR');
    });
  }

  private compareProductSortValue(
    left: IEtiketBasimProduct,
    right: IEtiketBasimProduct,
    key: ProductSortKey
  ): number {
    if (key === 'price') {
      return this.toSortableNumber(left.price) - this.toSortableNumber(right.price);
    }

    if (key === 'priceChangeDate') {
      return this.toSortableTimestamp(left.priceChangeDate) - this.toSortableTimestamp(right.priceChangeDate);
    }

    return this.getProductSortText(left, key).localeCompare(
      this.getProductSortText(right, key),
      'tr-TR',
      { numeric: true, sensitivity: 'base' }
    );
  }

  private getProductSortText(product: IEtiketBasimProduct, key: ProductSortKey): string {
    switch (key) {
      case 'productName':
        return `${product.productName ?? ''} ${product.productCode ?? ''}`.trim();
      case 'barcode':
        return product.barcode?.trim() || this.getAlternativeBarcodeLabel(product);
      case 'status':
        return [
          this.hasActivePromotion(product) ? 'Promosyonlu' : 'Standart',
          this.getPriceTrendLabel(product)
        ].join(' ');
      case 'unit':
        return this.getProductUnitLabel(product);
      case 'price':
      case 'priceChangeDate':
        return '';
    }
  }

  private toSortableNumber(value: unknown): number {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : Number.POSITIVE_INFINITY;
  }

  private toSortableTimestamp(value: string | null | undefined): number {
    const timestamp = Date.parse(value ?? '');
    return Number.isFinite(timestamp) ? timestamp : Number.POSITIVE_INFINITY;
  }

  private queueProductSearch(query: string | null): void {
    const nextQuery = query?.trim().toLocaleLowerCase('tr-TR') ?? '';

    if (this.productSearchDebounceId !== undefined) {
      window.clearTimeout(this.productSearchDebounceId);
    }

    this.productSearchDebounceId = window.setTimeout(() => {
      if (this.lastProductSearchQuery === nextQuery) {
        return;
      }

      this.lastProductSearchQuery = nextQuery;
      this.productSearchTerm.set(nextQuery);
      this.currentPage.set(1);
    }, 120);
  }

  private hasPriceChanged(product: IEtiketBasimProduct): boolean {
    const status = this.getPriceTrend(product);
    return status === 'increased' || status === 'decreased';
  }

  private hasInitialPrice(product: IEtiketBasimProduct): boolean {
    return this.getPriceTrend(product) === 'initial';
  }

  private hasPriceIncreased(product: IEtiketBasimProduct): boolean {
    return this.getPriceTrend(product) === 'increased';
  }

  private hasPriceDecreased(product: IEtiketBasimProduct): boolean {
    return this.getPriceTrend(product) === 'decreased';
  }

  private hasPriceUnchanged(product: IEtiketBasimProduct): boolean {
    return this.getPriceTrend(product) === 'unchanged';
  }

  private getPriceTrend(product: IEtiketBasimProduct): LabelPriceChangeStatus {
    return resolveLabelPriceChangeStatus(product);
  }

  private syncRecentDocumentControl(documents: readonly ILabelDocument[]): void {
    const documentControl = this.filtersForm.controls.documentId;
    const currentValue = documentControl.getRawValue();

    if (!documents.length) {
      documentControl.setValue(null, { emitEvent: false });
      documentControl.disable({ emitEvent: false });
      return;
    }

    if (documentControl.disabled) {
      documentControl.enable({ emitEvent: false });
    }

    const hasCurrentSelection = documents.some((document) => document.documentId === currentValue);

    if (!hasCurrentSelection) {
      documentControl.setValue(null, { emitEvent: false });
    }
  }

  private async printWithStylesheet(stylesheetHref: string): Promise<void> {
    this.printState.set('preparing');
    await this.waitForNextPaint();

    const printRoot = document.querySelector<HTMLElement>('.etiket-print-root');

    if (!printRoot) {
      this.printState.set('idle');
      this.resetPrintPreview();
      this.setFeedback(
        'error',
        'Baski hazirlanamadi',
        'Etiket baski alani olusturulamadi. Lutfen tekrar deneyin.'
      );
      return;
    }

    const restorePrintCalibration = this.applyPrintCalibration(printRoot);
    const cacheBustedStylesheet = `${stylesheetHref}${stylesheetHref.includes('?') ? '&' : '?'}v=${Date.now()}`;
    const started = await this.inPlacePrintService.print({
      styleId: 'etiket-belgeleri-print-shell',
      styles: `
      @media print {
        html,
        body,
        app-root,
        .admin-layout,
        .main-content,
        .content-wrapper,
        .label-workspace,
        .preview-shell-hidden,
        .etiket-print-root,
        .preview-stage,
        app-a5-dortlu-fiyat-etiketi,
        app-a5-ikili-ayin-urunu-fiyat-etiketi,
        app-a5-promosyon-etiketi,
        app-a5-grup-kampanya-etiketi,
        app-kompakt-fiyat-etiketi,
        app-serbest-afis-etiketi,
        app-marka-indirim-karti {
          width: auto !important;
          max-width: none !important;
          height: auto !important;
          min-height: 0 !important;
          max-height: none !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: visible !important;
          background: #fff !important;
          color: #000 !important;
        }

        *,
        *::before,
        *::after {
          scrollbar-width: none !important;
        }

        *::-webkit-scrollbar {
          width: 0 !important;
          height: 0 !important;
          display: none !important;
        }

        app-root,
        .admin-layout,
        .main-content,
        .content-wrapper,
        .label-workspace {
          display: block !important;
        }

        html.etiket-belgeleri-printing,
        body.etiket-belgeleri-printing {
          width: auto !important;
          min-width: 0 !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: visible !important;
        }

        body.etiket-belgeleri-printing > app-root {
          display: none !important;
        }

        body.etiket-belgeleri-printing > .etiket-print-root {
          display: block !important;
        }

        .app-sidebar,
        .topbar,
        .topbar-mobile,
        .sidebar-backdrop,
        .etiket-print-hidden {
          display: none !important;
        }

        .preview-shell-hidden,
        .etiket-print-root {
          position: static !important;
          inset: auto !important;
          opacity: 1 !important;
          pointer-events: auto !important;
          border: 0 !important;
          box-shadow: none !important;
        }

        .preview-stage {
          border: 0 !important;
          box-shadow: none !important;
        }
      }
    `,
      stylesheets: [
        {
          id: 'etiket-belgeleri-print-style',
          href: cacheBustedStylesheet
        }
      ],
      mount: {
        element: printRoot,
        documentClassName: 'etiket-belgeleri-printing'
      },
      beforePrint: () => this.renderPrintBarcodes(),
      afterPrint: () => {
        restorePrintCalibration();
        this.printState.set('idle');
        this.resetPrintPreview();
      }
    });

    if (!started) {
      restorePrintCalibration();
      this.printState.set('idle');
      this.resetPrintPreview();
      this.setFeedback(
        'error',
        'Baski hazirlanamadi',
        'Etiket baski stili yuklenemedi. Lutfen tekrar deneyin.'
      );
    }
  }

  private applyPrintCalibration(printRoot: HTMLElement): () => void {
    const xProperty = '--rack-label-page-offset-x';
    const yProperty = '--rack-label-page-offset-y';
    const calibrationClass = 'has-rack-label-page-calibration';
    const previousX = printRoot.style.getPropertyValue(xProperty);
    const previousY = printRoot.style.getPropertyValue(yProperty);
    const hadCalibrationClass = printRoot.classList.contains(calibrationClass);
    const calibration = resolveEtiketPrintCalibration(
      this.currentWarehouseNo(),
      this.printPreviewLabelConfig()?.etiketTipi
    );
    const hasCalibration = calibration.offsetXmm !== 0 || calibration.offsetYmm !== 0;

    printRoot.style.setProperty(xProperty, `${calibration.offsetXmm}mm`);
    printRoot.style.setProperty(yProperty, `${calibration.offsetYmm}mm`);
    printRoot.classList.toggle(calibrationClass, hasCalibration);

    return () => {
      this.restoreStyleProperty(printRoot, xProperty, previousX);
      this.restoreStyleProperty(printRoot, yProperty, previousY);
      printRoot.classList.toggle(calibrationClass, hadCalibrationClass);
    };
  }

  private restoreStyleProperty(element: HTMLElement, property: string, value: string): void {
    if (value) {
      element.style.setProperty(property, value);
      return;
    }

    element.style.removeProperty(property);
  }

  private waitForNextPaint(): Promise<void> {
    return new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => resolve());
      });
    });
  }

  private async renderPrintBarcodes(): Promise<void> {
    const svgs = [
      ...document.querySelectorAll<SVGSVGElement>('.etiket-print-root svg[data-code]')
    ];
    const chunkSize = 40;

    for (let index = 0; index < svgs.length; index += chunkSize) {
      svgs.slice(index, index + chunkSize).forEach((svg) => {
        renderBarcodeSvg(
          svg,
          svg.getAttribute('data-code'),
          this.getPrintBarcodeOptions(svg)
        );
      });

      await this.waitForNextPaint();
    }
  }

  private getPrintBarcodeOptions(svg: SVGSVGElement): BarcodeRenderOptions {
    if (svg.classList.contains('a5-quad-barcode')) {
      return {
        barWidth: 0.82,
        barHeight: 21,
        fontSize: 7,
        marginX: 0,
        marginTop: 0
      };
    }

    if (svg.classList.contains('a5-single-barcode')) {
      return {
        barWidth: 1,
        barHeight: 35,
        fontSize: 13,
        marginX: 0,
        marginTop: 0
      };
    }

    if (svg.classList.contains('a5-card-barcode')) {
      return {
        barWidth: 1,
        barHeight: 32,
        fontSize: 12,
        marginX: 0,
        marginTop: 0
      };
    }

    if (svg.classList.contains('a5-advantage-product-barcode')) {
      return {
        barWidth: 1,
        barHeight: 30,
        fontSize: 11,
        marginX: 0,
        marginTop: 0
      };
    }

    if (svg.classList.contains('compact-grid-barcode')) {
      return {
        barWidth: this.printPreviewLabelConfig()?.etiketTipi === 'a4_eight_pricelabel' ? 0.9 : 0.68,
        barHeight: 19,
        fontSize: 7,
        marginX: 0,
        marginTop: 0
      };
    }

    if (svg.classList.contains('a5-promo-barcode')) {
      return {
        barWidth: 1,
        barHeight: 34,
        fontSize: 12,
        marginX: 0,
        marginTop: 0
      };
    }

    return {
      barWidth: 1,
      barHeight: 35,
      fontSize: 13,
      marginX: 0,
      marginTop: 0
    };
  }

  private resetPrintPreview(): void {
    this.isPrintPreviewMounted.set(false);
    this.printPreviewProducts.set([]);
    this.printPreviewLabelConfig.set(null);
  }

  private setFeedback(
    tone: ActionFeedback['tone'],
    title: string,
    message: string
  ): void {
    this.feedback.set({
      tone,
      title,
      message
    });
  }

  private formatZamanlamaDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hour = String(date.getHours()).padStart(2, '0');
    const minute = String(date.getMinutes()).padStart(2, '0');
    const second = String(date.getSeconds()).padStart(2, '0');

    return `${year}-${month}-${day}-${hour}-${minute}-${second}`;
  }

  private formatReadableDate(date: Date): string {
    return new Intl.DateTimeFormat('tr-TR', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(date);
  }
}
