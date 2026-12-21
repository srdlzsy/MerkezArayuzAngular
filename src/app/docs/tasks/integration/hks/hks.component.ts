import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import {
  EntegrasyonIslemleriService,
  HksOperationDto
} from '../../../../core/api/module-services/entegrasyon-islemleri.service';
import { generateClientRequestId } from '../../../../core/api/furpa-merkez-api.utils';
import { getErrorMessage } from '../../settings/settings-task.helpers';
import {
  HksPath, hksAt, hksClone, hksDisplayValue, hksEntries, hksFormValue,
  hksInputType, hksLabel, hksSet, hksTemplateAt
} from './hks-form.helpers';

type HksServiceGroup = 'genel' | 'urun' | 'bildirim';

@Component({
  selector: 'app-hks',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  templateUrl: './hks.component.html',
  styleUrl: './hks.component.scss'
})
export class HksComponent {
  private readonly api = inject(EntegrasyonIslemleriService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly groups: readonly { id: HksServiceGroup; label: string }[] = [
    { id: 'genel', label: 'Genel' },
    { id: 'urun', label: 'Urun' },
    { id: 'bildirim', label: 'Bildirim' }
  ];
  protected readonly operations = signal<HksOperationDto[]>([]);
  protected readonly group = signal<HksServiceGroup>('genel');
  protected readonly selected = signal<HksOperationDto | null>(null);
  protected readonly loading = signal(false);
  protected readonly running = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<unknown | null>(null);
  protected readonly responseCode = signal('');
  protected readonly responseMessages = signal<string[]>([]);
  protected readonly visibleOperations = computed(() =>
    this.operations().filter((item) => item.service === this.group())
  );
  protected request: unknown = {};
  private requestTemplate: unknown = {};
  protected readonly fields = hksEntries;
  protected readonly label = hksLabel;
  protected readonly displayValue = hksDisplayValue;

  constructor() {
    this.refresh();
  }

  protected refresh(): void {
    if (this.loading() || this.running()) return;
    this.loading.set(true);
    this.error.set('');
    this.api.getHksOperations().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: (operations: HksOperationDto[]) => {
        this.operations.set(operations);
        const current = operations.find((item: HksOperationDto) => item.code === this.selected()?.code);
        const next = current ?? this.visibleOperations()[0] ?? operations[0] ?? null;
        if (next) this.group.set(next.service);
        this.select(next);
      },
      error: (error: unknown) => this.error.set(getErrorMessage(error, 'HKS islemleri yuklenemedi.'))
    });
  }

  protected chooseGroup(group: HksServiceGroup): void {
    if (this.loading() || this.running() || this.group() === group) return;
    this.group.set(group);
    this.select(this.visibleOperations()[0] ?? null);
  }

  protected select(operation: HksOperationDto | null): void {
    if (this.running()) return;
    if (operation && this.selected()?.code === operation.code) {
      this.selected.set(operation);
      return;
    }
    this.selected.set(operation);
    this.result.set(null);
    this.responseCode.set('');
    this.responseMessages.set([]);
    this.error.set('');
    this.requestTemplate = operation?.requestTemplate ?? {};
    this.request = hksClone(this.requestTemplate);
    if (operation?.isWrite) this.assignUniqueIds(this.request);
  }

  protected asArray(value: unknown): unknown[] { return Array.isArray(value) ? value : []; }
  protected isArray(value: unknown): boolean { return Array.isArray(value); }

  protected isObject(value: unknown): boolean {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  protected inputValue(value: unknown): unknown {
    return hksInputType(value) === 'date' ? String(value).slice(0, 10) : value;
  }

  protected inputType(value: unknown, path: HksPath): ReturnType<typeof hksInputType> {
    return hksInputType(hksTemplateAt(this.requestTemplate, path) ?? value);
  }

  protected change(path: HksPath, current: unknown, raw: string | number | boolean | null): void {
    if (this.loading() || this.running() || !this.selected()?.isEnabled) return;
    const value = hksFormValue(hksTemplateAt(this.requestTemplate, path) ?? current, raw);
    if (path.length === 0) this.request = value;
    else hksSet(this.request, path, value);
  }

  protected addRow(path: HksPath): void {
    if (this.loading() || this.running() || !this.selected()?.isEnabled || !this.canAddRow(path)) return;
    const rows = hksAt(this.request, path);
    const templateRows = hksTemplateAt(this.requestTemplate, path);
    if (!Array.isArray(rows) || !Array.isArray(templateRows)) return;
    const item = hksClone(templateRows[0] ?? {});
    this.assignUniqueIds(item);
    rows.push(item);
  }

  protected removeRow(path: HksPath, index: number): void {
    if (this.loading() || this.running() || !this.selected()?.isEnabled || !this.canRemoveRow(path)) return;
    const rows = hksAt(this.request, path);
    if (Array.isArray(rows)) rows.splice(index, 1);
  }

  protected canAddRow(path: HksPath): boolean {
    const rows = hksAt(this.request, path);
    return Array.isArray(rows) && (path.length > 0 || !this.selected()?.isWrite || rows.length < 100);
  }

  protected canRemoveRow(path: HksPath): boolean {
    const rows = hksAt(this.request, path);
    return Array.isArray(rows) && (path.length > 0 || !this.selected()?.isWrite || rows.length > 1);
  }

  private assignUniqueIds(value: unknown): void {
    if (Array.isArray(value)) {
      value.forEach(item => this.assignUniqueIds(item));
    } else if (value !== null && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      if (typeof record['UniqueId'] === 'string') record['UniqueId'] = generateClientRequestId();
      Object.values(record).forEach(item => this.assignUniqueIds(item));
    }
  }

  protected execute(): void {
    const operation = this.selected();
    if (!operation || !operation.isEnabled || this.running() || this.loading()) return;

    if (operation.isWrite && !window.confirm(
      'Bu islem HKS kaydi olusturur. KUNYENET gonderimi durduruldu mu ve bu bildirim HKS\'de daha once kaydedilmedi mi?'
    )) return;

    this.running.set(true);
    this.error.set('');
    this.result.set(null);
    this.responseCode.set('');
    this.responseMessages.set([]);
    this.api.executeHksOperation(operation.code, hksClone(this.request)).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.running.set(false))
    ).subscribe({
      next: (response: unknown) => {
        this.result.set(response);
        if (response && typeof response === 'object') {
          const body = response as Record<string, unknown>;
          this.responseCode.set(String(body['IslemKodu'] ?? ''));
          const errors = body['HataKodlari'];
          this.responseMessages.set(Array.isArray(errors)
            ? errors.map((item: unknown) => String((item as Record<string, unknown>)?.['Mesaj'] ?? ''))
                .filter(Boolean)
            : []);
        }
      },
      error: (error: unknown) => this.error.set(getErrorMessage(error, 'HKS islemi tamamlanamadi.'))
    });
  }

}
