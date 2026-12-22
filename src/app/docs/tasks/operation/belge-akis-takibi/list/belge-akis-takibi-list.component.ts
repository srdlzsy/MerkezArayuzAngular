import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import type {
  DocumentFlowDetailDto,
  DocumentFlowEventDto,
  DocumentFlowListHttpRequest,
  DocumentFlowListItemDto,
  DocumentFlowListResponse,
  DocumentFlowPreset,
  DocumentFlowWarehouseOptionDto
} from '@interfaces';

import { OperasyonIslemleriService } from '../../../../../core/api/module-services/operasyon-islemleri.service';
import { AuthService } from '../../../../../core/auth/services/auth.service';
import { DOCS_PAGES } from '../../../../config/docs-pages.config';
import { DocsContentPage } from '../../../../models/docs.models';
import { ApiListTableComponent } from '../../../core/api-list-table/api-list-table.component';
import { ApiListTableColumn } from '../../../core/api-list-table/api-list-table.types';
import {
  currentUserCanUseAllWarehouses,
  formatCurrentWarehouseLabel
} from '../../../core/admin-warehouse.helpers';
import { getErrorMessage } from '../../../settings/settings-task.helpers';

interface DocumentFlowFilterOption {
  value: string;
  label: string;
}

interface DocumentFlowFilters {
  warehouseNo: string;
  direction: string;
  preset: string;
  category: string;
  startDate: string;
  endDate: string;
  documentType: string;
  currentStep: string;
  status: string;
  search: string;
}

interface DocumentFlowMetric {
  label: string;
  value: string;
  tone?: 'danger' | 'success' | 'warn';
}

interface PresetChip {
  value: DocumentFlowPreset;
  label: string;
  count: number;
  tone: 'neutral' | 'warning' | 'danger' | 'info';
  icon: string;
}

const TASK_ID = 'belge-akis-takibi';
const PERMISSION_PREFIX = 'operasyon-islemleri.belge-akis-takibi';
const ALL_WAREHOUSES_PERMISSION = `${PERMISSION_PREFIX}.all-warehouses`;
const DOCUMENT_FLOW_PAGE_SIZE = 500;
const MINIMUM_OPERATIONAL_START_DATE = '2026-11-01';

const DIRECTION_OPTIONS: readonly DocumentFlowFilterOption[] = [
  { value: '', label: 'Giriş + Çıkış (Tümü)' },
  { value: 'Incoming', label: 'Bana Gelen (Hedef Depo)' },
  { value: 'Outgoing', label: 'Benden Çıkan (Kaynak Depo)' }
];

const PRESET_OPTIONS: readonly DocumentFlowFilterOption[] = [
  { value: 'all', label: 'Tüm Akışlar' },
  { value: 'action-required', label: 'Aksiyon Bekleyen Eksikler' },
  { value: 'pending-receiving', label: 'Kabul Bekleyen Gelen Sevk/İade' },
  { value: 'unaccepted-outgoing', label: 'Karşı Depoda Kabul Bekleyen Çıkış' },
  { value: 'pending-edespatch', label: 'E-İrsaliye Eksik veya Hatalı' },
  { value: 'failed-edespatch', label: 'Sadece E-İrsaliye Hatası Alanlar' },
  { value: 'open-orders', label: 'AXATA Bekleyen Siparişler' },
  { value: 'failed-only', label: 'Tüm Hatalı İşlemler' },
  { value: 'other-failed', label: 'E-İrsaliye Dışı Hatalar' },
  { value: 'today-shipments', label: 'Seçili Gün Sevkleri' },
  { value: 'today-returns', label: 'Seçili Gün İadeleri' },
  { value: 'today-receivings', label: 'Seçili Gün Mal Kabulleri' }
];

const CATEGORY_OPTIONS: readonly DocumentFlowFilterOption[] = [
  { value: '', label: 'Tüm Kategoriler' },
  { value: 'ShipmentsAndReceiving', label: 'Sevk ve Mal Kabul' },
  { value: 'Returns', label: 'İade İşlemleri' },
  { value: 'Orders', label: 'Sipariş İşlemleri' },
  { value: 'CashAndStore', label: 'Kasa ve Mağaza Evrakları' },
  { value: 'StockAndCounting', label: 'Stok, Sayım ve Kartlar' },
  { value: 'OperationFiles', label: 'Operasyon Dosyaları' }
];

const CATEGORY_DOCUMENT_TYPES: Readonly<Record<string, readonly string[]>> = {
  ShipmentsAndReceiving: ['CompanyShipment', 'InterWarehouseShipment', 'CompanyReceiving'],
  Returns: ['CompanyReturn', 'WarehouseReturn'],
  Orders: [
    'IssuedCompanyOrder',
    'ReceivedCompanyOrder',
    'IssuedWarehouseOrder',
    'ReceivedWarehouseOrder'
  ],
  CashAndStore: [
    'CashSummary',
    'OutageReceipt',
    'ExpenseReceipt',
    'StockMovementDocument',
    'CustomerMovementDocument'
  ],
  StockAndCounting: [
    'InventoryCount',
    'Virman',
    'StockCard',
    'WarehouseCard',
    'CustomerCard',
    'StockSalesPrice'
  ],
  OperationFiles: [
    'ScalesFileExport',
    'ProductFileExport',
    'CashierFileExport',
    'PromoFileExport',
    'CustomerFileExport',
    'AuthorizationFileUpdate'
  ]
};

