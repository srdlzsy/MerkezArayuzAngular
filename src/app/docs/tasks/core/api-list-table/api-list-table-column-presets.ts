import type {
  IFurpaCompanyOrderListItemApiDto,
  IFurpaCompanyMovementListItemApiDto,
  IFurpaGoodsAcceptanceDifferenceApiDto,
  IFurpaInventoryCountListItemApiDto,
  IFurpaStockReceiptListItemApiDto,
  IFurpaVirmanListItemApiDto,
  IFurpaWarehouseOrderListItemApiDto,
  IFurpaWarehouseShippingListItemApiDto,
} from '@interfaces';

import type { ApiListTableColumn } from './api-list-table.types';

type WarehouseCounterpartySide = 'source' | 'target';

const NUMBER_FORMATTER = new Intl.NumberFormat('tr-TR', {
  maximumFractionDigits: 2
});

const MONEY_FORMATTER = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  maximumFractionDigits: 2
});

const toText = (value: unknown): string => {
  if (value === null || value === undefined) {
    return '';
  }

  return `${value}`.trim();
};

const joinText = (parts: readonly unknown[], separator = ' / '): string => {
  const value = parts.map(toText).filter(Boolean).join(separator);

  return value || '-';
};

const formatQuantity = (value: number | null | undefined): string => {
  const numericValue = Number(value);

  return Number.isFinite(numericValue) ? NUMBER_FORMATTER.format(numericValue) : '-';
};

const formatDisplayLineNumber = (value: number | null | undefined): string => {
  const numericValue = Number(value);

  return Number.isFinite(numericValue) ? NUMBER_FORMATTER.format(numericValue + 1) : '-';
};

const formatAmount = (value: number | null | undefined): string => {
  const numericValue = Number(value);

  return Number.isFinite(numericValue) ? MONEY_FORMATTER.format(numericValue) : '-';
};

const formatDocumentKey = (documentSerie: string, documentOrderNo: number): string =>
  joinText([documentSerie, documentOrderNo], '-');

const formatExternalDocumentNumber = (
  documentSerie: string,
  documentOrderNo: number,
  documentNo?: string | null
): string => {
  const reference = formatDocumentKey(documentSerie, documentOrderNo);
  const externalDocumentNo = toText(documentNo);

  return externalDocumentNo && externalDocumentNo !== reference ? externalDocumentNo : '-';
};

export const sortDocumentsWithEmptyNumberFirst = <T extends { documentNo?: string | null }>(
  rows: readonly T[],
  isConverted: (row: T) => boolean = (row) => !!row.documentNo?.trim()
): T[] =>
  rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) => {
      const leftConverted = isConverted(left.row);
      const rightConverted = isConverted(right.row);

      return Number(leftConverted) - Number(rightConverted) || left.index - right.index;
    })
    .map(({ row }) => row);

const formatWarehouse = (warehouseNo: number, warehouseName: string): string => {
  const warehouseNoText = Number.isFinite(warehouseNo) && warehouseNo > 0 ? warehouseNo : '';

  return joinText([warehouseNoText, warehouseName], ' - ');
};

const formatWarehouseFlow = (
  sourceWarehouseNo: number,
  sourceWarehouse: string,
  targetWarehouseNo: number,
  targetWarehouse: string
): string => {
  const source = formatWarehouse(sourceWarehouseNo, sourceWarehouse);
  const target = formatWarehouse(targetWarehouseNo, targetWarehouse);

  if (source !== '-' && target !== '-') {
    return `${source} -> ${target}`;
  }

  return source !== '-' ? source : target;
};

const formatCompanyOrderCustomer = (row: IFurpaCompanyOrderListItemApiDto): string => {
  const customerName = row.customerDisplayName || joinText([row.customerName, row.customerTitle], ' ');

  return joinText([row.customerCode, customerName]);
};

const formatCompanyOrderQuantity = (row: IFurpaCompanyOrderListItemApiDto): string =>
  joinText([
    formatQuantity(row.lineCount),
    formatQuantity(row.totalQuantity),
    formatQuantity(row.totalRemainingQuantity)
  ]);

const formatCompanyOrderStatus = (row: IFurpaCompanyOrderListItemApiDto): string => {
  if (row.isClosed) {
    return 'Kapali';
  }

  if (row.totalRemainingQuantity <= 0) {
    return 'Tamamlandi';
  }

  if (row.totalDeliveredQuantity > 0) {
    return 'Kismi';
  }

  return row.canBeCalled ? 'Cagrilabilir' : 'Acik';
};

