import type {
  DonemAnaliziDto,
  EBelgeButunlukDto,
  KdvMatrahMutabakatDto,
  MuhasebeGunlukKokpitRowDto,
  PosMikroMutabakatItemDto,
  StokLojistikEtkisiDto,
  TahsilatBankaMutabakatDto,
  YevmiyeFisDetayDto,
  YevmiyeSaglikDto,
  ZRaporYevmiyeMutabakatItemDto
} from '@interfaces';

import {
  exportRowsToExcel,
  type ExcelExportSheet
} from '../../../core/excel-export/excel-export.utils';

export async function exportOverviewExcel(
  date: string,
  rows: readonly MuhasebeGunlukKokpitRowDto[]
): Promise<void> {
  await exportRowsToExcel({
    fileName: `muhasebe-gunluk-kokpit-${date}`,
    sheetName: 'Gunluk Kokpit',
    rows,
    columns: [
      { label: 'Depo No', value: 'warehouseNo', type: 'number' },
      { label: 'Şube', value: 'warehouseName', type: 'text' },
      { label: 'Genel Durum', value: 'overallStatus', type: 'text' },
      { label: 'Pavo Durum', value: (r) => r.pavo.status, type: 'text' },
      { label: 'Pavo Kaynak Fiş', value: (r) => r.pavo.sourceReceiptCount, type: 'number' },
      { label: 'Pavo Kaynak Tutar', value: (r) => r.pavo.sourceAmount, type: 'currency' },
      { label: 'Pavo Mikro Cari', value: (r) => r.pavo.mikroCurrentAmount, type: 'currency' },
      { label: 'Eksik Cari', value: (r) => r.pavo.missingCurrentDocumentCount, type: 'number' },
      { label: 'Eksik Stok', value: (r) => r.pavo.missingStockDocumentCount, type: 'number' },
      { label: 'Eski POS Tutar', value: (r) => r.legacyPos.sourceAmount, type: 'currency' },
      { label: 'Eski POS Fark', value: (r) => r.legacyPos.differenceAmount, type: 'currency' },
      { label: 'Z Rapor Adet', value: (r) => r.zReport.reportCount, type: 'number' },
      { label: 'Yevmiye Adet', value: (r) => r.zReport.journalCount, type: 'number' },
      { label: 'Z Rapor Tutar', value: (r) => r.zReport.reportAmount, type: 'currency' },
      { label: 'Bulgular', value: (r) => (r.issues ?? []).join(' | '), type: 'text' }
    ]
  });
}

export async function exportPeriodAnalysisExcel(report: DonemAnaliziDto): Promise<void> {
  const sheets: ExcelExportSheet<object>[] = [
    {
      sheetName: 'Sube Saglik Skoru',
      rows: report.warehouseScores,
      columns: [
        { label: 'Depo No', value: 'warehouseNo', type: 'number' },
        { label: 'Şube', value: 'warehouseName', type: 'text' },
        { label: 'Sağlık Skoru', value: 'healthScore', type: 'number' },
        { label: 'Durum', value: 'status', type: 'text' },
        { label: 'Satış Tutarı', value: 'totalSalesAmount', type: 'currency' },
        { label: 'Z Rapor Tutarı', value: 'totalZReportAmount', type: 'currency' },
        { label: 'Tamam Gün', value: 'completedDays', type: 'number' },
        { label: 'Uyarı Gün', value: 'warningDays', type: 'number' },
        { label: 'Kritik Gün', value: 'criticalDays', type: 'number' },
        { label: 'Yevmiyesiz Gün', value: 'missingJournalDays', type: 'number' },
        { label: 'Öne Çıkan Bulgu', value: 'topIssue', type: 'text' }
      ]
    },
    {
      sheetName: 'Gunluk Trend',
      rows: report.dailyTrend,
      columns: [
        { label: 'Tarih', value: 'date', type: 'date' },
        { label: 'Mikro Satış', value: 'salesAmount', type: 'currency' },
        { label: 'Z Rapor Tutarı', value: 'zReportAmount', type: 'currency' },
        { label: 'Yevmiye Borç', value: 'journalDebitAmount', type: 'currency' },
        { label: 'Z Adet', value: 'zReportCount', type: 'number' },
        { label: 'Yevmiye Adet', value: 'journalCount', type: 'number' },
        { label: 'Tamam Şube', value: 'completedWarehouseCount', type: 'number' },
        { label: 'Uyarı Şube', value: 'warningWarehouseCount', type: 'number' },
        { label: 'Kritik Şube', value: 'criticalWarehouseCount', type: 'number' }
      ]
    },
    {
      sheetName: 'Kapanis Kontrol',
      rows: report.closeChecklist,
      columns: [
        { label: 'Kontrol', value: 'title', type: 'text' },
        { label: 'Kategori', value: 'category', type: 'text' },
        { label: 'Durum', value: 'status', type: 'text' },
        { label: 'Başarılı', value: 'passedCount', type: 'number' },
        { label: 'Sorunlu', value: 'issueCount', type: 'number' },
        { label: 'Tutar Etkisi', value: 'impactAmount', type: 'currency' },
        { label: 'Özet', value: 'summary', type: 'text' }
      ]
    }
  ];

  await exportRowsToExcel({
    fileName: `muhasebe-donem-analizi-${report.startDate.slice(0, 10)}_${report.endDate.slice(0, 10)}`,
    sheets
  });
}

