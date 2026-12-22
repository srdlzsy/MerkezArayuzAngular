import { FormControl, FormGroup, Validators } from '@angular/forms';

function defaultStartDate(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  const second = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
}

export function createLabelFiltersForm(labelType: string, startDate = defaultStartDate()) {
  return new FormGroup({
    recentProductCount: new FormControl<number>(200, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(1000), Validators.pattern(/^\d+$/)]
    }),
    labelType: new FormControl<string>(labelType, {
      nonNullable: true,
      validators: [Validators.required]
    }),
    startDate: new FormControl<string>(startDate, {
      nonNullable: true,
      validators: [Validators.required]
    }),
    documentId: new FormControl<number | null>({ value: null, disabled: true }),
    documentSearch: new FormControl<string>('', { nonNullable: true }),
    productSearch: new FormControl<string>('', { nonNullable: true })
  });
}