const formatWarehouseOrderFlow = (row: IFurpaWarehouseOrderListItemApiDto): string => {
  const flow = formatWarehouseFlow(
    row.outWarehouseNo,
    row.outWarehouseName,
    row.inWarehouseNo,
    row.inWarehouseName
  );

  return flow !== '-' ? flow : formatWarehouse(row.relatedWarehouseNo, row.relatedWarehouseName);
};

const formatWarehouseOrderQuantity = (row: IFurpaWarehouseOrderListItemApiDto): string =>
  joinText([formatQuantity(row.lineCount), formatQuantity(row.totalQuantity)]);

const formatCompanyMovementCustomer = (row: IFurpaCompanyMovementListItemApiDto): string => {
  const customerName = row.customerDisplayName || joinText([row.customerName, row.customerTitle], ' ');

  return joinText([row.customerCode, customerName]);
};

const formatCompanyMovementWarehouse = (row: IFurpaCompanyMovementListItemApiDto): string => {
  const flow = formatWarehouseFlow(
    row.outputWarehouseNo,
    row.outputWarehouseName,
    row.inputWarehouseNo,
    row.inputWarehouseName
  );

  return flow !== '-' ? flow : formatWarehouse(row.warehouseNo, row.warehouseName);
};

const formatCompanyMovementQuantity = (row: IFurpaCompanyMovementListItemApiDto): string =>
  joinText([formatQuantity(row.lineCount), formatQuantity(row.totalQuantity)]);

const formatCompanyMovementStatus = (row: IFurpaCompanyMovementListItemApiDto): string =>
  row.documentNo?.trim() ? 'Gonderildi' : 'Taslak';

const formatWarehouseMovementMeta = (row: IFurpaWarehouseShippingListItemApiDto): string =>
  joinText([row.plaque, row.driverNameSurname]);

const formatWarehouseMovementQuantity = (row: IFurpaWarehouseShippingListItemApiDto): string =>
  joinText([formatQuantity(row.lineCount), formatQuantity(row.totalQuantity)]);

const formatWarehouseMovementStatus = (row: IFurpaWarehouseShippingListItemApiDto): string => {
  if (row.shippingState === 1) {
    return 'Tamamlandi';
  }

  return row.documentNo?.trim() || row.descriptionEttn?.trim() ? 'Irsaliye Kesildi' : 'Bekliyor';
};

const formatDifferenceWarehouses = (row: IFurpaGoodsAcceptanceDifferenceApiDto): string =>
  formatWarehouseFlow(
    row.sourceWarehouseNo,
    row.sourceWarehouse,
    row.targetWarehouseNo,
    row.targetWarehouse
  );

const formatDifferenceProduct = (row: IFurpaGoodsAcceptanceDifferenceApiDto): string =>
  joinText([row.productCode, row.productName, row.unitName]);

const formatDifferenceQuantity = (row: IFurpaGoodsAcceptanceDifferenceApiDto): string =>
  joinText([
    formatQuantity(row.quantity),
    formatQuantity(row.receivedQuantity),
    formatQuantity(row.differenceQuantity)
  ]);

export const FIRMA_SIPARISI_LIST_COLUMNS = [
  { key: 'documentDate', label: 'Belge Tarihi', type: 'date-only', mobilePriority: 'primary', tableWidth: '88px', printWidth: '9%' },
  {
    key: 'documentReference',
    label: 'Evrak',
    mobilePriority: 'primary',
    tableWidth: '94px',
    printWidth: '9%',
    resolveValue: (row: IFurpaCompanyOrderListItemApiDto) =>
      formatDocumentKey(row.documentSerie, row.documentOrderNo)
  },
  {
    key: 'documentNumber',
    label: 'Belge No',
    tableWidth: '156px',
    printWidth: '13%',
    resolveValue: (row: IFurpaCompanyOrderListItemApiDto) =>
      formatExternalDocumentNumber(row.documentSerie, row.documentOrderNo, row.documentNumber)
  },
  {
    key: 'customerSummary',
    label: 'Musteri',
    mobilePriority: 'primary',
    allowWrap: true,
    printWidth: '37%',
    resolveValue: formatCompanyOrderCustomer
  },
  { key: 'deliveryDate', label: 'Teslim Tarihi', type: 'date-only', tableWidth: '88px', printWidth: '9%' },
  {
    key: 'quantitySummary',
    label: 'Satir / Toplam / Kalan',
    tableWidth: '152px',
    printWidth: '15%',
    resolveValue: formatCompanyOrderQuantity
  },
  {
    key: 'orderStatus',
    label: 'Durum',
    type: 'status',
    tableWidth: '108px',
    printWidth: '8%',
    resolveValue: formatCompanyOrderStatus
  }
] as const satisfies readonly ApiListTableColumn<IFurpaCompanyOrderListItemApiDto>[];