export async function exportPavoExcel(
  date: string,
  rows: readonly PosMikroMutabakatItemDto[]
): Promise<void> {
  await exportRowsToExcel({
    fileName: `muhasebe-pavo-mikro-${date}`,
    sheetName: 'Satış Aktarımı',
    rows,
    columns: [
      { label: 'Depo No', value: 'warehouseNo', type: 'number' },
      { label: 'Şube', value: 'warehouseName', type: 'text' },
      { label: 'Kasa', value: 'cashRegisterNo', type: 'text' },
      { label: 'Fiş No', value: 'receiptNumber', type: 'text' },
      { label: 'Kaynak Türü', value: 'sourceKind', type: 'text' },
      { label: 'Kaynak UUID', value: 'sourceUuid', type: 'text' },
      { label: 'Asıl Satış UUID', value: 'originalSaleUuid', type: 'text' },
      { label: 'Belge No', value: 'invoiceNo', type: 'text' },
      { label: 'Beklenen Seri', value: 'expectedSeries', type: 'text' },
      { label: 'Gerçek Seri', value: 'actualSeries', type: 'text' },
      { label: 'Eşleşme Yöntemi', value: 'matchMethod', type: 'text' },
      { label: 'Kaynak Tutar', value: 'sourceAmount', type: 'currency' },
      { label: 'Mikro Cari', value: 'mikroCurrentAmount', type: 'currency' },
      { label: 'Cari Evrak', value: 'mikroCurrentDocumentCount', type: 'number' },
      { label: 'Kaynak Satır', value: 'sourceLineCount', type: 'number' },
      { label: 'Mikro Stok Satırı', value: 'mikroStockMovementCount', type: 'number' },
      { label: 'Kaynak ACK', value: 'sourceMarkedTransferred', type: 'boolean' },
      { label: 'Durum', value: 'status', type: 'text' },
      { label: 'Bulgu', value: (r) => (r.issues ?? []).join(' | '), type: 'text' }
    ]
  });
}

export async function exportZReportExcel(
  date: string,
  rows: readonly ZRaporYevmiyeMutabakatItemDto[]
): Promise<void> {
  await exportRowsToExcel({
    fileName: `muhasebe-z-rapor-yevmiye-${date}`,
    sheetName: 'Z Rapor Yevmiye',
    rows,
    columns: [
      { label: 'Depo No', value: 'warehouseNo', type: 'number' },
      { label: 'Şube', value: 'warehouseName', type: 'text' },
      { label: 'Kasa', value: 'cashRegisterNo', type: 'text' },
      { label: 'Z No', value: 'zNo', type: 'number' },
      { label: 'Belge No', value: 'billNo', type: 'number' },
      { label: 'Rapor Tutarı', value: 'reportAmount', type: 'currency' },
      { label: 'Gönderildi', value: 'isSent', type: 'boolean' },
      { label: 'Yevmiye Adet', value: 'journalDocumentCount', type: 'number' },
      { label: 'Borç', value: 'journalDebitTotal', type: 'currency' },
      { label: 'Alacak', value: 'journalCreditTotal', type: 'currency' },
      { label: 'Durum', value: 'status', type: 'text' },
      { label: 'Bulgu', value: (r) => (r.issues ?? []).join(' | '), type: 'text' }
    ]
  });
}

