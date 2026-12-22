export type ReportTab = 'summary' | 'byBranch' | 'byProduct' | 'greens';

export interface ReportTabOption {
  id: ReportTab;
  label: string;
  description: string;
}

export const REPORT_TABS: readonly ReportTabOption[] = [
  { id: 'summary', label: 'Genel', description: 'Ürün ve tip bazında toplam' },
  { id: 'byBranch', label: 'Şube / Evrak', description: 'Sipariş evrakı kırılımı' },
  { id: 'byProduct', label: 'Ürün', description: 'Ürün toplamı ve evrak detayı' },
  { id: 'greens', label: 'Yeşillik', description: 'Tip 12 satırları' },
];