export const DEPOLAR_ARASI_SIPARIS_LIST_COLUMNS = [
  { key: 'documentDate', label: 'Belge Tarihi', type: 'date-only', mobilePriority: 'primary', tableWidth: '88px', printWidth: '10%' },
  {
    key: 'documentReference',
    label: 'Evrak',
    tableWidth: '94px',
    printWidth: '10%',
    mobilePriority: 'primary',
    resolveValue: (row: IFurpaWarehouseOrderListItemApiDto) =>
      formatDocumentKey(row.documentSerie, row.documentOrderNo)
  },
  {
    key: 'documentNumber',
    label: 'Belge No',
    tableWidth: '156px',
    printWidth: '15%',
    resolveValue: (row: IFurpaWarehouseOrderListItemApiDto) =>
      formatExternalDocumentNumber(row.documentSerie, row.documentOrderNo, row.documentNumber)
  },
  {
    key: 'warehouseFlow',
    label: 'Kaynak -> Hedef Depo',
    allowWrap: true,
    printWidth: '41%',
    mobilePriority: 'primary',
    resolveValue: formatWarehouseOrderFlow
  },
  { key: 'deliveryDate', label: 'Teslim Tarihi', type: 'date-only', tableWidth: '88px', printWidth: '10%' },
  {
    key: 'quantitySummary',
    label: 'Satir / Miktar',
    tableWidth: '132px',
    printWidth: '14%',
    resolveValue: formatWarehouseOrderQuantity
  }
] as const satisfies readonly ApiListTableColumn<IFurpaWarehouseOrderListItemApiDto>[];

export const FIRMA_STOK_HAREKETI_LIST_COLUMNS = [
  { key: 'documentDate', label: 'Belge Tarihi', type: 'date-only', mobilePriority: 'primary', tableWidth: '88px', printWidth: '8.5%' },
  {
    key: 'documentReference',
    label: 'Evrak',
    tableWidth: '94px',
    printWidth: '9.5%',
    mobilePriority: 'primary',
    resolveValue: (row: IFurpaCompanyMovementListItemApiDto) =>
      formatDocumentKey(row.documentSerie, row.documentOrderNo)
  },
  {
    key: 'documentNo',
    label: 'Belge No',
    tableWidth: '156px',
    printWidth: '11%',
    resolveValue: (row: IFurpaCompanyMovementListItemApiDto) =>
      formatExternalDocumentNumber(row.documentSerie, row.documentOrderNo, row.documentNo)
  },
  {
    key: 'customerSummary',
    label: 'Cari',
    mobilePriority: 'primary',
    allowWrap: true,
    printWidth: '29.5%',
    resolveValue: formatCompanyMovementCustomer
  },
  {
    key: 'warehouseSummary',
    label: 'Depo',
    allowWrap: true,
    printWidth: '14.5%',
    resolveValue: formatCompanyMovementWarehouse
  },
  {
    key: 'quantitySummary',
    label: 'Satir / Miktar',
    tableWidth: '132px',
    printWidth: '10.5%',
    resolveValue: formatCompanyMovementQuantity
  },
  {
    key: 'totalAmount',
    label: 'Tutar',
    tableWidth: '118px',
    tableAlign: 'right',
    printWidth: '10%',
    printAlign: 'right',
    resolveValue: (row: IFurpaCompanyMovementListItemApiDto) => formatAmount(row.totalAmount)
  },
  {
    key: 'status',
    label: 'Durum',
    type: 'status',
    emptyValue: 'Bilinmiyor',
    tableWidth: '108px',
    printWidth: '6.5%',
    resolveValue: formatCompanyMovementStatus
  }
] as const satisfies readonly ApiListTableColumn<IFurpaCompanyMovementListItemApiDto>[];

