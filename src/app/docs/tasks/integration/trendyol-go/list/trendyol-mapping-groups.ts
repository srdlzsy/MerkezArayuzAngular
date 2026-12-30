import type { ITrendyolGoCatalogPreviewItemApiDto } from '@interfaces';
import { rankTrendyolGoBrandMatches } from './trendyol-go-batch.helpers';

export function categoryGroups<T>(targets: readonly ITrendyolGoCatalogPreviewItemApiDto[], savedMap: Record<string,T>) {
  const isSingle = targets.length === 1;
  const groups = new Map<
    string,
    {
      key: string;
      mikroCategoryCode: string | null;
      mikroMainGroupCode: string | null;
      name: string;
      productCount: number;
      stockCodes: string[];
      sampleProducts: string[];
      alreadyMappedCategoryId: number | null;
    }
  >();

  for (const item of targets) {
    if (!isSingle && item.trendyolCategoryId) continue;
    const categoryCode = item.mikroCategoryCode?.trim() || null;
    const stockCode = item.stockCode?.trim() || '';
    if (!categoryCode && !stockCode) continue;
    const key = categoryCode ? `cat:${categoryCode}:${item.mikroMainGroupCode || ""}` : `prod:${stockCode}`;
    const existing = groups.get(key);
    if (existing) {
      existing.productCount++;
      if (stockCode && !existing.stockCodes.includes(stockCode)) {
        existing.stockCodes.push(stockCode);
      }
      if (existing.sampleProducts.length < 3 && item.productName) {
        existing.sampleProducts.push(item.productName);
      }
    } else {
      groups.set(key, {
        key,
        mikroCategoryCode: categoryCode,
        mikroMainGroupCode: item.mikroMainGroupCode?.trim() || null,
        name: categoryCode ? item.mikroCategoryName?.trim() || '' : item.productName || stockCode,
        productCount: 1,
        stockCodes: stockCode ? [stockCode] : [],
        sampleProducts: item.productName ? [item.productName] : [],
        alreadyMappedCategoryId: item.trendyolCategoryId ?? null
      });
    }
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      saved: savedMap[group.key] ?? null
    }))
    .sort((a, b) => b.productCount - a.productCount || (a.name || a.key).localeCompare(b.name || b.key, 'tr-TR'));
}

interface Brand { id: number; name: string }
interface Group { name: string; code: string; key: string; productCount: number }
export interface BrandSuggestion {groupKey: string; groupName: string; productCount: number; brand: Brand}

export function exactBrand(term: string, options: Brand[]) {
  const ranked = rankTrendyolGoBrandMatches(term, options);
  const top = ranked[0];
  if (!top || top.score < 100 || options.length >= 15 ||
      top.name.trim().toLocaleUpperCase('tr') !== term.trim().toLocaleUpperCase('tr') ||
      ranked.slice(1).some(r => r.score === top.score)) return null;
  return { id: top.id, name: top.name };
}

export async function scanBrands(groups: Group[], search: (term: string) => Promise<Brand[]>,
  current: () => boolean, publish: (matches: BrandSuggestion[]) => void) {
  const matches: BrandSuggestion[] = [];
  let errors = 0;
  for (let i = 0; i < groups.length && current(); i += 4) {
    const results = await Promise.all(groups.slice(i, i+4).map(async group => {
      const term = group.name.trim();
      if (term.length < 2 || term === group.code) return null;
      try {
        const brand = exactBrand(term, await search(term));
        return brand ? {groupKey: group.key, groupName: term, productCount: group.productCount, brand} : null;
      } catch { errors++; return null; }
    }));
    if (!current()) break;
    for (const item of results) if (item) matches.push(item);
    publish([...matches]);
  }
  return errors;
}
