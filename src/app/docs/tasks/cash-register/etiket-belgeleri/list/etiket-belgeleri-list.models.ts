import type { IEtiketBasimProduct } from '@interfaces';

export type PreviewMode = 'labels' | 'price-changes';

export interface ActionFeedback {
  tone: 'success' | 'error' | 'info';
  title: string;
  message: string;
}

export type EtiketListProduct = IEtiketBasimProduct & {
  readonly __etiketRowKey?: string;
};

export type ProductListFilter =
  | 'all'
  | 'promotions'
  | 'price-changes'
  | 'price-initial'
  | 'price-increased'
  | 'price-decreased'
  | 'price-unchanged'
  | 'missing-barcode';

export type ProductSortKey =
  | 'productName'
  | 'barcode'
  | 'price'
  | 'status'
  | 'unit'
  | 'priceChangeDate';

export type SortDirection = 'asc' | 'desc';

export interface ProductSortOption {
  value: `${ProductSortKey}:${SortDirection}`;
  label: string;
}

export interface ProductLetterOption {
  readonly letter: string;
  readonly count: number;
}

export const PRICE_DISCOUNT_RATE_OPTIONS = [10, 20, 30, 40, 50] as const;

export function getProductLeadingLetter(product: IEtiketBasimProduct): string {
  const name = (product.productName ?? '').trim();
  if (!name) return '#';

  const firstChar = name.charAt(0).toLocaleUpperCase('tr-TR');
  if (/^[A-Z\u00c7\u011e\u0130\u00d6\u015e\u00dc]$/.test(firstChar)) return firstChar;
  if (/^[0-9]$/.test(firstChar)) return '0-9';
  return '#';
}

export function compareProductLeadingLetters(left: string, right: string): number {
  const rank = (value: string): number => (value === '0-9' ? 1 : value === '#' ? 2 : 0);
  return rank(left) - rank(right) || left.localeCompare(right, 'tr-TR');
}

export function buildProductLetterOptions(
  products: readonly IEtiketBasimProduct[],
  selectedLetters: readonly string[]
): readonly ProductLetterOption[] {
  const counts = new Map<string, number>();
  for (const product of products) {
    const letter = getProductLeadingLetter(product);
    counts.set(letter, (counts.get(letter) ?? 0) + 1);
  }

  for (const selected of selectedLetters) {
    if (!counts.has(selected)) counts.set(selected, 0);
  }

  return [...counts.entries()]
    .sort(([left], [right]) => compareProductLeadingLetters(left, right))
    .map(([letter, count]) => ({ letter, count }));
}