export const SUBE_ICI_STOK_HAREKETI_LIST_COLUMNS = [
  { key: 'documentSerie', label: 'Seri', tableWidth: '92px', printWidth: '12%' },
  { key: 'documentOrderNo', label: 'Sira', tableWidth: '92px', printWidth: '12%' },
  {
    key: 'creatorDisplayName',
    label: 'Ekleyen',
    allowWrap: true,
    printWidth: '44%',
    resolveValue: (row: IFurpaStockReceiptListItemApiDto) => row.creator || row.acceptor
  },
  {
    key: 'movementDate',
    label: 'Tarih',
    type: 'date-only',
    tableWidth: '104px',
    printWidth: '15%',
    resolveValue: (row: IFurpaStockReceiptListItemApiDto) => row.documentDate || row.movementDate
  },
  {
    key: 'totalAmount',
    label: 'Tutar',
    tableWidth: '120px',
    tableAlign: 'right',
    printWidth: '17%',
    printAlign: 'right',
    resolveValue: (row: IFurpaStockReceiptListItemApiDto) => formatAmount(row.totalAmount)
  }
] as const satisfies readonly ApiListTableColumn<IFurpaStockReceiptListItemApiDto>[];

export const VIRMAN_STOK_HAREKETI_LIST_COLUMNS = [
  { key: 'documentSerie', label: 'Seri', tableWidth: '92px', printWidth: '16%' },
  { key: 'documentOrderNo', label: 'Sira', tableWidth: '92px', printWidth: '16%' },
  {
    key: 'movementDate',
    label: 'Tarih',
    type: 'date-only',
    tableWidth: '104px',
    printWidth: '20%',
    resolveValue: (row: IFurpaVirmanListItemApiDto) => row.documentDate || row.movementDate
  },
  {
    key: 'lineFlow',
    label: 'C/G Kalem',
    tableWidth: '112px',
    printWidth: '24%',
    resolveValue: (row: IFurpaVirmanListItemApiDto) =>
      `${row.outgoingLineCount ?? 0} / ${row.incomingLineCount ?? 0}`
  },
  {
    key: 'quantityFlow',
    label: 'C/G Miktar',
    tableWidth: '122px',
    printWidth: '24%',
    resolveValue: (row: IFurpaVirmanListItemApiDto) =>
      `${row.outgoingQuantity ?? 0} / ${row.incomingQuantity ?? 0}`
  }
] as const satisfies readonly ApiListTableColumn<IFurpaVirmanListItemApiDto>[];

export const SAYIM_SONUCLARI_LIST_COLUMNS = [
  { key: 'documentNo', label: 'Evrak No', tableWidth: '180px', printWidth: '28%' },
  {
    key: 'counterName',
    label: 'Sayan',
    allowWrap: true,
    printWidth: '54%',
    resolveValue: (row: IFurpaInventoryCountListItemApiDto) => row.name || row.warehouseName
  },
  { key: 'documentDate', label: 'Tarih', type: 'date-only', tableWidth: '104px', printWidth: '18%' }
] as const satisfies readonly ApiListTableColumn<IFurpaInventoryCountListItemApiDto>[];

