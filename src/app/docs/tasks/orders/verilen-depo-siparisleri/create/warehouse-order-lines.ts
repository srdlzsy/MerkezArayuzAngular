export function orderStockKey(code: string): string {
  return code.trim().toUpperCase();
}

export function orderSearchKey(code: string, unit?: string | null): string {
  return JSON.stringify([orderStockKey(code), unit?.trim().toUpperCase() ?? '']);
}

export function duplicateOrderLineMessage(
  lines: readonly { stokKodu: string; modelKodu: string; aciklama: string; quantity: number }[],
): string {
  const seen = new Map<string, number>();
  for (const [index, line] of lines.entries()) {
    const code = orderStockKey(line.stokKodu);
    if (!code || !(line.quantity > 0)) continue;
    const key = JSON.stringify([code, line.modelKodu.trim(), line.aciklama.trim()]);
    const previous = seen.get(key);
    if (previous !== undefined) {
      return `${code} ürünü ${previous + 1}. ve ${index + 1}. satırlarda var. Miktarı kontrol edip tek satır bırakın.`;
    }
    seen.set(key, index);
  }
  return '';
}
