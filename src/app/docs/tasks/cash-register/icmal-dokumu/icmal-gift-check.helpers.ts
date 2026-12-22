import type { FormControl } from '@angular/forms';
import type {
  IFurpaGiftCheckTypeItemApiDto,
  IGiftCheckMovementsCT,
  UpdateCashSummaryGiftCheckLineHttpRequest
} from '@interfaces';

export const BIRLIK_PREMIUM_KART_GIFT_CHECK_TYPE = 11;

export function isFreeAmountGiftCheckType(
  giftCheckType: number | string | null | undefined
): boolean {
  return Number(giftCheckType) === BIRLIK_PREMIUM_KART_GIFT_CHECK_TYPE;
}

export function getGiftCheckTypeIdFromRecord(item: unknown): number {
  const record = item as Record<string, unknown> | null | undefined;
  return (
    toSafeNumber(record?.['giftCheckTypeID']) ||
    toSafeNumber(record?.['giftCheckTypeId']) ||
    toSafeNumber(record?.['giftCheckType'])
  );
}

export function formatGiftCheckMovementDisplayLabel(item: IGiftCheckMovementsCT): string {
  if (isFreeAmountGiftCheckType(getGiftCheckTypeIdFromRecord(item))) {
    return `${item.giftCheckTypeName ?? ''}`.trim() || 'Birlik Premium Kart';
  }

  return `${toSafeNumber(item.value).toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })} TL`;
}

export function validateCreateFreeAmountGiftCheckLines(
  lines: ReadonlyArray<{
    giftCheckType?: number | string | null;
    quantity?: number | string | null;
    total?: number | string | null;
  }>
): string | null {
  for (const line of lines) {
    if (!isFreeAmountGiftCheckType(line.giftCheckType)) {
      continue;
    }

    const quantity = toSafeNumber(line.quantity);
    const total = roundCurrency(toSafeNumber(line.total));

    if (!Number.isInteger(quantity) || quantity < 0) {
      return 'Birlik Premium Kart icin adet tam sayi ve sifir veya daha buyuk olmalidir.';
    }

    if (total < 0) {
      return 'Birlik Premium Kart icin toplam tutar eksi olamaz.';
    }

    if (total > 0 && quantity <= 0) {
      return 'Birlik Premium Kart icin adet (en az 1) girilmelidir.';
    }

    if (quantity > 0 && total <= 0) {
      return 'Birlik Premium Kart icin toplam tutar girilmelidir.';
    }
  }

  return null;
}

export function buildGiftCheckMovementRequestLine(line: {
  giftCheckType?: number | string | null;
  value?: number | string | null;
  quantity?: number | string | null;
  total?: number | string | null;
}): UpdateCashSummaryGiftCheckLineHttpRequest {
  const giftCheckType = Math.max(0, toSafeNumber(line.giftCheckType));
  const rawValue = Math.max(0, toSafeNumber(line.value));

  return {
    value: isFreeAmountGiftCheckType(giftCheckType) ? rawValue || 1 : rawValue,
    giftCheckType,
    quantity: Math.trunc(Math.max(0, toSafeNumber(line.quantity))),
    total: roundCurrency(Math.max(0, toSafeNumber(line.total)))
  };
}

export function applyEditableGiftCheckTypeTemplate(
  item: IGiftCheckMovementsCT,
  template: IFurpaGiftCheckTypeItemApiDto
): IGiftCheckMovementsCT {
  const nextTypeId = getGiftCheckTypeIdFromRecord(template);
  const isFreeAmount = isFreeAmountGiftCheckType(nextTypeId);
  const templateValue = toSafeNumber(template.value);

  return {
    ...item,
    value: isFreeAmount ? templateValue || 1 : templateValue,
    giftCheckTypeID: nextTypeId,
    giftCheckTypeName: `${template.giftCheckTypeName ?? ''}`.trim(),
    total: isFreeAmount ? toSafeNumber(item.total) : templateValue * toSafeNumber(item.quantity)
  };
}

export function applyEditableGiftCheckFieldUpdate(
  item: IGiftCheckMovementsCT,
  field: keyof IGiftCheckMovementsCT,
  rawValue: string
): IGiftCheckMovementsCT {
  const parsedValue = toSafeNumber(rawValue);

  if (isFreeAmountGiftCheckType(getGiftCheckTypeIdFromRecord(item))) {
    if (field === 'quantity') {
      return { ...item, quantity: parsedValue };
    }

    if (field === 'total') {
      return { ...item, total: Math.max(0, parsedValue) };
    }

    return { ...item, [field]: parsedValue };
  }

  const nextItem = { ...item, [field]: parsedValue };

  if (field === 'value' || field === 'quantity') {
    nextItem.total = toSafeNumber(nextItem.value) * toSafeNumber(nextItem.quantity);
  }

  return nextItem;
}

export function validateEditableGiftCheckMovements(
  items: readonly IGiftCheckMovementsCT[],
  isEmptyRow: (item: IGiftCheckMovementsCT) => boolean
): string | null {
  for (const item of items) {
    if (isEmptyRow(item)) {
      continue;
    }

    const typeId = getGiftCheckTypeIdFromRecord(item);
    const quantity = toSafeNumber(item.quantity);
    const total = toSafeNumber(item.total);

    if (isFreeAmountGiftCheckType(typeId)) {
      if (!Number.isInteger(quantity) || quantity <= 0 || roundCurrency(total) <= 0) {
        return 'Birlik Premium Kart satiri icin adet (en az 1) ve sifirdan buyuk toplam tutar girilmelidir. Satiri kullanmayacaksan kaldir.';
      }
      continue;
    }

    if (toSafeNumber(item.value) <= 0 || typeId <= 0 || !Number.isInteger(quantity) || quantity <= 0 || total < 0) {
      return 'Hediye ceki satirinda deger ve tip no dolu, adet sifirdan buyuk tam sayi olmalidir. Satiri kullanmayacaksan kaldir.';
    }
  }

  return null;
}

export function syncGiftCheckFormGroupTotal(controls: {
  giftCheckType: FormControl<number | null>;
  quantity: FormControl<number | null>;
  value: FormControl<number | null>;
  total: FormControl<number | null>;
}): void {
  if (isFreeAmountGiftCheckType(controls.giftCheckType.value)) {
    return;
  }

  const quantity = Math.max(0, toSafeNumber(controls.quantity.value));
  const value = Math.max(0, toSafeNumber(controls.value.value));
  controls.total.setValue(roundCurrency(quantity * value));
  controls.total.markAsDirty();
}

export function normalizeGiftCheckFormGroup(controls: {
  giftCheckType: FormControl<number | null>;
  quantity: FormControl<number | null>;
  value: FormControl<number | null>;
  total: FormControl<number | null>;
}): void {
  normalizeIntControl(controls.giftCheckType);
  normalizeIntControl(controls.quantity);
  if (isFreeAmountGiftCheckType(controls.giftCheckType.value)) {
    normalizeMoneyControl(controls.total);
    return;
  }

  normalizeMoneyControl(controls.value);
  syncGiftCheckFormGroupTotal(controls);
}

function normalizeIntControl(control: FormControl<number | null>): void {
  const normalized = Math.trunc(Math.max(0, toSafeNumber(control.value)));
  if (control.value !== normalized) {
    control.setValue(normalized);
    control.markAsDirty();
  }
}

function normalizeMoneyControl(control: FormControl<number | null>): void {
  const normalized = roundCurrency(Math.max(0, toSafeNumber(control.value)));
  if (control.value !== normalized) {
    control.setValue(normalized);
    control.markAsDirty();
  }
}

function toSafeNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return 0;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
