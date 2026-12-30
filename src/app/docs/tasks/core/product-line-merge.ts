function unitKey(value: string | null | undefined): string {
  const unit = value?.trim().toUpperCase() ?? '';
  return unit === 'AD' || unit === 'TANE' ? 'ADET' : unit;
}

// Compare the units of the entered quantities, not the barcode or package size.
export function productLineConflict(
  existing: { birim: string; birimFiyati?: number | null },
  incomingUnit: string | undefined | null,
  incomingPrice?: number | null,
): string | null {
  const unit = unitKey(existing.birim);
  if (!unit || unit !== unitKey(incomingUnit)) {
    return 'Birim bilgileri eksik veya farklı. Miktar artırılmadı. Mevcut satırı kontrol edin.';
  }
  const price = existing.birimFiyati ?? 0;
  if (price > 0 && incomingPrice != null && incomingPrice > 0 && price !== incomingPrice) {
    return 'Birim fiyatları farklı. Miktar artırılmadı. Mevcut satırı kontrol edin.';
  }
  return null;
}