export async function exportCollectionBankExcel(report: TahsilatBankaMutabakatDto): Promise<void> {
  const sheets: ExcelExportSheet<object>[] = [
    {
      sheetName: 'Banka POS',
      rows: report.bankPosRows,
      columns: [
        { label: 'Banka', value: 'bankName', type: 'text' },
        { label: 'Hesap Kodu', value: 'accountCode', type: 'text' },
        { label: 'Valör (Gün)', value: 'valorDays', type: 'number' },
        { label: 'Z Rapor Banka', value: 'zReportAmount', type: 'currency' },
        { label: 'Kasa Özeti', value: 'cashSummaryAmount', type: 'currency' },
        { label: 'Fark', value: 'differenceAmount', type: 'currency' },
        { label: 'Tahmini Valör', value: 'expectedSettlementDate', type: 'date' },
        { label: 'Durum', value: 'status', type: 'text' },
        { label: 'Bulgu', value: 'issue', type: 'text' }
      ]
    },
    {
      sheetName: 'Nakit Kasa',
      rows: report.cashRows,
      columns: [
        { label: 'Depo No', value: 'warehouseNo', type: 'number' },
        { label: 'Şube', value: 'warehouseName', type: 'text' },
        { label: 'Z Nakit', value: 'zReportCashTotal', type: 'currency' },
        { label: 'Nakit Çıkış/Gider', value: 'cashSummaryOutflowTotal', type: 'currency' },
        { label: 'Beklenen Net', value: 'expectedNetCash', type: 'currency' },
        { label: '100 Borç', value: 'accounting100Debit', type: 'currency' },
        { label: '100 Alacak', value: 'accounting100Credit', type: 'currency' },
        { label: 'Fark', value: 'differenceAmount', type: 'currency' },
        { label: 'Durum', value: 'status', type: 'text' },
        { label: 'Bulgu', value: 'issue', type: 'text' }
      ]
    },
    {
      sheetName: 'Yemek ve Pazaryeri',
      rows: report.mealAndMarketplaceRows,
      columns: [
        { label: 'Havuz', value: 'poolType', type: 'text' },
        { label: 'Ödeme Adı', value: 'paymentName', type: 'text' },
        { label: 'Cari Kod', value: 'accountCode', type: 'text' },
        { label: 'Kayıt Adet', value: 'summaryRowCount', type: 'number' },
        { label: 'Kasa Özeti', value: 'summaryAmount', type: 'currency' },
        { label: 'Mikro Cari', value: 'mikroCurrentAmount', type: 'currency' },
        { label: 'Fark', value: 'differenceAmount', type: 'currency' },
        { label: 'Durum', value: 'status', type: 'text' },
        { label: 'Bulgu', value: 'issue', type: 'text' }
      ]
    }
  ];

  await exportRowsToExcel({
    fileName: `muhasebe-tahsilat-banka-${report.startDate.slice(0, 10)}_${report.endDate.slice(0, 10)}`,
    sheets
  });
}

export async function exportVatExcel(report: KdvMatrahMutabakatDto): Promise<void> {
  const sheets: ExcelExportSheet<object>[] = [
    {
      sheetName: 'KDV Oran Capraz',
      rows: report.rateComparisons,
      columns: [
        { label: 'KDV %', value: 'taxRate', type: 'number' },
        { label: 'Z Matrah', value: 'zReportNetAmount', type: 'currency' },
        { label: 'Z KDV', value: 'zReportTaxAmount', type: 'currency' },
        { label: 'Mikro Matrah', value: 'mikroStockNetAmount', type: 'currency' },
        { label: 'Mikro KDV', value: 'mikroStockTaxAmount', type: 'currency' },
        { label: '600 Matrah', value: 'journal600Amount', type: 'currency' },
        { label: '391 KDV', value: 'journal391Amount', type: 'currency' },
        { label: 'Beklenen 391', value: 'expectedJournal391Amount', type: 'currency' },
        { label: 'Matrah-391 Fark', value: 'matrahTo391Diff', type: 'currency' },
        { label: 'Durum', value: 'status', type: 'text' },
        { label: 'Bulgu', value: 'issue', type: 'text' }
      ]
    },
    {
      sheetName: '600 391 191 Alt Hesaplar',
      rows: report.subAccounts,
      columns: [
        { label: 'Hesap Kodu', value: 'accountCode', type: 'text' },
        { label: 'Grup', value: 'groupType', type: 'text' },
        { label: 'Satır', value: 'lineCount', type: 'number' },
        { label: 'Borç', value: 'debitTotal', type: 'currency' },
        { label: 'Alacak', value: 'creditTotal', type: 'currency' },
        { label: 'Net', value: 'netAmount', type: 'currency' },
        { label: 'Standart Dışı', value: 'isNonStandardCode', type: 'boolean' },
        { label: 'Not', value: 'note', type: 'text' }
      ]
    }
  ];

  await exportRowsToExcel({
    fileName: `muhasebe-kdv-matrah-${report.startDate.slice(0, 10)}_${report.endDate.slice(0, 10)}`,
    sheets
  });
}

