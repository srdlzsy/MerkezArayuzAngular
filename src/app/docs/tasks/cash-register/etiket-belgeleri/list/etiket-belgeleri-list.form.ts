import { FormControl, FormGroup, Validators } from '@angular/forms';

export function createLabelFiltersForm(labelType: string, startDate: string) {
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