const STEP_OPTIONS: readonly DocumentFlowFilterOption[] = [
  { value: '', label: 'Tüm Adımlar' },
  { value: 'DocumentCreated', label: 'Belge Oluştu' },
  { value: 'OrderCreated', label: 'Sipariş Oluştu' },
  { value: 'EDespatchSubmission', label: 'E-İrsaliye Gönderimi' },
  { value: 'WarehouseReceivingAccepted', label: 'Depo Kabul Edildi' },
  { value: 'OperationFileGenerated', label: 'Operasyon Dosyası Üretildi' },
  { value: 'MasterDataUpdated', label: 'Tanım / Yetki Güncellendi' },
  { value: 'AxataOrderSent', label: 'AXATA Siparişi Gönderildi' },
  { value: 'AxataDocumentImported', label: "AXATA Belgesi Mikro'ya Aktarıldı" },
  { value: 'DocumentUpdated', label: 'Belge Güncellendi' },
  { value: 'DocumentDeleted', label: 'Belge Silindi' }
];

const DOCUMENT_TYPE_OPTIONS: readonly DocumentFlowFilterOption[] = [
  { value: '', label: 'Tüm Belge Tipleri' },
  { value: 'CompanyShipment', label: 'Firma Sevki' },
  { value: 'InterWarehouseShipment', label: 'Depolar Arası Sevk' },
  { value: 'CompanyReturn', label: 'Firma İadesi' },
  { value: 'WarehouseReturn', label: 'Depo İadesi' },
  { value: 'CompanyReceiving', label: 'Firma Mal Kabul' },
  { value: 'IssuedCompanyOrder', label: 'Verilen Firma Siparişi' },
  { value: 'ReceivedCompanyOrder', label: 'Alınan Firma Siparişi' },
  { value: 'IssuedWarehouseOrder', label: 'Verilen Depo Siparişi' },
  { value: 'ReceivedWarehouseOrder', label: 'Alınan Depo Siparişi' },
  { value: 'StockCard', label: 'Stok Kartı' },
  { value: 'WarehouseCard', label: 'Depo Kartı' },
  { value: 'CustomerCard', label: 'Cari Kartı' },
  { value: 'StockSalesPrice', label: 'Stok Satış Fiyatı' },
  { value: 'StockMovementDocument', label: 'Stok Hareket Evrakı' },
  { value: 'CustomerMovementDocument', label: 'Cari Hareket Evrakı' },
  { value: 'CashSummary', label: 'Kasa İcmali' },
  { value: 'OutageReceipt', label: 'Zayiat Fişi' },
  { value: 'ExpenseReceipt', label: 'Masraf Fişi' },
  { value: 'Virman', label: 'Stok Virmanı' },
  { value: 'InventoryCount', label: 'Stok Sayımı' },
  { value: 'ProductFileExport', label: 'Ürün / Barkod / PLU Dosyası (URUN.DAT)' },
  { value: 'CustomerFileExport', label: 'Cari / E-Fatura VKN Dosyası (EFATVNO.DAT)' },
  { value: 'ScalesFileExport', label: 'Terazi Dosyası (ART_STM.txt)' },
  { value: 'CashierFileExport', label: 'Kasiyer & Yetki Dosyası (KASIYER.DAT)' },
  { value: 'PromoFileExport', label: 'Promosyon Dosyası (PROMO.DAT)' },
  { value: 'AuthorizationFileUpdate', label: 'Yetki Dosyası Güncelleme' }
];

const STATUS_OPTIONS: readonly DocumentFlowFilterOption[] = [
  { value: '', label: 'Tüm Durumlar' },
  { value: 'Succeeded', label: 'Başarılı' },
  { value: 'Failed', label: 'Hatalı' }
];

function normalize(value: string | null | undefined): string {
  return value?.trim().toLocaleLowerCase('tr-TR') ?? '';
}

function asTrimmedText(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  return String(value).trim();
}