export async function exportEDocumentExcel(report: EBelgeButunlukDto): Promise<void> {
  const sheets: ExcelExportSheet<object>[] = [
    {
      sheetName: 'Gelen E-Fatura',
      rows: report.inboxItems?.length ? report.inboxItems : report.inboxIssues,
      columns: [
        { label: 'Fatura No', value: 'invoiceId', type: 'text' },
        { label: 'UUID', value: 'uuid', type: 'text' },
        { label: 'Fatura Tarihi', value: 'invoiceDate', type: 'date' },
        { label: 'Cari Ünvan', value: 'customerTitle', type: 'text' },
        { label: 'VKN/TCKN', value: 'customerVkn', type: 'text' },
        { label: 'Mikro Evrak No', value: 'mikroDocumentNo', type: 'text' },
        { label: 'Mikro Tarihi', value: 'mikroDocumentDate', type: 'date' },
        { label: 'Eşleşme', value: 'matchCategory', type: 'text' },
        { label: 'Uyumsoft Tutar', value: 'uyumsoftTotal', type: 'currency' },
        { label: 'Mikro Tutar', value: 'mikroTotal', type: 'currency' },
        { label: 'Fark', value: 'differenceAmount', type: 'currency' },
        { label: 'Durum', value: 'status', type: 'text' },
        { label: 'Bulgu', value: 'issue', type: 'text' }
      ]
    },
    {
      sheetName: 'Giden E-Fatura',
      rows: report.outgoingIssues,
      columns: [
        { label: 'Tarih', value: 'invoiceDate', type: 'date' },
        { label: 'Seri', value: 'documentSerie', type: 'text' },
        { label: 'Sıra', value: 'documentOrderNo', type: 'number' },
        { label: 'Belge No', value: 'documentNo', type: 'text' },
        { label: 'Cari Kod', value: 'customerCode', type: 'text' },
        { label: 'Tutar', value: 'amount', type: 'currency' },
        { label: 'UUID', value: 'uuid', type: 'text' },
        { label: 'Bulgu', value: 'issue', type: 'text' }
      ]
    },
    {
      sheetName: 'E-Irsaliye',
      rows: report.eDespatchIssues,
      columns: [
        { label: 'Kaynak', value: 'source', type: 'text' },
        { label: 'Belge Anahtarı', value: 'documentKey', type: 'text' },
        { label: 'E-İrsaliye No', value: 'documentNo', type: 'text' },
        { label: 'UUID', value: 'uuid', type: 'text' },
        { label: 'Gönderim Durumu', value: 'submissionStatus', type: 'text' },
        { label: 'Deneme', value: 'attemptCount', type: 'number' },
        { label: 'Son Hata', value: 'lastError', type: 'text' }
      ]
    }
  ];

  await exportRowsToExcel({
    fileName: `muhasebe-ebelge-butunluk-${report.startDate.slice(0, 10)}_${report.endDate.slice(0, 10)}`,
    sheets
  });
}

export async function exportJournalHealthExcel(report: YevmiyeSaglikDto): Promise<void> {
  const sheets: ExcelExportSheet<object>[] = [
    {
      sheetName: 'Fis Anomalileri',
      rows: report.slipAnomalies,
      columns: [
        { label: 'Fiş Tarihi', value: 'slipDate', type: 'date' },
        { label: 'Fiş Sıra No', value: 'slipNo', type: 'number' },
        { label: 'Depo', value: 'warehouseNo', type: 'number' },
        { label: 'Referans', value: 'referenceNo', type: 'text' },
        { label: 'Anomali Tipi', value: 'anomalyType', type: 'text' },
        { label: 'Satır', value: 'lineCount', type: 'number' },
        { label: 'Borç', value: 'debitTotal', type: 'currency' },
        { label: 'Alacak', value: 'creditTotal', type: 'currency' },
        { label: 'Fark', value: 'difference', type: 'currency' },
        { label: 'Son Güncelleme', value: 'lastUpdatedAt', type: 'datetime' },
        { label: 'Bulgu', value: 'issue', type: 'text' }
      ]
    },
    {
      sheetName: 'Ters Bakiyeler',
      rows: report.reverseBalances,
      columns: [
        { label: 'Hesap Kodu', value: 'accountCode', type: 'text' },
        { label: 'Grup', value: 'accountGroup', type: 'text' },
        { label: 'Dönem Borç', value: 'periodDebit', type: 'currency' },
        { label: 'Dönem Alacak', value: 'periodCredit', type: 'currency' },
        { label: 'Net Bakiye', value: 'netBalance', type: 'currency' },
        { label: 'Durum', value: 'status', type: 'text' },
        { label: 'Bulgu', value: 'issue', type: 'text' }
      ]
    }
  ];

  await exportRowsToExcel({
    fileName: `muhasebe-yevmiye-saglik-${report.startDate.slice(0, 10)}_${report.endDate.slice(0, 10)}`,
    sheets
  });
}