export const buildWarehouseMovementListColumns = (
  _counterpartySide: WarehouseCounterpartySide
): readonly ApiListTableColumn<IFurpaWarehouseShippingListItemApiDto>[] =>
  [
    {
      key: 'movementDate',
      label: 'Tarih',
      mobilePriority: 'primary',
      type: 'date-only',
      tableWidth: '88px',
      printWidth: '8%',
      resolveValue: (row: IFurpaWarehouseShippingListItemApiDto) => row.documentDate || row.movementDate
    },
    {
      key: 'documentReference',
      label: 'Evrak',
      tableWidth: '94px',
      printWidth: '8.5%',
      mobilePriority: 'primary',
      resolveValue: (row: IFurpaWarehouseShippingListItemApiDto) =>
        formatDocumentKey(row.documentSerie, row.documentOrderNo)
    },
    {
      key: 'documentNo',
      label: 'Belge No',
      tableWidth: '156px',
      printWidth: '11.5%',
      resolveValue: (row: IFurpaWarehouseShippingListItemApiDto) =>
        formatExternalDocumentNumber(row.documentSerie, row.documentOrderNo, row.documentNo)
    },
    {
      key: 'returnType',
      label: 'Tip',
      mobilePriority: 'secondary',
      type: 'status',
      tableWidth: '92px',
      printWidth: '8.5%',
      resolveValue: (row: IFurpaWarehouseShippingListItemApiDto) =>
        row.isReturn ? 'Depo Iadesi' : 'Depo Sevki'
    },
    {
      key: 'warehouseFlow',
      label: 'Kaynak -> Hedef Depo',
      allowWrap: true,
      printWidth: '28.5%',
      mobilePriority: 'primary',
      resolveValue: (row: IFurpaWarehouseShippingListItemApiDto) =>
        formatWarehouseFlow(
          row.sourceWarehouseNo,
          row.sourceWarehouse,
          row.targetWarehouseNo,
          row.targetWarehouse
        )
    },
    {
      key: 'shippingMeta',
      label: 'Tasima',
      tableWidth: '185px',
      allowWrap: true,
      printWidth: '14.5%',
      resolveValue: formatWarehouseMovementMeta
    },
    {
      key: 'quantitySummary',
      label: 'Satir / Miktar',
      tableWidth: '132px',
      printWidth: '11%',
      resolveValue: formatWarehouseMovementQuantity
    },
    {
      key: 'status',
      label: 'Durum',
      type: 'status',
      emptyValue: 'Bilinmiyor',
      tableWidth: '112px',
      printWidth: '9.5%',
      resolveValue: formatWarehouseMovementStatus
    }
  ] as const satisfies readonly ApiListTableColumn<IFurpaWarehouseShippingListItemApiDto>[];

export const MAL_KABUL_FARKLARI_LIST_COLUMNS = [
  {
    key: 'movementDate',
    label: 'Tarih',
    mobilePriority: 'primary',
    type: 'date-only',
    tableWidth: '88px',
    printWidth: '7.5%',
    resolveValue: (row: IFurpaGoodsAcceptanceDifferenceApiDto) =>
      row.documentDate || row.movementDate
  },
  {
    key: 'documentReference',
    label: 'Evrak',
    tableWidth: '94px',
    printWidth: '7.5%',
    resolveValue: (row: IFurpaGoodsAcceptanceDifferenceApiDto) =>
      formatDocumentKey(row.documentSerie, row.documentOrderNo)
  },
  {
    key: 'documentNo',
    label: 'Belge No',
    tableWidth: '156px',
    printWidth: '10.5%',
    resolveValue: (row: IFurpaGoodsAcceptanceDifferenceApiDto) =>
      formatExternalDocumentNumber(row.documentSerie, row.documentOrderNo, row.documentNo)
  },
  {
    key: 'lineNo',
    label: 'Satir',
    tableWidth: '58px',
    printWidth: '4.5%',
    printAlign: 'right',
    resolveValue: (row: IFurpaGoodsAcceptanceDifferenceApiDto) =>
      formatDisplayLineNumber(row.lineNo)
  },
  {
    key: 'returnType',
    label: 'Tip',
    mobilePriority: 'secondary',
    type: 'status',
    tableWidth: '92px',
    printWidth: '7.5%',
    resolveValue: (row: IFurpaGoodsAcceptanceDifferenceApiDto) =>
      row.isReturn ? 'Depo Iadesi' : 'Depo Sevki'
  },
  {
    key: 'warehouseFlow',
    label: 'Kaynak -> Hedef Depo',
    allowWrap: true,
    printWidth: '20%',
    resolveValue: formatDifferenceWarehouses
  },
  {
    key: 'productSummary',
    label: 'Urun',
    mobilePriority: 'primary',
    allowWrap: true,
    printWidth: '23%',
    resolveValue: formatDifferenceProduct
  },
  {
    key: 'quantitySummary',
    label: 'Sevk / Kabul / Fark',
    tableWidth: '144px',
    printWidth: '13.5%',
    resolveValue: formatDifferenceQuantity
  },
  {
    key: 'differenceType',
    label: 'Fark',
    type: 'status',
    tableWidth: '84px',
    printWidth: '6%',
    resolveValue: (row: IFurpaGoodsAcceptanceDifferenceApiDto) => {
      if (row.differenceType === 'missing') {
        return 'Eksik';
      }

      if (row.differenceType === 'excess') {
        return 'Fazla';
      }

      return row.differenceType || 'Bilinmiyor';
    }
  }
] as const satisfies readonly ApiListTableColumn<IFurpaGoodsAcceptanceDifferenceApiDto>[];