function resolveDocumentTypeLabel(value: string | null | undefined): string {
  switch (value) {
    case 'CompanyShipment':
      return 'Firma Sevki';
    case 'InterWarehouseShipment':
      return 'Depolar Arası Sevk';
    case 'CompanyReturn':
      return 'Firma İadesi';
    case 'WarehouseReturn':
      return 'Depo İadesi';
    case 'CompanyReceiving':
      return 'Firma Mal Kabul';
    case 'IssuedCompanyOrder':
      return 'Verilen Firma Siparişi';
    case 'ReceivedCompanyOrder':
      return 'Alınan Firma Siparişi';
    case 'IssuedWarehouseOrder':
      return 'Verilen Depo Siparişi';
    case 'ReceivedWarehouseOrder':
      return 'Alınan Depo Siparişi';
    case 'StockCard':
      return 'Stok Kartı';
    case 'WarehouseCard':
      return 'Depo Kartı';
    case 'CustomerCard':
      return 'Cari Kartı';
    case 'StockSalesPrice':
      return 'Stok Satış Fiyatı';
    case 'StockMovementDocument':
      return 'Stok Hareket Evrakı';
    case 'CustomerMovementDocument':
      return 'Cari Hareket Evrakı';
    case 'CashSummary':
      return 'Kasa İcmali';
    case 'OutageReceipt':
      return 'Zayiat Fişi';
    case 'ExpenseReceipt':
      return 'Masraf Fişi';
    case 'Virman':
      return 'Stok Virmanı';
    case 'InventoryCount':
      return 'Stok Sayımı';
    case 'ProductFileExport':
      return 'Ürün / Barkod / PLU Dosyası';
    case 'CustomerFileExport':
      return 'Cari / E-Fatura VKN Dosyası';
    case 'ScalesFileExport':
      return 'Terazi Dosyası';
    case 'CashierFileExport':
      return 'Kasiyer & Yetki Dosyası';
    case 'PromoFileExport':
      return 'Promosyon Dosyası';
    case 'AuthorizationFileUpdate':
      return 'Yetki Dosyası Güncelleme';
    default:
      return value?.trim() || '-';
  }
}

function resolveStepLabel(value: string | null | undefined): string {
  switch (value) {
    case 'DocumentCreated':
      return 'Belge Oluştu';
    case 'OrderCreated':
      return 'Sipariş Oluştu';
    case 'EDespatchSubmission':
      return 'E-İrsaliye Gönderimi';
    case 'WarehouseReceivingAccepted':
      return 'Depo Kabul Edildi';
    case 'OperationFileGenerated':
      return 'Operasyon Dosyası Üretildi';
    case 'MasterDataUpdated':
      return 'Tanım / Yetki Güncellendi';
    case 'DocumentUpdated':
      return 'Belge Güncellendi';
    case 'DocumentDeleted':
      return 'Belge Silindi';
    case 'AxataOrderSent':
      return 'AXATA Siparişi Gönderildi';
    case 'AxataDocumentImported':
      return "AXATA Belgesi Mikro'ya Aktarıldı";
    default:
      return value?.trim() || '-';
  }
}

function resolveStatusGridLabel(value: string | null | undefined): string {
  return value === 'Succeeded' ? 'Tamamlandı' : value === 'Failed' ? 'İptal / Hata' : value || '-';
}

function resolveStatusLabel(value: string | null | undefined): string {
  return value === 'Succeeded' ? 'Başarılı' : value === 'Failed' ? 'Hatalı' : value || '-';
}