export async function exportInventoryImpactExcel(report: StokLojistikEtkisiDto): Promise<void> {
  const sheets: ExcelExportSheet<object>[] = [
    {
      sheetName: 'Yoldaki Sevkler',
      rows: report.inTransitItems,
      columns: [
        { label: 'Tarih', value: 'documentDate', type: 'date' },
        { label: 'Seri', value: 'documentSerie', type: 'text' },
        { label: 'Sıra', value: 'documentOrderNo', type: 'number' },
        { label: 'Çıkış Depo', value: 'sourceWarehouseNo', type: 'number' },
        { label: 'Şube', value: 'sourceWarehouseName', type: 'text' },
        { label: 'Yoldaki Gün', value: 'daysInTransit', type: 'number' },
        { label: 'Satır', value: 'lineCount', type: 'number' },
        { label: 'Tutar', value: 'totalAmount', type: 'currency' },
        { label: 'Durum', value: 'status', type: 'text' },
        { label: 'Bulgu', value: 'issue', type: 'text' }
      ]
    },
    {
      sheetName: 'Mal Kabul ve Iade',
      rows: report.receivingAndReturnItems,
      columns: [
        { label: 'Hareket Tipi', value: 'movementKind', type: 'text' },
        { label: 'Tarih', value: 'documentDate', type: 'date' },
        { label: 'Seri', value: 'documentSerie', type: 'text' },
        { label: 'Sıra', value: 'documentOrderNo', type: 'number' },
        { label: 'Depo No', value: 'warehouseNo', type: 'number' },
        { label: 'Şube', value: 'warehouseName', type: 'text' },
        { label: 'Cari Kod', value: 'customerCode', type: 'text' },
        { label: 'Tutar', value: 'totalAmount', type: 'currency' },
        { label: 'Durum', value: 'status', type: 'text' },
        { label: 'Bulgu', value: 'issue', type: 'text' }
      ]
    },
    {
      sheetName: 'AXATA Hatalari',
      rows: report.axataIssues,
      columns: [
        { label: 'Görev Kodu', value: 'taskCode', type: 'text' },
        { label: 'Belge Anahtarı', value: 'documentKey', type: 'text' },
        { label: 'Hata Sayısı', value: 'failureCount', type: 'number' },
        { label: 'Son Hata Zamanı', value: 'lastFailedAtUtc', type: 'datetime' },
        { label: 'Hata Mesajı', value: 'lastError', type: 'text' }
      ]
    }
  ];

  await exportRowsToExcel({
    fileName: `muhasebe-stok-lojistik-${report.startDate.slice(0, 10)}_${report.endDate.slice(0, 10)}`,
    sheets
  });
}

export async function exportJournalDetailExcel(detail: YevmiyeFisDetayDto): Promise<void> {
  await exportRowsToExcel({
    fileName: `yevmiye-fisi-${detail.date.slice(0, 10)}-${detail.slipNo ?? detail.zNo ?? 'detay'}`,
    sheetName: 'Yevmiye Satirlari',
    rows: detail.lines,
    columns: [
      { label: 'Tarih', value: 'slipDate', type: 'date' },
      { label: 'Fiş Sıra No', value: 'slipNo', type: 'number' },
      { label: 'Hesap Kodu', value: 'accountCode', type: 'text' },
      { label: 'Sorumluluk', value: 'responsibilityCenter', type: 'text' },
      { label: 'Belge No', value: 'documentNo', type: 'text' },
      { label: 'Açıklama', value: 'description', type: 'text' },
      { label: 'Borç', value: 'debit', type: 'currency' },
      { label: 'Alacak', value: 'credit', type: 'currency' }
    ]
  });
}