@Component({
  selector: 'app-belge-akis-takibi-list',
  standalone: true,
  imports: [CommonModule, FormsModule, ApiListTableComponent],
  templateUrl: './belge-akis-takibi-list.component.html',
  styleUrl: './belge-akis-takibi-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BelgeAkisTakibiListComponent implements OnInit {
  protected readonly page: DocsContentPage = DOCS_PAGES[TASK_ID];
  protected readonly directionOptions = DIRECTION_OPTIONS;
  protected readonly presetOptions = PRESET_OPTIONS;
  protected readonly categoryOptions = CATEGORY_OPTIONS;
  protected readonly stepOptions = STEP_OPTIONS;
  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly filters: DocumentFlowFilters = {
    warehouseNo: '',
    direction: '',
    preset: 'all',
    category: '',
    startDate: this.getToday(),
    endDate: this.getToday(),
    documentType: '',
    currentStep: '',
    status: '',
    search: ''
  };

  protected readonly listResponse = signal<DocumentFlowListResponse | null>(null);
  protected readonly filtersExpanded = signal(false);
  protected readonly rows = signal<readonly DocumentFlowListItemDto[]>([]);
  protected readonly warehouses = signal<readonly DocumentFlowWarehouseOptionDto[]>([]);
  protected readonly warehouseDropdownOpen = signal(false);
  protected readonly warehouseSearchText = signal('');
  protected readonly selectedWarehouseNoSignal = signal<string>('');
  protected readonly selectedCategorySignal = signal<string>('');
  protected readonly selectedDetail = signal<DocumentFlowDetailDto | null>(null);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly isLoadingMore = signal(false);
  protected readonly detailLoading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly detailErrorMessage = signal<string | null>(null);
  protected readonly lastLoadedAt = signal<string | null>(null);

  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly operasyonIslemleriService = inject(OperasyonIslemleriService);
  private activeListRequestId = 0;
  private activeDetailRequestId = 0;

  protected readonly isAdminUser = computed(() =>
    currentUserCanUseAllWarehouses(this.authService.currentUser(), ALL_WAREHOUSES_PERMISSION)
  );
  protected readonly canList = computed(
    () =>
      !!this.authService.currentUser() &&
      (this.authService.hasTaskAccess(TASK_ID) || this.hasFlowPermission('list'))
  );
  protected readonly canDetail = computed(
    () => this.hasFlowPermission('detail') || this.hasFlowPermission('list')
  );
  protected readonly trackingEnabled = computed(
    () => this.listResponse()?.trackingEnabled ?? true
  );
  protected readonly totalCount = computed(
    () => this.listResponse()?.totalCount ?? this.rows().length
  );
  protected readonly hasMore = computed(
    () => this.totalCount() > this.rows().length
  );

  protected readonly warehouseNameByNo = computed(() => {
    const map = new Map<number, string>();
    for (const item of this.warehouses()) {
      map.set(item.warehouseNo, item.warehouseName);
    }
    return map;
  });

  protected readonly hasSelectedWarehouse = computed(() => {
    if (!this.isAdminUser()) {
      return true;
    }

    return this.toOptionalPositiveInteger(this.selectedWarehouseNoSignal()) !== null;
  });

  protected readonly filteredWarehouses = computed(() => {
    const term = normalize(this.warehouseSearchText());
    const list = this.warehouses();
    if (!term) {
      return list;
    }

    return list.filter(
      (item) =>
        String(item.warehouseNo).includes(term) ||
        normalize(item.warehouseName).includes(term)
    );
  });

  protected readonly filteredDocumentTypeOptions = computed<readonly DocumentFlowFilterOption[]>(() => {
    const category = this.selectedCategorySignal();
    if (!category) {
      return DOCUMENT_TYPE_OPTIONS;
    }

    const allowed = CATEGORY_DOCUMENT_TYPES[category];
    if (!allowed) {
      return DOCUMENT_TYPE_OPTIONS;
    }

    return DOCUMENT_TYPE_OPTIONS.filter(
      (option) => option.value === '' || allowed.includes(option.value)
    );
  });

  protected readonly tableFilterPlaceholder = computed(() =>
    this.hasMore()
      ? `Yüklenen ${this.rows().length} satır içinde süz (tümü için üstteki Arama kutusunu kullan)`
      : 'Belge tipi, depo, belge no, e-belge veya hata ara'
  );

  protected readonly columns = computed<readonly ApiListTableColumn<DocumentFlowListItemDto>[]>(() => {
    const nameMap = this.warehouseNameByNo();
    const formatWarehouse = (no: number | null | undefined): string => {
      if (no === null || no === undefined) {
        return '-';
      }
      const name = nameMap.get(no);
      return name ? `${no} - ${name}` : String(no);
    };

    return [
      {
        key: 'documentType',
        label: 'Belge Tipi',
        tableWidth: '120px',
        resolveValue: (row) => resolveDocumentTypeLabel(row.documentType)
      },
      {
        key: 'sourceWarehouseNo',
        label: 'Kaynak',
        allowWrap: true,
        tableWidth: '140px',
        mobilePriority: 'primary',
        resolveValue: (row) => formatWarehouse(row.sourceWarehouseNo)
      },
      {
        key: 'targetWarehouseNo',
        label: 'Hedef',
        allowWrap: true,
        tableWidth: '140px',
        mobilePriority: 'primary',
        resolveValue: (row) => formatWarehouse(row.targetWarehouseNo)
      },
      {
        key: 'documentNo',
        label: 'Belge No',
        tableWidth: '130px',
        mobilePriority: 'primary',
        resolveValue: (row) =>
          row.documentNo?.trim() || `${row.documentSerie || '-'} / ${row.documentOrderNo || '-'}`
      },
      { key: 'externalDocumentNo', label: 'E-Belge', emptyValue: '-', tableWidth: '156px' },
      {
        key: 'currentStep',
        label: 'Son Adım',
        tableWidth: '120px',
        resolveValue: (row) => resolveStepLabel(row.currentStep)
      },
      {
        key: 'status',
        label: 'Durum',
        type: 'status',
        tableWidth: '150px',
        resolveValue: (row) => resolveStatusGridLabel(row.status)
      },
      {
        key: 'lastChangedByUserName',
        label: 'İşlemi Yapan',
        tableWidth: '190px',
        allowWrap: true,
        resolveValue: (row) => row.lastChangedByUserName?.trim() || '-'
      },
      {
        key: 'lastError',
        label: 'Son Hata',
        allowWrap: true,
        tableWidth: '140px',
        resolveValue: (row) => row.lastError?.trim() || '-'
      },
      { key: 'updatedAtUtc', label: 'Güncelleme', type: 'date' }
    ];
  });

  protected readonly presetChips = computed<readonly PresetChip[]>(() => {
    const summary = this.listResponse()?.summary;
    const rows = this.rows();
    const warehouseSelected = this.hasSelectedWarehouse();

    const total = summary?.totalCount ?? this.totalCount();
    const actionRequired = summary?.actionRequiredCount ?? 0;
    const pendingReceiving = summary?.pendingReceivingCount ?? 0;
    const unacceptedOutgoing = summary?.unacceptedOutgoingCount ?? 0;
    const pendingEDespatch = summary?.pendingEDespatchCount ?? 0;
    const openOrders = summary?.openOrderCount ?? 0;
    const failed = summary?.failedCount ?? rows.filter((row) => row.status === 'Failed').length;

    const chips: PresetChip[] = [
      {
        value: 'all',
        label: 'Tüm Akışlar',
        count: total,
        tone: 'neutral',
        icon: 'fa-layer-group'
      },
      {
        value: 'action-required',
        label: 'Aksiyon Bekleyen',
        count: actionRequired,
        tone: actionRequired > 0 ? 'warning' : 'neutral',
        icon: 'fa-list-check'
      },
      {
        value: 'pending-receiving',
        label: warehouseSelected ? 'Bekleyen Kabul (Gelen)' : 'Kabul Bekleyen Sevkler',
        count: pendingReceiving,
        tone: pendingReceiving > 0 ? 'warning' : 'neutral',
        icon: 'fa-hourglass-half'
      }
    ];

    if (warehouseSelected) {
      chips.push({
        value: 'unaccepted-outgoing',
        label: 'Kabul Bekleyen Çıkış',
        count: unacceptedOutgoing,
        tone: unacceptedOutgoing > 0 ? 'info' : 'neutral',
        icon: 'fa-truck-arrow-right'
      });
    }

    chips.push(
      {
        value: 'pending-edespatch',
        label: 'E-İrsaliye Eksik / Hata',
        count: pendingEDespatch,
        tone: pendingEDespatch > 0 ? 'danger' : 'neutral',
        icon: 'fa-file-circle-exclamation'
      },
      {
        value: 'open-orders',
        label: 'AXATA Bekleyen Siparişler',
        count: openOrders,
        tone: openOrders > 0 ? 'info' : 'neutral',
        icon: 'fa-cart-flatbed'
      },
      {
        value: 'failed-only',
        label: 'Hatalı İşlemler',
        count: failed,
        tone: failed > 0 ? 'danger' : 'neutral',
        icon: 'fa-triangle-exclamation'
      }
    );

    return chips;
  });

  protected readonly metrics = computed<readonly DocumentFlowMetric[]>(() => {
    const summary = this.listResponse()?.summary;
    const rows = this.rows();
    const failedCount = summary?.failedCount ?? rows.filter((row) => row.status === 'Failed').length;
    const succeededCount =
      summary?.succeededCount ?? rows.filter((row) => row.status === 'Succeeded').length;
    const actionRequiredCount = summary?.actionRequiredCount ?? 0;

    return [
      { label: 'Listelenen', value: String(this.totalCount()) },
      { label: 'Son Adım Başarılı', value: String(succeededCount), tone: 'success' },
      {
        label: 'Eksik / Bekleyen',
        value: String(actionRequiredCount),
        tone: actionRequiredCount ? 'warn' : undefined
      },
      { label: 'Hatalı', value: String(failedCount), tone: failedCount ? 'danger' : undefined }
    ];
  });

  ngOnInit(): void {
    if (this.canList()) {
      this.loadWarehouses();
    }

    this.activatedRoute.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.applyRouteFilters();
        if (this.canList()) {
          this.loadFlows();
        }
      });
  }

  protected openWarehouseDropdown(): void {
    this.warehouseSearchText.set('');
    this.warehouseDropdownOpen.set(true);
  }

  protected closeWarehouseDropdown(): void {
    this.warehouseDropdownOpen.set(false);
    this.warehouseSearchText.set('');
  }

  protected onWarehouseSearchInput(value: string): void {
    this.warehouseSearchText.set(value);
    if (!this.warehouseDropdownOpen()) {
      this.warehouseDropdownOpen.set(true);
    }
  }

  protected onWarehouseEnter(): void {
    const raw = this.warehouseSearchText().trim();
    if (!raw) {
      this.selectWarehouseOption(null);
      return;
    }

    const exactNo = this.toOptionalPositiveInteger(raw);
    if (exactNo !== null) {
      this.selectWarehouseOption(exactNo);
      return;
    }

    const matches = this.filteredWarehouses();
    if (matches.length === 1) {
      this.selectWarehouseOption(matches[0].warehouseNo);
    }
  }

  protected selectWarehouseOption(warehouseNo: number | null): void {
    const value = warehouseNo !== null && warehouseNo > 0 ? String(warehouseNo) : '';
    this.filters.warehouseNo = value;
    this.selectedWarehouseNoSignal.set(value);
    this.warehouseDropdownOpen.set(false);
    this.warehouseSearchText.set('');

    if (!value) {
      this.filters.direction = '';
      if (this.filters.preset === 'unaccepted-outgoing') {
        this.filters.preset = 'pending-receiving';
      }
    }

    this.loadFlows();
  }

  protected selectedWarehouseDisplay(): string {
    if (this.warehouseDropdownOpen()) {
      return this.warehouseSearchText();
    }

    const warehouseNo = this.toOptionalPositiveInteger(this.selectedWarehouseNoSignal());
    if (warehouseNo === null) {
      return '';
    }

    const name = this.warehouseNameByNo().get(warehouseNo);
    return name ? `${warehouseNo} - ${name}` : `Depo ${warehouseNo}`;
  }

  protected formatWarehouseLabel(warehouseNo: number | null | undefined): string {
    if (warehouseNo === null || warehouseNo === undefined) {
      return '-';
    }

    const name = this.warehouseNameByNo().get(warehouseNo);
    return name ? `${warehouseNo} - ${name}` : String(warehouseNo);
  }

  protected onCategoryChange(): void {
    this.selectedCategorySignal.set(this.filters.category);
    const allowed = this.filteredDocumentTypeOptions();
    if (
      this.filters.documentType &&
      !allowed.some((option) => option.value === this.filters.documentType)
    ) {
      this.filters.documentType = '';
    }
  }

  protected onPresetDropdownChange(): void {
    this.selectPreset(this.filters.preset);
  }

  protected selectPreset(preset: DocumentFlowPreset | string): void {
    this.filters.preset = preset || 'all';

    if (this.hasSelectedWarehouse()) {
      if (preset === 'pending-receiving' || preset === 'today-receivings') {
        this.filters.direction = 'Incoming';
      } else if (
        preset === 'unaccepted-outgoing' ||
        preset === 'pending-edespatch' ||
        preset === 'failed-edespatch' ||
        preset === 'today-shipments' ||
        preset === 'today-returns'
      ) {
        this.filters.direction = 'Outgoing';
      } else if (preset === 'all' || preset === 'action-required') {
        this.filters.direction = '';
      }
    } else {
      this.filters.direction = '';
    }

    this.loadFlows();
  }

  protected setQuickDateRange(days: 0 | 7 | 30, reload = true): void {
    const { startDate, endDate } = this.resolveQuickDateRange(days);
    this.filters.startDate = startDate;
    this.filters.endDate = endDate;

    if (reload) {
      this.loadFlows();
    }
  }

  protected isQuickDateRangeActive(days: 0 | 7 | 30): boolean {
    const expected = this.resolveQuickDateRange(days);
    return (
      this.filters.startDate.trim() === expected.startDate &&
      this.filters.endDate.trim() === expected.endDate
    );
  }

  private resolveQuickDateRange(days: 0 | 7 | 30): { startDate: string; endDate: string } {
    const today = this.getToday();

    if (days === 0) {
      return { startDate: today, endDate: today };
    }

    const start = new Date();
    start.setDate(start.getDate() - (days - 1));
    const localStart = new Date(start.getTime() - start.getTimezoneOffset() * 60_000);
    const computedStart = localStart.toISOString().slice(0, 10);
    const startDate =
      computedStart < MINIMUM_OPERATIONAL_START_DATE
        ? MINIMUM_OPERATIONAL_START_DATE
        : computedStart;

    return { startDate, endDate: today };
  }

  private loadWarehouses(): void {
    this.operasyonIslemleriService
      .getDocumentFlowWarehouses()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items: DocumentFlowWarehouseOptionDto[]) => {
          this.warehouses.set(items ?? []);
        },
        error: () => {
          // Depo adları alınamazsa ekran depo numaralarıyla çalışmaya devam eder.
        }
      });
  }

  private applyRouteFilters(): void {
    const query = this.activatedRoute.snapshot.queryParamMap;
    const warehouseNo = query.get('warehouseNo')?.trim() ?? '';
    const date = query.get('date')?.trim() ?? '';
    const startDate = query.get('startDate')?.trim() ?? '';
    const endDate = query.get('endDate')?.trim() ?? '';
    const status = query.get('status')?.trim() ?? '';
    const documentType = query.get('documentType')?.trim() ?? '';
    const direction = query.get('direction')?.trim() ?? '';
    const category = query.get('category')?.trim() ?? '';
    const currentStep = query.get('currentStep')?.trim() ?? '';
    const preset = query.get('preset')?.trim() ?? '';

    if (this.isAdminUser() && /^\d+$/.test(warehouseNo) && Number(warehouseNo) > 0) {
      this.filters.warehouseNo = warehouseNo;
      this.selectedWarehouseNoSignal.set(warehouseNo);
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      this.filters.startDate = date;
      this.filters.endDate = date;
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      this.filters.startDate = startDate;
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      this.filters.endDate = endDate;
    }

    if (STATUS_OPTIONS.some((option) => option.value === status)) {
      this.filters.status = status;
    }

    if (CATEGORY_OPTIONS.some((option) => option.value === category)) {
      this.filters.category = category;
      this.selectedCategorySignal.set(category);
    }

    if (DOCUMENT_TYPE_OPTIONS.some((option) => option.value === documentType)) {
      this.filters.documentType = documentType;
    }

    if (DIRECTION_OPTIONS.some((option) => option.value === direction) && this.hasSelectedWarehouse()) {
      this.filters.direction = direction;
    }

    if (STEP_OPTIONS.some((option) => option.value === currentStep)) {
      this.filters.currentStep = currentStep;
    }

    if (PRESET_OPTIONS.some((option) => option.value === preset)) {
      this.filters.preset = preset;
    }
  }

  protected loadFlows(append = false): void {
    if (!this.canList()) {
      this.errorMessage.set('Belge akışlarını görüntüleme yetkiniz bulunmuyor.');
      return;
    }

    if (!this.validateFilters()) {
      return;
    }

    const requestId = ++this.activeListRequestId;

    if (append) {
      this.isLoadingMore.set(true);
    } else {
      this.isLoading.set(true);
    }
    this.errorMessage.set(null);
    this.detailErrorMessage.set(null);

    this.operasyonIslemleriService
      .getDocumentFlows(this.buildRequest(append ? this.rows().length : 0))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.activeListRequestId) {
            this.isLoading.set(false);
            this.isLoadingMore.set(false);
          }
        })
      )
      .subscribe({
        next: (response: DocumentFlowListResponse) => {
          if (requestId !== this.activeListRequestId) {
            return;
          }

          const items = response?.items ?? [];
          const visibleRows = append ? this.mergeRows(this.rows(), items) : items;
          this.listResponse.set(response);
          this.rows.set(visibleRows);
          this.lastLoadedAt.set(new Date().toISOString());

          const selectedId = this.selectedId();
          if (
            selectedId &&
            !visibleRows.some((row: DocumentFlowListItemDto) => row.id === selectedId)
          ) {
            this.selectedId.set(null);
            this.selectedDetail.set(null);
          }
        },
        error: (error: unknown) => {
          if (requestId !== this.activeListRequestId) {
            return;
          }

          if (!append) {
            this.rows.set([]);
            this.listResponse.set(null);
          }
          this.errorMessage.set(
            getErrorMessage(error, 'Belge akış kayıtları yüklenemedi.')
          );
        }
      });
  }

  protected loadMoreFlows(): void {
    if (!this.hasMore() || this.isLoading() || this.isLoadingMore()) {
      return;
    }

    this.loadFlows(true);
  }

  protected openDetail(row: DocumentFlowListItemDto): void {
    if (!this.canDetail()) {
      this.detailErrorMessage.set('Belge akış detayını görüntüleme yetkiniz bulunmuyor.');
      return;
    }

    const requestId = ++this.activeDetailRequestId;

    this.selectedId.set(row.id);
    this.selectedDetail.set(null);
    this.detailErrorMessage.set(null);
    this.detailLoading.set(true);

    this.operasyonIslemleriService
      .getDocumentFlowDetail(row.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.activeDetailRequestId) {
            this.detailLoading.set(false);
          }
        })
      )
      .subscribe({
        next: (detail: DocumentFlowDetailDto) => {
          if (requestId !== this.activeDetailRequestId) {
            return;
          }

          this.selectedDetail.set({
            ...detail,
            events: [...(detail.events ?? [])].sort((left, right) =>
              (left.occurredAtUtc || '').localeCompare(right.occurredAtUtc || '')
            )
          });
        },
        error: (error: unknown) => {
          if (requestId !== this.activeDetailRequestId) {
            return;
          }

          this.detailErrorMessage.set(
            getErrorMessage(error, 'Belge akış detayı yüklenemedi.')
          );
        }
      });
  }

  protected closeDetail(): void {
    this.activeDetailRequestId++;
    this.selectedId.set(null);
    this.selectedDetail.set(null);
    this.detailErrorMessage.set(null);
    this.detailLoading.set(false);
  }

  protected clearFilters(): void {
    this.filters.warehouseNo = '';
    this.selectedWarehouseNoSignal.set('');
    this.warehouseSearchText.set('');
    this.warehouseDropdownOpen.set(false);
    this.filters.direction = '';
    this.filters.preset = 'all';
    this.filters.category = '';
    this.selectedCategorySignal.set('');
    this.filters.startDate = this.getToday();
    this.filters.endDate = this.getToday();
    this.filters.documentType = '';
    this.filters.currentStep = '';
    this.filters.status = '';
    this.filters.search = '';
    this.loadFlows();
  }

  protected buildRequestPreview(): string {
    const request = this.buildRequest();
    const query = new URLSearchParams();

    for (const [key, value] of Object.entries(request)) {
      if (value !== null && value !== undefined && value !== '') {
        query.set(key, String(value));
      }
    }

    const queryText = query.toString();
    return `/api/operasyon-islemleri/belge-akis-takibi${queryText ? `?${queryText}` : ''}`;
  }

  protected flowScopeLabel(): string {
    const selectedWarehouseNo = this.toOptionalPositiveInteger(this.selectedWarehouseNoSignal());
    const baseLabel = this.isAdminUser()
      ? selectedWarehouseNo !== null
        ? this.formatWarehouseLabel(selectedWarehouseNo)
        : 'Tüm Depolar'
      : this.currentWarehouseLabel();

    if (this.hasSelectedWarehouse()) {
      if (this.filters.direction === 'Incoming') {
        return `${baseLabel} (Gelen / Hedef)`;
      }

      if (this.filters.direction === 'Outgoing') {
        return `${baseLabel} (Çıkan / Kaynak)`;
      }
    }

    return baseLabel;
  }

  protected resolveDocumentTypeLabel(value: string | null | undefined): string {
    return resolveDocumentTypeLabel(value);
  }

  protected resolveStepLabel(value: string | null | undefined): string {
    return resolveStepLabel(value);
  }

  protected resolveStatusLabel(value: string | null | undefined): string {
    return resolveStatusLabel(value);
  }

  protected statusTone(value: string | null | undefined): string {
    return value === 'Succeeded' ? 'is-success' : value === 'Failed' ? 'is-danger' : 'is-neutral';
  }

  protected formatDate(value: string | null | undefined): string {
    if (!value?.trim()) {
      return '-';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat('tr-TR', {
      dateStyle: 'short',
      timeStyle: 'medium'
    }).format(date);
  }

  protected formatUser(userName: string | null | undefined, userId?: string | null | undefined): string {
    return userName?.trim() || userId?.trim() || 'Sistem';
  }

  protected currentWarehouseLabel(): string {
    return formatCurrentWarehouseLabel(this.authService.currentUser());
  }

  protected copyText(value: string | null | undefined): void {
    const text = value?.trim();

    if (!text || !navigator.clipboard) {
      return;
    }

    void navigator.clipboard.writeText(text);
  }

  protected readonly trackByMetric = (_index: number, metric: DocumentFlowMetric): string =>
    metric.label;

  protected readonly trackByPresetChip = (_index: number, chip: PresetChip): string =>
    chip.value;

  protected readonly trackByOption = (
    _index: number,
    option: DocumentFlowFilterOption
  ): string => option.value || option.label;

  protected readonly trackByWarehouse = (
    _index: number,
    warehouse: DocumentFlowWarehouseOptionDto
  ): number => warehouse.warehouseNo;

  protected readonly trackByEvent = (_index: number, event: DocumentFlowEventDto): string =>
    event.id;

  private validateFilters(): boolean {
    if (this.filters.startDate && this.filters.endDate && this.filters.startDate > this.filters.endDate) {
      this.rows.set([]);
      this.errorMessage.set('Başlangıç tarihi bitiş tarihinden büyük olamaz.');
      return false;
    }

    const warehouseText = asTrimmedText(this.filters.warehouseNo);
    if (this.isAdminUser() && warehouseText) {
      const warehouseNo = Number(warehouseText);

      if (!Number.isInteger(warehouseNo) || warehouseNo <= 0) {
        this.rows.set([]);
        this.errorMessage.set('Depo filtresi için geçerli bir depo no seçin.');
        return false;
      }
    }

    return true;
  }

  private buildRequest(skip = 0): DocumentFlowListHttpRequest {
    const warehouseNo = this.isAdminUser()
      ? this.toOptionalPositiveInteger(this.filters.warehouseNo)
      : null;

    return {
      warehouseNo,
      direction: this.hasSelectedWarehouse() ? this.filters.direction || null : null,
      preset: this.filters.preset && this.filters.preset !== 'all' ? this.filters.preset : null,
      category: this.filters.category || null,
      startDate: this.filters.startDate || null,
      endDate: this.filters.endDate || null,
      documentType: this.filters.documentType || null,
      currentStep: this.filters.currentStep || null,
      status: this.filters.status || null,
      search: asTrimmedText(this.filters.search) || null,
      skip,
      take: DOCUMENT_FLOW_PAGE_SIZE
    };
  }

  private mergeRows(
    currentRows: readonly DocumentFlowListItemDto[],
    nextRows: readonly DocumentFlowListItemDto[]
  ): readonly DocumentFlowListItemDto[] {
    const rowsById = new Map(currentRows.map((row) => [row.id, row]));

    for (const row of nextRows) {
      rowsById.set(row.id, row);
    }

    return [...rowsById.values()];
  }

  private toOptionalPositiveInteger(value: unknown): number | null {
    const text = asTrimmedText(value);
    if (!text) {
      return null;
    }

    const parsedValue = Number(text);
    return Number.isInteger(parsedValue) && parsedValue > 0 ? parsedValue : null;
  }

  private hasFlowPermission(action: 'list' | 'detail'): boolean {
    const actionKey = normalize(action);
    const permissionKeys = [
      ...(this.authService.currentUser()?.permissions ?? []),
      ...this.authService.getTaskPermissionCodes(TASK_ID),
      ...this.authService.getTaskPermissionKeys(TASK_ID)
    ].map((permission) => normalize(permission));

    return permissionKeys.some(
      (permission) =>
        permission === actionKey ||
        permission === normalize(`${PERMISSION_PREFIX}.${action}`) ||
        permission.endsWith(`.${actionKey}`)
    );
  }

  private getToday(): string {
    const now = new Date();
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
    return localDate.toISOString().slice(0, 10);
  }
}
